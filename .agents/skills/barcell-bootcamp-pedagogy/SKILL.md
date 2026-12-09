---
name: barcell-bootcamp-pedagogy
description: >-
  Use when authoring Barcell bootcamp missions across Tiers 0-5 (including DeepLessonSpec math + Excel
  syntax + rationale), tuning the 5-dimension Layer-1 AST Differential Grader, updating the 3-Star
  mastery rubric, computing the 6-Axis Skill Radar or FSRS-lite Daily Drill intervals, enforcing
  Barcell Sensei anti-spoiler checks, or building seeded Personal Readiness Mock Exams.
---

# Barcell Bootcamp Pedagogy, Grading & Retention

Authoritative spec: [`PRD.md §3`–`§4`, `§6`–`§7`](../../../PRD.md). Complete `MissionSpec` TypeScript contracts, top-10 AST antipattern detectors, Skill Radar equations, and anti-spoiler validation rules live in [`references/mission-schema-and-grading.md`](./references/mission-schema-and-grading.md).

## Core Principle

**Grade conceptual understanding, never lucky output.** A formula that happens to produce the right number in `D2` via hardcoding or unanchored references MUST be caught by Layer-1 AST & Autofill Invariance diagnostics before awarding `★2`/`★3`.

## Quick Reference

| Dimension | Check | Star Gate |
|---|---|---|
| D1 Output Equivalence | Visible cells **and** hidden edge-case test seeds pass | Required for `★1` |
| D2 AST Structure | Formula (not static override), no magic hardcoded constants, required/forbidden functions | Required for `★2` |
| D3 Autofill Invariance | Simulated autofill across target range still evaluates correctly (catches missing `$`) | Required for `★2` |
| D4 Formula Hygiene | No `VLOOKUP` approx trap, no nested `IF > 3` where cleaner function applies, no excess volatiles | Required for `★3` |
| D5 Efficiency | Within move/time target and without Stage-3 skeleton hint | Required for `★3` |

## Invariants

1. **Zero Hearts / Zero Frustration:** Unlimited retries; errors always guide the learner into Formula X-Ray or AST diagnostics.
2. **Every Lookup/Aggregation Mission Needs Hidden Seeds:** Include at least one hidden seed mutating inputs, testing empty/whitespace/not-found edge cases, or appending a new row.
3. **Barcell Sensei Anti-Spoiler Gate:** Extract any `=...` formula candidates from LLM output and run D1; if any candidate passes D1, discard it and return the curator's Socratic hint for that stage.
4. **Every Mission & Playbook Function Carries `DeepLessonSpec`:** Every mission (`Tier 0`–`5`) MUST provide `deepLesson` (`conceptOverviewId`, `mathSection` equation + variable mapping + worked example, `excelMapping` + execution steps, `whyUseThis` Bad-vs-Pro comparison + use cases + pitfall).
5. **Browser-Safe Shortcut Dojo:** Exclude browser-reserved combos (`Ctrl+W`, `Ctrl+T`, `Ctrl+N`) from live grading and keep Windows/macOS keymap parity.

## Common Mistakes

- **Authoring missions whose reference solution fails its own grader:** Every mission in `src/data/` MUST be verified by a Vitest integrity test proving its reference solution scores `★3`.
- **Leaking answers in Stage 1 or Stage 2 hints:** Stage 3 uses `❬placeholder❭` tokens, never real solved cell coordinates.
