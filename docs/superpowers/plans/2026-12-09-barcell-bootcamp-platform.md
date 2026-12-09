# Barcell Personal Interactive Excel Bootcamp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **Barcell**, a personal, non-commercial, deeply interactive Excel Bootcamp & Practice Lab web application (Pemula → Professional) using Next.js App Router, TypeScript, Tailwind CSS v4, HyperFormula + Custom Excel 365 AST Pack, PowerTools Simulators, Local-First `IndexedDB`, and Personal Supabase Cloud Sync (Opsi B).

**Architecture:** Modular separation between pure deterministic TypeScript engines (`src/lib/engine/*` — lexer, AST parser, Excel 365 spill engine, X-Ray stepper, 5-dimension AST grader, Pivot, Power Query, Office Scripts/VBA sandbox, What-If Goal Seek, FSRS-lite, Skill Radar, `.xlsx` pipeline), declarative Indonesian bootcamp content (`src/data/*`), Local-First Dexie + Personal Supabase Drizzle sync (`src/lib/storage/*`, `src/lib/sync/*`, `src/db/*`), and tactile Dual Light/Dark UI workspaces (`src/components/*`, `src/app/*`).

**Tech Stack:** Next.js App Router, React 19, TypeScript, Tailwind CSS v4, `lucide-react`, `next-themes`, `hyperformula`, `exceljs`, `dexie`, `drizzle-orm`, `@supabase/supabase-js`, `@supabase/ssr`, `cmdk`, `react-resizable-panels`, `zod`, `vitest`.

**Spec:** [`PRD.md`](../../../PRD.md) & [`design-system/barcell/MASTER.md`](../../../design-system/barcell/MASTER.md)

## Global Constraints

- Brand name is **Barcell** everywhere; zero references to SheetCraft, pricing/Freemium paywalls, Midtrans/Xendit billing, B2B organizations/cohorts, or public leaderboards.
- 100% of curriculum Tiers 1–5, 4 Career Labs, PowerTools Simulators, and Barcell Sensei are unlocked without paywalls or hearts/energy limits.
- Canonical internal formula representation (`,` argument separator, `.` decimal); localized `,` ↔ `;` happens strictly at the UI seam without mutating string literals.
- WCAG 2.2 AA contrast in both Light (`#0F766E`/`#FFFFFF`, `#C2410C`/`#FFFFFF`) and Dark (`#2DD4BF`/`#042F2E`, `#FB923C`/`#1C1917`); zero emojis as structural UI icons (`lucide-react` exclusively); `tabular-nums` on all grid cells, timers, and XP counters.
- Graceful offline fallback: full app works locally in `IndexedDB` even when Supabase or LLM env vars are unset.

## Review Focus

1. **String literals & decimals during `,` ↔ `;` toggle:** Formulas like `=IF(A2>1,5;"Rp 1.500,00";"OK")` must round-trip cleanly without corrupting text inside quotes or array constants `{1,2;3,4}`.
2. **Dynamic Array `#SPILL!` collision:** When `FILTER` or `SEQUENCE` outputs a multi-cell range over an already occupied cell, the engine must return `#SPILL!` without overwriting existing data.
3. **Autofill Anchor Invariance (D3) false positives:** A formula `=B2*C2` that passes on `D2` alone MUST fail D3 when simulated autofill down `D2:D6` shifts the fixed rate reference `C2` instead of `$C$2`.
4. **Infinite loop / hostile script bounds:** Both Office Scripts (`> 50,000` ops) and Guided VBA (`> 100,000` iterations) must terminate cleanly with a clear Indonesian error message instead of freezing the tab.
5. **Idempotent Guest-to-Cloud Merge conflicts:** Replaying the same `client_sync_id` must not double-count XP or attempts, and overwriting a newer cloud workbook draft must archive the old snapshot instead of dropping it.

---

### Task 1: Project Scaffold, Tooling & Design Token Bridge

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.env.example`, `.gitignore`
- Create: `src/app/globals.css`, `src/app/layout.tsx`, `src/components/providers.tsx`

**Interfaces:**
- Produces: Configured Next.js + Tailwind v4 + Vitest workspace with Barcell Light/Dark CSS tokens loaded from `design-system/barcell/tokens.css`.

- [x] **Step 1:** Initialize `package.json`, TypeScript strict config, Tailwind v4 PostCSS config, and Vitest config.
- [x] **Step 2:** Install dependencies and verify `npx vitest run` & `npx tsc --noEmit` boot cleanly.
- [x] **Step 3:** Wire `Plus Jakarta Sans` + `JetBrains Mono`, `next-themes` provider, and Barcell semantic token `@theme` bridge in `src/app/globals.css`.

### Task 2: Regional Lexer, Cell Coordinates, `F4` Cycler & Formula AST Parser

**Files:**
- Create: `src/lib/engine/regional-lexer.ts`, `src/lib/engine/cell-coords.ts`, `src/lib/engine/formula-ast.ts`
- Test: `src/lib/engine/__tests__/lexer-and-ast.test.ts`

**Interfaces:**
- Produces: `canonicalToLocalized(formula, sep)`, `localizeToCanonical(formula, sep)`, `parseCellRef(ref)`, `shiftFormulaReferences(formula, dRow, dCol)`, `cycleF4AtCursor(formula, cursorPos)`, `parseFormulaAst(canonicalFormula)`, `extractFormulaReferences(canonicalFormula)`.

- [x] **Step 1:** Write failing unit tests covering `,`/`;` round-trip, quoted strings, decimals, arrays, unbalanced quotes, `F4` 4-state cycle on single cells & ranges, autofill reference shifting, AST parsing, and 6-slot reference extraction.
- [x] **Step 2:** Implement `regional-lexer.ts`, `cell-coords.ts`, and `formula-ast.ts`.
- [x] **Step 3:** Run `npx vitest run src/lib/engine/__tests__/lexer-and-ast.test.ts` and verify all pass.

### Task 3: Hybrid HyperFormula + Excel 365 AST Pack, Workbook Engine & Formula X-Ray

**Files:**
- Create: `src/lib/engine/types.ts`, `src/lib/engine/excel365-pack.ts`, `src/lib/engine/workbook-engine.ts`
- Test: `src/lib/engine/__tests__/workbook-and-e365.test.ts`

**Interfaces:**
- Consumes: `cell-coords.ts`, `formula-ast.ts`, `regional-lexer.ts`
- Produces: `WorkbookEngine`, `evaluateWorkbook(snapshot)`, `buildXRaySteps(snapshot, sheet, cell, sep)`, `getCellDependents(snapshot, sheet, cell)`.

- [x] **Step 1:** Write failing tests for HyperFormula core functions, `XLOOKUP`, `XMATCH`, `FILTER`, `SORT`, `SORTBY`, `UNIQUE`, `SEQUENCE`, `TEXTSPLIT`, `TEXTBEFORE`, `TEXTAFTER`, `VSTACK`, `HSTACK`, `TAKE`, `DROP`, `LET`, `LAMBDA`, `#SPILL!` collision safety, and leaf-to-root Formula X-Ray evaluation.
- [x] **Step 2:** Implement `types.ts`, `excel365-pack.ts`, and `workbook-engine.ts`.
- [x] **Step 3:** Run `npx vitest run src/lib/engine/__tests__/workbook-and-e365.test.ts` and verify all pass.

### Task 4: Layer-1 5-Dimension AST Differential Grader & Anti-Spoiler Validator

**Files:**
- Create: `src/lib/engine/grader.ts`
- Test: `src/lib/engine/__tests__/grader.test.ts`

**Interfaces:**
- Consumes: `workbook-engine.ts`, `formula-ast.ts`, `cell-coords.ts`
- Produces: `gradeMissionSubmission(mission, workbook, meta)`, `validateAntiSpoilerHint(mission, candidateText, sep)`.

- [x] **Step 1:** Write failing tests covering D1 visible & hidden test seeds, D2 anti-hardcode & static value override, D3 autofill anchor invariance, D4 `VLOOKUP` approx trap & nested `IF > 3`, D5 hint stage 3 star cap, and anti-spoiler rejection of D1-passing leaked formulas.
- [x] **Step 2:** Implement `grader.ts`.
- [x] **Step 3:** Run `npx vitest run src/lib/engine/__tests__/grader.test.ts` and verify all pass.

### Task 5: PowerTools Bootcamp Simulators (Pivot, Power Query ETL, Automation/VBA, What-If, FSRS, Skill Radar, Seeded Exam, `.xlsx` Pipeline)

**Files:**
- Create: `src/lib/engine/pivot-engine.ts`, `src/lib/engine/power-query-engine.ts`, `src/lib/engine/automation-sandbox.ts`, `src/lib/engine/whatif-engine.ts`, `src/lib/engine/fsrs-lite.ts`, `src/lib/engine/skill-radar.ts`, `src/lib/engine/seeded-mutation.ts`, `src/lib/engine/xlsx-pipeline.ts`
- Test: `src/lib/engine/__tests__/simulators-and-pedagogy.test.ts`

**Interfaces:**
- Produces: `computePivotTable`, `runPowerQueryPipeline`, `generatePowerQueryMCode`, `runOfficeScriptSandbox`, `runGuidedVbaTrace`, `solveGoalSeek`, `buildSensitivityTable`, `scheduleFsrsReview`, `computeSkillRadar`, `mutateExamWorkbook`, `exportWorkbookToXlsx`, `importWorkbookFromXlsx`.

- [x] **Step 1:** Write failing tests for all simulators including loop/operation caps, Refresh Simulation, M-code output, Goal Seek convergence, FSRS intervals, Skill Radar decay, seeded determinism, and `.xlsx` round-trip + size guardrails.
- [x] **Step 2:** Implement all simulator & pedagogy modules.
- [x] **Step 3:** Run `npx vitest run src/lib/engine/__tests__/simulators-and-pedagogy.test.ts` and verify all pass.

### Task 6: Bootcamp Curriculum Data (Tiers 1–5, Clinic, Dojo, Labs, Playbook 60+ Functions, Capstones) & Integrity Tests

**Files:**
- Create: `src/data/curriculum.ts`, `src/data/playbook.ts`, `src/data/bootcamp-labs.ts`
- Test: `src/data/__tests__/curriculum-integrity.test.ts`

**Interfaces:**
- Consumes: `grader.ts`, `workbook-engine.ts`, `pivot-engine.ts`, `power-query-engine.ts`
- Produces: Complete declarative mission, clinic, dojo, drill, placement, lab, capstone, and 60+ Playbook datasets.

- [x] **Step 1:** Author rich Indonesian business datasets and missions across Tiers 1–5 + 4 Career Labs + 60+ Playbook functions.
- [x] **Step 2:** Write automated integrity test verifying EVERY guided/clinic/capstone mission's reference solution passes Layer-1 Grader with `★3`, every `skillWeights` sums to `1.0`, and every Playbook example evaluates without unexpected errors.
- [x] **Step 3:** Run `npx vitest run src/data/__tests__/curriculum-integrity.test.ts` and verify 100% pass.

### Task 7: Local-First Dexie Store, Personal Supabase + Drizzle Schema & Idempotent Sync API

**Files:**
- Create: `src/db/schema.ts`, `supabase/migrations/0001_barcell_personal_schema.sql`, `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/sync/merge-logic.ts`, `src/lib/storage/dexie-db.ts`, `src/lib/storage/store.tsx`, `src/app/api/sync/merge/route.ts`, `src/app/api/coach/hint/route.ts`
- Test: `src/lib/sync/__tests__/merge-logic.test.ts`

**Interfaces:**
- Produces: `mergeLocalAndCloudState`, `useBarcellStore`, `POST /api/sync/merge`, `POST /api/coach/hint`, personal Supabase RLS schema.

- [x] **Step 1:** Write failing unit tests for idempotent merge (`client_sync_id` dedup, max-star wins, conflict archive creation, XP & streak recomputation).
- [x] **Step 2:** Implement Drizzle schema, SQL RLS migration, Supabase helpers, merge logic, Dexie store, React context, and Next.js Route Handlers.
- [x] **Step 3:** Run `npx vitest run src/lib/sync/__tests__/merge-logic.test.ts` and verify all pass.

### Task 8: Pedagogical Spreadsheet Studio UI, Global Chrome & All Dynamic Bootcamp Pages

**Files:**
- Create: `src/lib/audio.ts`, `src/components/layout/AppNavbar.tsx`, `src/components/layout/CommandPalette.tsx`, `src/components/layout/LiveKeystrokeHud.tsx`
- Create: `src/components/studio/SpreadsheetGrid.tsx`, `src/components/studio/SvgDataFlowOverlay.tsx`, `src/components/studio/FormulaBar.tsx`, `src/components/studio/FormulaXRayDrawer.tsx`, `src/components/studio/MobileSmartFormulaDeck.tsx`, `src/components/studio/SpreadsheetStudio.tsx`
- Create: `src/components/charts/SkillRadarChart.tsx`, `src/components/charts/ActivityHeatmap.tsx`
- Create: Pages in `src/app/` (`/`, `/dashboard`, `/tracks`, `/placement`, `/learn/[tier]/[missionSlug]`, `/dojo`, `/clinic`, `/clinic/[missionSlug]`, `/labs`, `/labs/pivot`, `/labs/power-query`, `/labs/automation`, `/drill`, `/playbook`, `/playbook/[fn]`, `/capstone`, `/capstone/[slug]`, `/exam`, `/settings`)

- [x] **Step 1:** Build reusable Studio components with SVG Data-Flow Connectors, Formula X-Ray, Autocomplete, `F4` cycler, `F6` escape, and Mobile Smart Formula Deck.
- [x] **Step 2:** Build all dynamic bootcamp routes ensuring zero commercial copy, zero emojis as UI icons, dual Light/Dark WCAG AA fidelity, and interactive depth across every page.
- [x] **Step 3:** Run full Vitest suite, `npx tsc --noEmit`, `npm run build`, and live HTTP verification across all routes.
