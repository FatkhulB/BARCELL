# Barcell — Personal Interactive Excel Bootcamp & Practice Lab

**Barcell** (**Bar**ri + Ex**cel** / **Cell**) adalah platform web latihan & bootcamp Microsoft Excel interaktif pribadi dari tingkat **Pemula hingga Professional** (Opsi B: 100% terbuka tanpa paywall/fitur komersial, dilengkapi sinkronisasi cloud pribadi via Supabase + mode offline *Local-First* `IndexedDB`).

---

## Fitur Bootcamp Utama

- **Pedagogical Spreadsheet Studio:** Grid interaktif (`F2`, `F4` `$A$1` cycler, mode `POINT`, Fill Handle + `Ctrl+D`, Undo/Redo, multi-sheet) dengan **HyperFormula + Custom Excel 365 AST Pack** (`XLOOKUP`, `XMATCH`, `FILTER`, `SORT`, `SORTBY`, `UNIQUE`, `SEQUENCE`, `TEXTSPLIT`, `VSTACK`, `HSTACK`, `TAKE`, `DROP`, `LET`, `LAMBDA`, `#SPILL!`), **Regional `,` ↔ `;` Lexer**, **SVG Data-Flow Connectors** (6 slot colorblind-safe), dan **Formula X-Ray** (`Ctrl+Shift+X`).
- **2-Layer Pedagogical Grader & Barcell Sensei:** Layer-1 AST Differential Grader 5 Dimensi (visible + hidden edge-case test seeds, anti-hardcode, autofill anchor invariance, formula hygiene, efisiensi) + Rubrik 3-Bintang (`★1`–`★3`) + Socratic Coach 3-Tahap dengan Anti-Spoiler Validator.
- **Zero-Monotony Bootcamp Modes:**
  - **Live 0-Second Hero Challenge** (`/`) & **Adaptive Placement Test** (`/placement`)
  - **Bento Bootcamp Hub** (`/dashboard`) dengan **6-Axis Skill Radar** (+ tabel WCAG) & **12-Week Practice Heatmap**
  - **5-Tier Bootcamp Roadmap + 4 Career Labs** (`/tracks`, `/learn/[tier]/[missionSlug]`)
  - **Shortcut Dojo — No-Mouse Arcade** (`/dojo`) dengan Live Visual Keyboard & deteksi Windows/macOS
  - **Broken Sheet Clinic** (`/clinic`) untuk forensik debugging error & *silent bugs*
  - **PowerTools Bootcamp Labs** (`/labs`): **Pivot Table Studio + Slicers + Live Chart**, **Visual Power Query ETL + Applied Steps + M-Code + Refresh Simulation**, serta **Office Scripts TS Sandbox + Guided VBA Execution Trace + What-If Goal Seek & 2D Sensitivity Heatmap**
  - **2-Minute Daily Drill** (`/drill`) berbasis FSRS-lite Spaced Repetition
  - **Interactive Formula Playbook** (`/playbook`) dengan 60+ fungsi Excel + grid live di setiap halaman
  - **Capstone `.xlsx` Import/Export Builder** (`/capstone`) dengan `ExcelJS` & **Personal Readiness Mock Exam** (`/exam`) ber-seed deterministik

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Aplikasi langsung berfungsi 100% penuh secara offline di `IndexedDB` (*Local Sandbox*) tanpa perlu konfigurasi kunci API apa pun.

### Mengaktifkan Sinkronisasi Cloud Supabase Pribadi (Opsional — Opsi B)

1. Salin `.env.example` menjadi `.env.local` dan isi `NEXT_PUBLIC_SUPABASE_URL` serta `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Jalankan migrasi SQL di Supabase SQL Editor: [`supabase/migrations/0001_barcell_personal_schema.sql`](./supabase/migrations/0001_barcell_personal_schema.sql).
3. Login dari halaman `/settings` untuk menyinkronkan progres lintas laptop & HP secara idempoten via `POST /api/sync/merge`.

---

## Verifikasi & Testing

```bash
npm test              # Menjalankan seluruh suite unit & integrasi Vitest
npm run typecheck     # TypeScript strict check (tsc --noEmit)
npm run build         # Production build Next.js App Router
```

---

## Peta Dokumentasi & Modular Skills

| Dokumen / Skill | Deskripsi | Tautan |
|---|---|---|
| **PRD Barcell v2.0** | Spesifikasi otoritatif Opsi B (`§0`–`§13`) | [`PRD.md`](./PRD.md) |
| **Design System Master** | Dual Light/Dark WCAG 2.2 AA, token CSS & DTCG JSON, page overrides | [`design-system/barcell/MASTER.md`](./design-system/barcell/MASTER.md) |
| **Implementation Plan** | Rencana implementasi TDD terstruktur | [`docs/superpowers/plans/2026-12-09-barcell-bootcamp-platform.md`](./docs/superpowers/plans/2026-12-09-barcell-bootcamp-platform.md) |
| **`barcell-architecture`** | Next.js App Router, Drizzle/Supabase RLS personal, Local-First sync | [`.agents/skills/barcell-architecture/SKILL.md`](./.agents/skills/barcell-architecture/SKILL.md) |
| **`barcell-spreadsheet-engine`** | Grid, HyperFormula + Excel 365 AST Pack, Regional Lexer, PowerTools | [`.agents/skills/barcell-spreadsheet-engine/SKILL.md`](./.agents/skills/barcell-spreadsheet-engine/SKILL.md) |
| **`barcell-bootcamp-pedagogy`** | Kurikulum, 5-Dimensi AST Grader, FSRS-lite, Skill Radar, Anti-Spoiler | [`.agents/skills/barcell-bootcamp-pedagogy/SKILL.md`](./.agents/skills/barcell-bootcamp-pedagogy/SKILL.md) |
| **`barcell-ui-ux`** | Precision Studio × Tactile Mastery, SVG Connectors, Mobile Deck, WCAG | [`.agents/skills/barcell-ui-ux/SKILL.md`](./.agents/skills/barcell-ui-ux/SKILL.md) |
