# Barcell — Session Handoff Document

**Written:** 2026-12-10 00:05 WIB (`Asia/Jakarta`)  
> **Note for next agent:** Every claim below was verified at the timestamp above, but repository state, dependencies, or environment configuration may have moved on. Check `git status`, `npm run lint`, `npm test`, `npm run typecheck`, and `.env.local` before acting.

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
  - Core Engine (`src/lib/engine/`): Regional `,`↔`;` Lexer + embedded prose formula localizer, Cell Coords & `F4` 4-State Cycler, Formula AST Parser, Hybrid `HyperFormula` + Custom Excel 365 AST Pack (`XLOOKUP`, `XMATCH`, `FILTER`, `SORT`, `SORTBY`, `UNIQUE`, `SEQUENCE`, `TEXTSPLIT`, `TEXTBEFORE`/`TEXTAFTER` with positive & negative `instance_num`, `VSTACK`, `HSTACK`, `TAKE`, `DROP`, `LET`, `LAMBDA`, `IFS`, `SWITCH`, `AVERAGEIFS`, `#SPILL!` collision safety), Excel serial `date` display formatting (`format: "date"`), Formula X-Ray Stepper (including root Dynamic Array 5×5 preview), Layer-1 5-Dimension AST Differential Grader + balanced-paren Anti-Spoiler Validator, Pivot Engine (exact underlying-row totals for `avg`/`min`/`max`/`distinct_count`), Power Query ETL + valid M-Code + Month-2 Refresh verification, Loop-Guarded Web Worker Office Scripts TS (`3000ms` terminate watchdog) & Quote-Aware Recursive-Descent Guided VBA Execution Trace, What-If Goal Seek & 2D Sensitivity Heatmap, FSRS-Lite, 6-Axis Skill Radar (`Tier 0`–`5`, local-date streaks), Seeded Exam Mutation (`mulberry32`), and browser-safe `ExcelJS` `.xlsx` Import/Export (`ArrayBuffer`, zero Node `Buffer` dependency).
  - Content (`src/data/`): **29 fully graded Indonesian missions** from **Tier 0 (Absolute Beginner)** through **Tier 5 (Professional)**, Bosses, 4 Broken Sheet Clinic cases, 2 Capstones `.xlsx` — **every mission enriched with `DeepLessonSpec`** (`src/data/deep-lessons.ts`: Core Concept + Mathematical Equation & Variable Mapping + Worked Numeric Example + Excel Syntax Anatomy + "Why Use This?" Bad-vs-Pro Comparison), 2 Shortcut Dojo arenas (with macOS `Option+=` / physical `e.code` parity), 3 Pivot challenges, 2 Power Query ETL labs with Month-2 refresh data, 8-question Adaptive Placement Test, 10 Daily Drill FSRS cards (stable session deck), and 67 Interactive Formula Playbook functions with tailored math & rationale theory (`src/data/playbook-theory.ts`).
  - Dynamic Kinetic UI/UX & Mascot (`src/components/motion/`, `src/components/mascot/`, `src/components/studio/`): Handcrafted Duolingo-style vector SVG mascot **`BariMascot`** (7 moods, zero emojis) reacting across Landing Hero, Spreadsheet Studio (`DeepConceptPanel` tab + full-screen study modal + `★3` `CelebrationBurst`), Dashboard Hub, Shortcut Dojo, and Daily Drill; `framer-motion` `<MotionConfig>` reduced-motion support, `ScrollProgressBar`, `ParallaxBackdrop`, scroll-drawn `ScrollJourneyTimeline` (`Tier 0`–`5`), `SpotlightCard`, `AnimatedCounter`, and Landing Math ↔ Excel Morph Explorer.
  - Storage & Personal Cloud Sync: Dexie `IndexedDB` (`barcell_sandbox_v1`) with saved mission draft restoration + timestamp-tracked preferences (`UserPreferences.updatedAt` / `users.preferences_updated_at` with monotonic clock-skew advancement and in-flight edit protection so untouched fresh-device defaults never clobber customized cloud preferences) + Drizzle schema (`src/db/schema.ts`) + idempotent Supabase RLS SQL migration (`supabase/migrations/0001_barcell_personal_schema.sql`, safe to re-run with `drop policy if exists`) + `POST /api/sync/merge` (upserting all 7 personal tables with error checking, strict engine-independent ISO/Postgres timestamp parsing across preferences/workbooks/progress/dojo, empty `display_name` preservation, `merged` payload on idempotent replay, and client-side `data.merged` hydration) + `POST /api/coach/hint`.
  - Linting & Code Quality: ESLint 9 flat config (`eslint.config.mjs` extending `next/core-web-vitals` and `next/typescript`) wired to `"lint": "eslint --max-warnings=0 ."` in `package.json`, covering all 74 repository JS/TS/TSX/MJS files with 0 errors and 0 warnings.
  - Final Verification:
    - `npm run lint` (`eslint --max-warnings=0 .`): **0 errors, 0 warnings**
    - `npm test` (`vitest run`): **8/8 test files, 54/54 tests passed** (including all 29 Tier 0–5 mission `★3` solutions, `DeepLessonSpec` & Playbook theory integrity, `DATE`/`EOMONTH` serial formatting, `MEDIAN`/`STDEV.S`/`LARGE`/`NPV`/`IRR`, `TEXTBEFORE`/`TEXTAFTER` `instance_num`, and multi-device Dexie + `/api/sync/merge` E2E tests)
    - `npm run typecheck` (`tsc --noEmit`): **0 errors**
    - `npm run build` (`next build`): **116/116 routes compiled** (build-time ESLint + TypeScript validation passed)
    - Live `next start -p 3199` HTTP `200` smoke test verified against `/`, `/tracks`, `/dashboard`, `/dojo`, `/drill`, `/learn/0/t0-anatomi-sel-aritmatika`, `/learn/1/t1-mixed-ref-matriks-diskon`, `/learn/2/t2-tanggal-jatuh-tempo-eomonth`, `/learn/3/t3-statistik-bisnis-median-stdev`, `/learn/4/t4-textsplit-ekstrak-sku`, `/learn/5/t5-kelayakan-investasi-npv-irr`, and `/playbook/pmt`.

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
