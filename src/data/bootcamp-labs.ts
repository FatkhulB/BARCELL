import type { TabularRow } from "@/lib/engine/pivot-engine";
import type { PowerQueryTable } from "@/lib/engine/power-query-engine";
import type { CellValue } from "@/lib/engine/types";

// =========================================================================
// 1. SHORTCUT DOJO ARENAS (Browser-safe key combos, Win + Mac parity)
// =========================================================================

export interface DojoPrompt {
  id: string;
  instructionId: string;
  contextHint: string;
  winCombo: string[]; // Canonical key tokens e.g. ["Control", "Shift", "L"]
  macCombo: string[];
  displayWin: string;
  displayMac: string;
  targetTimeMs: number;
  category: "navigation" | "formula" | "editing" | "data";
}

export interface DojoArena {
  slug: string;
  titleId: string;
  subtitleId: string;
  difficulty: "Pemula" | "Menengah" | "Pro";
  timeLimitSec: number;
  prompts: DojoPrompt[];
}

export const DOJO_ARENAS: DojoArena[] = [
  {
    slug: "foundations-speed",
    titleId: "Arena 1 — Grid Muscle Memory",
    subtitleId: "Refleks edit sel, kunci F4, salin ke bawah, dan AutoSum tanpa menyentuh mouse.",
    difficulty: "Pemula",
    timeLimitSec: 60,
    prompts: [
      {
        id: "d1-f2",
        instructionId: "Masuk mode Edit di sel aktif tanpa menghapus isi sel",
        contextHint: "Dipakai ratusan kali sehari untuk memperbaiki rumus tanpa klik Formula Bar.",
        winCombo: ["F2"],
        macCombo: ["F2"],
        displayWin: "F2",
        displayMac: "F2",
        targetTimeMs: 3000,
        category: "editing",
      },
      {
        id: "d1-f4",
        instructionId: "Kunci referensi sel menjadi absolut ($A$1)",
        contextHint: "Siklus A1 → $A$1 → A$1 → $A1 di dalam Formula Bar.",
        winCombo: ["F4"],
        macCombo: ["F4"],
        displayWin: "F4",
        displayMac: "F4",
        targetTimeMs: 3000,
        category: "formula",
      },
      {
        id: "d1-filldown",
        instructionId: "Fill Down — salin rumus dari sel teratas ke seluruh blok bawahnya",
        contextHint: "Jauh lebih cepat daripada menarik Fill Handle untuk 10.000 baris.",
        winCombo: ["Control", "D"],
        macCombo: ["Meta", "D"],
        displayWin: "Ctrl + D",
        displayMac: "Cmd + D",
        targetTimeMs: 3500,
        category: "editing",
      },
      {
        id: "d1-autosum",
        instructionId: "Sisipkan AutoSum otomatis pada kolom angka di atasnya",
        contextHint: "Langsung menulis =SUM(...) tanpa mengetik huruf satu per satu.",
        winCombo: ["Alt", "="],
        macCombo: ["Alt", "="],
        displayWin: "Alt + =",
        displayMac: "Option + =",
        targetTimeMs: 3500,
        category: "formula",
      },
      {
        id: "d1-undo",
        instructionId: "Batalkan aksi terakhir (Undo)",
        contextHint: "Penyelamat utama saat salah hapus rumus.",
        winCombo: ["Control", "Z"],
        macCombo: ["Meta", "Z"],
        displayWin: "Ctrl + Z",
        displayMac: "Cmd + Z",
        targetTimeMs: 2500,
        category: "editing",
      },
      {
        id: "d1-date",
        instructionId: "Sisipkan tanggal hari ini secara statis ke dalam sel",
        contextHint: "Sangat berguna untuk log pencatatan harian & kasir.",
        winCombo: ["Control", ";"],
        macCombo: ["Control", ";"],
        displayWin: "Ctrl + ;",
        displayMac: "Ctrl + ;",
        targetTimeMs: 3500,
        category: "editing",
      },
    ],
  },
  {
    slug: "data-ops-ninja",
    titleId: "Arena 2 — Data Ops & Filter Ninja",
    subtitleId: "Navigasi blok besar, aktivasi AutoFilter, seleksi baris/kolom, dan Formula X-Ray.",
    difficulty: "Menengah",
    timeLimitSec: 75,
    prompts: [
      {
        id: "d2-filter",
        instructionId: "Aktifkan atau matikan AutoFilter pada header tabel",
        contextHint: "Shortcut wajib analis data saat membedah ribuan baris transaksi.",
        winCombo: ["Control", "Shift", "L"],
        macCombo: ["Meta", "Shift", "L"],
        displayWin: "Ctrl + Shift + L",
        displayMac: "Cmd + Shift + L",
        targetTimeMs: 4000,
        category: "data",
      },
      {
        id: "d2-jumpdown",
        instructionId: "Lompat langsung ke tepi bawah blok data saat ini",
        contextHint: "Berpindah ke baris terakhir tanpa scroll manual.",
        winCombo: ["Control", "ArrowDown"],
        macCombo: ["Meta", "ArrowDown"],
        displayWin: "Ctrl + ↓",
        displayMac: "Cmd + ↓",
        targetTimeMs: 3500,
        category: "navigation",
      },
      {
        id: "d2-selectright",
        instructionId: "Pilih seluruh sel sampai ujung kanan tabel data",
        contextHint: "Kombinasi Shift + Ctrl/Cmd + Panah menyeleksi sekaligus melompat.",
        winCombo: ["Control", "Shift", "ArrowRight"],
        macCombo: ["Meta", "Shift", "ArrowRight"],
        displayWin: "Ctrl + Shift + →",
        displayMac: "Cmd + Shift + →",
        targetTimeMs: 4000,
        category: "navigation",
      },
      {
        id: "d2-selectrow",
        instructionId: "Pilih satu baris penuh (Entire Row)",
        contextHint: "Berguna untuk menyisipkan atau menghapus baris dengan cepat.",
        winCombo: ["Shift", " "],
        macCombo: ["Shift", " "],
        displayWin: "Shift + Space",
        displayMac: "Shift + Space",
        targetTimeMs: 3500,
        category: "navigation",
      },
      {
        id: "d2-fillright",
        instructionId: "Fill Right — salin rumus ke kanan (proyeksi Tahun 1 → Tahun 3)",
        contextHint: "Andalan financial modeler saat membangun proyeksi horizontal.",
        winCombo: ["Control", "R"],
        macCombo: ["Meta", "R"],
        displayWin: "Ctrl + R",
        displayMac: "Cmd + R",
        targetTimeMs: 3500,
        category: "editing",
      },
      {
        id: "d2-xray",
        instructionId: "Buka Barcell Formula X-Ray untuk membedah AST rumus aktif",
        contextHint: "Shortcut khusus studio Barcell untuk inspeksi evaluasi node per node.",
        winCombo: ["Control", "Shift", "X"],
        macCombo: ["Meta", "Shift", "X"],
        displayWin: "Ctrl + Shift + X",
        displayMac: "Cmd + Shift + X",
        targetTimeMs: 4000,
        category: "formula",
      },
    ],
  },
];

// =========================================================================
// 2. PIVOT TABLE STUDIO DATASET & BOOTCAMP CHALLENGES
// =========================================================================

export const PIVOT_SALES_DATASET: TabularRow[] = [
  { Cabang: "Jakarta", Kategori: "Kopi", Kanal: "Dine-In", Kuartal: "Q1", Qty: 420, Omzet: 12600000, Laba: 5670000 },
  { Cabang: "Jakarta", Kategori: "Kopi", Kanal: "Online", Kuartal: "Q1", Qty: 310, Omzet: 9300000, Laba: 3720000 },
  { Cabang: "Jakarta", Kategori: "Teh", Kanal: "Dine-In", Kuartal: "Q1", Qty: 190, Omzet: 4750000, Laba: 2375000 },
  { Cabang: "Jakarta", Kategori: "Pastry", Kanal: "Online", Kuartal: "Q2", Qty: 260, Omzet: 7800000, Laba: 3120000 },
  { Cabang: "Jakarta", Kategori: "Kopi", Kanal: "Dine-In", Kuartal: "Q2", Qty: 480, Omzet: 14400000, Laba: 6480000 },
  { Cabang: "Jakarta", Kategori: "Merchandise", Kanal: "Online", Kuartal: "Q2", Qty: 65, Omzet: 5850000, Laba: 2632500 },
  { Cabang: "Bandung", Kategori: "Kopi", Kanal: "Dine-In", Kuartal: "Q1", Qty: 350, Omzet: 10500000, Laba: 4725000 },
  { Cabang: "Bandung", Kategori: "Teh", Kanal: "Dine-In", Kuartal: "Q1", Qty: 240, Omzet: 6000000, Laba: 3000000 },
  { Cabang: "Bandung", Kategori: "Pastry", Kanal: "Online", Kuartal: "Q1", Qty: 180, Omzet: 5400000, Laba: 2160000 },
  { Cabang: "Bandung", Kategori: "Kopi", Kanal: "Online", Kuartal: "Q2", Qty: 290, Omzet: 8700000, Laba: 3480000 },
  { Cabang: "Bandung", Kategori: "Teh", Kanal: "Online", Kuartal: "Q2", Qty: 210, Omzet: 5250000, Laba: 2362500 },
  { Cabang: "Surabaya", Kategori: "Kopi", Kanal: "Dine-In", Kuartal: "Q1", Qty: 390, Omzet: 11700000, Laba: 5265000 },
  { Cabang: "Surabaya", Kategori: "Pastry", Kanal: "Dine-In", Kuartal: "Q1", Qty: 215, Omzet: 6450000, Laba: 2902500 },
  { Cabang: "Surabaya", Kategori: "Kopi", Kanal: "Online", Kuartal: "Q2", Qty: 340, Omzet: 10200000, Laba: 4080000 },
  { Cabang: "Surabaya", Kategori: "Merchandise", Kanal: "Dine-In", Kuartal: "Q2", Qty: 50, Omzet: 4500000, Laba: 2025000 },
  { Cabang: "Surabaya", Kategori: "Teh", Kanal: "Online", Kuartal: "Q2", Qty: 160, Omzet: 4000000, Laba: 1800000 },
  { Cabang: "Medan", Kategori: "Kopi", Kanal: "Dine-In", Kuartal: "Q1", Qty: 260, Omzet: 7800000, Laba: 3510000 },
  { Cabang: "Medan", Kategori: "Teh", Kanal: "Dine-In", Kuartal: "Q1", Qty: 175, Omzet: 4375000, Laba: 2187500 },
  { Cabang: "Medan", Kategori: "Kopi", Kanal: "Online", Kuartal: "Q2", Qty: 230, Omzet: 6900000, Laba: 2760000 },
  { Cabang: "Medan", Kategori: "Pastry", Kanal: "Dine-In", Kuartal: "Q2", Qty: 145, Omzet: 4350000, Laba: 1957500 },
];

export interface PivotChallenge {
  id: string;
  titleId: string;
  briefId: string;
  requiredRows: string[];
  requiredColumns: string[];
  requiredValueField: string;
  requiredAgg: "sum" | "avg" | "count";
  requiredShowAs: "normal" | "pct_grand" | "pct_row" | "pct_col" | "running_total";
  requiredFilter?: { field: string; value: string };
}

export const PIVOT_CHALLENGES: PivotChallenge[] = [
  {
    id: "piv-1",
    titleId: "Misi Pivot 1: Matriks Omzet Cabang × Kategori",
    briefId: "Letakkan Cabang di Rows, Kategori di Columns, dan Sum of Omzet di Values.",
    requiredRows: ["Cabang"],
    requiredColumns: ["Kategori"],
    requiredValueField: "Omzet",
    requiredAgg: "sum",
    requiredShowAs: "normal",
  },
  {
    id: "piv-2",
    titleId: "Misi Pivot 2: Porsi Kontribusi % Laba Kanal Online",
    briefId: "Tampilkan Cabang di Rows, Sum of Laba dengan Show Values As '% of Grand Total', lalu aktifkan Slicer Kanal = Online.",
    requiredRows: ["Cabang"],
    requiredColumns: [],
    requiredValueField: "Laba",
    requiredAgg: "sum",
    requiredShowAs: "pct_grand",
    requiredFilter: { field: "Kanal", value: "Online" },
  },
  {
    id: "piv-3",
    titleId: "Misi Pivot 3: Rata-rata Qty per Kuartal × Cabang",
    briefId: "Susun Kuartal di Columns, Cabang di Rows, dan ubah agregasi Qty menjadi Average (Avg).",
    requiredRows: ["Cabang"],
    requiredColumns: ["Kuartal"],
    requiredValueField: "Qty",
    requiredAgg: "avg",
    requiredShowAs: "normal",
  },
];

// =========================================================================
// 3. POWER QUERY ETL LABS (With Month-2 Refresh Simulation!)
// =========================================================================

export interface PowerQueryLab {
  id: string;
  titleId: string;
  subtitleId: string;
  sourceName: string;
  goalDescriptionId: string;
  sourceMonth1: PowerQueryTable;
  sourceMonth2Refresh: PowerQueryTable;
  expectedColumns: string[];
  expectedMinRows: number;
  expectedMaxRows: number;
  expectedNumericCol?: string;
}

export const POWER_QUERY_LABS: PowerQueryLab[] = [
  {
    id: "pq-pos-cleanup",
    titleId: "Lab ETL 1 — Pembersihan Ekspor POS Berantakan",
    subtitleId: "Hapus judul berlapis, Promote Headers, Trim spasi, Fill Down cabang kosong, hapus duplikat, ubah Omzet ke angka.",
    sourceName: "POS_Nusantara_Raw",
    goalDescriptionId:
      "Bersihkan ekspor mentah mesin kasir hingga kolomnya menjadi [Cabang, Produk, Omzet], bebas spasi ganda, tidak ada Cabang kosong, tidak ada duplikat, dan Omzet bertipe angka — lalu uji dengan **Refresh Bulan ke-2**!",
    sourceMonth1: {
      columns: ["Column1", "Column2", "Column3"],
      rows: [
        { Column1: "EXPORT POS — PERIODE NOV 2026", Column2: null, Column3: null },
        { Column1: "Cabang", Column2: "Produk", Column3: "Omzet" },
        { Column1: "  Jakarta ", Column2: " Arabika 250g ", Column3: "Rp 185000" },
        { Column1: null, Column2: "Robusta 250g", Column3: "Rp 130000" },
        { Column1: "  Jakarta ", Column2: " Arabika 250g ", Column3: "Rp 185000" },
        { Column1: "Bandung  ", Column2: "Matcha Powder", Column3: "Rp 210000" },
        { Column1: null, Column2: "Cold Brew 1L", Column3: "Rp 165000" },
      ],
    },
    sourceMonth2Refresh: {
      columns: ["Column1", "Column2", "Column3"],
      rows: [
        { Column1: "EXPORT POS — PERIODE DES 2026", Column2: null, Column3: null },
        { Column1: "Cabang", Column2: "Produk", Column3: "Omzet" },
        { Column1: "  Surabaya ", Column2: " Arabika 250g ", Column3: "Rp 240000" },
        { Column1: null, Column2: "Espresso Blend", Column3: "Rp 195000" },
        { Column1: "  Surabaya ", Column2: " Arabika 250g ", Column3: "Rp 240000" },
        { Column1: "Medan  ", Column2: "Aren Syrup", Column3: "Rp 140000" },
      ],
    },
    expectedColumns: ["Cabang", "Produk", "Omzet"],
    expectedMinRows: 3,
    expectedMaxRows: 4,
    expectedNumericCol: "Omzet",
  },
  {
    id: "pq-unpivot-monthly",
    titleId: "Lab ETL 2 — Unpivot Laporan Bulanan Format Lebar",
    subtitleId: "Ubah tabel kolom melebar (Jan, Feb, Mar) menjadi format tabular rapi siap Pivot Table!",
    sourceName: "Target_Cabang_Wide",
    goalDescriptionId:
      "Gunakan transformasi **Unpivot Columns** (pertahankan kolom `Cabang`, ubah `Jan/Feb/Mar` menjadi kolom `Bulan` & `Omzet`), lalu urutkan dari Omzet terbesar!",
    sourceMonth1: {
      columns: ["Cabang", "Jan", "Feb", "Mar"],
      rows: [
        { Cabang: "Jakarta", Jan: 120, Feb: 145, Mar: 160 },
        { Cabang: "Bandung", Jan: 85, Feb: 92, Mar: 110 },
        { Cabang: "Surabaya", Jan: 105, Feb: 98, Mar: 135 },
      ],
    },
    sourceMonth2Refresh: {
      columns: ["Cabang", "Jan", "Feb", "Mar"],
      rows: [
        { Cabang: "Jakarta", Jan: 150, Feb: 170, Mar: 190 },
        { Cabang: "Medan", Jan: 70, Feb: 88, Mar: 95 },
      ],
    },
    expectedColumns: ["Cabang", "Bulan", "Omzet"],
    expectedMinRows: 6,
    expectedMaxRows: 9,
    expectedNumericCol: "Omzet",
  },
];

// =========================================================================
// 4. AUTOMATION SANDBOX TEMPLATES (Office Scripts TS + Guided VBA)
// =========================================================================

export const OFFICE_SCRIPT_STARTER = `function main(workbook: ExcelScript.Workbook) {
  const sheet = workbook.getActiveWorksheet();
  const data = sheet.getRange("A2:C5").getValues();

  // Hitung Total = Qty * Harga, lalu sorot transaksi >= 500.000
  for (let i = 0; i < data.length; i++) {
    const qty = Number(data[i][1]);
    const harga = Number(data[i][2]);
    const total = qty * harga;
    const targetCell = sheet.getRange("D" + (i + 2));
    targetCell.setValue(total);

    if (total >= 500000) {
      targetCell.getFormat().getFill().setColor("#D1FAE5");
      targetCell.getFormat().getFont().setBold(true);
    }
  }

  console.log("Selesai memproses " + data.length + " baris transaksi!");
}`;

export const OFFICE_SCRIPT_GRID: CellValue[][] = [
  ["Produk", "Qty", "Harga", "Total (Otomatis)"],
  ["Kopi Arabika", 12, 45000, null],
  ["Matcha Latte", 8, 32000, null],
  ["Paket Hampers", 5, 145000, null],
  ["Croissant Box", 15, 28000, null],
];

export const GUIDED_VBA_STARTER = `Sub EvaluasiBonusSales()
  Dim i As Integer
  Dim lulusCount As Integer
  lulusCount = 0

  For i = 2 To 5
    If Cells(i, 2).Value >= 50000000 Then
      Cells(i, 3).Value = "BONUS 10%"
      lulusCount = lulusCount + 1
    Else
      Cells(i, 3).Value = "TARGET REGULER"
    End If
  Next i

  MsgBox "Total sales raih bonus: " & lulusCount
End Sub`;

export const GUIDED_VBA_GRID: CellValue[][] = [
  ["Sales", "Omzet (Rp)", "Status Bonus (VBA)"],
  ["Raka", 62000000, null],
  ["Nadya", 44000000, null],
  ["Dimas", 78500000, null],
  ["Sinta", 51000000, null],
];

// =========================================================================
// 5. ADAPTIVE DIAGNOSTIC PLACEMENT TEST (8 Questions across Tier 1 -> 5)
// =========================================================================

export interface PlacementQuestion {
  id: string;
  tier: 1 | 2 | 3 | 4 | 5;
  axis: "formulas" | "data_cleaning" | "pivot_analytics" | "visualization" | "speed_shortcuts" | "automation";
  promptId: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanationId: string;
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  {
    id: "p1",
    tier: 1,
    axis: "formulas",
    promptId: "Saat menyalin rumus =B2*F1 ke bawah (C2:C10), referensi F1 ikut turun ke F2, F3. Bagaimana cara mengunci F1?",
    options: ["=B2*#F#1", "=B2*$F$1 (tekan F4)", "=LOCK(B2*F1)", "=B2*!F1"],
    correctIndex: 1,
    explanationId: "Simbol $ mengunci kolom dan baris ($F$1). Tekan F4 saat kursor berada di referensi F1.",
  },
  {
    id: "p2",
    tier: 1,
    axis: "speed_shortcuts",
    promptId: "Shortcut mana yang langsung menyisipkan fungsi AutoSum (=SUM(...)) di bawah kolom angka?",
    options: ["Ctrl + S", "Alt + =", "Shift + F9", "Ctrl + Shift + A"],
    correctIndex: 1,
    explanationId: "Alt + = (Option + = di macOS) adalah shortcut AutoSum tercepat di Excel.",
  },
  {
    id: "p3",
    tier: 2,
    axis: "data_cleaning",
    promptId: "Sel A2 berisi '  budi   santoso ' dan lookup mengembalikan #N/A. Fungsi mana yang menghapus spasi ekstra sekaligus merapikan huruf kapital?",
    options: ["=CLEAN(UPPER(A2))", "=PROPER(TRIM(A2))", "=LEFT(A2, 12)", "=VALUE(A2)"],
    correctIndex: 1,
    explanationId: "TRIM menghapus spasi depan/belakang/ganda, dan PROPER mengubah menjadi 'Budi Santoso'.",
  },
  {
    id: "p4",
    tier: 2,
    axis: "formulas",
    promptId: "Apa risiko tersembunyi dari rumus =VLOOKUP(A2, Master!A2:C50, 3) tanpa argumen keempat?",
    options: [
      "Rumus tidak bisa berjalan di Windows",
      "Default approximate match (TRUE) dapat diam-diam mengembalikan harga produk lain yang salah",
      "VLOOKUP otomatis menghapus baris duplikat",
      "Tidak ada risiko sama sekali",
    ],
    correctIndex: 1,
    explanationId: "Tanpa FALSE/0, VLOOKUP memakai approximate match. XLOOKUP lebih aman karena default-nya exact match.",
  },
  {
    id: "p5",
    tier: 3,
    axis: "pivot_analytics",
    promptId: "Di Pivot Table, fitur apa yang menampilkan persentase kontribusi setiap cabang terhadap total nasional tanpa menulis rumus manual?",
    options: [
      "Conditional Formatting > Data Bars",
      "Show Values As → % of Grand Total",
      "Freeze Panes",
      "Text to Columns",
    ],
    correctIndex: 1,
    explanationId: "Show Values As (% of Grand Total, % of Row, Running Total) langsung menghitung rasio di dalam Pivot.",
  },
  {
    id: "p6",
    tier: 4,
    axis: "formulas",
    promptId: "Rumus =UNIQUE(A2:A20) diletakkan di C2 dan menghasilkan #SPILL!. Apa penyebabnya?",
    options: [
      "Ada sel yang sudah terisi (tidak kosong) di area tumpahan di bawah C2",
      "UNIQUE hanya boleh dipakai untuk angka",
      "Data A2:A20 terlalu pendek",
      "Format sel bukan Accounting",
    ],
    correctIndex: 0,
    explanationId: "Dynamic Array memunculkan #SPILL! bila jalur hasil tumpahan terhalang sel berisi.",
  },
  {
    id: "p7",
    tier: 4,
    axis: "automation",
    promptId: "Laporan bulanan punya kolom melebar [Cabang, Jan, Feb, Mar, Apr...]. Langkah Power Query apa yang mengubahnya jadi format tabular [Cabang, Bulan, Nilai]?",
    options: ["Remove Top Rows", "Unpivot Other Columns", "Merge Queries", "Split Column"],
    correctIndex: 1,
    explanationId: "Unpivot Other Columns mengubah header bulan yang melebar menjadi baris rapi siap Pivot.",
  },
  {
    id: "p8",
    tier: 5,
    axis: "visualization",
    promptId: "Dalam fungsi =PMT(rate, nper, pv) untuk KPR 15 tahun dengan bunga 9% per tahun, nilai argumen rate dan nper yang benar adalah:",
    options: [
      "rate = 9%, nper = 15",
      "rate = 9%/12, nper = 15*12",
      "rate = 9%*12, nper = 15/12",
      "rate = 9%, nper = 15*365",
    ],
    correctIndex: 1,
    explanationId: "Satuan periode rate dan nper harus konsisten (bulanan: bunga tahunan / 12, tenor tahun × 12).",
  },
];

// =========================================================================
// 6. 2-MINUTE DAILY DRILL (FSRS-LITE ACTIVE RECALL DECK)
// =========================================================================

export interface DailyDrillCard {
  id: string;
  conceptKey: string;
  tier: 1 | 2 | 3 | 4 | 5;
  type: "formula_output" | "bug_spot" | "shortcut" | "syntax";
  promptId: string;
  snippet?: string;
  options: string[];
  correctIndex: number;
  explanationId: string;
}

export const DAILY_DRILL_CARDS: DailyDrillCard[] = [
  {
    id: "dr-1",
    conceptKey: "F4_LOCK",
    tier: 1,
    type: "syntax",
    promptId: "Jika kursor berada pada A1 lalu Anda menekan F4 sebanyak DUA KALI, hasilnya adalah:",
    options: ["$A$1", "A$1", "$A1", "A1"],
    correctIndex: 1,
    explanationId: "Urutan siklus F4: A1 → $A$1 (1×) → A$1 (2×, kunci baris saja) → $A1 (3×) → A1 (4×).",
  },
  {
    id: "dr-2",
    conceptKey: "SUMIFS_ORDER",
    tier: 2,
    type: "syntax",
    promptId: "Di manakah posisi sum_range (kolom yang dijumlahkan) pada fungsi SUMIFS?",
    options: ["Argumen terakhir", "Argumen pertama", "Argumen ketiga", "Opsional"],
    correctIndex: 1,
    explanationId: "Di SUMIFS, sum_range selalu berada di argumen PERTAMA, diikuti pasangan criteria_range & criteria.",
  },
  {
    id: "dr-3",
    conceptKey: "XLOOKUP_NOTFOUND",
    tier: 2,
    type: "formula_output",
    promptId: "Apa hasil dari =XLOOKUP(\"SKU-99\", A2:A4, B2:B4, \"Kosong\") jika SKU-99 tidak ada di A2:A4?",
    options: ["#N/A", "0", "Kosong", "#VALUE!"],
    correctIndex: 2,
    explanationId: "Argumen ke-4 XLOOKUP otomatis mengembalikan nilai fallback ('Kosong') tanpa perlu membungkus IFNA.",
  },
  {
    id: "dr-4",
    conceptKey: "TRIM_LEN",
    tier: 2,
    type: "formula_output",
    promptId: "Jika A1 berisi \"  Kopi   Arabika \" (dengan 3 spasi di tengah), berapa nilai =LEN(TRIM(A1))?",
    options: ["12", "14", "17", "11"],
    correctIndex: 0,
    explanationId: "TRIM mengubahnya menjadi \"Kopi Arabika\" (4 + 1 + 7 = 12 karakter).",
  },
  {
    id: "dr-5",
    conceptKey: "FILTER_EMPTY",
    tier: 4,
    type: "bug_spot",
    promptId: "Fungsi =FILTER(A2:B10, A2:A10=\"Papua\") tidak menemukan baris yang cocok dan tidak diberi argumen ke-3. Error apa yang muncul?",
    options: ["#N/A", "#CALC!", "#SPILL!", "#REF!"],
    correctIndex: 1,
    explanationId: "Array kosong dari FILTER memunculkan #CALC!. Tambahkan argumen ke-3 seperti \"Tidak ada data\".",
  },
  {
    id: "dr-6",
    conceptKey: "SPILL_HASH",
    tier: 4,
    type: "syntax",
    promptId: "Sel D2 berisi =UNIQUE(A2:A50). Bagaimana merujuk seluruh daftar hasil spill secara dinamis di dalam COUNTA?",
    options: ["=COUNTA(D2*)", "=COUNTA(D2#)", "=COUNTA(D2$)", "=COUNTA(SPILL(D2))"],
    correctIndex: 1,
    explanationId: "Operator spill '#' (D2#) otomatis memanjang dan memendek mengikuti jumlah hasil UNIQUE.",
  },
  {
    id: "dr-7",
    conceptKey: "SHORTCUT_FILTER",
    tier: 3,
    type: "shortcut",
    promptId: "Shortcut keyboard untuk menyalakan/mematikan AutoFilter pada header tabel (Windows):",
    options: ["Ctrl + Alt + F", "Ctrl + Shift + L", "Alt + F4", "Ctrl + K"],
    correctIndex: 1,
    explanationId: "Ctrl + Shift + L (Cmd + Shift + L di macOS) langsung mengaktifkan tombol filter header.",
  },
  {
    id: "dr-8",
    conceptKey: "PMT_SIGN",
    tier: 5,
    type: "bug_spot",
    promptId: "Mengapa =PMT(0.09/12, 120, 500000000) mengembalikan angka negatif?",
    options: [
      "Karena rumus salah",
      "Konvensi arus kas (cash outflow) — uang yang dibayarkan keluar bernilai negatif",
      "Karena bunga terlalu tinggi",
      "Karena Excel tidak mendukung angka ratusan juta",
    ],
    correctIndex: 1,
    explanationId: "Dalam fungsi finansial Excel, kas keluar bertanda negatif. Tambahkan tanda minus (-PMT) atau negatifkan PV untuk menampilkan angka positif.",
  },
  {
    id: "dr-9",
    conceptKey: "LET_BENEFIT",
    tier: 4,
    type: "syntax",
    promptId: "Keunggulan utama fungsi LET(var, ekspresi, kalkulasi) dibandingkan rumus bersarang biasa adalah:",
    options: [
      "Hanya untuk mengubah warna sel",
      "Menghitung sub-ekspresi satu kali saja (lebih cepat & mudah dibaca)",
      "Menggantikan Power Query",
      "Mengubah pemisah koma menjadi titik koma",
    ],
    correctIndex: 1,
    explanationId: "LET mengikat hasil perhitungan sementara ke nama variabel sehingga tidak dievaluasi berulang kali.",
  },
  {
    id: "dr-10",
    conceptKey: "PQ_FILLDOWN",
    tier: 4,
    type: "bug_spot",
    promptId: "Pada tabel ekspor ERP, nama cabang hanya ditulis di baris pertama tiap grup lalu baris di bawahnya null. Langkah Power Query yang tepat adalah:",
    options: ["Remove Duplicates", "Fill Down", "Promote Headers", "Transpose"],
    correctIndex: 1,
    explanationId: "Fill Down menyalin nilai terakhir yang tidak kosong ke seluruh sel null di bawahnya hingga bertemu grup baru.",
  },
];
