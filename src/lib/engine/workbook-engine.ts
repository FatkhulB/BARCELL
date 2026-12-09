import { HyperFormula, DetailedCellError } from "hyperformula";
import { formatCellAddress, parseCellAddress } from "./cell-coords";
import { astUsesExcel365, evaluateAstNode, isErrorString, type EvalValue } from "./excel365-pack";
import {
  extractFormulaReferences,
  parseFormulaAst,
  type AstNode,
} from "./formula-ast";
import { canonicalToLocalized } from "./regional-lexer";
import type {
  ArgSeparator,
  CellFormat,
  CellValue,
  EvaluatedCell,
  EvaluatedSheet,
  EvaluatedWorkbook,
  SpillRangeMeta,
  WorkbookSnapshot,
  XRayEvaluatedValue,
  XRayStepNode,
} from "./types";

const ERROR_EXPLANATIONS_ID: Record<string, string> = {
  "#N/A": "Nilai yang dicari tidak ditemukan pada range pencarian (sering akibat spasi tersembunyi atau kode belum terdaftar).",
  "#DIV/0!": "Pembagian dengan nol atau sel pembagi kosong. Bungkus dengan IF atau IFERROR jika perlu.",
  "#VALUE!": "Tipe data argumen tidak cocok (misalnya menghitung angka yang tersimpan sebagai teks).",
  "#REF!": "Referensi sel atau indeks kolom tidak valid / keluar dari batas tabel.",
  "#NAME?": "Nama fungsi salah ketik atau teks lupa dibungkus tanda kutip ganda.",
  "#SPILL!": "Hasil Dynamic Array bertabrakan dengan sel yang sudah terisi di sekitarnya. Kosongkan area spill.",
  "#CALC!": "Hasil perhitungan array kosong (mis. FILTER tanpa baris yang cocok tanpa argumen if_empty).",
  "#NUM!": "Nilai numerik di luar batas matematis fungsi.",
};

export function getErrorExplanationId(code: string): string {
  return ERROR_EXPLANATIONS_ID[code.toUpperCase()] ?? "Terjadi kesalahan evaluasi rumus.";
}

export function formatDisplayValue(
  value: CellValue,
  format: CellFormat = "general",
  sep: ArgSeparator = ","
): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "string") return value;

  const locale = sep === ";" ? "id-ID" : "en-US";
  if (format === "currency_idr") {
    return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
  }
  if (format === "percent") {
    return `${(value * 100).toLocaleString(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1,
    })}%`;
  }
  if (format === "date") {
    // Convert Excel serial date (days since 1899-12-30) to readable Indonesian date
    if (Number.isFinite(value) && value >= 1 && value < 2958466) {
      const utcMs = Date.UTC(1899, 11, 30) + Math.round(value) * 86400000;
      return new Date(utcMs).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
    }
  }
  if (format === "number") {
    return value.toLocaleString(locale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }
  if (Number.isInteger(value)) {
    return Math.abs(value) >= 1000 ? value.toLocaleString(locale) : String(value);
  }
  return value.toLocaleString(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function normalizeHfValue(raw: unknown): CellValue {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof DetailedCellError) {
    return raw.value || "#VALUE!";
  }
  if (typeof raw === "object" && raw !== null && "value" in raw) {
    const v = (raw as { value?: unknown }).value;
    if (typeof v === "string" && v.startsWith("#")) return v;
  }
  if (typeof raw === "number" || typeof raw === "string" || typeof raw === "boolean") {
    return raw;
  }
  return String(raw);
}

function normalizeBooleansForHyperFormula(formula: string): string {
  if (!formula.startsWith("=")) return formula;
  let out = "";
  let inString = false;
  let i = 0;
  while (i < formula.length) {
    const ch = formula[i];
    if (inString) {
      out += ch;
      if (ch === '"') {
        if (formula[i + 1] === '"') {
          out += '"';
          i += 2;
          continue;
        }
        inString = false;
      }
      i++;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i++;
      continue;
    }
    const rest = formula.slice(i);
    const match = /^(TRUE|FALSE)\b(?!\s*\()/i.exec(rest);
    const prev = i > 0 ? formula[i - 1] : "";
    if (match && !/[A-Za-z0-9_.]/.test(prev)) {
      out += `${match[1].toUpperCase()}()`;
      i += match[1].length;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

interface E365FormulaEntry {
  sheet: string;
  address: string;
  row: number;
  col: number;
  rawFormula: string;
  ast: AstNode;
}

/**
 * Evaluates a WorkbookSnapshot using HyperFormula for standard Excel formulas
 * combined with the Barcell Excel 365 AST Pack for modern dynamic array functions,
 * LET/LAMBDA, spill (#) operator, and #SPILL! collision detection.
 */
export function evaluateWorkbook(
  snapshot: WorkbookSnapshot,
  sep: ArgSeparator = ","
): EvaluatedWorkbook {
  const sheetMap: Record<string, (CellValue | null)[][]> = {};
  const e365Entries: E365FormulaEntry[] = [];
  const rawMetaBySheet: Record<string, Record<string, { raw: CellValue; isE365: boolean }>> = {};

  for (const sheet of snapshot.sheets) {
    const grid: (CellValue | null)[][] = Array.from({ length: sheet.rows }, () =>
      Array.from({ length: sheet.cols }, () => null)
    );
    rawMetaBySheet[sheet.name] = {};

    for (const [addr, cellSpec] of Object.entries(sheet.cells)) {
      const parsed = parseCellAddress(addr);
      if (!parsed || parsed.row >= sheet.rows || parsed.col >= sheet.cols) continue;
      const normAddr = formatCellAddress(parsed.col, parsed.row);
      const raw = cellSpec.raw;
      if (typeof raw === "string" && raw.trim().startsWith("=")) {
        const { ast } = parseFormulaAst(raw.trim());
        if (ast && astUsesExcel365(ast)) {
          e365Entries.push({
            sheet: sheet.name,
            address: normAddr,
            row: parsed.row,
            col: parsed.col,
            rawFormula: raw.trim(),
            ast,
          });
          rawMetaBySheet[sheet.name][normAddr] = { raw: raw.trim(), isE365: true };
          grid[parsed.row][parsed.col] = null;
          continue;
        }
      }
      rawMetaBySheet[sheet.name][normAddr] = { raw, isE365: false };
      grid[parsed.row][parsed.col] =
        typeof raw === "string" && raw.trim().startsWith("=")
          ? normalizeBooleansForHyperFormula(raw.trim())
          : raw;
    }

    sheetMap[sheet.name] = grid;
  }

  // Pass 1: HyperFormula builds & evaluates all classic formulas
  const hf = HyperFormula.buildFromSheets(sheetMap, {
    licenseKey: "gpl-v3",
    useColumnIndex: false,
  });

  // Matrix of current computed values per sheet
  const computedValues: Record<string, CellValue[][]> = {};
  for (const sheet of snapshot.sheets) {
    const sheetId = hf.getSheetId(sheet.name);
    const mat: CellValue[][] = [];
    for (let r = 0; r < sheet.rows; r++) {
      const rowArr: CellValue[] = [];
      for (let c = 0; c < sheet.cols; c++) {
        const val =
          sheetId !== undefined
            ? normalizeHfValue(hf.getCellValue({ sheet: sheetId, row: r, col: c }))
            : null;
        rowArr.push(val);
      }
      mat.push(rowArr);
    }
    computedValues[sheet.name] = mat;
  }

  // Pass 2: Evaluate Excel 365 formulas (supports spill ranges & chained references up to 2 passes)
  const spillRangesBySheet: Record<string, Record<string, SpillRangeMeta>> = {};
  const spilledFromBySheet: Record<string, Record<string, string>> = {};
  const spillDataBySheet: Record<string, Record<string, CellValue[][]>> = {};

  for (const sheet of snapshot.sheets) {
    spillRangesBySheet[sheet.name] = {};
    spilledFromBySheet[sheet.name] = {};
    spillDataBySheet[sheet.name] = {};
  }

  if (e365Entries.length > 0) {
    for (let pass = 0; pass < 2; pass++) {
      // Reset previous pass spill markers
      for (const sheet of snapshot.sheets) {
        spillRangesBySheet[sheet.name] = {};
        spilledFromBySheet[sheet.name] = {};
        spillDataBySheet[sheet.name] = {};
      }

      for (const entry of e365Entries) {
        const res = evaluateAstNode(entry.ast, {
          activeSheet: entry.sheet,
          getCellValue: (s, c, r) => computedValues[s]?.[r]?.[c] ?? null,
          getSpillMatrix: (s, addr) => spillDataBySheet[s]?.[addr] ?? null,
          getSheetDimensions: (s) => {
            const sh = snapshot.sheets.find((x) => x.name === s);
            return { rows: sh?.rows ?? 0, cols: sh?.cols ?? 0 };
          },
          env: new Map(),
          depth: 0,
        });

        const sheetMeta = snapshot.sheets.find((s) => s.name === entry.sheet);
        if (!sheetMeta) continue;

        if (res.kind === "error") {
          computedValues[entry.sheet][entry.row][entry.col] = res.code;
        } else if (res.kind === "scalar") {
          computedValues[entry.sheet][entry.row][entry.col] = res.value;
          spillDataBySheet[entry.sheet][entry.address] = [[res.value]];
        } else if (res.kind === "matrix") {
          const rows = res.data.length;
          const cols = res.data[0]?.length ?? 1;
          if (rows === 1 && cols === 1) {
            computedValues[entry.sheet][entry.row][entry.col] = res.data[0][0] ?? null;
            spillDataBySheet[entry.sheet][entry.address] = res.data;
          } else {
            // Check #SPILL! collisions before writing any spilled cell
            let collision = false;
            for (let dr = 0; dr < rows; dr++) {
              for (let dc = 0; dc < cols; dc++) {
                if (dr === 0 && dc === 0) continue;
                const tr = entry.row + dr;
                const tc = entry.col + dc;
                if (tr >= sheetMeta.rows || tc >= sheetMeta.cols) {
                  collision = true;
                  break;
                }
                const targetAddr = formatCellAddress(tc, tr);
                const rawCell = rawMetaBySheet[entry.sheet][targetAddr]?.raw;
                const hasRawContent = rawCell !== undefined && rawCell !== null && rawCell !== "";
                const hasOtherSpill = Boolean(spilledFromBySheet[entry.sheet][targetAddr]);
                if (hasRawContent || hasOtherSpill) {
                  collision = true;
                  break;
                }
              }
              if (collision) break;
            }

            if (collision) {
              computedValues[entry.sheet][entry.row][entry.col] = "#SPILL!";
            } else {
              for (let dr = 0; dr < rows; dr++) {
                for (let dc = 0; dc < cols; dc++) {
                  const tr = entry.row + dr;
                  const tc = entry.col + dc;
                  computedValues[entry.sheet][tr][tc] = res.data[dr]?.[dc] ?? null;
                  if (dr > 0 || dc > 0) {
                    spilledFromBySheet[entry.sheet][formatCellAddress(tc, tr)] = entry.address;
                  }
                }
              }
              spillRangesBySheet[entry.sheet][entry.address] = {
                origin: entry.address,
                startRow: entry.row,
                startCol: entry.col,
                endRow: entry.row + rows - 1,
                endCol: entry.col + cols - 1,
                rows,
                cols,
              };
              spillDataBySheet[entry.sheet][entry.address] = res.data;
            }
          }
        } else {
          computedValues[entry.sheet][entry.row][entry.col] = "#CALC!";
        }
      }

      // Feed E365 & spilled values back into HyperFormula so downstream classic formulas recalculate!
      for (const sheet of snapshot.sheets) {
        const sheetId = hf.getSheetId(sheet.name);
        if (sheetId === undefined) continue;
        for (const entry of e365Entries) {
          if (entry.sheet !== sheet.name) continue;
          const v = computedValues[sheet.name][entry.row][entry.col];
          hf.setCellContents({ sheet: sheetId, row: entry.row, col: entry.col }, [[v]]);
          const spill = spillRangesBySheet[sheet.name][entry.address];
          if (spill) {
            for (let r = spill.startRow; r <= spill.endRow; r++) {
              for (let c = spill.startCol; c <= spill.endCol; c++) {
                if (r === entry.row && c === entry.col) continue;
                hf.setCellContents(
                  { sheet: sheetId, row: r, col: c },
                  [[computedValues[sheet.name][r][c]]]
                );
              }
            }
          }
        }
        // Refresh non-E365 cells from HyperFormula
        for (let r = 0; r < sheet.rows; r++) {
          for (let c = 0; c < sheet.cols; c++) {
            const addr = formatCellAddress(c, r);
            const isE365 = rawMetaBySheet[sheet.name][addr]?.isE365;
            const isSpilled = Boolean(spilledFromBySheet[sheet.name][addr]);
            if (!isE365 && !isSpilled) {
              computedValues[sheet.name][r][c] = normalizeHfValue(
                hf.getCellValue({ sheet: sheetId, row: r, col: c })
              );
            }
          }
        }
      }
    }
  }

  hf.destroy();

  // Build EvaluatedWorkbook
  const sheets: Record<string, EvaluatedSheet> = {};
  for (const sheet of snapshot.sheets) {
    const evaluatedCells: Record<string, EvaluatedCell> = {};
    for (let r = 0; r < sheet.rows; r++) {
      for (let c = 0; c < sheet.cols; c++) {
        const addr = formatCellAddress(c, r);
        const spec = sheet.cells[addr];
        const value = computedValues[sheet.name][r][c] ?? null;
        const spilledFrom = spilledFromBySheet[sheet.name][addr];
        if (!spec && value === null && !spilledFrom) continue;

        const raw = spec?.raw ?? null;
        const isFormula = typeof raw === "string" && raw.trim().startsWith("=");
        const isError = isErrorString(value);
        const displayValue = isError
          ? String(value)
          : formatDisplayValue(value, spec?.format ?? "general", sep);

        evaluatedCells[addr] = {
          address: addr,
          raw,
          value,
          displayValue,
          isFormula,
          isError,
          errorCode: isError ? String(value) : undefined,
          spilledFrom,
          format: spec?.format,
          bold: spec?.bold,
          align: spec?.align,
          header: spec?.header,
          readOnly: spec?.readOnly,
          note: spec?.note,
        };
      }
    }

    sheets[sheet.name] = {
      name: sheet.name,
      rows: sheet.rows,
      cols: sheet.cols,
      cells: evaluatedCells,
      spillRanges: spillRangesBySheet[sheet.name],
    };
  }

  return {
    activeSheet: snapshot.activeSheet,
    sheets,
    sheetOrder: snapshot.sheets.map((s) => s.name),
  };
}

/**
 * Finds all cells in the workbook whose formulas reference the given target cell.
 */
export function getCellDependents(
  snapshot: WorkbookSnapshot,
  targetSheet: string,
  targetAddr: string
): Array<{ sheet: string; address: string }> {
  const target = parseCellAddress(targetAddr);
  if (!target) return [];
  const dependents: Array<{ sheet: string; address: string }> = [];

  for (const sheet of snapshot.sheets) {
    for (const [addr, spec] of Object.entries(sheet.cells)) {
      if (typeof spec.raw !== "string" || !spec.raw.trim().startsWith("=")) continue;
      const { refs } = extractFormulaReferences(spec.raw.trim(), sheet.name);
      const hits = refs.some((r) => {
        if (r.sheet !== targetSheet) return false;
        const s = parseCellAddress(r.start);
        const e = parseCellAddress(r.end);
        if (!s || !e) return false;
        const minR = Math.min(s.row, e.row);
        const maxR = Math.max(s.row, e.row);
        const minC = Math.min(s.col, e.col);
        const maxC = Math.max(s.col, e.col);
        return (
          target.row >= minR &&
          target.row <= maxR &&
          target.col >= minC &&
          target.col <= maxC
        );
      });
      if (hits) dependents.push({ sheet: sheet.name, address: addr });
    }
  }
  return dependents;
}

function evalValToXRay(val: EvalValue): XRayEvaluatedValue {
  if (val.kind === "error") {
    return {
      kind: "error",
      code: val.code,
      explanationId: getErrorExplanationId(val.code),
    };
  }
  if (val.kind === "scalar") {
    if (isErrorString(val.value)) {
      return {
        kind: "error",
        code: val.value,
        explanationId: getErrorExplanationId(val.value),
      };
    }
    return { kind: "scalar", value: val.value };
  }
  if (val.kind === "matrix") {
    const rows = val.data.length;
    const cols = val.data[0]?.length ?? 0;
    const preview5x5 = val.data.slice(0, 5).map((r) => r.slice(0, 5));
    return { kind: "array", rows, cols, preview5x5 };
  }
  return { kind: "scalar", value: "[LAMBDA]" };
}

function describeAstStepId(node: AstNode, evaluated: XRayEvaluatedValue): string {
  if (evaluated.kind === "error") {
    return `Node ini menghasilkan error ${evaluated.code}: ${evaluated.explanationId}`;
  }
  switch (node.type) {
    case "cell":
      return `Membaca nilai dari sel ${node.sheet ? `${node.sheet}!` : ""}${node.ref}.`;
    case "range":
      return `Mengambil blok data ${node.sheet ? `${node.sheet}!` : ""}${node.startRef}:${node.endRef} (${
        evaluated.kind === "array" ? `${evaluated.rows} baris × ${evaluated.cols} kolom` : "rentang"
      }).`;
    case "binary":
      return `Menjalankan operasi '${node.op}' pada kedua sisi ekspresi.`;
    case "call": {
      const fn = node.name.toUpperCase();
      if (fn === "XLOOKUP") return "XLOOKUP mencocokkan kunci pencarian dan mengembalikan nilai padanannya.";
      if (fn === "VLOOKUP") return "VLOOKUP mencari kunci pada kolom pertama tabel dan mengambil kolom target.";
      if (fn === "FILTER") return "FILTER menyaring baris array yang memenuhi kondisi logika TRUE.";
      if (fn === "SORT") return "SORT mengurutkan hasil array berdasarkan indeks kolom & arah urutan.";
      if (fn === "UNIQUE") return "UNIQUE menyaring baris duplikat untuk menyisakan nilai unik.";
      if (fn === "SUM" || fn === "SUMIF" || fn === "SUMIFS") return `${fn} menjumlahkan seluruh nilai numerik yang masuk kriteria.`;
      if (fn === "IF" || fn === "IFS") return `${fn} mengevaluasi kondisi logika dan memilih cabang yang sesuai.`;
      if (fn === "IFERROR" || fn === "IFNA") return `${fn} menangkap error dari ekspresi utama dan menampilkan nilai cadangan.`;
      if (fn === "LET") return "LET mengikat variabel lokal agar sub-kalkulasi tidak dihitung berulang.";
      if (fn === "PMT") return "PMT menghitung angsuran tetap per periode berdasarkan suku bunga, tenor, dan pokok.";
      return `Mengevaluasi fungsi ${fn} dengan ${node.args.length} argumen.`;
    }
    default:
      return "Mengevaluasi sub-ekspresi rumus.";
  }
}

/**
 * Builds leaf-to-root Formula X-Ray steps (max 512 nodes) for interactive step-by-step inspection.
 */
export function buildXRaySteps(
  snapshot: WorkbookSnapshot,
  sheetName: string,
  cellAddr: string,
  sep: ArgSeparator = ","
): XRayStepNode[] {
  const sheet = snapshot.sheets.find((s) => s.name === sheetName);
  const raw = sheet?.cells[cellAddr]?.raw;
  if (typeof raw !== "string" || !raw.trim().startsWith("=")) return [];

  const canonical = raw.trim();
  const { ast } = parseFormulaAst(canonical);
  if (!ast) return [];

  const evaluated = evaluateWorkbook(snapshot, sep);
  const { refs } = extractFormulaReferences(canonical, sheetName);
  const steps: XRayStepNode[] = [];

  const evalCtx = {
    activeSheet: sheetName,
    getCellValue: (s: string, c: number, r: number): CellValue => {
      const addr = formatCellAddress(c, r);
      return evaluated.sheets[s]?.cells[addr]?.value ?? null;
    },
    getSpillMatrix: (s: string, addr: string): CellValue[][] | null => {
      const sp = evaluated.sheets[s]?.spillRanges[addr];
      if (!sp) return null;
      const mat: CellValue[][] = [];
      for (let r = sp.startRow; r <= sp.endRow; r++) {
        const row: CellValue[] = [];
        for (let c = sp.startCol; c <= sp.endCol; c++) {
          row.push(evaluated.sheets[s]?.cells[formatCellAddress(c, r)]?.value ?? null);
        }
        mat.push(row);
      }
      return mat;
    },
    getSheetDimensions: (s: string) => {
      const sh = snapshot.sheets.find((x) => x.name === s);
      return { rows: sh?.rows ?? 0, cols: sh?.cols ?? 0 };
    },
    env: new Map<string, EvalValue>(),
    depth: 0,
  };

  const walkPostOrder = (node: AstNode): void => {
    if (steps.length >= 512) return;
    if (node.type === "unary") walkPostOrder(node.operand);
    else if (node.type === "binary") {
      walkPostOrder(node.left);
      walkPostOrder(node.right);
    } else if (node.type === "call") {
      // Skip evaluating parameter names of LET/LAMBDA as standalone steps
      if (node.name !== "LET" && node.name !== "LAMBDA") {
        node.args.forEach(walkPostOrder);
      }
    } else if (node.type === "invoke") {
      node.args.forEach(walkPostOrder);
    }

    // Skip trivial bare literals unless it's the root
    if (
      (node.type === "number" || node.type === "string" || node.type === "boolean") &&
      node !== ast
    ) {
      return;
    }

    const subCanonical = canonical.slice(node.start, node.end);
    const localizedExpr = canonicalToLocalized(`=${subCanonical}`, sep).slice(1);
    let evalResult: EvalValue;
    if (node === ast) {
      const spillMat = evalCtx.getSpillMatrix(sheetName, cellAddr);
      if (spillMat && (spillMat.length > 1 || (spillMat[0]?.length ?? 0) > 1)) {
        evalResult = { kind: "matrix", data: spillMat };
      } else {
        evalResult = {
          kind: "scalar",
          value: evaluated.sheets[sheetName]?.cells[cellAddr]?.value ?? null,
        };
      }
    } else {
      evalResult = evaluateAstNode(node, evalCtx);
    }

    const xrayVal = evalValToXRay(evalResult);
    const matchingRefs = refs
      .filter((r) => r.spanStart >= node.start && r.spanEnd <= node.end)
      .map((r) => ({
        sheet: r.sheet,
        range: r.start === r.end ? r.start : `${r.start}:${r.end}`,
        refSlot: r.slot,
      }));

    steps.push({
      nodeId: `xray-${steps.length}`,
      orderIndex: steps.length,
      expression: localizedExpr,
      spanInFormula: [node.start, node.end],
      referencedRanges: matchingRefs,
      evaluatedValue: xrayVal,
      explanationId: describeAstStepId(node, xrayVal),
    });
  };

  walkPostOrder(ast);
  return steps;
}
