import { describe, expect, it } from "vitest";
import { buildXRaySteps, evaluateWorkbook, getCellDependents } from "../workbook-engine";
import type { WorkbookSnapshot } from "../types";

function makeSheet(
  cells: Record<string, string | number | boolean | null>,
  rows = 12,
  cols = 8
): WorkbookSnapshot {
  return {
    activeSheet: "Data",
    sheets: [
      {
        name: "Data",
        rows,
        cols,
        cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, { raw: v }])),
      },
    ],
  };
}

describe("Hybrid HyperFormula + Excel 365 AST Pack", () => {
  it("evaluates classic HyperFormula functions and cross-sheet XLOOKUP", () => {
    const wb: WorkbookSnapshot = {
      activeSheet: "Transaksi",
      sheets: [
        {
          name: "Transaksi",
          rows: 6,
          cols: 5,
          cells: {
            A1: { raw: "SKU" },
            B1: { raw: "Qty" },
            C1: { raw: "Harga" },
            D1: { raw: "Total" },
            A2: { raw: "SKU-02" },
            B2: { raw: 4 },
            C2: { raw: '=XLOOKUP(A2,Master!$A$2:$A$4,Master!$B$2:$B$4,"Tidak ada")' },
            D2: { raw: "=B2*C2" },
            A3: { raw: "SKU-99" },
            C3: { raw: '=XLOOKUP(A3,Master!$A$2:$A$4,Master!$B$2:$B$4,"Tidak ada")' },
            D3: { raw: "=SUM(D2:D2)" },
          },
        },
        {
          name: "Master",
          rows: 5,
          cols: 3,
          cells: {
            A1: { raw: "SKU" },
            B1: { raw: "Harga" },
            A2: { raw: "SKU-01" },
            B2: { raw: 15000 },
            A3: { raw: "SKU-02" },
            B3: { raw: 25000 },
            A4: { raw: "SKU-03" },
            B4: { raw: 40000 },
          },
        },
      ],
    };

    const res = evaluateWorkbook(wb);
    expect(res.sheets["Transaksi"].cells["C2"].value).toBe(25000);
    expect(res.sheets["Transaksi"].cells["D2"].value).toBe(100000);
    expect(res.sheets["Transaksi"].cells["C3"].value).toBe("Tidak ada");
    expect(res.sheets["Transaksi"].cells["D3"].value).toBe(100000);
  });

  it("evaluates FILTER + SORT + UNIQUE + spill (#) reference cleanly", () => {
    const wb = makeSheet({
      A1: "Kota",
      B1: "Omzet",
      A2: "Jakarta",
      B2: 120,
      A3: "Bandung",
      B3: 90,
      A4: "Jakarta",
      B4: 250,
      A5: "Surabaya",
      B5: 180,
      D2: '=SORT(FILTER(A2:B5,A2:A5="Jakarta"),2,-1)',
      F2: "=UNIQUE(A2:A5)",
      G2: "=COUNTA(F2#)",
    });

    const res = evaluateWorkbook(wb);
    const s = res.sheets["Data"];
    expect(s.cells["D2"].value).toBe("Jakarta");
    expect(s.cells["E2"].value).toBe(250);
    expect(s.cells["D3"].value).toBe("Jakarta");
    expect(s.cells["E3"].value).toBe(120);
    expect(s.cells["E3"].spilledFrom).toBe("D2");
    expect(s.cells["F2"].value).toBe("Jakarta");
    expect(s.cells["F3"].value).toBe("Bandung");
    expect(s.cells["F4"].value).toBe("Surabaya");
    expect(s.cells["G2"].value).toBe(3);
  });

  it("returns #SPILL! without overwriting existing cells when spill collides", () => {
    const wb = makeSheet({
      A1: "=SEQUENCE(4,1,10,10)",
      A3: "BLOCKER",
    });

    const res = evaluateWorkbook(wb);
    expect(res.sheets["Data"].cells["A1"].value).toBe("#SPILL!");
    expect(res.sheets["Data"].cells["A1"].isError).toBe(true);
    expect(res.sheets["Data"].cells["A3"].value).toBe("BLOCKER");
  });

  it("evaluates LET, LAMBDA, TEXTSPLIT, VSTACK, TAKE, DROP", () => {
    const wb = makeSheet({
      A1: 500000,
      B1: "=LET(x,A1,diskon,IF(x>=500000,0.1,0),x*(1-diskon))",
      B2: "=LAMBDA(a,b,a*b+10)(6,7)",
      B3: '=TEXTBEFORE("INV-2026-009","-")',
      B4: '=TEXTAFTER("INV-2026-009","-")',
      D1: '=TEXTSPLIT("Kopi,Teh,Susu",",")',
      A5: 10,
      A6: 20,
      A7: 30,
      B5: "=SUM(TAKE(A5:A7,2))",
      B6: "=SUM(DROP(A5:A7,1))",
    });

    const res = evaluateWorkbook(wb);
    const s = res.sheets["Data"];
    expect(s.cells["B1"].value).toBe(450000);
    expect(s.cells["B2"].value).toBe(52);
    expect(s.cells["B3"].value).toBe("INV");
    expect(s.cells["B4"].value).toBe("2026-009");
    expect(s.cells["D1"].value).toBe("Kopi");
    expect(s.cells["E1"].value).toBe("Teh");
    expect(s.cells["F1"].value).toBe("Susu");
    expect(s.cells["B5"].value).toBe(30);
    expect(s.cells["B6"].value).toBe(50);
  });

  it("builds leaf-to-root Formula X-Ray steps and finds dependents", () => {
    const wb = makeSheet({
      B2: 10,
      C2: 15000,
      D2: "=B2*C2",
      E2: "=D2*1.11",
    });

    const steps = buildXRaySteps(wb, "Data", "D2", ";");
    expect(steps.length).toBeGreaterThanOrEqual(3);
    const last = steps[steps.length - 1];
    expect(last.evaluatedValue).toEqual({ kind: "scalar", value: 150000 });

    const deps = getCellDependents(wb, "Data", "D2");
    expect(deps).toEqual([{ sheet: "Data", address: "E2" }]);
  });

  it("returns an array preview for the root X-Ray step of a Dynamic Array spill formula", () => {
    const wb = makeSheet({
      A1: "Kota",
      B1: "Omzet",
      A2: "Jakarta",
      B2: 120,
      A3: "Bandung",
      B3: 90,
      A4: "Jakarta",
      B4: 250,
      D2: '=FILTER(A2:B4,A2:A4="Jakarta")',
    });

    const steps = buildXRaySteps(wb, "Data", "D2", ";");
    const rootStep = steps[steps.length - 1];
    expect(rootStep.evaluatedValue.kind).toBe("array");
    if (rootStep.evaluatedValue.kind === "array") {
      expect(rootStep.evaluatedValue.rows).toBe(2);
      expect(rootStep.evaluatedValue.cols).toBe(2);
      expect(rootStep.evaluatedValue.preview5x5).toEqual([
        ["Jakarta", 120],
        ["Jakarta", 250],
      ]);
    }
  });

  it("formats Excel serial dates cleanly and evaluates MEDIAN, STDEV.S, LARGE, NPV, IRR, and TEXTBEFORE/TEXTAFTER instance_num", () => {
    const wb: WorkbookSnapshot = {
      activeSheet: "Lab",
      sheets: [
        {
          name: "Lab",
          rows: 10,
          cols: 6,
          cells: {
            A1: { raw: "=DATE(2026,1,15)", format: "date" },
            A2: { raw: "=EOMONTH(A1,1)", format: "date" },
            B1: { raw: 10 },
            B2: { raw: 20 },
            B3: { raw: 30 },
            B4: { raw: 40 },
            B5: { raw: 250 },
            C1: { raw: "=MEDIAN(B1:B5)" },
            C2: { raw: "=STDEV.S(B1:B5)" },
            C3: { raw: "=LARGE(B1:B5,2)" },
            D1: { raw: -100000000 },
            D2: { raw: 30000000 },
            D3: { raw: 45000000 },
            D4: { raw: 60000000 },
            D5: { raw: 0.1 },
            E1: { raw: "=NPV(D5,D2:D4)+D1" },
            E2: { raw: "=IRR(D1:D4)" },
            F1: { raw: '=TEXTBEFORE("INV-JKT-2026-0042","-",2)' },
            F2: { raw: '=TEXTAFTER("INV-JKT-2026-0042","-",-1)' },
            F3: { raw: '=TEXTAFTER("INV-JKT","-",5)' },
            F4: { raw: '=TEXTBEFORE("INV-JKT","-",0)' },
          },
        },
      ],
    };

    const res = evaluateWorkbook(wb, ";");
    const s = res.sheets["Lab"];
    expect(s.cells["A2"].value).toBe(46081);
    expect(s.cells["A2"].displayValue).toContain("28");
    expect(s.cells["A2"].displayValue).toContain("2026");
    expect(s.cells["C1"].value).toBe(30);
    expect(Number(s.cells["C2"].value)).toBeCloseTo(101.24228, 3);
    expect(s.cells["C3"].value).toBe(40);
    expect(Number(s.cells["E1"].value)).toBeCloseTo(9541697.97, 1);
    expect(Number(s.cells["E2"].value)).toBeCloseTo(0.14765, 4);
    expect(s.cells["F1"].value).toBe("INV-JKT");
    expect(s.cells["F2"].value).toBe("0042");
    expect(s.cells["F3"].value).toBe("#N/A");
    expect(s.cells["F4"].value).toBe("#VALUE!");
  });
});
