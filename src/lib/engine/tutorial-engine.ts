import { PLAYBOOK_FUNCTIONS } from "@/data/playbook";
import { getPlaybookDeepTheory } from "@/data/playbook-theory";
import { SPILL_BLOCKER_CELLS_BY_MISSION_ID } from "@/data/mission-branches";
import {
  colIndexToLabel,
  expandRange,
  formatCellAddress,
  parseCellAddress,
  shiftFormulaReferences,
} from "./cell-coords";
import { extractFormulaReferences, inspectFormulaAst } from "./formula-ast";
import { cloneWorkbook, valuesMatch } from "./grader";
import { canonicalToLocalized, localizeToCanonical } from "./regional-lexer";
import { evaluateWorkbook } from "./workbook-engine";
import type {
  ArgSeparator,
  CellValue,
  EvaluatedWorkbook,
  FormulaTokenExplanation,
  MissionDefinition,
  ShadowOverlayState,
  TutorialStepPlan,
  WorkbookSnapshot,
} from "./types";

const PLAYBOOK_BY_NAME = new Map(
  PLAYBOOK_FUNCTIONS.map((f) => [f.name.toUpperCase(), f])
);

const OPERATOR_ROLE_ID: Record<string, string> = {
  "+": "Operator penjumlahan (+) — menggabungkan dua nilai atau lebih.",
  "-": "Operator pengurangan (−) — menghitung selisih atau potongan nilai.",
  "*": "Operator perkalian (×) — mengalikan kuantitas, tarif, atau faktor kondisi.",
  "/": "Operator pembagian (÷) — menghitung rasio, margin, atau nilai per periode.",
  "^": "Operator pangkat (^) — dipakai untuk pertumbuhan majemuk atau eksponen.",
};

function formatExpectedValueForDisplay(
  val: CellValue | undefined,
  format?: string
): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  if (typeof val === "string") return `"${val}"`;
  if (!Number.isFinite(val)) return String(val);
  if (format === "currency_idr") {
    const sign = val < 0 ? "-" : "";
    return `${sign}Rp ${Math.round(Math.abs(val)).toLocaleString("id-ID")}`;
  }
  if (format === "percent") {
    return `${(val * 100).toFixed(1).replace(/\.0$/, "")}%`;
  }
  if (Number.isInteger(val)) return val.toLocaleString("id-ID");
  return Number(val.toFixed(2)).toLocaleString("id-ID");
}

/**
 * Looks up human-readable row/column context and current display value for a single cell reference
 * (e.g. `B2` -> `Omzet Tunai = Rp 620.000`, `F2` -> `Tarif PPN = 12%`).
 */
function lookupCellContextLabel(
  ref: string,
  defaultSheet: string,
  evaluated?: EvaluatedWorkbook
): string | null {
  if (!evaluated) return null;
  const isCrossSheet = ref.includes("!");
  const rawAddrPart = isCrossSheet ? ref.split("!")[1] ?? "" : ref;
  if (rawAddrPart.includes(":") || rawAddrPart.endsWith("#")) return null;
  const cleanAddr = rawAddrPart.replace(/\$/g, "").toUpperCase();
  const sheetName = isCrossSheet
    ? ref.split("!")[0].replace(/^'|'$/g, "")
    : defaultSheet;
  const evSheet = evaluated.sheets[sheetName];
  if (!evSheet) return null;
  const cell = evSheet.cells[cleanAddr];
  if (!cell || !cell.displayValue) return null;

  const parsed = parseCellAddress(cleanAddr);
  let label = "";
  if (parsed) {
    // Prefer immediate left label cell (for parameter blocks like E2="Tarif PPN", F2=12%)
    // or header in row 1 (col header) + row label in col A
    const leftCell =
      parsed.col > 0 ? evSheet.cells[formatCellAddress(parsed.col - 1, parsed.row)] : undefined;
    const colHeader =
      parsed.row > 0 ? evSheet.cells[formatCellAddress(parsed.col, 0)] : undefined;
    const rowLabel =
      parsed.col > 0 ? evSheet.cells[formatCellAddress(0, parsed.row)] : undefined;

    if (leftCell && typeof leftCell.value === "string" && leftCell.value.trim().length > 0 && !leftCell.header && parsed.col >= 2) {
      label = leftCell.value.trim();
    } else if (colHeader && typeof colHeader.value === "string" && colHeader.value.trim().length > 0) {
      label = colHeader.value.trim();
    } else if (rowLabel && typeof rowLabel.value === "string" && rowLabel.value.trim().length > 0) {
      label = rowLabel.value.trim();
    }
  }

  return label ? `${label}: ${cell.displayValue}` : cell.displayValue;
}

function describeReferenceToken(
  ref: string,
  sheetName: string,
  evaluated?: EvaluatedWorkbook
): string {
  const isCrossSheet = ref.includes("!");
  const cleanRef = isCrossSheet ? ref.split("!")[1] ?? ref : ref;
  const srcSheet = isCrossSheet ? ref.split("!")[0].replace(/^'|'$/g, "") : sheetName;
  const isRange = cleanRef.includes(":");
  const hasSpill = cleanRef.endsWith("#");
  const dollarCount = (cleanRef.match(/\$/g) ?? []).length;
  const liveCtx = lookupCellContextLabel(ref, sheetName, evaluated);
  const ctxSuffix = liveCtx ? ` [${liveCtx}]` : "";

  if (hasSpill) {
    return `Operator spill (${cleanRef}) — otomatis mengikuti seluruh panjang hasil Dynamic Array dari sel asal tanpa batas baris kaku.`;
  }

  if (isRange) {
    const parts = cleanRef.split(":");
    const leftLocked = (parts[0] ?? "").includes("$");
    const rightLocked = (parts[1] ?? "").includes("$");
    if (leftLocked && !rightLocked) {
      return `Expanding range (${ref}) — ujung awal terkunci ($) sementara ujung akhir relatif sehingga rentang otomatis memanjang saat autofill (teknik running total/Pareto).`;
    }
    if (leftLocked && rightLocked) {
      return isCrossSheet
        ? `Rentang tabel absolut lintas sheet '${srcSheet}' (${ref}) — dikunci tanda $ agar tidak bergeser saat rumus disalin ke baris lain.`
        : `Rentang data absolut terkunci F4 (${ref}) — dikunci dengan $ supaya batas tabel tetap utuh saat di-autofill.`;
    }
    return isCrossSheet
      ? `Rentang data di sheet '${srcSheet}' (${ref}) yang menjadi input perhitungan.`
      : `Rentang data (${ref}) dari sel awal hingga sel akhir yang diproses sekaligus oleh fungsi.`;
  }

  if (dollarCount >= 2) {
    return `Referensi sel absolut penuh (${ref})${ctxSuffix} — kolom & baris dikunci dengan F4 ($) sehingga selalu merujuk ke sel parameter/asumsi yang sama saat disalin.`;
  }
  if (dollarCount === 1) {
    const colLocked = cleanRef.startsWith("$");
    return colLocked
      ? `Referensi campuran kolom-terkunci (${ref})${ctxSuffix} — huruf kolom ditahan ($) saat disalin ke kanan, namun nomor baris tetap fleksibel turun ke bawah.`
      : `Referensi campuran baris-terkunci (${ref})${ctxSuffix} — nomor baris ditahan ($) saat disalin ke bawah, namun huruf kolom fleksibel bergeser ke kanan.`;
  }

  return isCrossSheet
    ? `Referensi sel relatif pada sheet '${srcSheet}' (${ref})${ctxSuffix}.`
    : `Referensi sel relatif (${ref})${ctxSuffix} — membaca nilai dinamis di sel ini dan otomatis ikut bergeser jika rumus di-autofill.`;
}

/**
 * Splits a top-level argument list inside `FN(...)` respecting nested parentheses and strings.
 */
function splitTopLevelArgs(inner: string, sep: ArgSeparator): string[] {
  const args: string[] = [];
  let cur = "";
  let depth = 0;
  let inStr = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (inStr) {
      cur += ch;
      if (ch === '"') {
        if (inner[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inStr = false;
        }
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
      cur += ch;
      continue;
    }
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);

    if (ch === sep && depth === 0) {
      args.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim().length > 0) args.push(cur.trim());
  return args;
}

/**
 * Produces accurate, branch-specific token & argument breakdown for ANY cell formula
 * directly from the ACTUAL cell formula + live sheet values (never leaking stale parent-branch refs!).
 */
export function decomposeFormulaTokens(
  canonicalFormula: string,
  sep: ArgSeparator,
  sheetName: string,
  _mission: MissionDefinition,
  evaluated?: EvaluatedWorkbook
): FormulaTokenExplanation[] {
  const localized = canonicalToLocalized(canonicalFormula, sep);
  const out: FormulaTokenExplanation[] = [];

  out.push({
    token: "=",
    roleId:
      "Tanda wajib di awal agar Excel mengaktifkan mesin kalkulator rumus (bukan menyimpan teks biasa).",
  });

  const ast = inspectFormulaAst(canonicalFormula);
  const topCallMatch = /^=-?([A-Za-z][A-Za-z0-9_.]*)\(([\s\S]*)\)$/.exec(localized.trim());

  // 1. Explain each distinct Excel function used in THIS cell (up to 4 including nested functions)
  for (const fnName of ast.functions.slice(0, 4)) {
    const pb = PLAYBOOK_BY_NAME.get(fnName.toUpperCase());
    if (pb) {
      out.push({
        token: `${pb.name}(...)`,
        roleId: pb.summaryId,
        example: canonicalToLocalized(pb.syntaxCanonical, sep),
      });
    }
  }

  // 2. Always parse THIS cell's ACTUAL arguments (never copy parent-branch hardcoded cell examples!)
  if (topCallMatch) {
    const fnName = topCallMatch[1].toUpperCase();
    const rawArgs = splitTopLevelArgs(topCallMatch[2], sep);
    const pb = PLAYBOOK_BY_NAME.get(fnName);
    const sigInner = pb?.syntaxCanonical ? /\(([\s\S]*)\)/.exec(pb.syntaxCanonical)?.[1] : undefined;
    const sigArgs = sigInner ? splitTopLevelArgs(sigInner, ",") : [];

    if (localized.trim().startsWith("=-")) {
      out.push({
        token: "-",
        roleId:
          "Tanda minus di depan fungsi finansial mengubah arus kas keluar (negatif di Excel) menjadi angka cicilan positif yang mudah dibaca.",
      });
    }

    rawArgs.slice(0, 5).forEach((argVal, idx) => {
      const isQuoted = argVal.startsWith('"') && argVal.endsWith('"');
      const isCellOrRange =
        /^(?:'[^']+'!|[A-Za-z_][A-Za-z0-9_]*!)?\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?#?$/.test(
          argVal
        );
      const paramName = sigArgs[idx]?.replace(/^\[|\]$/g, "");
      const paramPrefix = paramName ? `Argumen '${paramName}': ` : `Argumen ke-${idx + 1} ${fnName}: `;

      let roleId: string;
      if (isCellOrRange) {
        roleId = `${paramPrefix}${describeReferenceToken(argVal, sheetName, evaluated)}`;
      } else if (isQuoted) {
        roleId = `${paramPrefix}Teks literal ${argVal} — wajib dibungkus tanda kutip ganda (") di dalam rumus Excel.`;
      } else if (argVal.toUpperCase() === "TRUE") {
        roleId = `${paramPrefix}Cabang default TRUE pada ${fnName} — menangkap seluruh sisa kasus yang tidak cocok syarat sebelumnya.`;
      } else if (fnName === "LET") {
        roleId =
          idx === rawArgs.length - 1
            ? `Ekspresi perhitungan akhir LET memakai seluruh variabel lokal yang baru didefinisikan.`
            : idx % 2 === 0
              ? `Nama variabel lokal '${argVal}' untuk menyimpan hasil antara agar rumus bersih & dihitung sekali saja.`
              : `Nilai/ekspresi untuk variabel lokal '${rawArgs[idx - 1] ?? ""}'.`;
      } else if (/^[A-Za-z][A-Za-z0-9_.]*\(/.test(argVal)) {
        const innerFn = /^([A-Za-z][A-Za-z0-9_.]*)\(/.exec(argVal)?.[1]?.toUpperCase();
        const innerPb = innerFn ? PLAYBOOK_BY_NAME.get(innerFn) : undefined;
        roleId = innerPb
          ? `${paramPrefix}Fungsi bersarang ${innerPb.name}(...) — dievaluasi lebih dulu lalu hasilnya dikirim ke ${fnName}.`
          : `${paramPrefix}Ekspresi bersarang yang dievaluasi lebih dulu sebelum masuk ke ${fnName}.`;
      } else if (/[<>=]/.test(argVal)) {
        const { refs } = extractFormulaReferences(`=${localizeToCanonical(argVal, sep)}`, sheetName);
        const firstCtx = refs[0] ? lookupCellContextLabel(refs[0].ref, sheetName, evaluated) : null;
        roleId = `${paramPrefix}Uji logika perbandingan (${argVal})${firstCtx ? ` [saat ini ${refs[0].ref} → ${firstCtx}]` : ""} yang menghasilkan TRUE atau FALSE.`;
      } else if (/[-+*/^]/.test(argVal)) {
        const { refs } = extractFormulaReferences(`=${localizeToCanonical(argVal, sep)}`, sheetName);
        const refNotes = refs
          .slice(0, 2)
          .map((r) => {
            const ctx = lookupCellContextLabel(r.ref, sheetName, evaluated);
            return ctx ? `${r.ref} (${ctx})` : r.ref;
          })
          .join(", ");
        roleId = `${paramPrefix}Ekspresi aritmatika (${argVal})${refNotes ? ` memakai ${refNotes}` : ""}.`;
      } else if (paramName) {
        roleId = `Parameter '${paramName}' pada fungsi ${fnName} bernilai ${argVal}.`;
      } else {
        roleId = `Argumen ke-${idx + 1} fungsi ${fnName}.`;
      }
      out.push({ token: argVal, roleId });
    });
  } else {
    // Pure arithmetic or hybrid expression (e.g., =B2+B3+B4-B5, =(B2-C2)*D2+E2, =$A2*(1-B$1)*(1+$G$1), =NPV(E1,B3:B5)+B2)
    const { refs } = extractFormulaReferences(canonicalFormula, sheetName);
    const seenRefs = new Set<string>();
    for (const r of refs.slice(0, 5)) {
      if (seenRefs.has(r.ref)) continue;
      seenRefs.add(r.ref);
      out.push({
        token: r.ref,
        roleId: describeReferenceToken(r.ref, sheetName, evaluated),
      });
    }

    if (canonicalFormula.includes("(") && canonicalFormula.includes(")") && ast.functions.length === 0) {
      out.push({
        token: "( ... )",
        roleId:
          "Tanda kurung PEMDAS — memaksa Excel menghitung operasi di dalam kurung lebih dulu sebelum perkalian/pembagian.",
      });
    }

    for (const [op, desc] of Object.entries(OPERATOR_ROLE_ID)) {
      if (canonicalFormula.slice(1).includes(op) && out.length < 8) {
        out.push({ token: op, roleId: desc });
      }
    }
  }

  // Deduplicate by token while preserving order
  const dedup: FormulaTokenExplanation[] = [];
  const seen = new Set<string>();
  for (const item of out) {
    const key = item.token.toUpperCase();
    if (!seen.has(key)) {
      seen.add(key);
      dedup.push(item);
    }
  }
  return dedup.slice(0, 8);
}

/**
 * Checks whether a single cell's current content satisfies the expected formula semantics
 * (evaluated output, required/forbidden AST checks, AND anchor invariance when it is the autofill origin).
 */
function isFormulaCellComplete(
  cellAddr: string,
  expectedCanonical: string,
  mission: MissionDefinition,
  workbook: WorkbookSnapshot,
  evaluated: EvaluatedWorkbook
): boolean {
  const sheetName = mission.gradingRules.sheet ?? mission.initialWorkbook.activeSheet;
  const rawSheet = workbook.sheets.find((s) => s.name === sheetName);
  const evalSheet = evaluated.sheets[sheetName];
  const raw = rawSheet?.cells[cellAddr]?.raw;
  const evalCell = evalSheet?.cells[cellAddr];

  if (typeof raw !== "string" || !raw.trim().startsWith("=")) return false;
  if (evalCell?.isError) return false;

  if (cellAddr in mission.gradingRules.expectedValues) {
    const match = valuesMatch(evalCell?.value ?? null, mission.gradingRules.expectedValues[cellAddr]);
    if (!match) return false;
  }

  const userAst = inspectFormulaAst(raw.trim());
  const expectedAst = inspectFormulaAst(expectedCanonical);

  // Must not use forbidden functions (e.g. Clinic #2 still has VLOOKUP before fix!)
  for (const forb of mission.gradingRules.astChecks.forbiddenFunctions ?? []) {
    if (userAst.functions.includes(forb.toUpperCase())) return false;
  }

  // Must not hardcode forbidden magic numeric literals
  for (const num of userAst.numericLiterals) {
    if (
      (mission.gradingRules.astChecks.forbiddenNumericLiterals ?? []).some(
        (f) => Math.abs(f - num) < 1e-9
      )
    ) {
      return false;
    }
  }

  // Every required function that appears in THIS cell's expected formula should be used
  const requiredSet = new Set(
    (mission.gradingRules.astChecks.requiredFunctions ?? []).map((f) => f.toUpperCase())
  );
  for (const expFn of expectedAst.functions) {
    if (requiredSet.has(expFn) && !userAst.functions.includes(expFn)) {
      return false;
    }
  }

  // If this cell is the origin of an anchor invariance check, verify shifting the user's formula
  // across BOTH row and column directions (for 1D & 2D autofill) yields the right values!
  const anchorRange = mission.gradingRules.astChecks.requireAnchorInvarianceOnRange;
  if (anchorRange) {
    const expanded = expandRange(anchorRange);
    if (expanded[0] === cellAddr && expanded.length >= 2) {
      const originP = parseCellAddress(cellAddr);
      if (originP) {
        const expectedHasDollar = expectedCanonical.includes("$");
        if (expectedHasDollar && !raw.includes("$")) {
          return false;
        }
        // Pick up to 2 probe neighbors: next row in same col, and next col in same row (for 2D matrices!)
        const probeAddrs: string[] = [];
        const downNeighbor = expanded.find((c) => {
          const cp = parseCellAddress(c);
          return cp && cp.col === originP.col && cp.row === originP.row + 1;
        });
        const rightNeighbor = expanded.find((c) => {
          const cp = parseCellAddress(c);
          return cp && cp.row === originP.row && cp.col === originP.col + 1;
        });
        if (downNeighbor) probeAddrs.push(downNeighbor);
        if (rightNeighbor) probeAddrs.push(rightNeighbor);
        if (probeAddrs.length === 0) probeAddrs.push(expanded[1]);

        const probeWb = cloneWorkbook(workbook);
        const probeSheet = probeWb.sheets.find((s) => s.name === sheetName);
        if (probeSheet) {
          for (const target of probeAddrs) {
            const tp = parseCellAddress(target);
            if (!tp) continue;
            const shifted = shiftFormulaReferences(
              raw.trim(),
              tp.row - originP.row,
              tp.col - originP.col
            );
            probeSheet.cells[target] = { ...(probeSheet.cells[target] ?? {}), raw: shifted };
          }
          const probeEval = evaluateWorkbook(probeWb, ",");
          const probeEvalSheet = probeEval.sheets[sheetName];
          for (const target of probeAddrs) {
            if (!(target in mission.gradingRules.expectedValues)) continue;
            const actual = probeEvalSheet?.cells[target];
            if (!actual || actual.isError) return false;
            if (!valuesMatch(actual.value, mission.gradingRules.expectedValues[target])) {
              return false;
            }
          }
        }
      }
    }
  }

  return true;
}

interface GroupedFormulaAction {
  originCell: string;
  originFormula: string;
  autofillCells: string[];
  autofillRange?: string;
}

function normalizeFormulaKey(formula: string): string {
  return formula.trim().replace(/\s+/g, "").toUpperCase();
}

/**
 * Checks whether adding `candidateAddr` to group `g` forms a 100% contiguous rectangular block
 * inside `expectedMap` where EVERY cell `(r, c)` in the bounding box exists in `expectedMap`
 * and equals `shiftFormulaReferences(g.originFormula, r - origin.row, c - origin.col)`.
 *
 * This prevents autofill ranges from ever spanning across non-formula input rows
 * (such as Row 5 OpEx in Tier 5 Capstone Laba Rugi between Gross Profit B4:D4 and Net Income B6:D6!).
 */
function canExtendAutofillGroupContiguously(
  g: GroupedFormulaAction,
  candidateAddr: string,
  expectedMap: Record<string, string>
): { ok: true; range: string } | { ok: false } {
  const originP = parseCellAddress(g.originCell);
  const candP = parseCellAddress(candidateAddr);
  if (!originP || !candP) return { ok: false };

  let minR = Math.min(originP.row, candP.row);
  let maxR = Math.max(originP.row, candP.row);
  let minC = Math.min(originP.col, candP.col);
  let maxC = Math.max(originP.col, candP.col);

  for (const c of g.autofillCells) {
    const cp = parseCellAddress(c);
    if (!cp) return { ok: false };
    minR = Math.min(minR, cp.row);
    maxR = Math.max(maxR, cp.row);
    minC = Math.min(minC, cp.col);
    maxC = Math.max(maxC, cp.col);
  }

  // Every single cell in the bounding rectangle must be an expected formula matching the exact shift
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const addr = formatCellAddress(c, r);
      const expected = expectedMap[addr];
      if (!expected) return { ok: false };
      const shifted = shiftFormulaReferences(
        g.originFormula,
        r - originP.row,
        c - originP.col
      );
      if (normalizeFormulaKey(shifted) !== normalizeFormulaKey(expected)) {
        return { ok: false };
      }
    }
  }

  return {
    ok: true,
    range: `${formatCellAddress(minC, minR)}:${formatCellAddress(maxC, maxR)}`,
  };
}

/**
 * Groups consecutive formula entries into (origin typing step + optional contiguous rectangular autofill step)
 * whenever later cells form a contiguous shift of an earlier origin cell without crossing input cells.
 */
function groupExpectedFormulas(
  expectedMap: Record<string, string>,
  rawSheet?: WorkbookSnapshot["sheets"][number]
): GroupedFormulaAction[] {
  const entries = Object.entries(expectedMap);
  const groups: GroupedFormulaAction[] = [];

  for (const [addr, formula] of entries) {
    let matchedGroup: GroupedFormulaAction | null = null;
    let matchedRange: string | undefined;

    for (const g of groups) {
      const check = canExtendAutofillGroupContiguously(g, addr, expectedMap);
      if (check.ok) {
        matchedGroup = g;
        matchedRange = check.range;
        break;
      }
    }

    if (matchedGroup) {
      matchedGroup.autofillCells.push(addr);
      matchedGroup.autofillRange = matchedRange;
    } else {
      // Skip cells already pre-written identically in initialWorkbook (e.g. Clinic #3 D5 =AVERAGE, Clinic #4 C2 =UNIQUE)
      const initialRaw = rawSheet?.cells[addr]?.raw;
      const alreadyPreWrittenIdentically =
        typeof initialRaw === "string" &&
        normalizeFormulaKey(initialRaw) === normalizeFormulaKey(formula);

      if (!alreadyPreWrittenIdentically) {
        groups.push({
          originCell: addr,
          originFormula: formula,
          autofillCells: [],
        });
      }
    }
  }

  return groups;
}

/**
 * Builds a live, branch-accurate worked example referencing the ACTUAL numbers & expected result
 * on THIS sheet so Branch 2, Branch 3, and Dynamic #4+ never show stale Branch 1 numbers.
 */
function buildLiveWorkedExample(
  cellAddr: string,
  canonicalFormula: string,
  sheetName: string,
  mission: MissionDefinition,
  evaluated: EvaluatedWorkbook
): string {
  const { refs } = extractFormulaReferences(canonicalFormula, sheetName);
  const inputSummaries: string[] = [];
  const seen = new Set<string>();

  for (const r of refs) {
    if (seen.has(r.ref)) continue;
    seen.add(r.ref);
    const live = lookupCellContextLabel(r.ref, sheetName, evaluated);
    if (live) {
      inputSummaries.push(`${r.ref} (${live})`);
    } else if (r.ref.includes(":") || r.ref.endsWith("#")) {
      inputSummaries.push(`rentang ${r.ref}`);
    }
    if (inputSummaries.length >= 4) break;
  }

  const expectedVal = mission.gradingRules.expectedValues[cellAddr];
  const targetFormat = evaluated.sheets[sheetName]?.cells[cellAddr]?.format;
  const formattedOut = formatExpectedValueForDisplay(expectedVal, targetFormat);

  if (inputSummaries.length > 0 && formattedOut) {
    return `Di sel ${cellAddr} kasus ini: membaca ${inputSummaries.join(", ")} → menghasilkan ${formattedOut}.`;
  }
  if (formattedOut) {
    return `Setelah rumus diketik di sel ${cellAddr}, hasil akurat yang diharapkan adalah ${formattedOut}.`;
  }
  return mission.deepLesson.mathSection.workedExampleId;
}

function getFormulaPedagogy(
  cellAddr: string,
  canonicalFormula: string,
  sheetName: string,
  mission: MissionDefinition,
  evaluated: EvaluatedWorkbook
): {
  whyOperationId: string;
  mathEquationDisplay: string;
  workedExampleId: string;
  executionStepsId: string[];
  pitfallWarningId: string;
  realWorldUseCaseId: string;
} {
  const ast = inspectFormulaAst(canonicalFormula);
  const primaryFn = ast.functions[0];
  const lessonPatternUpper = mission.deepLesson.excelMapping.formulaPatternCanonical.toUpperCase();
  const isVariantBranch = /__(?:b\d+|dyn_\d+)$/.test(mission.id);
  const liveWorked = buildLiveWorkedExample(cellAddr, canonicalFormula, sheetName, mission, evaluated);

  // If this cell uses a specific function different from the primary deepLesson pattern
  // (e.g. D3=AVERAGE / D4=MIN / D5=MAX / D6=COUNT, or D3=IRR in NPV/IRR, or F6=SUM),
  // enrich directly from Playbook Deep Theory so EVERY cell gets a tailored deep explanation!
  if (primaryFn && !lessonPatternUpper.includes(`${primaryFn}(`)) {
    const pb = PLAYBOOK_BY_NAME.get(primaryFn);
    if (pb) {
      const theory = getPlaybookDeepTheory(pb);
      return {
        whyOperationId: `${pb.name}: ${pb.summaryId} ${theory.whyUseThisId}`,
        mathEquationDisplay: theory.mathEquation,
        workedExampleId: liveWorked,
        executionStepsId: [
          `Excel mengenali fungsi ${pb.name}(...) di sel ${cellAddr} dan membaca seluruh argumen/rentang di dalamnya.`,
          theory.mathExplanationId,
          `Hasil langsung ditampilkan dinamis di sel ${cellAddr} dan otomatis terhitung ulang saat data sumber berubah.`,
        ],
        pitfallWarningId: theory.alternativeVsId,
        realWorldUseCaseId:
          mission.deepLesson.whyUseThis.realWorldUseCasesId[0] ?? pb.summaryId,
      };
    }
  }

  return {
    whyOperationId: `${mission.deepLesson.conceptOverviewId} ${mission.deepLesson.whyUseThis.reasonId}`,
    mathEquationDisplay: mission.deepLesson.mathSection.equationDisplay,
    workedExampleId: isVariantBranch ? liveWorked : liveWorked || mission.deepLesson.mathSection.workedExampleId,
    executionStepsId: mission.deepLesson.excelMapping.stepByStepExecutionId,
    pitfallWarningId: mission.deepLesson.whyUseThis.commonPitfallId,
    realWorldUseCaseId:
      mission.deepLesson.whyUseThis.realWorldUseCasesId[0] ??
      mission.deepLesson.whyUseThis.comparison.verdictId,
  };
}

/**
 * Generates a complete, interactive, cell-by-cell Tutorial Plan for ANY mission or branch (87+ cases).
 * Powers Bari's cell-anchored popup and the Shadow/Ghost Formula Layer in Mode Tutorial.
 */
export function buildTutorialPlan(
  mission: MissionDefinition,
  workbook: WorkbookSnapshot,
  evaluated: EvaluatedWorkbook,
  sep: ArgSeparator
): TutorialStepPlan[] {
  const sheetName = mission.gradingRules.sheet ?? mission.initialWorkbook.activeSheet;
  const rawSheet = workbook.sheets.find((s) => s.name === sheetName);
  const initialSheet = mission.initialWorkbook.sheets.find((s) => s.name === sheetName);
  const rawSteps: Array<Omit<TutorialStepPlan, "stepNumber" | "totalSteps">> = [];

  // 1. Handle #SPILL! blocker cells that need to be cleared first
  const spillBlockers = SPILL_BLOCKER_CELLS_BY_MISSION_ID[mission.id] ?? [];
  for (const blockerAddr of spillBlockers) {
    const parsed = parseCellAddress(blockerAddr);
    const colLabel = parsed ? colIndexToLabel(parsed.col) : blockerAddr.replace(/\d+$/, "");
    const rowNumber = parsed ? parsed.row + 1 : 1;
    const curRaw = rawSheet?.cells[blockerAddr]?.raw;
    const isCleared = curRaw === null || curRaw === undefined || curRaw === "";

    rawSteps.push({
      id: `clear-${blockerAddr}`,
      kind: "clear_cell",
      sheetName,
      targetCell: blockerAddr,
      colLabel,
      rowNumber,
      expectedCanonical: "",
      expectedLocalized: "",
      actionHeadlineId: `Klik sel ${blockerAddr} (Sheet ${sheetName}, Kolom ${colLabel}, Baris ${rowNumber}) lalu tekan Delete/Backspace untuk mengosongkannya!`,
      whyOperationId: `${mission.deepLesson.conceptOverviewId} Excel melindungi data di sel ${blockerAddr} agar tidak tertimpa secara diam-diam oleh hasil Dynamic Array sehingga memunculkan #SPILL!.`,
      mathEquationDisplay: mission.deepLesson.mathSection.equationDisplay,
      workedExampleId: `Kosongkan penghalang di ${blockerAddr} agar Dynamic Array bisa menumpahkan seluruh daftar hasil tanpa benturan.`,
      tokenExplanations: [
        {
          token: `${blockerAddr} (Penghalang)`,
          roleId:
            "Sel ini berada tepat di jalur tumpahan (spill area) rumus Dynamic Array sehingga harus dikosongkan.",
        },
        {
          token: "Tombol Delete / Backspace",
          roleId: "Menghapus isi sel penghalang tanpa merusak rumus Dynamic Array di sel asal.",
        },
      ],
      executionStepsId: mission.deepLesson.excelMapping.stepByStepExecutionId,
      pitfallWarningId: mission.deepLesson.whyUseThis.commonPitfallId,
      realWorldUseCaseId:
        mission.deepLesson.whyUseThis.realWorldUseCasesId[0] ??
        "Membersihkan laporan Excel 365 yang tiba-tiba muncul #SPILL!.",
      isCompleted: isCleared,
    });
  }

  // 2. Group formula cells into (type_formula + optional contiguous autofill) steps
  const groups = groupExpectedFormulas(mission.gradingRules.expectedFormulasCanonical, initialSheet);

  for (const group of groups) {
    const parsed = parseCellAddress(group.originCell);
    const colLabel = parsed ? colIndexToLabel(parsed.col) : group.originCell.replace(/\d+$/, "");
    const rowNumber = parsed ? parsed.row + 1 : 1;
    const localizedFormula = canonicalToLocalized(group.originFormula, sep);
    const pedagogy = getFormulaPedagogy(
      group.originCell,
      group.originFormula,
      sheetName,
      mission,
      evaluated
    );
    const tokenExplanations = decomposeFormulaTokens(
      group.originFormula,
      sep,
      sheetName,
      mission,
      evaluated
    );

    const originDone = isFormulaCellComplete(
      group.originCell,
      group.originFormula,
      mission,
      workbook,
      evaluated
    );

    const initialOriginRaw = initialSheet?.cells[group.originCell]?.raw;
    const isReplacingBroken =
      typeof initialOriginRaw === "string" && initialOriginRaw.trim().startsWith("=");

    rawSteps.push({
      id: `type-${group.originCell}`,
      kind: "type_formula",
      sheetName,
      targetCell: group.originCell,
      colLabel,
      rowNumber,
      expectedCanonical: group.originFormula,
      expectedLocalized: localizedFormula,
      actionHeadlineId: isReplacingBroken
        ? `Perbaiki rumus di sel ${group.originCell} (Kolom ${colLabel}, Baris ${rowNumber}) di sheet ${sheetName} — ganti dengan bayangan rumus:`
        : `Klik sel ${group.originCell} (Kolom ${colLabel}, Baris ${rowNumber}) di sheet ${sheetName}, lalu ketik rumus mengikuti bayangan:`,
      whyOperationId: pedagogy.whyOperationId,
      mathEquationDisplay: pedagogy.mathEquationDisplay,
      workedExampleId: pedagogy.workedExampleId,
      tokenExplanations,
      executionStepsId: pedagogy.executionStepsId,
      pitfallWarningId: pedagogy.pitfallWarningId,
      realWorldUseCaseId: pedagogy.realWorldUseCaseId,
      isCompleted: originDone,
    });

    if (group.autofillCells.length > 0 && group.autofillRange) {
      const fullRange = group.autofillRange;
      const lastCell = fullRange.split(":")[1] ?? group.autofillCells[group.autofillCells.length - 1];
      const allAutofillDone =
        originDone &&
        group.autofillCells.every((c) => {
          const expF = mission.gradingRules.expectedFormulasCanonical[c] ?? group.originFormula;
          return isFormulaCellComplete(c, expF, mission, workbook, evaluated);
        });

      const usesDollar = group.originFormula.includes("$");
      rawSteps.push({
        id: `autofill-${group.originCell}-${lastCell}`,
        kind: "autofill",
        sheetName,
        targetCell: group.originCell,
        colLabel,
        rowNumber,
        autofillRange: fullRange,
        expectedCanonical: group.originFormula,
        expectedLocalized: localizedFormula,
        actionHeadlineId: `Salin (Autofill) rumus dari ${group.originCell} ke seluruh rentang ${fullRange}!`,
        whyOperationId: usesDollar
          ? `Anda tidak perlu mengetik rumus berulang kali! Karena referensi tetap sudah dikunci dengan tanda $ (F4), menarik Fill Handle (kotak kecil kanan bawah ${group.originCell}) ke ${lastCell} akan otomatis menggeser sel data sambil mempertahankan sel terkunci tetap diam.`
          : `Kekuatan utama Excel adalah referensi relatif: menarik Fill Handle dari ${group.originCell} hingga ${lastCell} (atau menekan Fill Down / Ctrl+D) otomatis menyesuaikan alamat sel untuk setiap sel dalam 1 detik!`,
        mathEquationDisplay: pedagogy.mathEquationDisplay,
        workedExampleId: `Dari 1 rumus di ${group.originCell}, Excel menyalin logika yang sama ke ${group.autofillCells.length} sel lainnya dalam blok ${fullRange}.`,
        tokenExplanations: [
          {
            token: "Fill Handle",
            roleId: `Seret kotak kecil di sudut kanan bawah sel ${group.originCell} hingga ${lastCell}, tekan Ctrl+D, atau klik tombol cepat di bawah ini.`,
          },
          {
            token: usesDollar ? "Kunci $ (F4)" : "Referensi Relatif",
            roleId: usesDollar
              ? "Sel bertanda $ tetap diam di tempat, sedangkan sel tanpa $ ikut bergeser mengikuti posisi tujuan."
              : "Semua referensi bergeser otomatis mengikuti baris/kolom tujuan.",
          },
        ],
        executionStepsId: [
          `Pastikan sel ${group.originCell} sudah terisi rumus yang benar.`,
          `Seret Fill Handle dari ${group.originCell} ke ${lastCell} (atau tekan Ctrl+D / klik tombol Terapkan Autofill).`,
          `Cek hasilnya: seluruh sel di ${fullRange} otomatis terisi dan langsung dihitung Excel!`,
        ],
        pitfallWarningId: usesDollar
          ? "Jika lupa simbol $ sebelum autofill, sel baris/kolom berikutnya akan merujuk ke sel kosong sehingga menghasilkan 0 atau #VALUE!."
          : "Jangan mengetik hasil angka manual satu-satu; autofill menjaga rumus tetap dinamis jika data input berubah.",
        realWorldUseCaseId:
          "Menyalin rumus ke ratusan atau ribuan baris laporan bisnis dalam hitungan detik.",
        isCompleted: allAutofillDone,
      });
    }
  }

  const totalSteps = rawSteps.length;
  return rawSteps.map((s, idx) => ({
    ...s,
    stepNumber: idx + 1,
    totalSteps,
  }));
}

/**
 * Strips whitespace outside string literals for forgiving live shadow comparison
 * (so typing `=IF(A2>10; "Ya"; "Tidak")` matches `=IF(A2>10;"Ya";"Tidak")`).
 */
function normalizeForShadowCompare(
  input: string
): Array<{ ch: string; origIdx: number; inStr: boolean }> {
  const out: Array<{ ch: string; origIdx: number; inStr: boolean }> = [];
  let inStr = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inStr) {
      out.push({ ch, origIdx: i, inStr: true });
      if (ch === '"') {
        if (input[i + 1] === '"') {
          out.push({ ch: '"', origIdx: i + 1, inStr: true });
          i++;
        } else {
          inStr = false;
        }
      }
    } else {
      if (ch === '"') {
        inStr = true;
        out.push({ ch, origIdx: i, inStr: true });
      } else if (!/\s/.test(ch)) {
        out.push({ ch: ch.toUpperCase(), origIdx: i, inStr: false });
      }
    }
  }
  return out;
}

/**
 * Computes real-time Shadow/Ghost Formula overlay state for both the Grid cell and Formula Bar.
 * Case-insensitive for Excel functions/cell refs, whitespace-forgiving outside quotes.
 */
export function computeShadowOverlayState(
  draftValue: string,
  expectedLocalized: string
): ShadowOverlayState {
  if (!expectedLocalized) {
    return {
      status: "empty",
      expectedLocalized: "",
      matchedPrefix: "",
      remainingGhost: "",
      progressPct: 100,
      nextCharHint: "",
    };
  }

  if (!draftValue) {
    return {
      status: "empty",
      expectedLocalized,
      matchedPrefix: "",
      remainingGhost: expectedLocalized,
      progressPct: 0,
      nextCharHint: expectedLocalized[0] ?? "",
    };
  }

  const normDraft = normalizeForShadowCompare(draftValue);
  const normExpected = normalizeForShadowCompare(expectedLocalized);

  if (normDraft.length === 0) {
    return {
      status: "empty",
      expectedLocalized,
      matchedPrefix: "",
      remainingGhost: expectedLocalized,
      progressPct: 0,
      nextCharHint: expectedLocalized[0] ?? "",
    };
  }

  let matchedCount = 0;
  const minLen = Math.min(normDraft.length, normExpected.length);
  for (let i = 0; i < minLen; i++) {
    const d = normDraft[i];
    const e = normExpected[i];
    const same = d.inStr && e.inStr ? d.ch.toLowerCase() === e.ch.toLowerCase() : d.ch === e.ch;
    if (same) {
      matchedCount++;
    } else {
      break;
    }
  }

  const isPrefixMatch = matchedCount === normDraft.length && normDraft.length <= normExpected.length;
  const isComplete = isPrefixMatch && normDraft.length === normExpected.length;

  if (isComplete) {
    return {
      status: "complete",
      expectedLocalized,
      matchedPrefix: draftValue,
      remainingGhost: "",
      progressPct: 100,
      nextCharHint: "",
    };
  }

  if (isPrefixMatch) {
    const nextExpToken = normExpected[matchedCount];
    const remainingGhost = nextExpToken ? expectedLocalized.slice(nextExpToken.origIdx) : "";
    const progressPct = Math.min(
      99,
      Math.round((matchedCount / Math.max(1, normExpected.length)) * 100)
    );
    return {
      status: "matching",
      expectedLocalized,
      matchedPrefix: draftValue,
      remainingGhost,
      progressPct,
      nextCharHint: remainingGhost[0] ?? "",
    };
  }

  // Diverged: user typed a different character or alternative valid formula approach
  const nextExpToken = normExpected[matchedCount];
  return {
    status: "diverged",
    expectedLocalized,
    matchedPrefix: expectedLocalized.slice(
      0,
      nextExpToken ? nextExpToken.origIdx : expectedLocalized.length
    ),
    remainingGhost: nextExpToken ? expectedLocalized.slice(nextExpToken.origIdx) : "",
    progressPct: Math.round((matchedCount / Math.max(1, normExpected.length)) * 100),
    nextCharHint: nextExpToken ? expectedLocalized[nextExpToken.origIdx] ?? "" : "",
  };
}

const CELL_REF_TOKEN_RE =
  /(?:^|[^A-Za-z0-9_])\$?[A-Za-z]{1,3}\$?\d+(?:#|(?::\$?[A-Za-z]{1,3}\$?\d+))?(?![A-Za-z0-9_])/;

function containsCellRefToken(text: string): boolean {
  return CELL_REF_TOKEN_RE.test(text);
}

/**
 * Scans forward from an unbackticked `=` at `startIdx` consuming the full balanced formula
 * (including nested parentheses, quoted strings, and chained arithmetic operators) without
 * swallowing trailing sentence punctuation or leaving half-masked fragments like `])/5`.
 */
function scanBalancedFormulaFromEquals(text: string, startIdx: number): number {
  let j = startIdx + 1;
  let parenDepth = 0;
  let inStr = false;
  const opChars = "+-*/^&=<>,;";

  while (j < text.length) {
    const c = text[j];
    if (inStr) {
      if (c === '"') {
        if (text[j + 1] === '"') {
          j += 2;
          continue;
        }
        inStr = false;
      }
      j++;
      continue;
    }
    if (c === '"') {
      inStr = true;
      j++;
      continue;
    }
    if (c === "(") {
      parenDepth++;
      j++;
      continue;
    }
    if (c === ")") {
      if (parenDepth === 0) break;
      parenDepth--;
      j++;
      continue;
    }
    if (c === "\n") break;

    if (parenDepth === 0) {
      // Stop on sentence punctuation (., !, ?, :, ;) followed by space/end
      if (/[.!?;:]/.test(c) && (j + 1 >= text.length || /\s/.test(text[j + 1]))) {
        break;
      }
      if (c === "," && (j + 1 >= text.length || /\s/.test(text[j + 1]))) {
        break;
      }
      if (/\s/.test(c)) {
        let k = j;
        while (k < text.length && /\s/.test(text[k])) k++;
        const nextChar = text[k] ?? "";
        const prevChar = text[j - 1] ?? "";
        // Continue across spaces only when connecting a binary operator (e.g. `=(A - B) * (1 + C)` or `=Omzet / $B$20`)
        if (opChars.includes(nextChar) || (opChars.includes(prevChar) && /[A-Za-z0-9_$(-]/.test(nextChar))) {
          j++;
          continue;
        }
        break;
      }
    }
    j++;
  }

  // Trim trailing whitespace or dangling punctuation if we exited at top level
  while (j > startIdx + 1 && /[\s.,;:!?]/.test(text[j - 1])) {
    j--;
  }
  return j;
}

function maskPlainTextSegment(segment: string): string {
  let out = "";
  let i = 0;

  while (i < segment.length) {
    const ch = segment[i];
    const prev = i > 0 ? segment[i - 1] : "";

    // 1. Unbackticked formula starting with '=' (e.g. `=SUM(B2:B6)/5`, `=(Subtotal - Diskon) * (1 + PPN)`)
    const startsEqualsFormula =
      ch === "=" &&
      (i === 0 || /[\s(:'"]/.test(prev)) &&
      i + 1 < segment.length &&
      /[-$A-Za-z(]/.test(segment[i + 1]);

    if (startsEqualsFormula) {
      const end = scanBalancedFormulaFromEquals(segment, i);
      const expr = segment.slice(i + 1, end).trim();
      if (expr.length > 0 && !/^-?[0-9.,]+$/.test(expr)) {
        out += "[tulis rumus mandiri]";
        i = end;
        continue;
      }
    }

    // 2. Unbackticked Excel function call containing real cell/range arguments (e.g. `SORT(UNIQUE(A2:A9))`, `COUNTA(C2#)`, `NPV(E1, B2:B5)`)
    const fnMatch = /^(-?[A-Z][A-Z0-9_.]{1,20})\(/.exec(segment.slice(i));
    if (fnMatch && (i === 0 || /[\s('":]/.test(prev))) {
      let j = i + fnMatch[0].length;
      let depth = 1;
      let inStr = false;
      while (j < segment.length && depth > 0) {
        const c = segment[j];
        if (inStr) {
          if (c === '"') {
            if (segment[j + 1] === '"') {
              j += 2;
              continue;
            }
            inStr = false;
          }
        } else if (c === '"') {
          inStr = true;
        } else if (c === "(") {
          depth++;
        } else if (c === ")") {
          depth--;
        }
        j++;
      }
      if (depth === 0) {
        const innerArgs = segment.slice(i + fnMatch[0].length, j - 1);
        if (containsCellRefToken(innerArgs)) {
          out += "[tulis rumus mandiri]";
          i = j;
          continue;
        }
      }
    }

    out += ch;
    i++;
  }

  return out;
}

function maskBacktickedCodeSpan(fullSpan: string): string {
  const inner = fullSpan.slice(1, -1);
  const trimmed = inner.trim();
  if (!trimmed) return fullSpan;

  // 1. Backticked Excel formula starting with '=' (keep simple numeric threshold like `=0`)
  if (/^=\s*/.test(trimmed)) {
    const expr = trimmed.replace(/^=\s*/, "").trim();
    if (/^-?[0-9.,]+$/.test(expr)) return fullSpan;
    return "**[tulis rumus mandiri]**";
  }

  // 2. Backticked assignment with formula RHS like `B6:D6 = B4-B5` or `sub = B2*C2`
  //    (preserve numeric parameter assignments like `B2 = -100.000.000` or `B4 = 0`)
  const assignMatch = /^([A-Za-z0-9_:$]+)\s*=\s*(.+)$/.exec(trimmed);
  if (assignMatch) {
    const [, lhs, rhs] = assignMatch;
    const hasFormulaRhs =
      (containsCellRefToken(rhs) && /[+\-*/^]/.test(rhs)) ||
      /[A-Za-z][A-Za-z0-9_.]*\s*\(/.test(rhs);
    if (hasFormulaRhs) {
      return `\`${lhs}\` **[tulis rumus mandiri]**`;
    }
    return fullSpan;
  }

  // 3. Backticked Excel function call WITHOUT leading '=' that contains real cell/range refs
  //    (e.g. `-PMT($F$2/12, C2*12, B2)`, `UNIQUE(A2:A7)`, `SUM($C$2:C2)`, `EOMONTH(A2,B2)`, `TEXTSPLIT(A2,"/")`, `TRIM(A2)`)
  if (/^-?[A-Za-z][A-Za-z0-9_.]*\([\s\S]+\)$/.test(trimmed) && containsCellRefToken(trimmed)) {
    return "**[tulis rumus mandiri]**";
  }

  // 4. Backticked cell arithmetic expression WITHOUT leading '=' (e.g. `B2*D2`, `B2*C2`, `C2-B2`, `sub*(1-d)*(1+$F$1)`)
  if (
    containsCellRefToken(trimmed) &&
    /[+\-*/^]/.test(trimmed) &&
    !/^[<>]=?\s*-?[0-9.,]+$/.test(trimmed)
  ) {
    return "**[tulis rumus mandiri]**";
  }

  return fullSpan;
}

/**
 * Masks exact Excel answer formulas in `businessContextMd`, `step.titleId`, `step.instructionMd`,
 * and shielded `DeepConceptPanel` prose when Mode Challenge or Mock Exam is active — while preserving
 * conceptual business rules & numeric thresholds (such as `>= 90`, `B2 = -100.000.000`, `=0`, `B4 = 0`).
 *
 * Splits on backticked code spans first so closing/opening ticks of adjacent code spans can never collide.
 */
export function maskFormulaSpoilersForChallenge(rawText: string): string {
  if (!rawText) return rawText;
  const parts = rawText.split(/(`[^`]*`)/g);
  return parts
    .map((part, idx) =>
      idx % 2 === 1 && part.startsWith("`") && part.endsWith("`")
        ? maskBacktickedCodeSpan(part)
        : maskPlainTextSegment(part)
    )
    .join("");
}

/**
 * Helper to look up a cell's expected localized shadow formula (if any) for Tutorial Mode.
 */
export function getExpectedLocalizedForCell(
  mission: MissionDefinition,
  sheetName: string,
  cellAddr: string,
  sep: ArgSeparator
): string | null {
  const targetSheet = mission.gradingRules.sheet ?? mission.initialWorkbook.activeSheet;
  if (sheetName !== targetSheet) return null;
  const canonical = mission.gradingRules.expectedFormulasCanonical[cellAddr];
  if (!canonical) return null;
  return canonicalToLocalized(canonical, sep);
}

/**
 * Quick check whether a draft formula string canonically equals the expected cell formula
 * (used for instant celebration chime / indicator in Tutorial Mode).
 */
export function doesDraftMatchExpected(
  draftValue: string,
  expectedCanonical: string,
  sep: ArgSeparator
): boolean {
  if (!draftValue.trim().startsWith("=") || !expectedCanonical.trim().startsWith("=")) {
    return false;
  }
  const userCanon = localizeToCanonical(draftValue.trim(), sep);
  const state = computeShadowOverlayState(userCanon, expectedCanonical.trim());
  return state.status === "complete";
}
