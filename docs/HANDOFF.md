# Barcell — Session Handoff Document

**Written:** 2026-12-09 23:05 WIB (`Asia/Jakarta`)  
> **Note for next agent:** Every claim below was verified at the timestamp above, but repository state, dependencies, or environment configuration may have moved on. Check `git status`, `npm test`, `npm run typecheck`, and `.env.local` before acting.

---

## 1. Current State Summary

The workspace was cleanly rebranded from `SheetCraft` to **Barcell** (`/Users/fatkhulbarri/Github/Barcell`, git initialized on `main`) implementing **Opsi B — Personal Interactive Excel Bootcamp + Personal Supabase Cloud Sync (Zero Commercial / Zero B2B Bloat)**:

- **Specs, Design System & Plan:**
  - PRD v2.0: [`PRD.md`](../PRD.md)
  - Design System (WCAG 2.2 AA Dual Light/Dark): [`design-system/barcell/MASTER.md`](../design-system/barcell/MASTER.md), [`tokens.css`](../design-system/barcell/tokens.css), [`tokens.json`](../design-system/barcell/tokens.json), [`preview.html`](../design-system/barcell/preview.html), [`pages/spreadsheet-studio.md`](../design-system/barcell/pages/spreadsheet-studio.md), [`pages/bento-dashboard.md`](../design-system/barcell/pages/bento-dashboard.md)
  - Implementation Plan: [`docs/superpowers/plans/2026-12-09-barcell-bootcamp-platform.md`](./superpowers/plans/2026-12-09-barcell-bootcamp-platform.md)
- **Modular Project Skills (`.agents/skills/`):**
  - `barcell-architecture`, `barcell-spreadsheet-engine`, `barcell-bootcamp-pedagogy`, `barcell-ui-ux` (each with `SKILL.md` + `references/*.md`).
- **Next.js App Router Web App (`src/`):**
  - Core Engine (`src/lib/engine/`): Regional `,`↔`;` Lexer, Cell Coords & `F4` 4-State Cycler, Formula AST Parser, Hybrid `HyperFormula` + Custom Excel 365 AST Pack (`XLOOKUP`, `XMATCH`, `FILTER`, `SORT`, `SORTBY`, `UNIQUE`, `SEQUENCE`, `TEXTSPLIT`, `TEXTBEFORE`, `TEXTAFTER`, `VSTACK`, `HSTACK`, `TAKE`, `DROP`, `LET`, `LAMBDA`, `IFS`, `SWITCH`, `AVERAGEIFS`, `#SPILL!` collision safety), Formula X-Ray Stepper, Layer-1 5-Dimension AST Differential Grader + Anti-Spoiler Validator, Pivot Engine, Power Query ETL + M-Code + Refresh Simulation, Bounded Office Scripts TS & Guided VBA Execution Trace, What-If Goal Seek & 2D Sensitivity Heatmap, FSRS-Lite, 6-Axis Skill Radar, Seeded Exam Mutation (`mulberry32`), and real `ExcelJS` `.xlsx` Import/Export.
  - Content (`src/data/`): 17 fully graded Indonesian missions (Tier 1–5, Bosses, 4 Broken Sheet Clinic cases, 2 Capstones `.xlsx`), 2 Shortcut Dojo arenas, 3 Pivot challenges, 2 Power Query ETL labs with Month-2 refresh data, 8-question Adaptive Placement Test, 10 Daily Drill FSRS cards, and 68 Interactive Formula Playbook functions.
  - Storage & Personal Cloud Sync: Dexie `IndexedDB` (`barcell_sandbox_v1`) + Drizzle schema (`src/db/schema.ts`) + Supabase RLS SQL migration (`supabase/migrations/0001_barcell_personal_schema.sql`) + `POST /api/sync/merge` + `POST /api/coach/hint`.
  - Verification at handoff: `npm run typecheck` (0 errors), `npm test` (7 test files / 34 tests passed), `npm run build` (106/106 routes compiled), live `next start` HTTP smoke test (21/21 routes HTTP 200 + API lockout HTTP 403).

---

## 2. Immediate Next Steps for Next Session

1. **Connect Personal Supabase Credentials (Optional Opsi B activation):**
   - Copy `.env.example` → `.env.local`, populate `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`, run [`supabase/migrations/0001_barcell_personal_schema.sql`](../supabase/migrations/0001_barcell_personal_schema.sql) in Supabase SQL Editor, and test Magic Link sign-in + real cloud merge from `/settings`.
2. **Browser E2E & Mobile Viewport Visual Audit:**
   - Run Playwright/browser tests at `1440×900` and `375×812` across Light & Dark themes to verify real pointer drag on Fill Handle, SVG Data-Flow Connector alignment during grid scroll, `MobileSmartFormulaDeck` touch targets, and Shortcut Dojo live keyboard capture.
3. **Web Worker Offloading (Performance Scaling):**
   - Move `evaluateWorkbook`, `computePivotTable`, `runOfficeScriptSandbox`, and `exportWorkbookToXlsx` behind dedicated Web Workers (`engine.worker.ts`, `sandbox.worker.ts`, `xlsx.worker.ts`) with main-thread watchdog termination when scaling to `10,000+`-row user-imported `.xlsx` workbooks.
4. **Expand Playbook & Bootcamp Depth:**
   - Expand Playbook from 68 to 150+ functions, add Merge/Append Queries in Power Query Lab, and add more Tier 3–5 missions (e.g. `XIRR`/`XNPV`, `MAP`/`REDUCE`/`SCAN`, Chart Builder).

---

## 3. Suggested Skills for Next Agent

- `barcell-spreadsheet-engine` — before editing formula parsing, spill bounds, X-Ray, or PowerTools simulators
- `barcell-bootcamp-pedagogy` — before adding missions or tuning Layer-1 AST grading rules
- `barcell-architecture` — before touching Supabase RLS migrations, Dexie stores, or `/api/sync/merge`
- `barcell-ui-ux` — before editing Tailwind v4 tokens, studio panels, or WCAG accessibility behavior
- `superpowers:verification-before-completion` — before claiming any fix or UI audit complete
