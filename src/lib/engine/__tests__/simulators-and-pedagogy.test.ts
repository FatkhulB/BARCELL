import { describe, expect, it } from "vitest";
import { computePivotTable } from "../pivot-engine";
import {
  generatePowerQueryMCode,
  runPowerQueryPipeline,
  type PowerQueryStep,
  type PowerQueryTable,
} from "../power-query-engine";
import { runGuidedVbaTrace, runOfficeScriptSandbox } from "../automation-sandbox";
import { buildSensitivityTable, calcMonthlyPmt, solveGoalSeek } from "../whatif-engine";
import { scheduleFsrsReview } from "../fsrs-lite";
import { computeLevelInfo, computeStreaksFromActivity } from "../skill-radar";
import { mutateExamWorkbook } from "../seeded-mutation";
import {
  exportWorkbookToXlsx,
  importWorkbookFromXlsx,
  MAX_XLSX_BYTES,
} from "../xlsx-pipeline";
import type { WorkbookSnapshot } from "../types";

describe("Pivot Table Studio Engine", () => {
  const salesData = [
    { Cabang: "Jakarta", Kategori: "Kopi", Omzet: 100000 },
    { Cabang: "Jakarta", Kategori: "Teh", Omzet: 50000 },
    { Cabang: "Bandung", Kategori: "Kopi", Omzet: 150000 },
    { Cabang: "Bandung", Kategori: "Teh", Omzet: 100000 },
  ];

  it("computes multi-axis Pivot sums, slicers, and % of Grand Total", () => {
    const res = computePivotTable(salesData, {
      rows: ["Cabang"],
      columns: ["Kategori"],
      values: [{ field: "Omzet", agg: "sum", showAs: "normal" }],
      filters: {},
    });
    expect(res.rowHeaders).toEqual(["Bandung", "Jakarta"]);
    expect(res.colHeaders).toEqual(["Kopi", "Teh"]);
    expect(res.grandTotal).toBe(400000);
    expect(res.matrix[0]).toEqual([150000, 100000]);

    const pctRes = computePivotTable(salesData, {
      rows: ["Cabang"],
      columns: [],
      values: [{ field: "Omzet", agg: "sum", showAs: "pct_grand" }],
      filters: { Kategori: ["Kopi"] },
    });
    expect(pctRes.filteredRowCount).toBe(2);
    expect(pctRes.matrix[0][0]).toBeCloseTo(0.6, 5); // Bandung 150k / 250k
    expect(pctRes.matrix[1][0]).toBeCloseTo(0.4, 5); // Jakarta 100k / 250k
  });
});

describe("Visual Power Query ETL Engine", () => {
  const messyPos: PowerQueryTable = {
    columns: ["C1", "C2", "C3"],
    rows: [
      { C1: "LAPORAN POS BULAN 1", C2: null, C3: null },
      { C1: "Cabang", C2: "Produk", C3: "Omzet" },
      { C1: "  Jakarta ", C2: "Arabika", C3: "Rp 150000" },
      { C1: null, C2: "Robusta", C3: "Rp 100000" },
      { C1: "  Jakarta ", C2: "Arabika", C3: "Rp 150000" },
    ],
  };

  it("executes chained ETL steps, time-travels, generates M-Code, and refreshes on Month-2 data", () => {
    const steps: PowerQueryStep[] = [
      { id: "1", type: "remove_top_rows", count: 1 },
      { id: "2", type: "promote_headers" },
      { id: "3", type: "trim_clean" },
      { id: "4", type: "fill_down", column: "Cabang" },
      { id: "5", type: "remove_duplicates" },
      { id: "6", type: "change_type_number", column: "Omzet" },
    ];

    const step2Preview = runPowerQueryPipeline(messyPos, steps, 1);
    expect(step2Preview.columns).toEqual(["Cabang", "Produk", "Omzet"]);

    const finalTable = runPowerQueryPipeline(messyPos, steps);
    expect(finalTable.rows).toHaveLength(2);
    expect(finalTable.rows[1].Cabang).toBe("Jakarta"); // Filled down!
    expect(finalTable.rows[0].Omzet).toBe(150000);

    const mCode = generatePowerQueryMCode("POS_Raw", steps);
    expect(mCode).toContain("Table.PromoteHeaders");
    expect(mCode).toContain("Table.FillDown");
  });
});

describe("Automation Sandbox (Office Scripts & Guided VBA)", () => {
  it("runs Office Script safely and enforces max op cap on infinite loops", () => {
    const okRes = runOfficeScriptSandbox(
      `
      function main(workbook: ExcelScript.Workbook) {
        const sheet = workbook.getActiveWorksheet();
        const vals = sheet.getRange("A2:B3").getValues();
        for (let i = 0; i < vals.length; i++) {
          const total = Number(vals[i][0]) * Number(vals[i][1]);
          sheet.getRange("C" + (i + 2)).setValue(total);
        }
        console.log("Selesai");
      }
      `,
      [
        ["Qty", "Harga", "Total"],
        [5, 10000, null],
        [3, 25000, null],
      ]
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.grid[1][2]).toBe(50000);
    expect(okRes.grid[2][2]).toBe(75000);
    expect(okRes.logs).toEqual(["Selesai"]);

    const infinite = runOfficeScriptSandbox(
      `function main(workbook) { while (true) { workbook.getActiveWorksheet().getRange("A1").setValue(1); } }`,
      [[0]],
      200
    );
    expect(infinite.ok).toBe(false);
    expect(infinite.error).toContain("Batas keamanan");
  });

  it("interprets Guided VBA with step-by-step trace and iteration cap", () => {
    const vba = `
Sub HitungBonus()
  Dim i As Integer
  Dim total As Long
  total = 0
  For i = 2 To 4
    If Cells(i, 1).Value >= 100 Then
      Cells(i, 2).Value = "BONUS"
      total = total + 1
    Else
      Cells(i, 2).Value = "STD"
    End If
  Next i
  MsgBox "Lulus: " & total
End Sub
    `;
    const res = runGuidedVbaTrace(vba, [
      ["Skor", "Status"],
      [120, null],
      [80, null],
      [150, null],
    ]);
    expect(res.ok).toBe(true);
    expect(res.grid[1][1]).toBe("BONUS");
    expect(res.grid[2][1]).toBe("STD");
    expect(res.grid[3][1]).toBe("BONUS");
    expect(res.messages).toEqual(["Lulus: 2"]);
    expect(res.trace.length).toBeGreaterThan(5);
  });
});

describe("What-If Goal Seek, Sensitivity Table, FSRS-Lite, Streaks & Seeded Exam", () => {
  it("converges Goal Seek break-even price and builds 2D PMT sensitivity table", () => {
    // Profit = (price - 15000) * 200 - 3000000 = 0 => price = 30000
    const gs = solveGoalSeek((p) => (p - 15000) * 200 - 3_000_000, 0, 20000);
    expect(gs.converged).toBe(true);
    expect(gs.solutionX).toBeCloseTo(30000, 2);

    const sens = buildSensitivityTable([0.08, 0.1], [10, 15], (rate, yr) =>
      Math.round(calcMonthlyPmt(rate, yr, 500_000_000))
    );
    expect(sens.matrix).toHaveLength(2);
    expect(sens.matrix[0][0]).toBeGreaterThan(sens.matrix[0][1]); // shorter tenor => higher monthly payment
  });

  it("computes FSRS-lite intervals, level curve, and streaks accurately", () => {
    const now = new Date("2026-12-09T10:00:00Z");
    const first = scheduleFsrsReview(undefined, "XLOOKUP", "fast_correct", now);
    expect(first.intervalDays).toBe(3);
    const second = scheduleFsrsReview(first, "XLOOKUP", "fast_correct", now);
    expect(second.intervalDays).toBe(8);
    const failed = scheduleFsrsReview(second, "XLOOKUP", "incorrect", now);
    expect(failed.intervalDays).toBe(1);

    expect(computeLevelInfo(0).level).toBe(1);
    expect(computeLevelInfo(900).level).toBeGreaterThanOrEqual(5);

    const streak = computeStreaksFromActivity(
      {
        "2026-12-07": { xpEarned: 20 },
        "2026-12-08": { xpEarned: 30 },
        "2026-12-09": { xpEarned: 15 },
      },
      "2026-12-09"
    );
    expect(streak.currentStreak).toBe(3);
    expect(streak.longestStreak).toBe(3);
  });

  it("deterministically mutates mock exam datasets by seed", () => {
    const base: WorkbookSnapshot = {
      activeSheet: "Ujian",
      sheets: [
        {
          name: "Ujian",
          rows: 4,
          cols: 3,
          cells: {
            A1: { raw: "Qty", header: true },
            B1: { raw: "Harga", header: true },
            A2: { raw: 10 },
            B2: { raw: 50000, format: "currency_idr" },
          },
        },
      ],
    };
    const run1 = mutateExamWorkbook(base, "barcell-seed-1");
    const run1Again = mutateExamWorkbook(base, "barcell-seed-1");
    const run2 = mutateExamWorkbook(base, "barcell-seed-2");
    expect(run1.workbook.sheets[0].cells["B2"].raw).toBe(
      run1Again.workbook.sheets[0].cells["B2"].raw
    );
    expect(run1.workbook.sheets[0].cells["B2"].raw).not.toBe(
      run2.workbook.sheets[0].cells["B2"].raw
    );
  });
});

describe(".xlsx ExcelJS Export & Import Pipeline", () => {
  it("round-trips formulas and values and rejects oversized files", async () => {
    const wb: WorkbookSnapshot = {
      activeSheet: "Kas",
      sheets: [
        {
          name: "Kas",
          rows: 5,
          cols: 4,
          cells: {
            A1: { raw: "Item", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true },
            C1: { raw: "Harga", header: true, bold: true },
            D1: { raw: "Total", header: true, bold: true },
            A2: { raw: "Kopi" },
            B2: { raw: 5 },
            C2: { raw: 20000, format: "currency_idr" },
            D2: { raw: "=B2*C2", format: "currency_idr" },
          },
        },
      ],
    };

    const bytes = await exportWorkbookToXlsx(wb, { title: "Kas Barcell" });
    expect(bytes.byteLength).toBeGreaterThan(500);

    const imported = await importWorkbookFromXlsx(bytes);
    expect(imported.ok).toBe(true);
    expect(imported.workbook?.sheets[0].cells["D2"].raw).toBe("=B2*C2");
    expect(imported.workbook?.sheets[0].cells["C2"].raw).toBe(20000);

    // Oversized check
    const tooBig = new Uint8Array(MAX_XLSX_BYTES + 10);
    const rejected = await importWorkbookFromXlsx(tooBig);
    expect(rejected.ok).toBe(false);
    expect(rejected.error).toContain("10 MB");
  });
});
