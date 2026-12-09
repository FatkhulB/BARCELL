import ExcelJS from "exceljs";
import { formatCellAddress, parseCellAddress } from "./cell-coords";
import type { CellFormat, CellSpec, SheetSnapshot, WorkbookSnapshot } from "./types";
import { evaluateWorkbook } from "./workbook-engine";

export const MAX_XLSX_BYTES = 10 * 1024 * 1024; // 10 MB (PRD.md §12)
export const MAX_XLSX_CELLS = 50_000;

/**
 * Exports a Barcell WorkbookSnapshot to a real .xlsx Uint8Array via ExcelJS,
 * preserving canonical formulas, cached values, number formats, headers, and a README sheet.
 */
export async function exportWorkbookToXlsx(
  snapshot: WorkbookSnapshot,
  meta: { title?: string; notes?: string } = {}
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Barcell — Personal Excel Bootcamp";
  wb.created = new Date();

  const evaluated = evaluateWorkbook(snapshot, ",");

  for (const sheet of snapshot.sheets) {
    const ws = wb.addWorksheet(sheet.name);
    const evalSheet = evaluated.sheets[sheet.name];

    for (const [addr, spec] of Object.entries(sheet.cells)) {
      const parsed = parseCellAddress(addr);
      if (!parsed) continue;
      const cell = ws.getCell(parsed.row + 1, parsed.col + 1);
      const evalCell = evalSheet?.cells[addr];

      if (typeof spec.raw === "string" && spec.raw.trim().startsWith("=")) {
        const resultVal = evalCell?.value;
        cell.value = {
          formula: spec.raw.trim().slice(1),
          result:
            typeof resultVal === "number" ||
            typeof resultVal === "string" ||
            typeof resultVal === "boolean"
              ? resultVal
              : undefined,
        };
      } else {
        cell.value = spec.raw ?? null;
      }

      if (spec.bold || spec.header) {
        cell.font = { bold: true };
      }
      if (spec.header) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF1F5F9" },
        };
      }

      if (spec.format === "currency_idr") {
        cell.numFmt = '"Rp "#,##0';
      } else if (spec.format === "percent") {
        cell.numFmt = "0.0%";
      } else if (spec.format === "number") {
        cell.numFmt = "#,##0.00";
      }
    }

    // Auto-size columns reasonably
    for (let c = 1; c <= sheet.cols; c++) {
      ws.getColumn(c).width = 16;
    }
  }

  // Append Barcell README metadata sheet
  const readme = wb.addWorksheet("Barcell_README");
  readme.getCell("A1").value = meta.title ?? "Barcell Workbook Export";
  readme.getCell("A1").font = { bold: true, size: 14 };
  readme.getCell("A3").value = "Diekspor dari Barcell — Personal Interactive Excel Bootcamp.";
  readme.getCell("A4").value =
    meta.notes ??
    "Rumus diekspor dalam bentuk kanonik Excel. Buka di Microsoft Excel desktop untuk mengecek kalkulasi penuh.";
  readme.getColumn(1).width = 64;

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

function inferFormat(numFmt: string | undefined): CellFormat | undefined {
  if (!numFmt) return undefined;
  if (/rp/i.test(numFmt)) return "currency_idr";
  if (numFmt.includes("%")) return "percent";
  if (numFmt.includes("#,##0")) return "number";
  return undefined;
}

/**
 * Imports a real .xlsx binary buffer into a Barcell WorkbookSnapshot with strict safety bounds:
 * <= 10 MB file size and <= 50,000 populated cells (PRD.md §12).
 */
export async function importWorkbookFromXlsx(
  bytes: Uint8Array | ArrayBuffer
): Promise<{
  ok: boolean;
  workbook?: WorkbookSnapshot;
  cellCount?: number;
  warnings?: string[];
  error?: string;
}> {
  const byteLength = bytes instanceof Uint8Array ? bytes.byteLength : bytes.byteLength;
  if (byteLength > MAX_XLSX_BYTES) {
    return {
      ok: false,
      error: `Ukuran file melampaui batas aman 10 MB (${(byteLength / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  try {
    const wb = new ExcelJS.Workbook();
    // Browser- and Node-safe ArrayBuffer conversion (avoids Node-only global Buffer in client bundles)
    const arrayBuf: ArrayBuffer =
      bytes instanceof Uint8Array
        ? (bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)
        : bytes;
    await wb.xlsx.load(arrayBuf);

    const sheets: SheetSnapshot[] = [];
    const warnings: string[] = [];
    let totalCells = 0;

    wb.eachSheet((ws) => {
      if (ws.name === "Barcell_README") return;
      const cells: Record<string, CellSpec> = {};
      let maxRow = 8;
      let maxCol = 6;

      ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
        row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
          totalCells++;
          if (totalCells > MAX_XLSX_CELLS) {
            throw new Error(`CELL_LIMIT_EXCEEDED`);
          }
          if (rowNumber > maxRow) maxRow = rowNumber;
          if (colNumber > maxCol) maxCol = colNumber;

          const addr = formatCellAddress(colNumber - 1, rowNumber - 1);
          const v = cell.value;
          let raw: CellSpec["raw"] = null;

          if (typeof cell.formula === "string" && cell.formula.length > 0) {
            raw = cell.formula.startsWith("=") ? cell.formula : `=${cell.formula}`;
          } else if (v && typeof v === "object" && "formula" in v && typeof v.formula === "string") {
            raw = v.formula.startsWith("=") ? v.formula : `=${v.formula}`;
          } else if (v && typeof v === "object" && "result" in v) {
            const r = (v as { result?: unknown }).result;
            raw =
              typeof r === "string" || typeof r === "number" || typeof r === "boolean"
                ? r
                : r != null
                  ? String(r)
                  : null;
          } else if (v instanceof Date) {
            raw = v.toISOString().slice(0, 10);
          } else if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
            raw = v;
          } else if (v && typeof v === "object" && "richText" in v) {
            raw = (v as { richText: Array<{ text: string }> }).richText
              .map((t) => t.text)
              .join("");
          }

          cells[addr] = {
            raw,
            format: inferFormat(cell.numFmt),
            bold: Boolean(cell.font?.bold),
            header: rowNumber === 1,
          };
        });
      });

      sheets.push({
        name: ws.name,
        rows: Math.min(200, maxRow + 3),
        cols: Math.min(26, maxCol + 2),
        cells,
      });
    });

    if (sheets.length === 0) {
      return { ok: false, error: "Workbook tidak memiliki sheet data yang valid." };
    }

    return {
      ok: true,
      workbook: { activeSheet: sheets[0].name, sheets },
      cellCount: totalCells,
      warnings,
    };
  } catch (err) {
    if (err instanceof Error && err.message === "CELL_LIMIT_EXCEEDED") {
      return {
        ok: false,
        error: `Workbook melebihi batas aman ${MAX_XLSX_CELLS.toLocaleString("id-ID")} sel berisi.`,
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal membaca file .xlsx",
    };
  }
}
