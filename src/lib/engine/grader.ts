import { expandRange, parseCellAddress, shiftFormulaReferences } from "./cell-coords";
import { inspectFormulaAst } from "./formula-ast";
import { localizeToCanonical } from "./regional-lexer";
import type {
  ArgSeparator,
  AstDiagnostic,
  CellValue,
  GradeResult,
  MissionDefinition,
  WorkbookSnapshot,
} from "./types";
import { evaluateWorkbook } from "./workbook-engine";

export interface GradeSubmissionMeta {
  hintsStageUsed?: 0 | 1 | 2 | 3;
  movesCount?: number;
  durationSec?: number;
}

export function cloneWorkbook(snapshot: WorkbookSnapshot): WorkbookSnapshot {
  return {
    activeSheet: snapshot.activeSheet,
    sheets: snapshot.sheets.map((s) => ({
      ...s,
      colWidths: s.colWidths ? { ...s.colWidths } : undefined,
      cells: Object.fromEntries(
        Object.entries(s.cells).map(([k, v]) => [k, { ...v }])
      ),
    })),
  };
}

export function valuesMatch(actual: CellValue, expected: CellValue): boolean {
  if (actual === expected) return true;
  if (typeof actual === "number" && typeof expected === "number") {
    const tol = Math.max(1e-4, Math.abs(expected) * 1e-4);
    return Math.abs(actual - expected) <= tol;
  }
  if (typeof actual === "boolean" && typeof expected === "boolean") {
    return actual === expected;
  }
  if (typeof actual === "string" && typeof expected === "string") {
    return actual === expected;
  }
  return false;
}

/**
 * Layer-1 Deterministic 5-Dimension AST Differential Grader (PRD.md §6.2).
 */
export function gradeMissionSubmission(
  mission: MissionDefinition,
  workbook: WorkbookSnapshot,
  meta: GradeSubmissionMeta = {}
): GradeResult {
  const { gradingRules } = mission;
  const targetSheetName = gradingRules.sheet ?? mission.initialWorkbook.activeSheet;
  const evaluated = evaluateWorkbook(workbook, ",");
  const evalSheet = evaluated.sheets[targetSheetName];
  const rawSheet = workbook.sheets.find((s) => s.name === targetSheetName);

  const diagnostics: AstDiagnostic[] = [];

  // === D1: Visible Output Equivalence ===
  const evaluatedTargetSummary: GradeResult["evaluatedTargetSummary"] = [];
  let visibleAllPass = true;

  for (const cell of gradingRules.targetCells) {
    const expected = gradingRules.expectedValues[cell];
    const actual = evalSheet?.cells[cell]?.value ?? null;
    const match = valuesMatch(actual, expected);
    if (!match) visibleAllPass = false;
    evaluatedTargetSummary.push({ cell, actual, expected, match });

    // Helpful whitespace & error diagnostics
    if (!match && actual === "#N/A") {
      // Check if any non-header cell in sheet has leading/trailing spaces
      const hasWhitespaceTrap = Object.values(rawSheet?.cells ?? {}).some(
        (c) => typeof c.raw === "string" && !c.raw.startsWith("=") && c.raw !== c.raw.trim()
      );
      if (hasWhitespaceTrap) {
        diagnostics.push({
          code: "TRAILING_WHITESPACE_NA",
          dimension: "D1",
          severity: "warning",
          cell,
          messageId: `Sel ${cell} menghasilkan #N/A. Ada spasi tersembunyi pada data kunci — cek panjang teks dengan LEN atau bersihkan dengan TRIM.`,
        });
      }
    }
  }

  // === D1b: Hidden Edge-Case Test Seeds ===
  let hiddenAllPass = true;
  if (visibleAllPass && gradingRules.hiddenTestSeeds.length > 0) {
    for (const seed of gradingRules.hiddenTestSeeds) {
      const patched = cloneWorkbook(workbook);
      const patchSheetName = seed.sheet ?? targetSheetName;
      const patchSheet = patched.sheets.find((s) => s.name === patchSheetName);
      if (!patchSheet) continue;

      for (const [cellAddr, val] of Object.entries(seed.cellPatches)) {
        const existing = patchSheet.cells[cellAddr];
        patchSheet.cells[cellAddr] = {
          ...(existing ?? {}),
          raw: val,
        };
      }

      const seedEval = evaluateWorkbook(patched, ",");
      const seedTargetSheet = seedEval.sheets[targetSheetName];
      for (const [checkCell, expectedVal] of Object.entries(seed.expectedValues)) {
        const actualVal = seedTargetSheet?.cells[checkCell]?.value ?? null;
        if (!valuesMatch(actualVal, expectedVal)) {
          hiddenAllPass = false;
          diagnostics.push({
            code: "STATIC_RANGE_MISSED_NEW_ROW",
            dimension: "D1",
            severity: "error",
            cell: checkCell,
            messageId: `Rumus Anda lulus data awal, tetapi gagal pada uji tersembunyi "${seed.seedName}" di sel ${checkCell}. Pastikan referensi dinamis dan menangani kasus tepi.`,
          });
          break;
        }
      }
      if (!hiddenAllPass) break;
    }
  }

  const d1Output = visibleAllPass && hiddenAllPass;

  // === D2: AST Structure & Anti-Hardcode ===
  let d2Structure = true;
  const formulaCellsToInspect: Array<{ cell: string; rawFormula: string }> = [];
  const allFoundFunctions = new Set<string>();

  for (const cell of gradingRules.targetCells) {
    const evalCell = evalSheet?.cells[cell];
    const raw = rawSheet?.cells[cell]?.raw;

    // If this cell is spilled from another formula cell (e.g. FILTER / SORT / UNIQUE), it's dynamic!
    if (evalCell?.spilledFrom) continue;

    if (typeof raw !== "string" || !raw.trim().startsWith("=")) {
      d2Structure = false;
      diagnostics.push({
        code: "STATIC_VALUE_OVERRIDE",
        dimension: "D2",
        severity: "error",
        cell,
        messageId: `Sel ${cell} berisi nilai manual (${raw ?? "kosong"}), bukan rumus. Mulai dengan '=' agar otomatis terhitung ulang.`,
      });
      continue;
    }

    const canonical = raw.trim();
    formulaCellsToInspect.push({ cell, rawFormula: canonical });
    const astInfo = inspectFormulaAst(canonical);
    for (const fn of astInfo.functions) allFoundFunctions.add(fn);

    // Check forbidden magic numeric literals (anti-hardcode)
    const forbiddenNums = gradingRules.astChecks.forbiddenNumericLiterals ?? [];
    for (const num of astInfo.numericLiterals) {
      if (forbiddenNums.some((f) => Math.abs(f - num) < 1e-9)) {
        d2Structure = false;
        diagnostics.push({
          code: "HARDCODED_MAGIC_NUM",
          dimension: "D2",
          severity: "error",
          cell,
          messageId: `Angka konstanta ${num} di ${cell} sudah tersedia pada sel input. Gunakan referensi sel (dan kunci F4 jika perlu) agar model tidak di-hardcode.`,
        });
      }
    }

    // Check forbidden functions
    for (const forb of gradingRules.astChecks.forbiddenFunctions ?? []) {
      if (astInfo.functions.includes(forb.toUpperCase())) {
        d2Structure = false;
        diagnostics.push({
          code: "FORBIDDEN_FN_USED",
          dimension: "D2",
          severity: "error",
          cell,
          messageId: `Fungsi ${forb.toUpperCase()} di ${cell} dilarang pada misi ini. Gunakan pendekatan modern yang diminta brief.`,
        });
      }
    }
  }

  // Required functions (must appear at least once across target formula cells)
  for (const reqFn of gradingRules.astChecks.requiredFunctions ?? []) {
    if (!allFoundFunctions.has(reqFn.toUpperCase())) {
      d2Structure = false;
      diagnostics.push({
        code: "MISSING_REQUIRED_FN",
        dimension: "D2",
        severity: "error",
        messageId: `Misi ini membutuhkan fungsi ${reqFn.toUpperCase()} agar struktur rumus memenuhi standar profesional.`,
      });
    }
  }

  // === D3: Anchor / Autofill Invariance ===
  let d3AnchorInvariance = true;
  if (gradingRules.astChecks.requireAnchorInvarianceOnRange) {
    const rangeCells = expandRange(gradingRules.astChecks.requireAnchorInvarianceOnRange);
    if (rangeCells.length >= 2) {
      const originCell = rangeCells[0];
      const originRaw = rawSheet?.cells[originCell]?.raw;
      const originParsed = parseCellAddress(originCell);

      if (typeof originRaw === "string" && originRaw.trim().startsWith("=") && originParsed) {
        const autofillWb = cloneWorkbook(workbook);
        const afSheet = autofillWb.sheets.find((s) => s.name === targetSheetName);
        if (afSheet) {
          for (let i = 1; i < rangeCells.length; i++) {
            const destAddr = rangeCells[i];
            const destParsed = parseCellAddress(destAddr);
            if (!destParsed) continue;
            const shifted = shiftFormulaReferences(
              originRaw.trim(),
              destParsed.row - originParsed.row,
              destParsed.col - originParsed.col
            );
            afSheet.cells[destAddr] = {
              ...(afSheet.cells[destAddr] ?? {}),
              raw: shifted,
            };
          }

          const afEval = evaluateWorkbook(autofillWb, ",");
          const afEvalSheet = afEval.sheets[targetSheetName];
          const originExpected = gradingRules.expectedValues[originCell];
          const originActual = afEvalSheet?.cells[originCell]?.value ?? null;

          if (valuesMatch(originActual, originExpected)) {
            for (let i = 1; i < rangeCells.length; i++) {
              const checkAddr = rangeCells[i];
              if (!(checkAddr in gradingRules.expectedValues)) continue;
              const act = afEvalSheet?.cells[checkAddr]?.value ?? null;
              const exp = gradingRules.expectedValues[checkAddr];
              if (!valuesMatch(act, exp)) {
                d3AnchorInvariance = false;
                diagnostics.push({
                  code: "UNANCHORED_AUTOFILL",
                  dimension: "D3",
                  severity: "error",
                  cell: originCell,
                  messageId: `Rumus di ${originCell} benar untuk baris pertama, tetapi referensi ikut bergeser saat di-autofill ke ${checkAddr}. Kunci referensi tetap dengan F4 ($).`,
                });
                break;
              }
            }
          }
        }
      } else {
        d3AnchorInvariance = false;
      }
    }
  }

  // === D4: Formula Hygiene & Modernity ===
  let d4Hygiene = true;
  const maxIfDepth = gradingRules.astChecks.maxNestedIfDepth ?? 3;
  const requiredUpper = new Set(
    (gradingRules.astChecks.requiredFunctions ?? []).map((f) => f.toUpperCase())
  );

  for (const { cell, rawFormula } of formulaCellsToInspect) {
    const info = inspectFormulaAst(rawFormula);
    if (info.hasVlookupApproxTrap) {
      d4Hygiene = false;
      diagnostics.push({
        code: "VLOOKUP_APPROX_TRAP",
        dimension: "D4",
        severity: "warning",
        cell,
        messageId: `VLOOKUP di ${cell} tidak mengunci argumen ke-4 (FALSE/0) sehingga memakai approximate match. Kode salah bisa mengembalikan data lain!`,
      });
    }
    if (info.maxIfDepth > maxIfDepth) {
      d4Hygiene = false;
      diagnostics.push({
        code: "EXCESS_NESTED_IF",
        dimension: "D4",
        severity: "warning",
        cell,
        messageId: `Terlalu banyak IF bersarang (${info.maxIfDepth} level) di ${cell}. Gunakan IFS, SWITCH, atau XLOOKUP agar mudah diaudit.`,
      });
    }
    if (
      gradingRules.astChecks.requireModernLookup &&
      info.functions.includes("VLOOKUP") &&
      !info.functions.includes("XLOOKUP") &&
      !(info.functions.includes("INDEX") && info.functions.includes("MATCH"))
    ) {
      d4Hygiene = false;
      diagnostics.push({
        code: "VLOOKUP_INDEX_FRAGILE",
        dimension: "D4",
        severity: "warning",
        cell,
        messageId: `Pertimbangkan XLOOKUP atau INDEX+MATCH di ${cell} agar tidak rapuh saat kolom baru disisipkan.`,
      });
    }
    for (const vol of info.volatileFunctions) {
      if (!requiredUpper.has(vol)) {
        d4Hygiene = false;
        diagnostics.push({
          code: "VOLATILE_OVERUSE",
          dimension: "D4",
          severity: "warning",
          cell,
          messageId: `Fungsi volatile ${vol} di ${cell} memicu kalkulasi ulang penuh setiap kali sheet berubah.`,
        });
      }
    }
  }

  // === D5: Efficiency ===
  const hintsUsed = meta.hintsStageUsed ?? 0;
  let d5Efficiency = true;
  if (hintsUsed > gradingRules.efficiencyTarget.maxHintsStage) {
    d5Efficiency = false;
    diagnostics.push({
      code: "STAGE3_HINT_CAP",
      dimension: "D5",
      severity: "info",
      messageId:
        "Anda membuka kerangka petunjuk Tahap 3, sehingga percobaan ini dibatasi maksimal ★2. Ulangi sekali lagi tanpa Tahap 3 untuk meraih ★3!",
    });
  }

  let stars: 0 | 1 | 2 | 3 = 0;
  if (d1Output) {
    stars = 1;
    if (d2Structure && d3AnchorInvariance) {
      stars = 2;
      if (d4Hygiene && d5Efficiency) {
        stars = 3;
      }
    }
  }

  if (stars === 3) {
    diagnostics.unshift({
      code: "MASTERY_3_STAR",
      dimension: "D5",
      severity: "success",
      messageId:
        "Sempurna ★3! Output akurat di seluruh hidden seed, struktur AST bersih tanpa hardcode, dan referensi tahan autofill.",
    });
  } else if (stars === 2 && diagnostics.length === 0) {
    diagnostics.unshift({
      code: "MASTERY_2_STAR",
      dimension: "D2",
      severity: "success",
      messageId: "Bagus ★2! Rumus dinamis & tahan autofill.",
    });
  } else if (!d1Output && diagnostics.length === 0) {
    const firstMismatch = evaluatedTargetSummary.find((t) => !t.match);
    diagnostics.push({
      code: "OUTPUT_MISMATCH",
      dimension: "D1",
      severity: "error",
      cell: firstMismatch?.cell,
      messageId: firstMismatch
        ? `Hasil di sel ${firstMismatch.cell} (${String(firstMismatch.actual ?? "kosong")}) belum sesuai dengan target yang diharapkan. Buka Formula X-Ray untuk memeriksa langkah evaluasi.`
        : "Output belum sesuai dengan target misi.",
    });
  }

  const efficiencyScore = Math.max(
    0,
    Math.min(
      100,
      stars * 30 + (d4Hygiene ? 5 : 0) + (hintsUsed === 0 ? 5 : 0)
    )
  );

  return {
    passed: stars >= 1,
    stars,
    dimensions: {
      d1Output,
      d2Structure,
      d3AnchorInvariance,
      d4Hygiene,
      d5Efficiency,
    },
    diagnostics,
    efficiencyScore,
    evaluatedTargetSummary,
  };
}

/**
 * Extracts balanced candidate `=...` Excel formulas from freeform text (LLM hints, prose, markdown)
 * without swallowing trailing prose parentheses, and supports comparison operators (<, <=, <>),
 * unary prefixes (=-PMT(...)), and parenthesized arithmetic (=B2*(1-$F$1)).
 */
export function extractFormulaCandidates(text: string): string[] {
  const candidates: string[] = [];
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    const prev = i > 0 ? text[i - 1] : "";
    const isFormulaStart =
      ch === "=" &&
      (i === 0 || /[\s`("':[]/.test(prev)) &&
      i + 1 < text.length &&
      /[A-Za-z0-9_($\-+❬]/.test(text[i + 1]);

    if (!isFormulaStart) {
      i++;
      continue;
    }

    let j = i + 1;
    let parenDepth = 0;
    let braceDepth = 0;
    let inStr = false;
    let inPlaceholder = false;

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
      if (inPlaceholder) {
        if (c === "❭") inPlaceholder = false;
        j++;
        continue;
      }
      if (c === '"') {
        inStr = true;
        j++;
        continue;
      }
      if (c === "❬") {
        inPlaceholder = true;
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
      if (c === "{") {
        braceDepth++;
        j++;
        continue;
      }
      if (c === "}") {
        if (braceDepth === 0) break;
        braceDepth--;
        j++;
        continue;
      }
      if (c === "`" || c === "\n" || c === "\r") break;

      if (parenDepth === 0 && braceDepth === 0) {
        // Sentence-ending punctuation outside parens/strings terminates formula
        if (
          (c === "." || c === "?" || c === "!") &&
          (j + 1 >= text.length || /[\s`"')]/.test(text[j + 1]))
        ) {
          break;
        }
        // Whitespace outside parens ends formula unless connecting operators
        if (/\s/.test(c)) {
          let k = j;
          while (k < text.length && /\s/.test(text[k])) k++;
          const nextCh = text[k] ?? "";
          const prevCh = text[j - 1] ?? "";
          const opChars = "+-*/^&=<>";
          if (!opChars.includes(nextCh) && !opChars.includes(prevCh)) {
            break;
          }
        }
      }

      j++;
    }

    const candidate = text.slice(i, j).trim();
    // Must contain at least a function call `(` or an operator/cell ref (not bare `=10` or `=A`)
    if (
      candidate.length >= 3 &&
      (candidate.includes("(") || /[+\-*/^&]/.test(candidate.slice(1)) || /\$?[A-Za-z]{1,3}\$?\d+/.test(candidate))
    ) {
      candidates.push(candidate);
    }

    i = Math.max(i + 1, j);
  }

  return candidates;
}

/**
 * Server/Client Anti-Spoiler Validator for Barcell Sensei (PRD.md §6.2).
 * Extracts any `=...` formula candidates from text and verifies none pass D1 on the active mission.
 */
export function validateAntiSpoilerHint(
  mission: MissionDefinition,
  candidateText: string,
  sep: ArgSeparator = ","
): { safe: boolean; leakedFormula?: string } {
  const matches = extractFormulaCandidates(candidateText);
  if (matches.length === 0) return { safe: true };

  const targetSheetName = mission.gradingRules.sheet ?? mission.initialWorkbook.activeSheet;
  const firstTarget = mission.gradingRules.targetCells[0];
  if (!firstTarget) return { safe: true };

  const anglePlaceholderRe = /<[A-Za-z_][A-Za-z0-9_\s-]*>/;

  for (const rawCandidate of matches) {
    // Placeholders like ❬nilai_dicari❭ or <range_data> are intentional Stage-3 skeletons,
    // whereas real comparison operators (<, <=, <>) MUST still be evaluated!
    if (
      rawCandidate.includes("❬") ||
      rawCandidate.includes("❭") ||
      anglePlaceholderRe.test(rawCandidate)
    ) {
      continue;
    }

    // Try both active sep and opposite sep in case an LLM leaked using ',' during ';' mode (or vice versa)
    const canonicalCandidates = Array.from(
      new Set([
        localizeToCanonical(rawCandidate.trim(), sep),
        localizeToCanonical(rawCandidate.trim(), sep === ";" ? "," : ";"),
      ])
    );

    for (const canonical of canonicalCandidates) {
      const anchorRange = mission.gradingRules.astChecks.requireAnchorInvarianceOnRange;

      if (anchorRange) {
        // Autofill mission: check if autofilling candidate across the entire anchor range passes D1
        const rangeCells = expandRange(anchorRange);
        const originCell = rangeCells[0] ?? firstTarget;
        const originParsed = parseCellAddress(originCell);
        const probe = cloneWorkbook(mission.initialWorkbook);
        const sheet = probe.sheets.find((s) => s.name === targetSheetName);
        if (!sheet || !originParsed) continue;

        sheet.cells[originCell] = { ...(sheet.cells[originCell] ?? {}), raw: canonical };
        for (const rc of rangeCells.slice(1)) {
          const p = parseCellAddress(rc);
          if (!p) continue;
          sheet.cells[rc] = {
            ...(sheet.cells[rc] ?? {}),
            raw: shiftFormulaReferences(
              canonical,
              p.row - originParsed.row,
              p.col - originParsed.col
            ),
          };
        }

        const evalRes = evaluateWorkbook(probe, ",");
        const checkedCells = rangeCells.filter((c) => c in mission.gradingRules.expectedValues);
        if (
          checkedCells.length > 0 &&
          checkedCells.every((c) =>
            valuesMatch(
              evalRes.sheets[targetSheetName]?.cells[c]?.value ?? null,
              mission.gradingRules.expectedValues[c]
            )
          )
        ) {
          return { safe: false, leakedFormula: rawCandidate };
        }
      } else {
        // Independent target cells or single-origin Dynamic Array spill:
        // Flag if candidate solves ANY target cell (or spills to match firstTarget)
        for (const tc of mission.gradingRules.targetCells) {
          const probe = cloneWorkbook(mission.initialWorkbook);
          const sheet = probe.sheets.find((s) => s.name === targetSheetName);
          if (!sheet) continue;
          sheet.cells[tc] = { ...(sheet.cells[tc] ?? {}), raw: canonical };
          const evalRes = evaluateWorkbook(probe, ",");
          const checkVal = evalRes.sheets[targetSheetName]?.cells[tc]?.value ?? null;
          const expectedVal = mission.gradingRules.expectedValues[tc];
          if (valuesMatch(checkVal, expectedVal)) {
            return { safe: false, leakedFormula: rawCandidate };
          }
        }
      }
    }
  }

  return { safe: true };
}
