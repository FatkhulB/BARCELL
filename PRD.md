# Barcell — Product Requirements Document (PRD)

**Produk:** Barcell — Personal Interactive Excel Bootcamp & Practice Lab (Pemula → Professional)  
**Pemilik / Pemakai Utama:** Fatkhul Barri (Penggunaan Pribadi Lintas Laptop & HP — Non-Komersial)  
**Versi Dokumen:** 2.0 (Opsi B — Personal Supabase Cloud Sync, Zero Commercial Bloat)  
**Tanggal:** 9 Desember 2026  
**Status:** Spesifikasi otoritatif, siap implementasi  
**Bahasa:** Bahasa Indonesia (istilah teknis, nama komponen UI, dan nama fungsi Excel tetap dalam Bahasa Inggris standar)

> [!IMPORTANT]
> Dokumen ini adalah *single source of truth* untuk **Barcell** (rangkaian nama **Bar**ri + Ex**cel** / **Cell**). Seluruh kode, konten kurikulum, dan modular agent skill di [`.agents/skills/`](./.agents/skills/) WAJIB merujuk ke pasal `PRD.md §X`. Sistem desain visual dirinci di [`design-system/barcell/MASTER.md`](./design-system/barcell/MASTER.md).

> [!NOTE]
> **Filosofi Opsi B (Personal Bootcamp + Cloud Sync):** Seluruh fitur komersial (Freemium/Pro paywall, Midtrans/Xendit billing, B2B Corporate/Campus Cohort, dan leaderboard publik) **dihapus sepenuhnya**. 100% kurikulum Tier 1–5, 4 Career Specialization Labs, PowerTools Simulators, `.xlsx` Capstone Builder, dan Barcell Sensei terbuka sejak hari pertama. Akun **Supabase Pribadi** dipertahankan khusus untuk sinkronisasi progres, streak, heatmap latihan, workbook draft, dan jadwal FSRS lintas laptop & HP dengan fallback offline `IndexedDB` (*Local-First*).

---

## Daftar Isi

- [§0 Metadata, Visi Personal Bootcamp & Empat Pilar Barcell](#0-metadata-visi-personal-bootcamp--empat-pilar-barcell)
- [§1 Tujuan Latihan Pribadi & Anti-Monotoni](#1-tujuan-latihan-pribadi--anti-monotoni)
- [§2 User Journey End-to-End & Daily Bootcamp Rhythm](#2-user-journey-end-to-end--daily-bootcamp-rhythm)
- [§3 Arsitektur Kurikulum Bootcamp (Tier 1 → Tier 5 + 4 Career Labs)](#3-arsitektur-kurikulum-bootcamp-tier-1--tier-5--4-career-labs)
- [§4 Spesifikasi Mode Belajar & Bootcamp Labs Interaktif](#4-spesifikasi-mode-belajar--bootcamp-labs-interaktif)
- [§5 Pedagogical Spreadsheet Studio (Core Engine)](#5-pedagogical-spreadsheet-studio-core-engine)
- [§6 2-Layer Pedagogical Grader & Barcell Sensei Socratic Coach](#6-2-layer-pedagogical-grader--barcell-sensei-socratic-coach)
- [§7 Sistem Progres Pribadi, Retensi FSRS-Lite & Personal Readiness Exam](#7-sistem-progres-pribadi-retensi-fsrs-lite--personal-readiness-exam)
- [§8 Sistem Desain UI/UX Dinamis, Tata Letak & Mikro-Interaksi](#8-sistem-desain-uiux-dinamis-tata-letak--mikro-interaksi)
- [§9 Aksesibilitas & Inklusivitas (WCAG 2.2 AA)](#9-aksesibilitas--inklusivitas-wcag-22-aa)
- [§10 Arsitektur Teknis & Protokol Sinkronisasi Supabase Pribadi](#10-arsitektur-teknis--protokol-sinkronisasi-supabase-pribadi)
- [§11 Skema Database Personal & Kontrak Data Misi](#11-skema-database-personal--kontrak-data-misi)
- [§12 Keamanan, Privasi & Anggaran Performa](#12-keamanan-privasi--anggaran-performa)
- [§13 Roadmap & Matriks Risiko Teknis](#13-roadmap--matriks-risiko-teknis)

---

## §0 Metadata, Visi Personal Bootcamp & Empat Pilar Barcell

### §0.1 Ringkasan Eksekutif

**Barcell** adalah laboratorium latihan dan bootcamp interaktif pribadi untuk menguasai Microsoft Excel secara mendalam dari nol hingga level profesional (Dynamic Arrays Excel 365, Pivot Analytics, Power Query ETL, Financial Modeling, What-If Sensitivity, Workbook Forensics, hingga Office Scripts & Guided VBA).

Alih-alih bacaan panjang atau kuis pilihan ganda yang monoton, Barcell dirancang agar setiap sesi latihan terasa **dinamis, taktil, dan teknis layaknya bootcamp langsung**:
- Menulis rumus langsung di grid interaktif dengan shortcut Excel asli (`F2`, `F4`, `Ctrl+Arrow`, `Ctrl+D`, `Ctrl+Z/Y`, `Alt+=`, mode `POINT` klik sel).
- Melihat aliran data secara visual lewat **SVG Data-Flow Connectors** berwarna + pola garis serta membedah evaluasi rumus langkah demi langkah lewat **Formula X-Ray**.
- Melatih variasi skill teknis agar tidak bosan: berpindah mulus dari **Guided Mission Studio** → **Shortcut Dojo (No-Mouse Arcade)** → **Broken Sheet Clinic (Forensic Debugging)** → **Pivot Table Studio** → **Visual Power Query ETL Lab** → **Automation & What-If Sandbox** → **2-Minute Daily Drill (FSRS-lite)** → **Capstone `.xlsx` Builder**.
- Didukung **Local-First `IndexedDB`** agar bisa langsung dipakai offline detik pertama, ditambah **Personal Supabase Cloud Sync** untuk menyinkronkan progres antar perangkat (laptop ↔ HP).

### §0.2 Empat Pilar Barcell

| # | Pilar | Janji Latihan | Wujud Teknis Utama |
|---|---|---|---|
| 1 | **Zero-Monotony Bootcamp Variety** | "Setiap hari latihan selalu segar — rumus, shortcut speedrun, bedah sheet rusak, Pivot, ETL, hingga skrip." | 8 pengalaman interaktif yang saling terhubung + 12-week Activity Heatmap + Daily Drill adaptif. |
| 2 | **X-Ray Technical Depth** | "Paham *mengapa* dan *bagaimana* Excel mengevaluasi setiap node, bukan sekadar hafal sintaks." | SVG Data-Flow Connectors (6 slot colorblind-safe), Formula X-Ray AST stepper, Error Anatomy, Trace Precedents/Dependents. |
| 3 | **Indonesian Workplace Realism** | "Dataset dan kebiasaan persis seperti dunia kerja Indonesia." | Toggle regional `,` ↔ `;` instan, keymap Windows ↔ macOS, dataset nyata (PPN 11%, PPh 21, komisi sales, rekonsiliasi marketplace, stok gudang, KPR, POS berantakan). |
| 4 | **Personal Mastery Engine** | "100% terbuka, tanpa paywall, tanpa nyawa/energi, fokus total pada kenaikan skill teknis terukur." | Layer-1 AST Differential Grader (5 dimensi + hidden seeds), Rubrik 3-Bintang, 6-Axis Skill Radar, FSRS-lite Spaced Repetition, Personal Readiness Mock Exam, dan Supabase Cloud Sync pribadi. |

---

## §1 Tujuan Latihan Pribadi & Anti-Monotoni

### §1.1 Mengapa Kebanyakan Belajar Excel Gagal atau Cepat Bosan

1. **Monoton:** Kursus standar hanya menyajikan video atau satu jenis form isian rumus berulang-ulang tanpa variasi aktivitas.
2. **Penilaian dangkal:** Hanya mengecek hasil akhir di satu sel. Rumus yang di-*hardcode* (`=150000*0.11`) atau lupa kunci `$` lolos begitu saja lalu hancur saat *autofill* atau data baru masuk.
3. **Kesenjangan alat profesional:** Banyak platform berhenti di `VLOOKUP`/`SUMIF`, tidak menyentuh Dynamic Arrays (`XLOOKUP`, `FILTER`, `LET`, `LAMBDA`), Pivot Table interaktif, Power Query ETL, What-If Goal Seek, dan otomasi skrip.
4. **Friksi lokal:** Konflik pemisah argumen `,` vs `;` serta shortcut Windows vs macOS sering mematahkan *flow* latihan.

### §1.2 Prinsip Dinamika UI/UX Bootcamp Barcell

- **Aksi Langsung di Detik ke-0:** Landing page langsung memuat grid live interaktif (`=B2*C2`) lengkap dengan SVG connector dan umpan balik instan.
- **Tactile Micro-Feedback:** Audio klik lembut opsional (Web Audio synthesizer, mute by default), highlight ring instan (`< 80ms`), transisi progress bar halus, animasi bintang bertahap, serta Live Keystroke HUD yang memperlihatkan refleks keyboard secara nyata.
- **Visual Variety Across Modes:** Setiap mode memiliki identitas alat kerja otentik — IDE Split-Screen untuk Studio, Keyboard Arcade untuk Dojo, Forensic Inspector untuk Clinic, Field-Zone Drag/Click + Live Chart untuk Pivot, Applied-Steps Time-Travel untuk Power Query, dan Step-Debugger untuk Automation & What-If.

---

## §2 User Journey End-to-End & Daily Bootcamp Rhythm

### §2.1 Alur Latihan Pribadi

```mermaid
flowchart TD
    A["Landing Page: Live Mini-Challenge 0 detik"] --> B{"Pilih Titik Mulai"}
    B -->|"Ukur Level Dulu"| C["Diagnostic Placement Test (8 soal adaptif)"]
    B -->|"Langsung Bootcamp"| D["Bento Bootcamp Hub (/dashboard)"]
    B -->|"Cari Referensi"| P["Interactive Formula Playbook (60+ fungsi live)"]
    C --> D
    D --> E["Local-First IndexedDB Sandbox (otomatis aktif)"]
    E --> F{"Sinkron Lintas Perangkat?"}
    F -->|"Login Supabase Pribadi"| G["Idempotent Guest-to-Cloud Merge"]
    F -->|"Tetap Lokal Saja"| H["Latihan Offline Penuh"]
    G --> H
    H --> I["Rotasi Bootcamp: Guided Mission / Dojo / Clinic / PowerTools Labs / Daily Drill"]
    I --> J["Capstone .xlsx Export & Personal Readiness Mock Exam"]
```

### §2.2 Ritme Harian Bootcamp (15–30 Menit / Hari)

| Tahap | Durasi | Mode | Manfaat Teknis |
|---|---|---|---|
| 1. Pemanasan Memori | 2–3 menit | **Daily Drill (FSRS-lite)** | Menjaga retensi fungsi yang mulai memudar + mempertahankan streak |
| 2. Sesi Inti Teknis | 10–15 menit | **Guided Studio** atau **PowerTools Lab** (Pivot / Power Query / Automation) | Menambah penguasaan modul baru secara struktural (`★2`/`★3`) |
| 3. Refleks & Forensik | 3–5 menit | **Shortcut Dojo** atau **Broken Sheet Clinic** | Memecahkan monotoni, melatih kecepatan tanpa mouse & *debugging* error nyata |
| 4. Evaluasi Mingguan | 15–30 menit | **Capstone `.xlsx`** atau **Personal Readiness Mock Exam** | Menguji ketahanan skill pada dataset acak & mengekspor file `.xlsx` nyata |

---

## §3 Arsitektur Kurikulum Bootcamp (Tier 0 → Tier 5 + 4 Career Labs)

Seluruh Tier terbuka bebas (bisa diikuti berurutan mulai **Tier 0** untuk pemula nol mutlak hingga **Tier 5** level profesional). Setiap misi wajib memuat **`DeepLessonSpec`**: **Konsep Inti**, **Persamaan Matematika + Pemetaan Variabel ke Sel Excel + Contoh Angka**, **Bedah Sintaks & Evaluasi Excel**, serta **Rasional "Kenapa Pakai Ini?"** lengkap dengan perbandingan *Bad Way vs Pro Way*.

### §3.0 Tier 0 — Excel Dari Nol Mutlak (Zero Basics)
- **0.1 Anatomi Sel & Aritmatika Pertama:** Mengenal kolom/baris (`B2`), nilai vs rumus (`=`), operator `+ - * /` (kas warung).
- **0.2 Prioritas Operasi (PEMDAS/BODMAS) & Tanda Kurung:** Membuktikan `=(Harga - Diskon) * Qty` vs tanpa kurung.
- **0.3 Referensi Relatif & Autofill:** Menulis 1 rumus sekali (`=B2*C2`) lalu menarik Fill Handle / `Ctrl+D` ke seluruh baris.
- **Boss 0 (0.4) — Fungsi Statistik Pertama:** `SUM`, `AVERAGE`, `COUNT`, `MIN`, `MAX` memakai notasi rentang (`B2:B8`).

### §3.1 Tier 1 — Foundations & Muscle Memory
- **1.1 Anatomi & Navigasi Grid:** Seleksi cepat, Name Box, `Ctrl+Arrow`, `Ctrl+Shift+Arrow`, `Ctrl+Home`.
- **1.2 Tipe Data & Jebakan:** Angka vs teks (*text-as-number*), tanggal serial, pemformatan `Rp`, `%`.
- **1.3 Operator & Rumus Pertama:** Kalkulasi subtotal, diskon bertingkat, dan PPN 11% (anti-hardcode).
- **1.4 Referensi Relatif, Absolut & Campuran (`F4`):** `A1` → `$A$1` → `A$1` → `$A1` (*Autofill Anchor Invariance* tabel komisi sales) + **1.5 Referensi Campuran Matriks 2D** (`=$A2*(1-B$1)`).
- **1.5 Fungsi Agregat Dasar:** `SUM`, `AVERAGE`, `COUNT`, `COUNTA`, `MIN`, `MAX`, `ROUND`, AutoSum `Alt+=`.
- **Boss 1:** Laporan Kas Kecil & Rekap Harian Kafe (gabungan referensi absolut, agregasi, dan validasi baris baru).

### §3.2 Tier 2 — Logical, Text Cleaning & Lookup Mastery
- **2.1 Logika Bersyarat:** `IF`, `IFS`, `AND`, `OR`, `NOT`, `SWITCH` (status kelulusan, tier komisi, kelayakan kredit).
- **2.2 Agregasi Bersyarat:** `SUMIF`, `SUMIFS`, `COUNTIF`, `COUNTIFS`, `AVERAGEIFS` dengan kriteria dinamis & wildcard.
- **2.3 Pembersihan Teks Forensik:** `TRIM`, `CLEAN`, `UPPER`, `LOWER`, `PROPER`, `LEFT`, `RIGHT`, `MID`, `LEN`, `FIND`, `SUBSTITUTE`, `TEXTJOIN`.
- **2.4 Tanggal & Waktu Bisnis:** `DATE`, `YEAR`, `MONTH`, `EOMONTH`, `EDATE`, `NETWORKDAYS`, perhitungan jatuh tempo invoice.
- **2.5 Lookup Klasik → Modern:** Memahami jebakan `VLOOKUP` (*approximate match* & indeks kolom rapuh), `INDEX`+`MATCH`, hingga `XLOOKUP` + `IFERROR`/`IFNA`.
- **Boss 2:** Rekonsiliasi Pembayaran Marketplace vs Mutasi Bank (lookup lintas sheet + sanitasi spasi + penanganan not-found).

### §3.3 Tier 3 — Structured Analytics, Pivot & Executive Visualization
- **3.1 Excel Tables, Statistik Anti-Outlier & Structured Mindset:** Pola range dinamis, perhitungan margin & aging piutang, plus **3.2 Statistik Bisnis** (`MEDIAN` vs `AVERAGE` saat ada outlier ekstrem, `STDEV.S`, `LARGE`).
- **3.2 Pivot Table Studio:** Zona Filters/Columns/Rows/Values, Sum/Count/Avg/Min/Max/Distinct Count, *Show Values As* (`% of Grand Total`, `% of Row`, `% of Column`, `Running Total`), Slicer interaktif, dan Live Chart.
- **3.3 Executive Dashboard & KPI Analysis:** Target vs Actual, kontribusi cabang, analisis Pareto SKU.
- **Boss 3:** Dashboard Performa Penjualan Nasional multi-cabang (`.xlsx` exportable).

### §3.4 Tier 4 — Modern Excel 365 Dynamic Arrays & Power Query (ETL)
- **4.1 Dynamic Arrays & Spill Engine:** `FILTER`, `SORT`, `SORTBY`, `UNIQUE`, `SEQUENCE`, penanganan `#SPILL!`, dan referensi hasil spill.
- **4.2 Array Shaping & Text Parsing Modern:** `TEXTSPLIT`, `TEXTBEFORE`, `TEXTAFTER`, `VSTACK`, `HSTACK`, `TAKE`, `DROP`.
- **4.3 Functional Excel (`LET` & `LAMBDA`):** Variabel lokal bebas duplikasi perhitungan dengan `LET`, fungsi reusable `LAMBDA` (contoh: kalkulator pajak / tier diskon).
- **4.4 Visual Power Query ETL Dasar & Lanjutan:** Promote Headers, Remove Top Rows, Trim/Clean, Fill Down, Remove Duplicates, Filter Rows, Replace Values, Split Column, Unpivot Columns, Group By, Sort, M-Code Preview, dan **Month-2 Refresh Simulation**.
- **Boss 4:** Pipeline ETL Ekspor POS Multi-Cabang + Laporan Top-SKU Dinamis.

### §3.5 Tier 5 — Financial Modeling, What-If Sensitivity & Automation
- **5.1 Prinsip Model Keuangan:** Pemisahan Input–Kalkulasi–Output, nol *hardcode*, struktur model 3 tahun.
- **5.2 Fungsi Finansial:** `PMT`, `FV`, `PV`, `NPV`, `IRR`, simulasi cicilan KPR & kelayakan investasi.
- **5.3 What-If Analysis:** Goal Seek (pencarian titik impas otomatis) & 2-Variable Sensitivity Heatmap Table (suku bunga × tenor / harga × volume).
- **5.4 Forensic Workbook Audit:** Trace Precedents/Dependents, mendeteksi `#REF!`, `#DIV/0!`, `#VALUE!`, `#N/A`, `#SPILL!`, dan *silent bugs*.
- **5.5 Office Scripts (TypeScript) Sandbox:** Manipulasi `Workbook`/`Worksheet`/`Range`, loop pembersihan & format otomatis dengan replay animasi di grid.
- **5.6 Guided VBA Execution Trace:** Membaca, menelusuri baris per baris (*Locals* variable watch), dan memperbaiki makro legacy (`Sub`, `Dim`, `Range`, `Cells`, `For`/`Next`, `If`).
- **Boss 5:** Model Kelayakan Bisnis + Sensitivitas + Otomasi Rekap (`.xlsx` exportable).

### §3.6 Empat Career Specialization Labs (Terbuka Penuh)
1. **Finance & Accounting Lab:** Rekonsiliasi bank, aging piutang, proyeksi laba rugi & KPR.
2. **Data & Business Analyst Lab:** Pivot multi-dimensi, Dynamic Array cohort/top-N, Power Query ETL.
3. **HR & People Ops Lab:** Payroll & PPh 21 progresif, rekap lembur & masa kerja.
4. **Sales, Supply Chain & UMKM Ops Lab:** HPP & margin produk, reorder point stok, rekap omzet marketplace.

---

## §4 Spesifikasi Mode Belajar & Bootcamp Labs Interaktif

| Mode | Rute | Tujuan Bootcamp & Mekanik Interaktif |
|---|---|---|
| **0. Hero Mini-Challenge** | `/` | Grid interaktif live 0 detik (`=B2*C2`), SVG Data-Flow Connector langsung menyala, umpan balik instan. |
| **1. Placement Test** | `/placement` | 8 soal adaptif (*staircase* naik/turun kesulitan) dengan mini-grid live; menghasilkan rekomendasi Tier & 6-Axis Skill Radar awal. |
| **2. Guided Mission Studio** | `/learn/[tier]/[slug]` | Split-screen IDE (`ResizablePanelGroup`), tab **Materi & Matematika** (`DeepLessonSpec` + layar penuh), Maskot **Bari** reaktif (`BariMascot`), Step Checklist real-time, Formula Bar Autocomplete, SVG Connectors, Formula X-Ray, AST Grader 5 Dimensi, Barcell Sensei 3-Tahap. |
| **3. Shortcut Dojo (No-Mouse Arcade)** | `/dojo` | Arena keyboard berwaktu dengan Live Interactive Visual Keyboard, deteksi tombol Windows/macOS asli, No-Mouse lock, combo streak, dan Personal Best speedrun records. |
| **4. Broken Sheet Clinic** | `/clinic`, `/clinic/[slug]` | Klinik forensik debugging: Error Inspector, Trace Precedents/Dependents, Formula X-Ray, perbaikan `#N/A`/`#DIV/0!`/`#REF!`/`#SPILL!` + *silent bugs* + kuis diagnosis akar masalah. |
| **5. PowerTools Bootcamp Labs** | `/labs`, `/labs/pivot`, `/labs/power-query`, `/labs/automation` | Tiga simulator teknis mendalam: (a) **Pivot Table Studio** + Slicers + Live Chart, (b) **Visual Power Query ETL** + Applied Steps time-travel + M-Code + Refresh Simulation, (c) **Office Scripts TS + Guided VBA Trace + What-If Goal Seek & 2D Sensitivity Heatmap**. |
| **6. 2-Minute Daily Drill** | `/drill` | Spaced Repetition (FSRS-lite) dengan kartu mikro-latihan bervariasi (rumus cepat, tebak bug, shortcut, prediksi output). |
| **7. Interactive Formula Playbook** | `/playbook`, `/playbook/[fn]` | Kamus 60+ fungsi Excel dengan toggle `,`/`;` live, padanan Bahasa Indonesia, jebakan umum, dan **grid sandbox yang bisa langsung diedit di setiap halaman fungsi**. |
| **8. Capstone `.xlsx` & Mock Exam** | `/capstone`, `/capstone/[slug]`, `/exam` | Proyek `.xlsx` nyata dengan impor/ekspor `ExcelJS`, plus Personal Readiness Mock Exam ber-seed acak (`mulberry32`) tanpa bantuan AI untuk mengukur kesiapan objektif. |

---

## §5 Pedagogical Spreadsheet Studio (Core Engine)

### §5.1 Arsitektur Tiga Lapisan
1. **Engine Layer (`src/lib/engine/`):** `HyperFormula` + Custom Excel 365 AST Function Pack (`XLOOKUP`, `XMATCH`, `FILTER`, `SORT`, `SORTBY`, `UNIQUE`, `SEQUENCE`, `TEXTSPLIT`, `TEXTBEFORE`, `TEXTAFTER`, `VSTACK`, `HSTACK`, `TAKE`, `DROP`, `LET`, `LAMBDA`, `#SPILL!`), Regional `,`/`;` Lexer, AST Parser, Formula X-Ray Evaluator, Dependency Graph, dan Layer-1 Differential Grader.
2. **Grid Layer (`src/components/studio/`):** Interactive `role="grid"` dengan roving tabindex, seleksi multi-sel, Fill Handle drag/double-click/`Ctrl+D`, Undo/Redo (100 langkah), Sheet Tabs, Name Box, dan keyboard state machine (`READY`, `ENTER_TYPING`, `EDIT`, `POINT`).
3. **Pedagogical Overlay Layer:** `pointer-events: none` SVG Data-Flow Connectors + colorblind-safe range borders (`--color-ref-1..6` + `--dash-ref-1..6` + `[1]`..`[6]` badges), spill bounds outline, dan Trace Precedents/Dependents arrows.

### §5.2 Bidirectional Regional Separator Engine (`,` ↔ `;`)
- Semua rumus di engine, JSON misi, dan database disimpan dalam bentuk **kanonik** (pemisah `,`, desimal `.`).
- Lexer menerjemahkan dua arah saat tampil dan saat commit berdasarkan preferensi `argSeparator`:
  - String literal (`"Rp 1.500,00"`) dijaga byte-per-byte.
  - Desimal angka lokal (`1,5` ↔ `1.5`) diterjemahkan hanya pada token numerik.
  - Array constant (`{1,2;3,4}`) dipertahankan aman tanpa merusak pemisah baris `;`.
  - Input sintaks tidak lengkap/unbalanced quote tidak membuat lexer crash.

### §5.3 Keyboard State Machine & `F4` Reference Cycler
- `READY` → ketik langsung (`ENTER_TYPING`) atau tekan `F2` (`EDIT`).
- `POINT` → aktif saat kursor di dalam rumus setelah `=`, `(`, `,`/`;`, `:`, atau operator biner; klik sel di grid menyisipkan referensi sel tersebut secara langsung.
- `F4` (atau tombol `$` di toolbar/Mobile Deck) menyiklus referensi pada kursor: `A1` → `$A$1` → `A$1` → `$A1` → `A1` (termasuk endpoint range `A1:B5`).
- `F6` / `Shift+F6` memindahkan fokus antar panel (Brief → Formula Bar → Grid → Sheet Tabs) tanpa *keyboard trap*.

### §5.4 SVG Data-Flow Connectors & Formula X-Ray
- Maksimal **6** SVG bezier connector ditampilkan serentak menggunakan `--color-ref-1..6` dan `--dash-ref-1..6` (`+N referensi` badge jika lebih).
- Mendukung mode **Precedents** (input mengalir ke sel aktif) dan **Dependents** (sel aktif mengalir ke sel yang bergantung padanya).
- **Formula X-Ray (`Ctrl+Shift+X`)** mengevaluasi AST dari daun ke akar (urutan Excel), menyorot sub-ekspresi di Formula Bar, menampilkan nilai antara (scalar / preview array maks `5×5` / error anatomy), dan penjelasan Bahasa Indonesia per langkah.

---

## §6 2-Layer Pedagogical Grader & Barcell Sensei Socratic Coach

### §6.1 Layer 1 — Deterministic AST Differential Grader (5 Dimensi)

| Dimensi | Apa yang Diuji | Pengaruh Bintang |
|---|---|---|
| **D1 — Output Equivalence** | Nilai sel target pada data terlihat **dan** seluruh *hidden test seeds* (baris tambahan, nilai nol, spasi tersembunyi, kunci tak ditemukan) | Syarat `★1` |
| **D2 — AST Structure & Anti-Hardcode** | Deteksi nilai statis (bukan rumus), konstanta ajaib (*magic numbers* yang sudah ada di sel input), fungsi wajib & terlarang | Syarat `★2` |
| **D3 — Anchor / Autofill Invariance** | Simulasi *autofill* rumus dari sel pertama ke seluruh range target untuk menangkap referensi `$` yang hilang/salah | Syarat `★2` |
| **D4 — Formula Hygiene & Modernity** | Lint antipattern: `VLOOKUP` tanpa exact match `FALSE/0`, nested `IF > 3` level, fungsi volatile berlebihan | Syarat `★3` |
| **D5 — Efficiency** | Target jumlah langkah, waktu, dan penggunaan hint (Stage 3 membatalkan `★3`, tetapi tetap memberi `★2`) | Syarat `★3` |

### §6.2 Layer 2 — Barcell Sensei Socratic Coach
- **Hint Ladder 3 Tahap:** (1) Nudge Konseptual → (2) Petunjuk Fungsi & Argumen → (3) Kerangka Placeholder (`=XLOOKUP(❬nilai_dicari❭; ❬range_kunci❭; ❬range_hasil❭; "Tidak ada")`).
- **Tanpa Kuota / Tanpa Paywall:** Bebas dipakai untuk belajar pribadi.
- **Anti-Spoiler Validator (Server & Lokal):** Setiap respons AI (jika user menyetel `OPENAI_API_KEY` / `GEMINI_API_KEY` di `.env.local`) diekstrak kandidat rumus `=...`-nya dan diuji dengan D1; jika membocorkan solusi yang langsung lulus D1, respons dibuang dan diganti petunjuk kurator Sokratik. Jika tanpa API key LLM, **AST-Aware Socratic Engine** berjalan deterministik 100% lokal!
- **Terkunci otomatis** pada Personal Readiness Mock Exam.

---

## §7 Sistem Progres Pribadi, Retensi FSRS-Lite & Personal Readiness Exam

1. **Anti-Frustrasi:** Nol sistem nyawa/hati/energi. Percobaan tak terbatas; setiap kesalahan membuka diagnostik AST & X-Ray.
2. **3-Star Mastery Rubric:** `★1` Accurate, `★2` Dynamic & Clean, `★3` Pro Efficiency. Bintang tertinggi per misi (*max-star*) tersimpan permanen.
3. **XP, Level & Personal Activity Heatmap:**
   - Misi: `10 XP` per bintang (`2×` untuk Boss Challenge), Daily Drill `15 XP`, Clinic `5 XP/bug`, Dojo `1 XP/combo`, Labs `25 XP`.
   - Kurva level: `XP_level(n) = round(100 × n^1.5)`. Gelar: *Cell Rookie* → *Range Runner* → *Formula Crafter* → *Pivot Pro* → *Data Alchemist* → *Barcell Architect*.
   - **12-Week Practice Heatmap** & **Personal Best Records** (Dojo speedrun tercepat, streak terpanjang, akurasi klinik).
4. **6-Axis Skill Radar (`0–100`):** Sumbu **Formulas**, **Data Cleaning**, **Pivot & Analytics**, **Visualization**, **Speed & Shortcuts**, **Automation** — dihitung dari bintang tertimbang kesulitan Tier (`d1=0.6..d5=1.4`) × faktor retensi (`0.85..1.0`) + tombol WCAG *"Lihat sebagai tabel"*.
5. **FSRS-Lite Daily Drill:** Penjadwalan interval pintar (`interval * 2.5` untuk cepat & benar, `interval * 1.5` untuk lambat & benar, reset `1 hari` jika salah).
6. **Personal Readiness Mock Exam:** Simulasi ujian praktik berwaktu dengan mutasi dataset deterministik (`mulberry32(hash(seed))`), tanpa Barcell Sensei, menghasilkan **Laporan Kesiapan Bootcamp Pribadi** (skor per dimensi + rekomendasi modul ulangan).

---

## §8 Sistem Desain UI/UX Dinamis, Tata Letak & Mikro-Interaksi

> Sumber kebenaran visual: [`design-system/barcell/MASTER.md`](./design-system/barcell/MASTER.md), [`tokens.css`](./design-system/barcell/tokens.css), [`tokens.json`](./design-system/barcell/tokens.json), [`pages/spreadsheet-studio.md`](./design-system/barcell/pages/spreadsheet-studio.md), [`pages/bento-dashboard.md`](./design-system/barcell/pages/bento-dashboard.md).

- **Arah Visual:** *Precision Studio × Tactile Mastery* — Dual Light Mode (*Precision Paper Studio*, default di grid) & Dark Mode (*Slate/OLED Studio*) via `next-themes`.
- **Palet Teraudit WCAG 2.2 AA:** Emerald-Teal (`#0F766E` light / `#2DD4BF` dark) untuk aksi & progres; Tactile Amber (`#C2410C` light / `#FB923C` dark) untuk energi latihan (streak, bintang, combo Dojo).
- **Tipografi:** `Plus Jakarta Sans` (UI) + `JetBrains Mono` dengan `font-variant-numeric: tabular-nums` (rumus, angka grid, koordinat, timer, XP).
- **Ikon:** `lucide-react` exclusively — **nol emoji sebagai ikon UI**.
- **Global Command Palette (`Cmd/Ctrl+K`):** Pencarian cepat misi, 60+ fungsi Playbook, Bootcamp Labs, shortcut, serta toggle tema / regional `,`; / keymap Win-Mac.
- **Mobile Smart Formula Deck (`<768px`):** Keypad bawah `>= 44×44px` dengan `$` F4 cycler, pemisah regional aktif, chip fungsi kontekstual, dan `env(safe-area-inset-bottom)`.
- **Tactile Micro-Audio (Opsional):** Web Audio API synthesizer ringan (klik lembut, nada naik saat step lulus, arpeggio ringan saat `★3`), default **off**, 1 klik toggle di header.

---

## §9 Aksesibilitas & Inklusivitas (WCAG 2.2 AA)

- Grid memakai `role="grid"`, `role="row"`, `role="gridcell"`, `role="columnheader"`, `role="rowheader"`, `aria-selected`, `aria-rowcount`, `aria-colcount`, dan *roving tabindex*.
- Region `aria-live="polite"` mengumumkan alamat/nilai sel, status evaluasi rumus, diagnostik AST, dan skor Dojo.
- Warna tidak pernah berdiri sendiri: referensi rumus memakai **warna + pola garis (`--dash-ref-1..6`) + badge `[1]`..`[6]`**; status memakai ikon + label teks.
- Alternatif keyboard/tombol tersedia untuk setiap interaksi drag (Fill Handle → tombol Fill Down / `Ctrl+D`; Pivot Fields → tombol `+ Rows/+ Columns/+ Values/+ Filters`; Applied Steps → tombol reorder/hapus).
- `prefers-reduced-motion` menonaktifkan animasi dash connector, confetti, dan getaran error.

---

## §10 Arsitektur Teknis & Protokol Sinkronisasi Supabase Pribadi

### §10.1 Stack Teknologi
- **Framework:** Next.js App Router (TypeScript strict), React 19
- **Styling & UI:** Tailwind CSS v4, Radix / `shadcn/ui` primitives, `lucide-react`, `next-themes`, `react-resizable-panels`, `cmdk`
- **Spreadsheet & File Engine:** `HyperFormula` + Custom Excel 365 AST Pack + `ExcelJS` (`.xlsx` import/export)
- **Local-First Storage:** `Dexie` (`IndexedDB` `barcell_sandbox_v1`)
- **Personal Cloud Sync (Opsi B):** Supabase Auth (Magic Link / Email+Password / Google) + Supabase PostgreSQL + Drizzle ORM + Row-Level Security (`auth.uid() = user_id`)

### §10.2 Protokol *Idempotent Guest-to-Cloud Merge* (`POST /api/sync/merge`)
1. Aplikasi bekerja **100% langsung di browser** via `IndexedDB` (*Local Sandbox*) bahkan sebelum Supabase dikonfigurasi.
2. Ketika akun Supabase pribadi aktif dan login, klien mengirim bundel lokal + `client_sync_id` (UUID) ke `POST /api/sync/merge`.
3. **Idempotency Gate:** Jika `client_sync_id` sudah tercatat di `sync_logs`, server mengembalikan ringkasan identik tanpa duplikasi.
4. **Resolusi Konflik Deterministik:**
   - `user_mission_progress`: `best_stars = max(local, cloud)` & `best_efficiency_score = max(local, cloud)`.
   - `xp_total` & `streak_current`: dihitung ulang dari union `mission_attempts`, `daily_drills`, dan `dojo_records` (anti-klaim ganda).
   - `saved_workbooks`: jika `local.updated_at > cloud.updated_at` dan hash berbeda, versi cloud lama diarsipkan dengan `is_conflict_archive = true` (tidak pernah menimpa diam-diam).
   - `preferences`: mengadopsi preferensi lokal terbaru saat profil cloud masih default.
5. **Fallback Backup JSON:** Di `/settings`, pengguna juga selalu bisa mengekspor/mengimpor backup progres JSON kapan saja.

---

## §11 Skema Database Personal & Kontrak Data Misi

### §11.1 Skema PostgreSQL Pribadi (Drizzle ORM — Zero Commercial/B2B Tables)

| Tabel | Kunci | Kolom Inti |
|---|---|---|
| `users` | `id (uuid PK)` | `email`, `display_name`, `arg_separator (','\|';')`, `os_keymap ('win'\|'mac')`, `theme`, `audio_enabled`, `reduced_motion`, `xp_total`, `streak_current`, `longest_streak`, `updated_at` |
| `sync_logs` | `client_sync_id (uuid PK)` | `user_id (FK)`, `summary_json (jsonb)`, `processed_at` |
| `user_mission_progress` | `PK(user_id, mission_id)` | `best_stars (0..3)`, `best_efficiency_score`, `attempts_count`, `first_completed_at`, `last_attempt_at` |
| `mission_attempts` | `id (uuid PK)` | `user_id (FK)`, `local_attempt_id (unique per user)`, `mission_id`, `submitted_formulas (jsonb)`, `ast_diagnostics (jsonb)`, `stars_earned`, `duration_ms`, `hints_used`, `created_at` |
| `spaced_repetition_items` | `PK(user_id, concept_key)` | `stability (float)`, `interval_days (int)`, `next_review_at`, `last_quality` |
| `saved_workbooks` | `id (uuid PK)` | `user_id (FK)`, `mission_id`, `snapshot_json (jsonb)`, `snapshot_hash`, `is_conflict_archive (bool)`, `updated_at` |
| `dojo_records` | `id (uuid PK)` | `user_id (FK)`, `arena_slug`, `best_score`, `best_combo`, `best_time_ms`, `accuracy_pct`, `updated_at` |
| `mock_exam_sessions` | `id (uuid PK)` | `user_id (FK)`, `seed`, `score_pct`, `stars_breakdown (jsonb)`, `radar_snapshot (jsonb)`, `completed_at` |

Semua tabel mengaktifkan Supabase Row-Level Security (`auth.uid() = user_id`).

---

## §12 Keamanan, Privasi & Anggaran Performa

- **Script Sandbox Bounds:** Office Scripts dibatasi `50.000` operasi range & timeout `3.000ms`; Guided VBA dibatasi `100.000` iterasi loop & timeout `2.000ms` (tidak pernah dieksekusi sebagai VBA native).
- **`.xlsx` Safe Bounds:** Validasi ukuran `<= 10 MB` dan `<= 50.000` sel berisi sebelum parsing; nilai cache dipertahankan untuk fungsi di luar cakupan simulator.
- **Anggaran Performa:** Interaksi grid `< 50ms`, evaluasi Layer-1 Grader `< 50ms`, agregasi Pivot `< 150ms` (10k baris), build statis cepat untuk Playbook & Landing.

---

## §13 Roadmap & Matriks Risiko Teknis

| Risiko | Mitigasi Implementasi |
|---|---|
| Perbedaan edge case Excel 365 vs `HyperFormula` bawaan | Custom Excel 365 AST Pack + unit test parity (`XLOOKUP`, `FILTER`, `SORT`, `UNIQUE`, `LET`, `LAMBDA`, `#SPILL!`) di Vitest. |
| Konflik shortcut browser (`Ctrl+W`, `Ctrl+T`, `Ctrl+N`) di Dojo | Filter hanya shortcut yang dapat dicegat `keydown` + `preventDefault`, dengan simulasi tombol virtual & label edukatif. |
| Pengguna belum mengatur env Supabase saat pertama kali menjalankan web | Deteksi otomatis `isSupabaseConfigured()` sehingga aplikasi jalan 100% penuh di Local Sandbox (`IndexedDB`) tanpa error; Cloud Sync langsung aktif begitu env diisi. |
| Layar HP sempit saat menulis rumus | Mobile Smart Formula Deck (`>=44px`, `inputMode="none"`, `$` F4 cycler, tap-to-reference) + badge jujur *"Best on Desktop Keyboard"* untuk Dojo/Capstone berat. |
