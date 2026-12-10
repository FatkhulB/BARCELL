import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MISSIONS, getMissionHref, getStarterMissionForTier } from "../curriculum";
import {
  ALL_CURATED_CASE_IDS,
  HANDCRAFTED_BRANCHES,
  SPILL_BLOCKER_CELLS_BY_MISSION_ID,
  createDynamicMutatedBranch,
  getBranchesForMission,
  getMissionOrBranchBySlug,
} from "../mission-branches";
import { POST as postCoachHint } from "@/app/api/coach/hint/route";
import { DeepConceptPanel } from "@/components/studio/DeepConceptPanel";
import { SpreadsheetStudio } from "@/components/studio/SpreadsheetStudio";
import {
  expandRange,
  parseCellAddress,
  shiftFormulaReferences,
} from "@/lib/engine/cell-coords";
import { cloneWorkbook, gradeMissionSubmission, validateAntiSpoilerHint } from "@/lib/engine/grader";
import { canonicalToLocalized } from "@/lib/engine/regional-lexer";
import {
  buildTutorialPlan,
  computeShadowOverlayState,
  maskFormulaSpoilersForChallenge,
} from "@/lib/engine/tutorial-engine";
import { evaluateWorkbook } from "@/lib/engine/workbook-engine";
import { BarcellStoreProvider, sanitizeLearnerProfile } from "@/lib/storage/store";

describe("Barcell Branching Curriculum (87 Curated Cases + Dynamic Generator)", () => {
  it("provides 3 curated cases (Dasar + Variasi + Kompleks) for EVERY SINGLE ONE of the 29 sub-chapters", () => {
    expect(HANDCRAFTED_BRANCHES).toHaveLength(MISSIONS.length * 2);
    expect(ALL_CURATED_CASE_IDS).toHaveLength(MISSIONS.length * 3);

    for (const base of MISSIONS) {
      const branches = getBranchesForMission(base.id);
      expect(branches, `Branches for ${base.id}`).toHaveLength(3);
      expect(branches.map((b) => b.branchIndex)).toEqual([1, 2, 3]);
      expect(branches[0].difficultyLabel).toBe("Dasar Subbab");
      expect(branches[1].difficultyLabel).toBe("Variasi Kasus");
      expect(branches[2].difficultyLabel).toBe("Kompleks & Lanjutan");

      for (const br of branches) {
        expect(getMissionOrBranchBySlug(br.mission.slug)?.id).toBe(br.mission.id);
      }
    }
  });

  it("every single handcrafted branch (58 cases) passes anti-spoiler static hints and achieves 3-Star mastery in Layer-1 AST Grader", () => {
    for (const branch of HANDCRAFTED_BRANCHES) {
      const m = branch.mission;

      // Check anti-spoiler hints
      for (const step of m.steps) {
        expect(step.staticHints).toHaveLength(3);
        for (const hint of step.staticHints) {
          const check = validateAntiSpoilerHint(m, hint, ",");
          expect(
            check.safe,
            `Branch ${m.id} leaked D1 solution in static hint: ${check.leakedFormula}`
          ).toBe(true);
        }
      }

      // Check expected values contain zero errors/nulls
      for (const tc of m.gradingRules.targetCells) {
        const val = m.gradingRules.expectedValues[tc];
        expect(val, `Branch ${m.id} target ${tc} expected value`).not.toBeNull();
        expect(val, `Branch ${m.id} target ${tc} expected value`).not.toBeUndefined();
        if (typeof val === "string") {
          expect(
            /^#[A-Z0-9/]+[!?]?$/i.test(val),
            `Branch ${m.id} target ${tc} evaluated to error ${val}`
          ).toBe(false);
        }
      }

      // Solve using reference formulas (+ clear blockers for spill clinic)
      const wb = cloneWorkbook(m.initialWorkbook);
      const sheetName = m.gradingRules.sheet ?? wb.activeSheet;
      const sheet = wb.sheets.find((s) => s.name === sheetName);
      expect(sheet, `Sheet ${sheetName} exists for ${m.id}`).toBeDefined();
      if (!sheet) continue;

      for (const blocker of SPILL_BLOCKER_CELLS_BY_MISSION_ID[m.id] ?? []) {
        delete sheet.cells[blocker];
      }
      for (const [addr, formula] of Object.entries(m.gradingRules.expectedFormulasCanonical)) {
        sheet.cells[addr] = { ...(sheet.cells[addr] ?? {}), raw: formula };
      }

      const res = gradeMissionSubmission(m, wb, { hintsStageUsed: 0 });
      expect(
        res.stars,
        `Branch ${m.id} did not achieve ★3: ${JSON.stringify(res.diagnostics)}`
      ).toBe(3);
      expect(res.passed).toBe(true);
    }
  });

  it("dynamic mutated practice generator creates valid 3-star-solvable cases for ALL 29 missions across indices 4 and 5", () => {
    for (const base of MISSIONS) {
      for (const idx of [4, 5]) {
        const dyn = createDynamicMutatedBranch(base, idx);
        expect(dyn.isDynamic).toBe(true);
        expect(dyn.branchIndex).toBe(idx);

        const m = dyn.mission;
        const wb = cloneWorkbook(m.initialWorkbook);
        const sheetName = m.gradingRules.sheet ?? wb.activeSheet;
        const sheet = wb.sheets.find((s) => s.name === sheetName)!;
        for (const blocker of SPILL_BLOCKER_CELLS_BY_MISSION_ID[m.id] ?? []) {
          delete sheet.cells[blocker];
        }
        for (const [addr, formula] of Object.entries(m.gradingRules.expectedFormulasCanonical)) {
          sheet.cells[addr] = { ...(sheet.cells[addr] ?? {}), raw: formula };
        }

        const res = gradeMissionSubmission(m, wb, { hintsStageUsed: 0 });
        expect(res.stars, `Dynamic branch ${m.id} failed: ${JSON.stringify(res.diagnostics)}`).toBe(3);
      }
    }

    // Negative cashflows (NPV/IRR) and multi-sheet lookup tables (XLOOKUP) must mutate cleanly instead of falling back!
    const npvBase = MISSIONS.find((m) => m.id === "t5-kelayakan-investasi-npv-irr")!;
    const npvB3 = getBranchesForMission(npvBase.id)[2].mission;
    const npvDyn4 = createDynamicMutatedBranch(npvBase, 4).mission;
    expect(Number(npvDyn4.initialWorkbook.sheets[0].cells["B2"]?.raw)).toBeLessThan(0);
    expect(npvDyn4.initialWorkbook.sheets[0].cells["B2"]?.raw).not.toBe(
      npvB3.initialWorkbook.sheets[0].cells["B2"]?.raw
    );

    const xlookupBase = MISSIONS.find((m) => m.id === "t2-xlookup-master-produk")!;
    const xlookupB3 = getBranchesForMission(xlookupBase.id)[2].mission;
    const xlookupDyn4 = createDynamicMutatedBranch(xlookupBase, 4).mission;
    const b3Master = xlookupB3.initialWorkbook.sheets.find((s) => s.name !== xlookupB3.initialWorkbook.activeSheet)!;
    const dynMaster = xlookupDyn4.initialWorkbook.sheets.find((s) => s.name !== xlookupDyn4.initialWorkbook.activeSheet)!;
    expect(JSON.stringify(dynMaster.cells)).not.toBe(JSON.stringify(b3Master.cells));
  });

  it("produces genuinely DIFFERENT initialWorkbook data on Dynamic #4 (vs Branch 3) and Dynamic #5 (vs Branch 2) for ALL 29/29 base missions, including text-only sub-chapters", () => {
    expect(MISSIONS).toHaveLength(29);

    for (const base of MISSIONS) {
      const branches = getBranchesForMission(base.id);
      const branch2 = branches[1].mission;
      const branch3 = branches[2].mission;

      const dyn4 = createDynamicMutatedBranch(base, 4).mission;
      const dyn5 = createDynamicMutatedBranch(base, 5).mission;

      expect(
        JSON.stringify(dyn4.initialWorkbook),
        `Dynamic #4 for ${base.id} must differ from Branch 3`
      ).not.toBe(JSON.stringify(branch3.initialWorkbook));

      expect(
        JSON.stringify(dyn5.initialWorkbook),
        `Dynamic #5 for ${base.id} must differ from Branch 2`
      ).not.toBe(JSON.stringify(branch2.initialWorkbook));

      // Verify zero null/error expectedValues on Dynamic #4 & #5
      for (const dyn of [dyn4, dyn5]) {
        for (const tc of dyn.gradingRules.targetCells) {
          const val = dyn.gradingRules.expectedValues[tc];
          expect(val, `Dynamic ${dyn.id} target ${tc} should be non-null`).not.toBeNull();
          expect(val, `Dynamic ${dyn.id} target ${tc} should be defined`).not.toBeUndefined();
          if (typeof val === "string") {
            expect(/^#[A-Z0-9/]+[!?]?$/i.test(val)).toBe(false);
          }
        }
      }
    }

    // Verify seeded variety across subsequent dynamic runs (#4 vs #6) and clean tutorial plans for text-only missions
    for (const textMissionId of [
      "t2-pembersihan-teks-pelanggan",
      "t4-unique-spill-count",
      "t4-textsplit-ekstrak-sku",
    ]) {
      const base = MISSIONS.find((m) => m.id === textMissionId)!;
      const dyn4 = createDynamicMutatedBranch(base, 4).mission;
      const dyn6 = createDynamicMutatedBranch(base, 6).mission;
      expect(
        JSON.stringify(dyn4.initialWorkbook),
        `Dynamic #4 vs #6 for ${textMissionId} should produce distinct seeded text datasets`
      ).not.toBe(JSON.stringify(dyn6.initialWorkbook));

      const tutPlan = buildTutorialPlan(
        dyn4,
        dyn4.initialWorkbook,
        evaluateWorkbook(dyn4.initialWorkbook, ";"),
        ";"
      );
      expect(tutPlan.length).toBeGreaterThanOrEqual(1);
      expect(tutPlan.some((s) => !s.isCompleted)).toBe(true);
    }

    // Verify t4-textsplit-ekstrak-sku dynamic context references the fresh mutated A2 value (not stale template SKU)
    const skuBase = MISSIONS.find((m) => m.id === "t4-textsplit-ekstrak-sku")!;
    const skuDyn4 = createDynamicMutatedBranch(skuBase, 4).mission;
    const skuDyn4A2 = String(skuDyn4.initialWorkbook.sheets[0].cells["A2"]?.raw ?? "");
    expect(skuDyn4.businessContextMd).toContain(skuDyn4A2);
    expect(skuDyn4.businessContextMd).not.toContain("SKU-ELK-JKT-2026-8841");

    // Verify t2-pembersihan-teks-pelanggan Dynamic #4 always has extra whitespace to strip (C2:C6 > 0)
    const trimBase = MISSIONS.find((m) => m.id === "t2-pembersihan-teks-pelanggan")!;
    const trimDyn4 = createDynamicMutatedBranch(trimBase, 4).mission;
    for (const cAddr of ["C2", "C3", "C4", "C5", "C6"]) {
      expect(Number(trimDyn4.gradingRules.expectedValues[cAddr])).toBeGreaterThan(0);
    }

    // Verify threshold-sensitive & date-formula missions stay distinct and ★3-solvable across indices 4..15
    for (const stressId of ["t2-tanggal-jatuh-tempo-eomonth", "t4-dynamic-filter-sort"]) {
      const stressBase = MISSIONS.find((m) => m.id === stressId)!;
      const stressBranches = getBranchesForMission(stressBase.id);
      for (let idx = 4; idx <= 15; idx++) {
        const dyn = createDynamicMutatedBranch(stressBase, idx).mission;
        const tmpl = idx % 2 === 0 ? stressBranches[2].mission : stressBranches[1].mission;
        expect(
          JSON.stringify(dyn.initialWorkbook),
          `Dynamic #${idx} for ${stressId} must not fall back to identical template`
        ).not.toBe(JSON.stringify(tmpl.initialWorkbook));

        const wb = cloneWorkbook(dyn.initialWorkbook);
        const sheetName = dyn.gradingRules.sheet ?? wb.activeSheet;
        const sheet = wb.sheets.find((s) => s.name === sheetName)!;
        for (const [addr, formula] of Object.entries(dyn.gradingRules.expectedFormulasCanonical)) {
          sheet.cells[addr] = { ...(sheet.cells[addr] ?? {}), raw: formula };
        }
        const grade = gradeMissionSubmission(dyn, wb, { hintsStageUsed: 0 });
        expect(grade.stars, `Dynamic #${idx} for ${stressId} must grade to ★3`).toBe(3);
      }
    }
  });
});

describe("Barcell Interactive Tutorial Engine & Shadow Font Matcher", () => {
  it("generates complete, localized cell-by-cell tutorial walkthroughs for ALL 87 curated cases", () => {
    const allMissions = [...MISSIONS, ...HANDCRAFTED_BRANCHES.map((b) => b.mission)];
    expect(allMissions).toHaveLength(87);

    for (const mission of allMissions) {
      const evaluated = evaluateWorkbook(mission.initialWorkbook, ";");
      const plan = buildTutorialPlan(mission, mission.initialWorkbook, evaluated, ";");

      expect(plan.length, `Tutorial plan for ${mission.id} should not be empty`).toBeGreaterThanOrEqual(1);
      // At least the first step should initially be incomplete!
      expect(
        plan.some((s) => !s.isCompleted),
        `Tutorial plan for ${mission.id} should have at least one incomplete initial step`
      ).toBe(true);

      for (const step of plan) {
        expect(step.sheetName.length).toBeGreaterThan(0);
        expect(step.targetCell).toMatch(/^[A-Z]+\d+$/);
        expect(step.actionHeadlineId.length).toBeGreaterThan(10);
        expect(step.whyOperationId.length).toBeGreaterThan(15);
        expect(step.tokenExplanations.length).toBeGreaterThanOrEqual(1);

        if (step.kind === "type_formula") {
          expect(step.expectedLocalized.startsWith("=")).toBe(true);
          // Regional localization check: if canonical has comma args outside strings, ';' version should have ';'
          if (step.expectedCanonical.includes(",")) {
            expect(step.expectedLocalized).toContain(";");
          }
        }
      }
    }
  });

  it("handles #SPILL! clinic blocker deletion steps and autofill grouping accurately", () => {
    const spill3 = getMissionOrBranchBySlug("clinic-spill-blocked__b3")!;
    const evalInit = evaluateWorkbook(spill3.initialWorkbook, ";");
    const planInit = buildTutorialPlan(spill3, spill3.initialWorkbook, evalInit, ";");
    expect(planInit.filter((s) => s.kind === "clear_cell").map((s) => s.targetCell)).toEqual([
      "E3",
      "F4",
    ]);
    expect(planInit.every((s) => !s.isCompleted)).toBe(true);

    // Clear E3 -> first clear step completes, second remains pending
    const wbMid = cloneWorkbook(spill3.initialWorkbook);
    delete wbMid.sheets[0].cells["E3"];
    const planMid = buildTutorialPlan(spill3, wbMid, evaluateWorkbook(wbMid, ";"), ";");
    expect(planMid[0].isCompleted).toBe(true);
    expect(planMid[1].isCompleted).toBe(false);

    // Autofill grouping on 1.3 Subtotal PPN
    const ppn = MISSIONS.find((m) => m.id === "t1-subtotal-ppn")!;
    const ppnPlan = buildTutorialPlan(
      ppn,
      ppn.initialWorkbook,
      evaluateWorkbook(ppn.initialWorkbook, ";"),
      ";"
    );
    expect(ppnPlan).toHaveLength(2);
    expect(ppnPlan[0].kind).toBe("type_formula");
    expect(ppnPlan[0].targetCell).toBe("D2");
    expect(ppnPlan[1].kind).toBe("autofill");
    expect(ppnPlan[1].autofillRange).toBe("D2:D5");
  });

  it("computes real-time Shadow/Ghost overlay state accurately across empty, case-insensitive, whitespace, complete, and diverged drafts", () => {
    const exp = '=IF(AND(B2>=75;C2<=2);"Lolos";"Tinjau")';

    const empty = computeShadowOverlayState("", exp);
    expect(empty.status).toBe("empty");
    expect(empty.remainingGhost).toBe(exp);
    expect(empty.progressPct).toBe(0);

    // Case-insensitive partial typing with optional space after ';'
    const partial = computeShadowOverlayState("=if(and(b2>=75; ", exp);
    expect(partial.status).toBe("matching");
    expect(partial.remainingGhost).toBe('C2<=2);"Lolos";"Tinjau")');
    expect(partial.progressPct).toBeGreaterThan(25);

    // Complete match (lowercase functions)
    const complete = computeShadowOverlayState('=if(and(b2>=75; c2<=2); "Lolos"; "Tinjau")', exp);
    expect(complete.status).toBe("complete");
    expect(complete.remainingGhost).toBe("");
    expect(complete.progressPct).toBe(100);

    // Diverged character
    const diverged = computeShadowOverlayState("=SUM(B2", exp);
    expect(diverged.status).toBe("diverged");
    expect(diverged.nextCharHint).toBe("I");
  });

  it("masks exact formula spoilers in step instructions when Mode Challenge is active", () => {
    const raw = "Klik sel `B5`, lalu ketik `=B2+B3-B4` untuk menghitung laba kas.";
    const masked = maskFormulaSpoilersForChallenge(raw);
    expect(masked).not.toContain("=B2+B3-B4");
    expect(masked).toContain("`B5`");
    expect(masked).toContain("tulis rumus mandiri");
  });

  it("handles broken Clinic formulas, raw:null spill clearing, 2D/horizontal autofill grouping, and edge-case shadow inputs", () => {
    // 1. Clinic #2 (VLOOKUP silent bug): B2 outputs 30000 initially, yet MUST stay incomplete until migrated to XLOOKUP
    const clinic2 = MISSIONS.find((m) => m.id === "clinic-vlookup-approx")!;
    const planC2 = buildTutorialPlan(
      clinic2,
      clinic2.initialWorkbook,
      evaluateWorkbook(clinic2.initialWorkbook, ";"),
      ";"
    );
    expect(planC2[0].targetCell).toBe("B2");
    expect(planC2[0].isCompleted).toBe(false);

    // 2. Clinic #3 (#DIV/0!): D2 (=C2/B2) must stay incomplete until IFERROR is added; pre-filled D5 (=AVERAGE) is skipped
    const clinic3 = MISSIONS.find((m) => m.id === "clinic-div0-margin")!;
    const planC3 = buildTutorialPlan(
      clinic3,
      clinic3.initialWorkbook,
      evaluateWorkbook(clinic3.initialWorkbook, ";"),
      ";"
    );
    expect(planC3[0].targetCell).toBe("D2");
    expect(planC3[0].isCompleted).toBe(false);
    expect(planC3.some((s) => s.targetCell === "D5")).toBe(false);

    // 3. Clearing #SPILL! blocker with raw:null (as Studio Delete key does) unblocks spill and passes ★3
    const spillBase = MISSIONS.find((m) => m.id === "clinic-spill-blocked")!;
    const wbNull = cloneWorkbook(spillBase.initialWorkbook);
    wbNull.sheets[0].cells["C4"] = { ...wbNull.sheets[0].cells["C4"], raw: null };
    const spillGrade = gradeMissionSubmission(spillBase, wbNull, { hintsStageUsed: 0 });
    expect(spillGrade.stars).toBe(3);

    // 4. 2D Matrix B2:E5 and Expanding Range Pareto D2:D5 group cleanly into type + autofill
    const matrixB3 = getMissionOrBranchBySlug("t1-mixed-ref-matriks-diskon__b3")!;
    const matrixPlan = buildTutorialPlan(
      matrixB3,
      matrixB3.initialWorkbook,
      evaluateWorkbook(matrixB3.initialWorkbook, ";"),
      ";"
    );
    expect(matrixPlan).toHaveLength(2);
    expect(matrixPlan[1].kind).toBe("autofill");
    expect(matrixPlan[1].autofillRange).toBe("B2:E5");

    const pareto = MISSIONS.find((m) => m.id === "t3-pareto-kontribusi-cabang")!;
    const paretoPlan = buildTutorialPlan(
      pareto,
      pareto.initialWorkbook,
      evaluateWorkbook(pareto.initialWorkbook, ";"),
      ";"
    );
    expect(paretoPlan.some((s) => s.kind === "autofill" && s.autofillRange === "D2:D5")).toBe(true);

    // 5. Shadow overlay edge cases (whitespace-only, quoted string with spaces, overlong input, empty expected)
    expect(computeShadowOverlayState("   ", "=B2+B3").status).toBe("empty");
    expect(computeShadowOverlayState("=A1", "").status).toBe("empty");
    expect(
      computeShadowOverlayState(
        '=XLOOKUP(A2;Master!$A$2:$A$5;Master!$C$2:$C$5;"Tidak ',
        '=XLOOKUP(A2;Master!$A$2:$A$5;Master!$C$2:$C$5;"Tidak Terdaftar")'
      ).remainingGhost
    ).toBe('Terdaftar")');
    expect(computeShadowOverlayState("=B2+B3+B99", "=B2+B3").status).toBe("diverged");
  });

  it("supports Tier 0->5 starter routing, profile sanitization, and Sensei /api/coach/hint on handcrafted & dynamic branches", async () => {
    // Tier 0 -> Pemula, Tier 5 -> Professional
    const t0 = getStarterMissionForTier(0);
    const t5 = getStarterMissionForTier(5);
    expect(t0.tier).toBe(0);
    expect(t5.tier).toBe(5);
    expect(getMissionHref(t5, "tutorial")).toBe(`/learn/5/${t5.slug}?mode=tutorial`);
    expect(getMissionHref(t5, "challenge")).toBe(`/learn/5/${t5.slug}?mode=challenge`);

    // Learner profile sanitization guards against corrupted payloads
    const badProfile = sanitizeLearnerProfile({
      onboardingCompleted: "yes" as unknown as boolean,
      selectedTier: 99 as unknown as 0,
      preferredMode: "invalid" as unknown as "tutorial",
    });
    expect(badProfile.onboardingCompleted).toBe(false);
    expect(badProfile.selectedTier).toBe(0);
    expect(badProfile.preferredMode).toBe("tutorial");

    // /api/coach/hint works on both Branch 3 and Dynamic Branch #4
    const b3Res = await postCoachHint(
      new Request("http://localhost/api/coach/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionSlug: "t1-subtotal-ppn__b3",
          stage: 2,
          argSeparator: ";",
          isMockExam: false,
        }),
      })
    );
    expect(b3Res.status).toBe(200);
    const b3Json = await b3Res.json();
    expect(b3Json.hint.length).toBeGreaterThan(10);

    const dynRes = await postCoachHint(
      new Request("http://localhost/api/coach/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionSlug: "t1-subtotal-ppn__dyn_4",
          stage: 3,
          argSeparator: ";",
          isMockExam: false,
        }),
      })
    );
    expect(dynRes.status).toBe(200);
    const dynJson = await dynRes.json();
    expect(dynJson.hint).toContain("❬");
    expect(getMissionHref(t5, "challenge", 2)).toBe(`/learn/5/${t5.slug}?mode=challenge&branch=2`);
    expect(getMissionHref(t5, "tutorial", 1)).toBe(`/learn/5/${t5.slug}?mode=tutorial`);
  });

  it("simulates following Mode Tutorial step-by-step (with exact shiftFormulaReferences autofill) to achieve ★3 on ALL 87 cases without overwriting input rows", () => {
    const allMissions = [...MISSIONS, ...HANDCRAFTED_BRANCHES.map((b) => b.mission)];
    expect(allMissions).toHaveLength(87);

    for (const m of allMissions) {
      const wb = cloneWorkbook(m.initialWorkbook);
      const sheetName = m.gradingRules.sheet ?? wb.activeSheet;
      const sheet = wb.sheets.find((s) => s.name === sheetName)!;
      const initialPlan = buildTutorialPlan(m, wb, evaluateWorkbook(wb, ";"), ";");
      const expectedKeys = new Set(Object.keys(m.gradingRules.expectedFormulasCanonical));

      for (const step of initialPlan) {
        if (step.kind === "clear_cell") {
          if (sheet.cells[step.targetCell]) {
            sheet.cells[step.targetCell] = { ...sheet.cells[step.targetCell], raw: null };
          }
        } else if (step.kind === "type_formula") {
          sheet.cells[step.targetCell] = {
            ...(sheet.cells[step.targetCell] ?? {}),
            raw: step.expectedCanonical,
          };
        } else if (step.kind === "autofill" && step.autofillRange) {
          const cells = expandRange(step.autofillRange);
          const originP = parseCellAddress(step.targetCell)!;
          const originRaw = String(sheet.cells[step.targetCell]?.raw ?? "");
          for (const c of cells) {
            expect(
              expectedKeys.has(c),
              `Tutorial autofill ${step.autofillRange} on ${m.id} must NOT overwrite non-formula cell ${c}`
            ).toBe(true);
            if (c === step.targetCell) continue;
            const cp = parseCellAddress(c)!;
            sheet.cells[c] = {
              ...(sheet.cells[c] ?? {}),
              raw: shiftFormulaReferences(originRaw, cp.row - originP.row, cp.col - originP.col),
            };
          }
        }
      }

      const finalPlan = buildTutorialPlan(m, wb, evaluateWorkbook(wb, ";"), ";");
      expect(
        finalPlan.every((s) => s.isCompleted),
        `Tutorial steps not 100% completed on ${m.id}`
      ).toBe(true);

      const grade = gradeMissionSubmission(m, wb, { hintsStageUsed: 0 });
      expect(
        grade.stars,
        `Following Mode Tutorial on ${m.id} failed to achieve ★3: ${JSON.stringify(grade.diagnostics)}`
      ).toBe(3);
    }

    // Explicitly verify Tier 5 Capstone Laba Rugi splits B4:D4 and B6:D6 across input Row 5 OpEx
    for (const id of ["t5-capstone-laba-rugi", "t5-capstone-laba-rugi__b2", "t5-capstone-laba-rugi__b3"]) {
      const cap = getMissionOrBranchBySlug(id)!;
      const plan = buildTutorialPlan(cap, cap.initialWorkbook, evaluateWorkbook(cap.initialWorkbook, ";"), ";");
      const ranges = plan.filter((s) => s.kind === "autofill").map((s) => s.autofillRange);
      expect(ranges).toContain("B4:D4");
      expect(ranges).toContain("B6:D6");
      expect(ranges).not.toContain("B4:D6");
      expect(ranges).not.toContain("B4:D8");
    }
  });

  it("enforces anchor invariance on origin cells, branch-accurate token/worked-example pedagogy, and zero Challenge Mode formula leaks across all 87 cases", () => {
    // 1. Mixed-ref origin cell with WRONG $ placement ($A$2 instead of $A2, B1 instead of B$1) must NOT complete Step 1!
    const matrix = MISSIONS.find((m) => m.id === "t1-mixed-ref-matriks-diskon")!;
    const badWb = cloneWorkbook(matrix.initialWorkbook);
    badWb.sheets[0].cells["B2"] = { ...badWb.sheets[0].cells["B2"], raw: "=$A$2*(1-B1)" };
    const badPlan = buildTutorialPlan(matrix, badWb, evaluateWorkbook(badWb, ";"), ";");
    expect(badPlan[0].targetCell).toBe("B2");
    expect(badPlan[0].isCompleted).toBe(false);

    const goodWb = cloneWorkbook(matrix.initialWorkbook);
    goodWb.sheets[0].cells["B2"] = { ...goodWb.sheets[0].cells["B2"], raw: "=$A2*(1-B$1)" };
    const goodPlan = buildTutorialPlan(matrix, goodWb, evaluateWorkbook(goodWb, ";"), ";");
    expect(goodPlan[0].isCompleted).toBe(true);

    // 2. Branch 2 & 3 pedagogy must cite THIS branch's real cells & values (never stale parent-branch refs)
    const ramenB2 = getMissionOrBranchBySlug("t0-anatomi-sel-aritmatika__b2")!;
    const ramenPlan = buildTutorialPlan(ramenB2, ramenB2.initialWorkbook, evaluateWorkbook(ramenB2.initialWorkbook, ";"), ";");
    expect(ramenPlan[0].workedExampleId).toContain("B6");
    expect(ramenPlan[0].workedExampleId).toContain("950.000");
    expect(ramenPlan[0].workedExampleId).not.toContain("580.000");

    const ppnB2 = getMissionOrBranchBySlug("t1-subtotal-ppn__b2")!;
    const ppnB2Plan = buildTutorialPlan(ppnB2, ppnB2.initialWorkbook, evaluateWorkbook(ppnB2.initialWorkbook, ";"), ";");
    expect(ppnB2Plan[0].tokenExplanations.some((t) => t.token.includes("$F$2"))).toBe(true);
    expect(ppnB2Plan[0].workedExampleId).toContain("12%");

    // 3. Zero Challenge Mode formula spoilers across businessContextMd, step.titleId, and step.instructionMd for ALL 87 cases
    const extractBacktickSpans = (text: string) =>
      text.split(/(`[^`]*`)/g).filter((_, idx) => idx % 2 === 1);
    const hasLeakedFormulaCodeSpan = (text: string) =>
      extractBacktickSpans(text).some((span) => {
        const inner = span.slice(1, -1).trim();
        if (/^=\s*(?!-?[0-9.,]+$).+/.test(inner)) return true;
        if (/^[A-Za-z0-9_:$]+\s*=\s*(?:.*\$?[A-Za-z]{1,3}\$?\d+.*[+\-*/^]|.*[A-Za-z]+\()/.test(inner)) {
          return true;
        }
        return false;
      });

    const allMissions = [...MISSIONS, ...HANDCRAFTED_BRANCHES.map((b) => b.mission)];
    for (const m of allMissions) {
      const maskedCtx = maskFormulaSpoilersForChallenge(m.businessContextMd);
      expect(
        hasLeakedFormulaCodeSpan(maskedCtx),
        `Challenge Mode leaked formula in businessContextMd for ${m.id}: ${maskedCtx}`
      ).toBe(false);

      for (const s of m.steps) {
        const maskedTitle = maskFormulaSpoilersForChallenge(s.titleId);
        const maskedInstr = maskFormulaSpoilersForChallenge(s.instructionMd);
        expect(
          /(^|[\s(])=[-$A-Za-z(]/.test(maskedTitle),
          `Challenge Mode leaked formula in step.titleId for ${m.id}/${s.id}: ${maskedTitle}`
        ).toBe(false);
        expect(
          hasLeakedFormulaCodeSpan(maskedInstr),
          `Challenge Mode leaked formula in step.instructionMd for ${m.id}/${s.id}: ${maskedInstr}`
        ).toBe(false);
        expect(
          /[A-Z]{2,}\([^)]*[A-Z]\d/.test(maskedTitle),
          `Challenge Mode leaked unprefixed function formula in step.titleId for ${m.id}/${s.id}: ${maskedTitle}`
        ).toBe(false);
        expect(
          /[A-Z]{2,}\([^)]*[A-Z]\d/.test(maskedInstr),
          `Challenge Mode leaked unprefixed function formula in step.instructionMd for ${m.id}/${s.id}: ${maskedInstr}`
        ).toBe(false);
      }
      expect(
        /[A-Z]{2,}\([^)]*[A-Z]\d/.test(maskedCtx),
        `Challenge Mode leaked unprefixed function formula in businessContextMd for ${m.id}: ${maskedCtx}`
      ).toBe(false);
    }

    // Balanced unbackticked masking & adjacent backtick span integrity (zero half-masked fragments or tick collisions!)
    expect(maskFormulaSpoilersForChallenge("Menulis =SUM(B2:B6)/5 — jika kosong")).toBe(
      "Menulis [tulis rumus mandiri] — jika kosong"
    );
    expect(
      maskFormulaSpoilersForChallenge('Contoh =IF(A2>10; "Ya"; "Tidak") di B2')
    ).toBe("Contoh [tulis rumus mandiri] di B2");
    expect(
      maskFormulaSpoilersForChallenge("Subtotal (`E2:E6` = `B2*D2`) dan Grand Total (`E7` = `SUM(E2:E6)`)!")
    ).toBe(
      "Subtotal (`E2:E6` = **[tulis rumus mandiri]**) dan Grand Total (`E7` = **[tulis rumus mandiri]**)!"
    );
    expect(
      maskFormulaSpoilersForChallenge("Gunakan `-PMT($F$2/12, C2*12, B2)` agar positif.")
    ).toBe("Gunakan **[tulis rumus mandiri]** agar positif.");

    // Pure numeric rules/thresholds MUST remain intact for Challenge Mode solvability!
    expect(maskFormulaSpoilersForChallenge("Investasi awal `B2 = -100.000.000` dan batas `>= 90` serta selisih `=0`.")).toContain(
      "B2 = -100.000.000"
    );
    expect(maskFormulaSpoilersForChallenge("Investasi awal `B2 = -100.000.000` dan batas `>= 90` serta selisih `=0`.")).toContain(
      ">= 90"
    );
  });

  it("enforces DeepConceptPanel spoiler-shield in Challenge Mode (locking Section 3 & Pro box while keeping Section 1 & 2 readable) and unlocks cleanly when disabled", () => {
    for (const m of MISSIONS) {
      const shieldedHtml = renderToStaticMarkup(
        React.createElement(DeepConceptPanel, {
          missionTitle: m.titleId,
          lesson: m.deepLesson,
          sep: ";",
          spoilerShield: true,
          onSwitchToTutorial: () => {},
        })
      );

      // Decode common HTML entities before checking substring presence
      const unescapedShielded = shieldedHtml
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#x27;/g, "'");

      // Section 1 & Section 2 stay readable
      expect(unescapedShielded).toContain("1. Konsep Inti");
      expect(unescapedShielded).toContain(m.deepLesson.mathSection.titleId);
      // Shield banners & 1-click switch to Mode Tutorial button are present
      expect(unescapedShielded).toContain("Perisai Anti-Spoiler Mode Challenge Aktif");
      expect(unescapedShielded).toContain("Pindah ke Mode Tutorial");
      expect(unescapedShielded).toContain("Contoh Rumus Pro Dikunci (Mode Challenge)");

      // Exact Excel formula pattern & Pro formula MUST NOT leak in shielded markup
      const localizedPattern = canonicalToLocalized(
        m.deepLesson.excelMapping.formulaPatternCanonical,
        ";"
      );
      const localizedGood = canonicalToLocalized(
        m.deepLesson.whyUseThis.comparison.goodWayExample,
        ";"
      );
      expect(
        unescapedShielded.includes(localizedPattern),
        `DeepConceptPanel shielded mode leaked formulaPatternCanonical (${localizedPattern}) for ${m.id}`
      ).toBe(false);
      expect(
        unescapedShielded.includes(localizedGood),
        `DeepConceptPanel shielded mode leaked goodWayExample (${localizedGood}) for ${m.id}`
      ).toBe(false);
      expect(unescapedShielded).not.toContain("Urutan Kerja Excel");
      // No garbled half-masked fragments like `])/5`
      expect(unescapedShielded).not.toContain("[tulis rumus mandiri])/");
      // Section 2 variable rows containing Excel function syntax (e.g. FILTER(A2:C7, ...), EOMONTH(A2, B2)) must be shielded
      for (const v of m.deepLesson.mathSection.variables) {
        if (/[A-Za-z][A-Za-z0-9_.]*\s*\(/.test(v.excelRef)) {
          expect(
            unescapedShielded.includes(v.excelRef),
            `DeepConceptPanel shielded mode leaked Section 2 variable formula (${v.excelRef}) for ${m.id}`
          ).toBe(false);
        }
      }

      // Unlocked mode (Tutorial or after gradeResult?.passed) exposes Section 3 & Section 4 Pro box
      const unlockedHtml = renderToStaticMarkup(
        React.createElement(DeepConceptPanel, {
          missionTitle: m.titleId,
          lesson: m.deepLesson,
          sep: ";",
          spoilerShield: false,
        })
      );
      const unescapedUnlocked = unlockedHtml
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#x27;/g, "'");
      expect(unescapedUnlocked).toContain(localizedPattern);
      expect(unescapedUnlocked).toContain(localizedGood);
      expect(unescapedUnlocked).toContain("Urutan Kerja Excel");
    }
  });

  it("hides Theory tab, formula teaser, and unprefixed answer formulas in SpreadsheetStudio during Mock Exam across all 3 exam tasks", () => {
    for (const examSlug of ["t1-komisi-absolut-f4", "t2-sumifs-cabang", "t5-simulasi-kpr-pmt"]) {
      const examMission = MISSIONS.find((m) => m.slug === examSlug)!;
      const mockExamHtml = renderToStaticMarkup(
        React.createElement(
          BarcellStoreProvider,
          null,
          React.createElement(SpreadsheetStudio, {
            mission: examMission,
            isMockExam: true,
          })
        )
      );
      expect(mockExamHtml).not.toContain("Materi &amp; Matematika");
      expect(mockExamHtml).not.toContain("Rumus &amp; Alasan Pakai");
      expect(mockExamHtml).not.toContain("Konsep &amp; Persamaan Matematika");
      expect(mockExamHtml).not.toContain("Barcell Sensei (Sokratik)");
      expect(mockExamHtml).not.toContain(
        canonicalToLocalized(examMission.deepLesson.excelMapping.formulaPatternCanonical, ";")
      );
      expect(mockExamHtml).not.toContain("PMT($F$2/12");
    }

    const sampleMission = MISSIONS.find((m) => m.id === "t1-subtotal-ppn")!;
    const standardHtml = renderToStaticMarkup(
      React.createElement(
        BarcellStoreProvider,
        null,
        React.createElement(SpreadsheetStudio, {
          mission: sampleMission,
          isMockExam: false,
        })
      )
    );
    expect(standardHtml).toContain("Materi &amp; Matematika");
    expect(standardHtml).toContain("Rumus &amp; Alasan Pakai");
  });
});
