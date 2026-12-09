import { describe, expect, it } from "vitest";
import {
  canonicalToLocalized,
  localizeEmbeddedFormulas,
  localizeToCanonical,
} from "../regional-lexer";
import {
  colIndexToLabel,
  colLabelToIndex,
  cycleF4AtCursor,
  expandRange,
  shiftFormulaReferences,
} from "../cell-coords";
import {
  extractFormulaReferences,
  inspectFormulaAst,
  parseFormulaAst,
} from "../formula-ast";

describe("Regional Formula Lexer (, <-> ;)", () => {
  it("converts separators and numeric decimals while preserving string literals", () => {
    const canonical = '=IF(A2>1.5,"Rp 1.500,00","OK")';
    const localized = canonicalToLocalized(canonical, ";");
    expect(localized).toBe('=IF(A2>1,5;"Rp 1.500,00";"OK")');
    expect(localizeToCanonical(localized, ";")).toBe(canonical);
  });

  it("preserves dots inside Excel function names like NETWORKDAYS.INTL", () => {
    const canonical = "=NETWORKDAYS.INTL(A2,B2,1)";
    const localized = canonicalToLocalized(canonical, ";");
    expect(localized).toBe("=NETWORKDAYS.INTL(A2;B2;1)");
    expect(localizeToCanonical(localized, ";")).toBe(canonical);
  });

  it("preserves array constants {1,2;3,4} untouched by default", () => {
    const canonical = "=SUM({1,2;3,4},A1)";
    const localized = canonicalToLocalized(canonical, ";");
    expect(localized).toBe("=SUM({1,2;3,4};A1)");
    expect(localizeToCanonical(localized, ";")).toBe(canonical);
  });

  it("handles incomplete or unbalanced quotes without crashing", () => {
    const broken = '=IF(A2>1,5;"unfinished';
    expect(() => localizeToCanonical(broken, ";")).not.toThrow();
    expect(localizeToCanonical(broken, ";")).toBe('=IF(A2>1.5,"unfinished');
  });

  it("localizes formulas & syntax embedded inside Indonesian prose without mutating prose commas", () => {
    const prose =
      "Simpan sub terlebih dahulu, lalu gunakan =LET(sub, B2*C2, IF(sub>=1000000, 0.1, 0)) untuk hasil akhir.";
    const localized = localizeEmbeddedFormulas(prose, ";");
    expect(localized).toBe(
      "Simpan sub terlebih dahulu, lalu gunakan =LET(sub; B2*C2; IF(sub>=1000000; 0,1; 0)) untuk hasil akhir."
    );

    const fnSyntax = "Sintaks LET: LET(nama1, nilai1, ekspresi_akhir), sangat rapi.";
    expect(localizeEmbeddedFormulas(fnSyntax, ";")).toBe(
      "Sintaks LET: LET(nama1; nilai1; ekspresi_akhir), sangat rapi."
    );
  });
});

describe("Cell Coordinates, Autofill Shifting & F4 Cycler", () => {
  it("maps column labels and indices accurately", () => {
    expect(colLabelToIndex("A")).toBe(0);
    expect(colLabelToIndex("Z")).toBe(25);
    expect(colLabelToIndex("AA")).toBe(26);
    expect(colIndexToLabel(0)).toBe("A");
    expect(colIndexToLabel(26)).toBe("AA");
  });

  it("expands ranges cleanly", () => {
    expect(expandRange("B2:C3")).toEqual(["B2", "C2", "B3", "C3"]);
  });

  it("shifts only relative components during autofill while keeping $ locks and strings", () => {
    expect(shiftFormulaReferences("=B2*$H$1", 3, 0)).toBe("=B5*$H$1");
    expect(shiftFormulaReferences("=B$2*$A2", 2, 1)).toBe("=C$2*$A4");
    expect(shiftFormulaReferences('=IF(A2="B2",B2,0)', 1, 0)).toBe('=IF(A3="B2",B3,0)');
  });

  it("cycles F4 across all 4 anchor states on single cell and range tokens", () => {
    let state = { formula: "=B2*H1", cursorPos: 6, cycled: false };
    state = cycleF4AtCursor(state.formula, state.cursorPos);
    expect(state.formula).toBe("=B2*$H$1");
    state = cycleF4AtCursor(state.formula, state.cursorPos);
    expect(state.formula).toBe("=B2*H$1");
    state = cycleF4AtCursor(state.formula, state.cursorPos);
    expect(state.formula).toBe("=B2*$H1");
    state = cycleF4AtCursor(state.formula, state.cursorPos);
    expect(state.formula).toBe("=B2*H1");

    const rangeCycle = cycleF4AtCursor("=SUM(A2:B10)", 7);
    expect(rangeCycle.formula).toBe("=SUM($A$2:$B$10)");
  });
});

describe("Formula AST Parser & Inspector", () => {
  it("parses nested functions, LAMBDA invocation, and extracts capped 6-slot references", () => {
    const parsed = parseFormulaAst("=LAMBDA(x,y,x*y)(B2,C2)");
    expect(parsed.ast?.type).toBe("invoke");

    const refs = extractFormulaReferences("=A1+B1+C1+D1+E1+F1+G1+H1", "Sheet1");
    expect(refs.refs).toHaveLength(6);
    expect(refs.refs.map((r) => r.slot)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(refs.overflowCount).toBe(2);
  });

  it("flags VLOOKUP approximate match trap, nested IF depth, and volatile functions", () => {
    const vlookupTrap = inspectFormulaAst("=VLOOKUP(A2,Master!A2:C10,3)");
    expect(vlookupTrap.hasVlookupApproxTrap).toBe(true);

    const vlookupExact = inspectFormulaAst("=VLOOKUP(A2,Master!A2:C10,3,FALSE)");
    expect(vlookupExact.hasVlookupApproxTrap).toBe(false);

    const deepIf = inspectFormulaAst(
      '=IF(A1>90,"A",IF(A1>80,"B",IF(A1>70,"C",IF(A1>60,"D","E"))))'
    );
    expect(deepIf.maxIfDepth).toBe(4);

    const volatile = inspectFormulaAst('=SUM(INDIRECT("A1:A5"))');
    expect(volatile.volatileFunctions).toContain("INDIRECT");
  });
});
