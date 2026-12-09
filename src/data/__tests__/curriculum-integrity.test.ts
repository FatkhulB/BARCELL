import { describe, expect, it } from "vitest";
import { MISSIONS } from "../curriculum";
import { PLAYBOOK_FUNCTIONS } from "../playbook";
import { getPlaybookDeepTheory } from "../playbook-theory";
import { cloneWorkbook, gradeMissionSubmission, validateAntiSpoilerHint } from "@/lib/engine/grader";
import { evaluateWorkbook } from "@/lib/engine/workbook-engine";

describe("Barcell Curriculum & Playbook Integrity Suite", () => {
  it("every mission has skillWeights summing to 1.0 and 3 static hints per step", () => {
    for (const mission of MISSIONS) {
      const weightSum = Object.values(mission.skillWeights).reduce(
        (acc, v) => acc + (v ?? 0),
        0
      );
      expect(weightSum, `Mission ${mission.slug} skillWeights sum`).toBeCloseTo(1.0, 5);
      for (const step of mission.steps) {
        expect(step.staticHints).toHaveLength(3);
        for (const hint of step.staticHints) {
          const spoilerCheck = validateAntiSpoilerHint(mission, hint, ",");
          expect(
            spoilerCheck.safe,
            `Mission ${mission.slug} static hint leaked D1 solution: ${spoilerCheck.leakedFormula}`
          ).toBe(true);
        }
      }
    }
  });

  it("every mission's reference solution achieves 3-Star mastery through the real Layer-1 Grader", () => {
    for (const mission of MISSIONS) {
      const wb = cloneWorkbook(mission.initialWorkbook);
      const targetSheetName = mission.gradingRules.sheet ?? wb.activeSheet;
      const sheet = wb.sheets.find((s) => s.name === targetSheetName);
      expect(sheet, `Target sheet exists for ${mission.slug}`).toBeDefined();
      if (!sheet) continue;

      // Special clinic case: clinic-spill-blocked requires clearing blocker C4
      if (mission.slug === "clinic-spill-blocked") {
        delete sheet.cells["C4"];
      }

      for (const [cellAddr, formula] of Object.entries(
        mission.gradingRules.expectedFormulasCanonical
      )) {
        sheet.cells[cellAddr] = {
          ...(sheet.cells[cellAddr] ?? {}),
          raw: formula,
        };
      }

      const result = gradeMissionSubmission(mission, wb, { hintsStageUsed: 0 });
      expect(
        result.stars,
        `Mission ${mission.slug} failed reference grading: ${JSON.stringify(result.diagnostics)}`
      ).toBe(3);
      expect(result.passed).toBe(true);
    }
  });

  it("covers Tier 0 through Tier 5 completely and equips every mission with DeepLessonSpec", () => {
    expect(MISSIONS.length).toBe(29);
    for (const tier of [0, 1, 2, 3, 4, 5] as const) {
      const count = MISSIONS.filter((m) => m.tier === tier).length;
      expect(count, `Tier ${tier} mission count`).toBeGreaterThanOrEqual(3);
    }
    for (const m of MISSIONS) {
      expect(m.deepLesson.conceptOverviewId.length).toBeGreaterThan(20);
      expect(m.deepLesson.mathSection.equationDisplay.length).toBeGreaterThan(3);
      expect(m.deepLesson.mathSection.variables.length).toBeGreaterThanOrEqual(1);
      expect(m.deepLesson.mathSection.workedExampleId.length).toBeGreaterThan(10);
      expect(m.deepLesson.excelMapping.formulaPatternCanonical.startsWith("=")).toBe(true);
      expect(m.deepLesson.excelMapping.argumentBreakdown.length).toBeGreaterThanOrEqual(1);
      expect(m.deepLesson.excelMapping.stepByStepExecutionId.length).toBeGreaterThanOrEqual(1);
      expect(m.deepLesson.whyUseThis.reasonId.length).toBeGreaterThan(15);
      expect(m.deepLesson.whyUseThis.comparison.verdictId.length).toBeGreaterThan(10);
      expect(m.deepLesson.whyUseThis.realWorldUseCasesId.length).toBeGreaterThanOrEqual(1);
      expect(m.deepLesson.whyUseThis.commonPitfallId.length).toBeGreaterThan(10);
    }
  });

  it("every Playbook function live workbook evaluates cleanly and has deep theory", () => {
    expect(PLAYBOOK_FUNCTIONS.length).toBeGreaterThanOrEqual(67);
    for (const fn of PLAYBOOK_FUNCTIONS) {
      const theory = getPlaybookDeepTheory(fn);
      expect(theory.mathEquation.length).toBeGreaterThan(2);
      expect(theory.mathExplanationId.length).toBeGreaterThan(10);
      expect(theory.whyUseThisId.length).toBeGreaterThan(10);
      expect(theory.alternativeVsId.length).toBeGreaterThan(10);

      const evaluated = evaluateWorkbook(fn.sampleWorkbook, ",");
      const sheet = evaluated.sheets[fn.sampleWorkbook.activeSheet];
      const cell = sheet?.cells[fn.exampleTargetCell];
      expect(cell, `Playbook ${fn.name} target cell exists`).toBeDefined();
      expect(
        cell?.isError,
        `Playbook ${fn.name} evaluated to error: ${String(cell?.value)}`
      ).toBe(false);
    }
  });
});
