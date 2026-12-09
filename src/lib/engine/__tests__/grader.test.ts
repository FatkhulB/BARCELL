import { describe, expect, it } from "vitest";
import { cloneWorkbook, gradeMissionSubmission, validateAntiSpoilerHint } from "../grader";
import type { MissionDefinition } from "../types";

const sampleCommissionMission: MissionDefinition = {
  id: "test-commission",
  slug: "test-commission",
  tier: 1,
  moduleCode: "1.4",
  trackSlug: "foundations",
  mode: "guided",
  titleId: "Komisi Sales Absolut F4",
  subtitleId: "Kunci tarif komisi dengan $",
  businessContextMd: "Hitung komisi sales menggunakan tarif tetap di F2.",
  deepLesson: {
    conceptOverviewId: "Kunci referensi tarif komisi dengan $F$1.",
    mathSection: {
      titleId: "Komisi Proporsional",
      equationDisplay: "Komisi = Omzet × r",
      variables: [{ symbol: "r", meaningId: "Tarif tetap", excelRef: "$F$1" }],
      workedExampleId: "1.000.000 × 0,1 = 100.000",
    },
    excelMapping: {
      formulaPatternCanonical: "=B2*$F$1",
      argumentBreakdown: [{ arg: "$F$1", roleId: "Tarif tetap", example: "10%" }],
      stepByStepExecutionId: ["Evaluasi B2 * $F$1"],
    },
    whyUseThis: {
      reasonId: "Mencegah pergeseran referensi saat autofill.",
      comparison: {
        badWayLabel: "Tanpa kunci",
        badWayExample: "=B2*F1",
        goodWayLabel: "Dengan F4",
        goodWayExample: "=B2*$F$1",
        verdictId: "Tetap aman saat ditarik ke bawah.",
      },
      realWorldUseCasesId: ["Komisi sales"],
      commonPitfallId: "Lupa $.",
    },
  },
  skillWeights: { formulas: 1 },
  estimatedMinutes: 5,
  tags: ["F4", "Absolut"],
  initialWorkbook: {
    activeSheet: "Komisi",
    sheets: [
      {
        name: "Komisi",
        rows: 7,
        cols: 6,
        cells: {
          A1: { raw: "Sales" },
          B1: { raw: "Omzet" },
          C1: { raw: "Komisi" },
          E1: { raw: "Tarif" },
          F1: { raw: 0.1 },
          A2: { raw: "Raka" },
          B2: { raw: 1000000 },
          A3: { raw: "Nadya" },
          B3: { raw: 2500000 },
          A4: { raw: "Dimas" },
          B4: { raw: 4000000 },
        },
      },
    ],
  },
  steps: [
    {
      id: "s1",
      titleId: "Hitung komisi dengan referensi terkunci",
      targetRange: "C2:C4",
      instructionMd: "Gunakan =B2*$F$1 lalu autofill ke C4.",
      staticHints: [
        "Sel mana yang tidak boleh bergeser saat rumus disalin ke bawah?",
        "Tekan F4 pada referensi sel tarif F1 agar terkunci menjadi absolut.",
        "=❬sel_omzet❭*$❬sel_tarif❭",
      ],
    },
  ],
  gradingRules: {
    sheet: "Komisi",
    targetCells: ["C2", "C3", "C4"],
    expectedValues: { C2: 100000, C3: 250000, C4: 400000 },
    expectedFormulasCanonical: {
      C2: "=B2*$F$1",
      C3: "=B3*$F$1",
      C4: "=B4*$F$1",
    },
    hiddenTestSeeds: [
      {
        seedName: "Tarif berubah jadi 15%",
        cellPatches: { F1: 0.15 },
        expectedValues: { C2: 150000, C3: 375000, C4: 600000 },
      },
    ],
    astChecks: {
      forbiddenNumericLiterals: [0.1],
      requireAnchorInvarianceOnRange: "C2:C4",
    },
    efficiencyTarget: { maxHintsStage: 2 },
  },
};

describe("Layer-1 5-Dimension AST Differential Grader", () => {
  it("awards 3 stars when formula passes visible, hidden seeds, anti-hardcode, and autofill invariance", () => {
    const wb = cloneWorkbook(sampleCommissionMission.initialWorkbook);
    wb.sheets[0].cells["C2"] = { raw: "=B2*$F$1" };
    wb.sheets[0].cells["C3"] = { raw: "=B3*$F$1" };
    wb.sheets[0].cells["C4"] = { raw: "=B4*$F$1" };

    const res = gradeMissionSubmission(sampleCommissionMission, wb, { hintsStageUsed: 0 });
    expect(res.stars).toBe(3);
    expect(res.dimensions.d1Output).toBe(true);
    expect(res.dimensions.d2Structure).toBe(true);
    expect(res.dimensions.d3AnchorInvariance).toBe(true);
    expect(res.dimensions.d4Hygiene).toBe(true);
    expect(res.dimensions.d5Efficiency).toBe(true);
  });

  it("catches unanchored autofill (missing $) even if learner manually edited every row to match", () => {
    const wb = cloneWorkbook(sampleCommissionMission.initialWorkbook);
    // Learner wrote =B2*F1 in C2, =B3*F1 in C3, =B4*F1 in C4 without $ locks!
    wb.sheets[0].cells["C2"] = { raw: "=B2*F1" };
    wb.sheets[0].cells["C3"] = { raw: "=B3*F1" };
    wb.sheets[0].cells["C4"] = { raw: "=B4*F1" };

    const res = gradeMissionSubmission(sampleCommissionMission, wb);
    expect(res.dimensions.d1Output).toBe(true);
    expect(res.dimensions.d3AnchorInvariance).toBe(false);
    expect(res.stars).toBe(1);
    expect(res.diagnostics.some((d) => d.code === "UNANCHORED_AUTOFILL")).toBe(true);
  });

  it("catches hardcoded magic number via both D1 hidden seed and D2 AST check", () => {
    const wb = cloneWorkbook(sampleCommissionMission.initialWorkbook);
    wb.sheets[0].cells["C2"] = { raw: "=B2*0.1" };
    wb.sheets[0].cells["C3"] = { raw: "=B3*0.1" };
    wb.sheets[0].cells["C4"] = { raw: "=B4*0.1" };

    const res = gradeMissionSubmission(sampleCommissionMission, wb);
    expect(res.dimensions.d1Output).toBe(false); // Hidden seed changed F1 to 0.15!
    expect(res.dimensions.d2Structure).toBe(false);
    expect(res.diagnostics.some((d) => d.code === "HARDCODED_MAGIC_NUM")).toBe(true);
  });

  it("caps stars at ★2 when Stage-3 skeleton hint was used", () => {
    const wb = cloneWorkbook(sampleCommissionMission.initialWorkbook);
    wb.sheets[0].cells["C2"] = { raw: "=B2*$F$1" };
    wb.sheets[0].cells["C3"] = { raw: "=B3*$F$1" };
    wb.sheets[0].cells["C4"] = { raw: "=B4*$F$1" };

    const res = gradeMissionSubmission(sampleCommissionMission, wb, { hintsStageUsed: 3 });
    expect(res.stars).toBe(2);
    expect(res.dimensions.d5Efficiency).toBe(false);
  });

  it("anti-spoiler validator blocks leaked D1-passing formulas including <, trailing prose parens, and parenthesized math", () => {
    const leaked = validateAntiSpoilerHint(
      sampleCommissionMission,
      "Coba ketik langsung =B2*$F$1 di sel C2.",
      ","
    );
    expect(leaked.safe).toBe(false);

    // Comparison operator '<' must NOT be misclassified as a placeholder!
    const leakedWithLessThan = validateAntiSpoilerHint(
      sampleCommissionMission,
      'Coba pakai =IF(B2<5000000, B2*$F$1, 0) di C2.',
      ","
    );
    expect(leakedWithLessThan.safe).toBe(false);

    // Trailing prose parentheses on the same line must NOT break formula extraction!
    const leakedWithTrailingProseParens = validateAntiSpoilerHint(
      sampleCommissionMission,
      "Gunakan =SUM(B2*$F$1) (untuk menghitung komisi baris pertama).",
      ","
    );
    expect(leakedWithTrailingProseParens.safe).toBe(false);

    // Parenthesized arithmetic expression & cross-separator leak
    const leakedParenthesized = validateAntiSpoilerHint(
      sampleCommissionMission,
      "Ketik =(B2+0)*$F$1 sekarang juga.",
      ";"
    );
    expect(leakedParenthesized.safe).toBe(false);

    const safePlaceholder = validateAntiSpoilerHint(
      sampleCommissionMission,
      "Gunakan pola =❬sel_omzet❭*$❬sel_tarif❭ atau =IF(<kondisi>, 1, 0) lalu tekan F4.",
      ";"
    );
    expect(safePlaceholder.safe).toBe(true);
  });
});
