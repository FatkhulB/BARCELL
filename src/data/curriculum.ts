import type {
  MissionDefinition,
  SkillAxis,
  SkillTierLevel,
  StudioLearningMode,
} from "@/lib/engine/types";
import { DEEP_LESSONS_BY_MISSION_ID } from "./deep-lessons";

export interface TierMeta {
  tier: 0 | 1 | 2 | 3 | 4 | 5;
  slug: string;
  titleId: string;
  taglineId: string;
  focusSkills: string[];
  accentVar: string;
}

export interface CareerLabMeta {
  slug: string;
  titleId: string;
  subtitleId: string;
  targetRole: string;
  missionSlugs: string[];
  labHref: string;
}

export const BOOTCAMP_TIERS: TierMeta[] = [
  {
    tier: 0,
    slug: "zero-to-hero",
    titleId: "Tier 0 — Excel Dari Nol Mutlak (Zero Basics)",
    taglineId: "Anatomi sel & kolom, tanda '=' sebagai kalkulator, prioritas tanda kurung PEMDAS, autofill relatif, dan fungsi SUM/AVERAGE/MIN/MAX pertama.",
    focusSkills: ["Anatomi Sel", "Operator + - * /", "PEMDAS ()", "Autofill Relatif", "SUM & AVERAGE"],
    accentVar: "var(--color-primary)",
  },
  {
    tier: 1,
    slug: "foundations",
    titleId: "Tier 1 — Foundations & Muscle Memory",
    taglineId: "Navigasi grid cepat, penguncian absolut F4 ($A$1), referensi campuran ($A2*B$1), dan agregat dasar tanpa hardcode.",
    focusSkills: ["F4 ($A$1)", "Mixed Ref ($A2)", "SUM", "AVERAGE", "PPN 11%"],
    accentVar: "var(--color-ref-4)",
  },
  {
    tier: 2,
    slug: "logical-lookup",
    titleId: "Tier 2 — Logical, Text Cleaning & Lookup Mastery",
    taglineId: "Logika IF/AND/OR & IFS, agregasi SUMIFS, sanitasi teks forensik, tanggal serial EOMONTH, dan XLOOKUP lintas sheet.",
    focusSkills: ["IF/AND", "IFS", "SUMIFS", "TRIM/PROPER", "EOMONTH", "XLOOKUP"],
    accentVar: "var(--color-ref-1)",
  },
  {
    tier: 3,
    slug: "analytics-pivot",
    titleId: "Tier 3 — Structured Analytics, Pivot & Executive KPI",
    taglineId: "Analisis margin, aging piutang, statistik MEDIAN/STDEV.S/LARGE, Pareto cabang, serta Pivot Table & Slicer.",
    focusSkills: ["Margin %", "MEDIAN", "STDEV.S", "LARGE", "Pivot Table", "Slicers"],
    accentVar: "var(--color-ref-3)",
  },
  {
    tier: 4,
    slug: "excel365-etl",
    titleId: "Tier 4 — Modern Excel 365 & Power Query ETL",
    taglineId: "Dynamic Arrays (FILTER, SORT, UNIQUE, TEXTSPLIT, spill #), functional LET/LAMBDA, dan Power Query ETL.",
    focusSkills: ["FILTER", "SORT", "UNIQUE", "TEXTSPLIT", "LET/LAMBDA", "Power Query"],
    accentVar: "var(--color-ref-5)",
  },
  {
    tier: 5,
    slug: "modeling-automation",
    titleId: "Tier 5 — Financial Modeling, What-If & Automation",
    taglineId: "Model keuangan 3 tahun, PMT KPR, kelayakan investasi NPV & IRR, Goal Seek, Office Scripts & Guided VBA.",
    focusSkills: ["PMT", "NPV & IRR", "Goal Seek", "3-Year Model", "Office Scripts", "Guided VBA"],
    accentVar: "var(--color-ref-6)",
  },
];

export const CAREER_LABS: CareerLabMeta[] = [
  {
    slug: "finance-accounting",
    titleId: "Finance & Accounting Lab",
    subtitleId: "Rekonsiliasi bank otomatis, simulasi KPR PMT, aging piutang, dan proyeksi laba rugi 3 tahun.",
    targetRole: "Finance / Accounting Analyst",
    missionSlugs: ["t1-subtotal-ppn", "t3-margin-aging-piutang", "t5-simulasi-kpr-pmt", "t5-kelayakan-investasi-npv-irr", "t5-capstone-laba-rugi", "t5-capstone-rekonsiliasi-bank"],
    labHref: "/labs/automation",
  },
  {
    slug: "data-business-analyst",
    titleId: "Data & Business Analyst Lab",
    subtitleId: "Pivot multi-dimensi, Dynamic Arrays FILTER+SORT+UNIQUE, dan pipeline ETL Power Query.",
    targetRole: "BI / Data Analyst",
    missionSlugs: ["t2-sumifs-cabang", "t3-statistik-bisnis-median-stdev", "t3-pareto-kontribusi-cabang", "t4-dynamic-filter-sort", "t4-unique-spill-count", "t4-textsplit-ekstrak-sku"],
    labHref: "/labs/pivot",
  },
  {
    slug: "hr-people-ops",
    titleId: "HR & People Operations Lab",
    subtitleId: "Penentuan grade & bonus IFS, pembersihan data karyawan, dan otomasi evaluasi skrip.",
    targetRole: "HR / People Analytics",
    missionSlugs: ["t1-komisi-absolut-f4", "t2-if-dasar-and-or", "t2-grade-kelulusan-ifs", "t2-pembersihan-teks-pelanggan", "t4-let-pph-diskon"],
    labHref: "/labs/automation",
  },
  {
    slug: "sales-umkm-ops",
    titleId: "Sales, Supply Chain & UMKM Ops",
    subtitleId: "Rekap kas harian kafe, pencocokan SKU master produk, dan pembersihan ekspor POS.",
    targetRole: "Operations / UMKM Lead",
    missionSlugs: ["t0-anatomi-sel-aritmatika", "t0-pemdas-kurung-diskon", "t1-rekap-kas-kafe", "t2-tanggal-jatuh-tempo-eomonth", "t2-xlookup-master-produk", "clinic-spasi-na", "clinic-vlookup-approx"],
    labHref: "/labs/power-query",
  },
];

type RawMissionDefinition = Omit<MissionDefinition, "deepLesson">;

const RAW_MISSIONS: RawMissionDefinition[] = [
  // ===================== TIER 0: EXCEL DARI NOL MUTLAK =====================
  {
    id: "t0-anatomi-sel-aritmatika",
    slug: "t0-anatomi-sel-aritmatika",
    tier: 0,
    moduleCode: "0.1",
    trackSlug: "zero-to-hero",
    mode: "guided",
    titleId: "Langkah Pertama: Anatomi Sel & Rumus Aritmatika",
    subtitleId: "Kenali alamat sel (B2, B3, B4) dan ubah Excel menjadi kalkulator kasir dengan tanda '='.",
    businessContextMd:
      "**Selamat datang di hari pertama Excel!** Anda mencatat pemasukan dan pengeluaran harian **Warung Maju**. Di sel `B5`, hitung **Laba Kas Bersih** dengan menjumlahkan `B2` (Tunai) + `B3` (QRIS) lalu dikurangi `B4` (Biaya Ops).",
    skillWeights: { formulas: 0.9, speed_shortcuts: 0.1 },
    estimatedMinutes: 4,
    tags: ["Pemula Nol", "Anatomi Sel", "Operator + -"],
    initialWorkbook: {
      activeSheet: "KasWarung",
      sheets: [
        {
          name: "KasWarung",
          rows: 7,
          cols: 4,
          cells: {
            A1: { raw: "Komponen Kas", header: true, bold: true },
            B1: { raw: "Nominal", header: true, bold: true, align: "right" },
            A2: { raw: "Omzet Tunai" },
            B2: { raw: 450000, format: "currency_idr", align: "right" },
            A3: { raw: "Omzet QRIS" },
            B3: { raw: 350000, format: "currency_idr", align: "right" },
            A4: { raw: "Biaya Operasional" },
            B4: { raw: 220000, format: "currency_idr", align: "right" },
            A5: { raw: "Laba Kas Bersih", bold: true },
            B5: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis rumus kas bersih di B5 diawali '='",
        targetRange: "B5",
        instructionMd:
          "Klik sel `B5`, awali dengan tanda `=`, lalu jumlahkan `B2` dan `B3` dan kurangi `B4`: `=B2+B3-B4`.",
        staticHints: [
          "Rumus Excel selalu wajib diawali karakter sama dengan (=).",
          "Gunakan alamat sel B2, B3, dan B4 — jangan mengetik angka 450000 secara manual.",
          "=❬tunai❭+❬qris❭-❬biaya_ops❭",
        ],
      },
    ],
    gradingRules: {
      sheet: "KasWarung",
      targetCells: ["B5"],
      expectedValues: { B5: 580000 },
      expectedFormulasCanonical: { B5: "=B2+B3-B4" },
      hiddenTestSeeds: [
        {
          seedName: "Omzet Tunai bertambah Rp 50.000",
          cellPatches: { B2: 500000 },
          expectedValues: { B5: 630000 },
        },
      ],
      astChecks: {
        forbiddenNumericLiterals: [450000, 350000, 220000, 580000],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  {
    id: "t0-pemdas-kurung-diskon",
    slug: "t0-pemdas-kurung-diskon",
    tier: 0,
    moduleCode: "0.2",
    trackSlug: "zero-to-hero",
    mode: "guided",
    titleId: "Prioritas Operasi (PEMDAS) & Tanda Kurung",
    subtitleId: "Pahami mengapa (Harga - Potongan) * Qty memberi hasil berbeda drastis dibanding tanpa kurung.",
    businessContextMd:
      "Pelanggan toko alat tulis mendapat **Potongan per unit** (`C2:C3`). Hitung **Total Bayar** di `E2:E3` dengan mengurangi Harga Satuan (`B`) dengan Potongan (`C`) *lebih dulu*, lalu mengalikannya dengan Qty (`D`).",
    skillWeights: { formulas: 0.9, speed_shortcuts: 0.1 },
    estimatedMinutes: 5,
    tags: ["Pemula Nol", "PEMDAS", "Tanda Kurung"],
    initialWorkbook: {
      activeSheet: "Diskon",
      sheets: [
        {
          name: "Diskon",
          rows: 6,
          cols: 5,
          cells: {
            A1: { raw: "Item", header: true, bold: true },
            B1: { raw: "Harga Satuan", header: true, bold: true, align: "right" },
            C1: { raw: "Potongan/Unit", header: true, bold: true, align: "right" },
            D1: { raw: "Qty", header: true, bold: true, align: "right" },
            E1: { raw: "Total Bayar", header: true, bold: true, align: "right" },
            A2: { raw: "Kertas A4 Rim" },
            B2: { raw: 100000, format: "currency_idr", align: "right" },
            C2: { raw: 15000, format: "currency_idr", align: "right" },
            D2: { raw: 4, align: "right" },
            E2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Tinta Printer" },
            B3: { raw: 60000, format: "currency_idr", align: "right" },
            C3: { raw: 10000, format: "currency_idr", align: "right" },
            D3: { raw: 3, align: "right" },
            E3: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Total Bayar pakai kurung eksplisit di E2:E3",
        targetRange: "E2:E3",
        instructionMd:
          "Di `E2` tulis `=(B2-C2)*D2` agar pengurangan dievaluasi sebelum perkalian, lalu autofill ke `E3`.",
        staticHints: [
          "Tanpa kurung, Excel mengalikan C2*D2 terlebih dahulu sesuai aturan PEMDAS.",
          "Bungkus selisih Harga dan Potongan dalam tanda kurung (...), lalu kalikan Qty.",
          "=(❬harga❭-❬potongan❭)*❬qty❭",
        ],
      },
    ],
    gradingRules: {
      sheet: "Diskon",
      targetCells: ["E2", "E3"],
      expectedValues: { E2: 340000, E3: 150000 },
      expectedFormulasCanonical: { E2: "=(B2-C2)*D2", E3: "=(B3-C3)*D3" },
      hiddenTestSeeds: [
        {
          seedName: "Potongan Kertas A4 naik menjadi Rp 20.000",
          cellPatches: { C2: 20000 },
          expectedValues: { E2: 320000 },
        },
      ],
      astChecks: {
        requireAnchorInvarianceOnRange: "E2:E3",
        forbiddenNumericLiterals: [100000, 15000, 4, 340000],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  {
    id: "t0-referensi-relatif-autofill",
    slug: "t0-referensi-relatif-autofill",
    tier: 0,
    moduleCode: "0.3",
    trackSlug: "zero-to-hero",
    mode: "guided",
    titleId: "Referensi Relatif & Kekuatan Autofill",
    subtitleId: "Tulis 1 rumus sekali saja di D2, lalu biarkan Excel menggeser baris otomatis ke D3:D5.",
    businessContextMd:
      "Rekap belanja perlengkapan kantor memiliki 4 baris item. Di `D2`, tulis rumus perkalian `Qty` (`B2`) × `Harga` (`C2`), lalu gunakan **Fill Handle** (atau `Ctrl+D`) untuk mengisi `D3:D5` dalam 1 detik.",
    skillWeights: { formulas: 0.75, speed_shortcuts: 0.25 },
    estimatedMinutes: 4,
    tags: ["Pemula Nol", "Referensi Relatif", "Autofill"],
    initialWorkbook: {
      activeSheet: "Belanja",
      sheets: [
        {
          name: "Belanja",
          rows: 7,
          cols: 4,
          cells: {
            A1: { raw: "Perlengkapan", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga", header: true, bold: true, align: "right" },
            D1: { raw: "Subtotal", header: true, bold: true, align: "right" },
            A2: { raw: "Pulpen Box" },
            B2: { raw: 3, align: "right" },
            C2: { raw: 18000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Map Plastik" },
            B3: { raw: 2, align: "right" },
            C3: { raw: 42000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Lakban Bening" },
            B4: { raw: 5, align: "right" },
            C4: { raw: 15000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Kertas Thermal" },
            B5: { raw: 10, align: "right" },
            C5: { raw: 11000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis =B2*C2 di D2 lalu tarik autofill hingga D5",
        targetRange: "D2:D5",
        instructionMd:
          "Tulis rumus perkalian relatif di `D2`, lalu drag kotak kecil di kanan bawah sel `D2` turun sampai `D5`.",
        staticHints: [
          "Referensi tanpa simbol $ akan otomatis bergeser mengikuti baris saat ditarik ke bawah.",
          "Kalikan Qty di kolom B dengan Harga di kolom C pada baris 2.",
          "=❬qty_baris❭*❬harga_baris❭",
        ],
      },
    ],
    gradingRules: {
      sheet: "Belanja",
      targetCells: ["D2", "D3", "D4", "D5"],
      expectedValues: { D2: 54000, D3: 84000, D4: 75000, D5: 110000 },
      expectedFormulasCanonical: {
        D2: "=B2*C2",
        D3: "=B3*C3",
        D4: "=B4*C4",
        D5: "=B5*C5",
      },
      hiddenTestSeeds: [
        {
          seedName: "Qty Lakban bertambah menjadi 10",
          cellPatches: { B4: 10 },
          expectedValues: { D4: 150000 },
        },
      ],
      astChecks: {
        requireAnchorInvarianceOnRange: "D2:D5",
        forbiddenNumericLiterals: [54000, 84000, 75000, 110000],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  {
    id: "t0-agregat-pertama-sum-avg",
    slug: "t0-agregat-pertama-sum-avg",
    tier: 0,
    moduleCode: "Boss 0",
    trackSlug: "zero-to-hero",
    mode: "guided",
    isBoss: true,
    titleId: "Boss Tier 0 — Fungsi Statistik Pertama (SUM, AVERAGE, MIN, MAX)",
    subtitleId: "Rangkum pengeluaran 7 hari hanya dengan notasi rentang B2:B8 tanpa menjumlah satu-satu.",
    businessContextMd:
      "**Ujian kelulusan Tier 0!** Hitung ringkasan pengeluaran mingguan pada rentang `B2:B8`: Total di `D2` (`SUM`), Rata-rata harian di `D3` (`AVERAGE`), Pengeluaran Terendah di `D4` (`MIN`), dan Tertinggi di `D5` (`MAX`).",
    skillWeights: { formulas: 0.85, pivot_analytics: 0.15 },
    estimatedMinutes: 6,
    tags: ["Boss Tier 0", "SUM", "AVERAGE", "MIN", "MAX"],
    initialWorkbook: {
      activeSheet: "Mingguan",
      sheets: [
        {
          name: "Mingguan",
          rows: 9,
          cols: 5,
          cells: {
            A1: { raw: "Hari", header: true, bold: true },
            B1: { raw: "Pengeluaran", header: true, bold: true, align: "right" },
            C1: { raw: "Metrik Ringkasan", header: true, bold: true },
            D1: { raw: "Nilai", header: true, bold: true, align: "right" },
            A2: { raw: "Senin" },
            B2: { raw: 45000, format: "currency_idr", align: "right" },
            C2: { raw: "Total 7 Hari", bold: true },
            D2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: "Selasa" },
            B3: { raw: 50000, format: "currency_idr", align: "right" },
            C3: { raw: "Rata-rata / Hari", bold: true },
            D3: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A4: { raw: "Rabu" },
            B4: { raw: 40000, format: "currency_idr", align: "right" },
            C4: { raw: "Paling Hemat (Min)", bold: true },
            D4: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A5: { raw: "Kamis" },
            B5: { raw: 65000, format: "currency_idr", align: "right" },
            C5: { raw: "Paling Boros (Max)", bold: true },
            D5: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A6: { raw: "Jumat" },
            B6: { raw: 55000, format: "currency_idr", align: "right" },
            A7: { raw: "Sabtu" },
            B7: { raw: 80000, format: "currency_idr", align: "right" },
            A8: { raw: "Minggu" },
            B8: { raw: 65000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Total (D2) dan Rata-rata (D3)",
        targetRange: "D2:D3",
        instructionMd: "Di `D2` gunakan `=SUM(B2:B8)` dan di `D3` gunakan `=AVERAGE(B2:B8)`.",
        staticHints: [
          "Gunakan tanda titik dua (:) untuk menyebut seluruh rentang dari B2 sampai B8.",
          "Fungsi total adalah SUM(...) dan fungsi rata-rata adalah AVERAGE(...).",
          "D2: =SUM(❬rentang❭) | D3: =AVERAGE(❬rentang❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Temukan Pengeluaran Terendah (D4) dan Tertinggi (D5)",
        targetRange: "D4:D5",
        instructionMd: "Di `D4` gunakan `=MIN(B2:B8)` dan di `D5` gunakan `=MAX(B2:B8)`.",
        staticHints: [
          "MIN mencari nilai paling kecil, MAX mencari nilai paling besar.",
          "Masukkan rentang yang sama (B2:B8) ke dalam kedua fungsi.",
          "D4: =MIN(❬rentang❭) | D5: =MAX(❬rentang❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "Mingguan",
      targetCells: ["D2", "D3", "D4", "D5"],
      expectedValues: { D2: 400000, D3: 57142.857142857145, D4: 40000, D5: 80000 },
      expectedFormulasCanonical: {
        D2: "=SUM(B2:B8)",
        D3: "=AVERAGE(B2:B8)",
        D4: "=MIN(B2:B8)",
        D5: "=MAX(B2:B8)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Pengeluaran Jumat naik menjadi Rp 75.000",
          cellPatches: { B6: 75000 },
          expectedValues: { D2: 420000, D3: 60000 },
        },
      ],
      astChecks: {
        requiredFunctions: ["SUM", "AVERAGE", "MIN", "MAX"],
        forbiddenNumericLiterals: [400000, 40000, 80000],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  // ===================== TIER 1 =====================
  {
    id: "t1-subtotal-ppn",
    slug: "t1-subtotal-ppn",
    tier: 1,
    moduleCode: "1.3",
    trackSlug: "foundations",
    mode: "guided",
    titleId: "Kalkulasi Subtotal & PPN 11% Kafe Nusantara",
    subtitleId: "Gunakan operator aritmatika + referensi sel PPN absolut tanpa hardcode angka 0.11.",
    businessContextMd:
      "Anda mengelola rekap pesanan harian **Kafe Nusantara**. Tarif PPN 11% disimpan di sel `F1` agar mudah diperbarui bila regulasi berubah. Hitung total harga setelah PPN pada kolom `D2:D5` dengan rumus dinamis.",
    skillWeights: { formulas: 0.85, speed_shortcuts: 0.15 },
    estimatedMinutes: 5,
    tags: ["Operator", "PPN 11%", "F4", "Anti-Hardcode"],
    initialWorkbook: {
      activeSheet: "Pesanan",
      sheets: [
        {
          name: "Pesanan",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Menu", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga Satuan", header: true, bold: true, align: "right" },
            D1: { raw: "Total + PPN", header: true, bold: true, align: "right" },
            E1: { raw: "Tarif PPN", header: true, bold: true },
            F1: { raw: 0.11, format: "percent", bold: true, align: "right" },
            A2: { raw: "Kopi Susu Gula Aren" },
            B2: { raw: 10, align: "right" },
            C2: { raw: 25000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Matcha Latte" },
            B3: { raw: 8, align: "right" },
            C3: { raw: 30000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Croissant Butter" },
            B4: { raw: 12, align: "right" },
            C4: { raw: 20000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Cold Brew" },
            B5: { raw: 5, align: "right" },
            C5: { raw: 32000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis rumus Total + PPN di D2 dengan referensi F1 terkunci",
        targetRange: "D2",
        instructionMd:
          "Kalikan `B2` dengan `C2`, lalu kalikan `(1 + $F$1)`. Tekan `F4` setelah mengetik `F1` agar menjadi `$F$1`.",
        staticHints: [
          "Jangan ketik angka 0.11 langsung — gunakan alamat sel F1 supaya dinamis jika tarif PPN berubah.",
          "Rumus dasar: Qty × Harga × (1 + Tarif_PPN). Kunci sel Tarif_PPN memakai tombol F4.",
          "=❬qty❭*❬harga❭*(1+$❬sel_ppn❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Autofill rumus D2 hingga D5",
        targetRange: "D2:D5",
        instructionMd:
          "Tarik Fill Handle (kotak kecil di sudut kanan bawah `D2`) ke bawah sampai `D5`, atau pilih `D2:D5` lalu klik **Fill Down (`Ctrl+D`)**.",
        staticHints: [
          "Pastikan sel D3, D4, dan D5 tetap merujuk ke $F$1 sementara B dan C ikut turun.",
          "Gunakan Fill Handle atau tombol Fill Down di toolbar studio.",
          "Salin rumus D2 ke D3:D5 dengan $F$1 tetap terkunci.",
        ],
      },
    ],
    gradingRules: {
      sheet: "Pesanan",
      targetCells: ["D2", "D3", "D4", "D5"],
      expectedValues: { D2: 277500, D3: 266400, D4: 266400, D5: 177600 },
      expectedFormulasCanonical: {
        D2: "=B2*C2*(1+$F$1)",
        D3: "=B3*C3*(1+$F$1)",
        D4: "=B4*C4*(1+$F$1)",
        D5: "=B5*C5*(1+$F$1)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Simulasi PPN naik ke 12%",
          cellPatches: { F1: 0.12 },
          expectedValues: { D2: 280000, D3: 268800, D4: 268800, D5: 179200 },
        },
      ],
      astChecks: {
        forbiddenNumericLiterals: [0.11, 1.11],
        requireAnchorInvarianceOnRange: "D2:D5",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t1-komisi-absolut-f4",
    slug: "t1-komisi-absolut-f4",
    tier: 1,
    moduleCode: "1.4",
    trackSlug: "foundations",
    mode: "guided",
    titleId: "Tabel Komisi Sales & Penguncian F4 ($)",
    subtitleId: "Latih refleks F4 untuk mengunci tarif komisi absolut sebelum autofill.",
    businessContextMd:
      "Tim sales distributor elektronik menerima komisi sesuai persentase tetap di sel `F2` (`8%`). Hitung komisi masing-masing sales di `C2:C5` agar tahan autofill dan otomatis berubah jika manajemen mengubah tarif komisi.",
    skillWeights: { formulas: 0.75, speed_shortcuts: 0.25 },
    estimatedMinutes: 5,
    tags: ["F4", "Absolut $", "Autofill"],
    initialWorkbook: {
      activeSheet: "Komisi",
      sheets: [
        {
          name: "Komisi",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Nama Sales", header: true, bold: true },
            B1: { raw: "Omzet Bulanan", header: true, bold: true, align: "right" },
            C1: { raw: "Komisi", header: true, bold: true, align: "right" },
            E1: { raw: "Parameter", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Tarif Komisi", bold: true },
            F2: { raw: 0.08, format: "percent", bold: true, align: "right" },
            A2: { raw: "Raka Pratama" },
            B2: { raw: 45000000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Nadya Kusuma" },
            B3: { raw: 62000000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Dimas Wijaya" },
            B4: { raw: 38000000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Sinta Rahayu" },
            B5: { raw: 51000000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Kalikan omzet dengan tarif absolut di C2",
        targetRange: "C2",
        instructionMd: "Di `C2`, kalikan `B2` dengan `$F$2` menggunakan tombol `F4`.",
        staticHints: [
          "Apa yang terjadi pada F2 jika Anda menyalin =B2*F2 ke bawah tanpa tanda $?",
          "Kunci kolom dan baris F2 agar menjadi $F$2.",
          "=❬omzet❭*$❬tarif_komisi❭",
        ],
      },
      {
        id: "s2",
        titleId: "Salin ke C3:C5",
        targetRange: "C2:C5",
        instructionMd: "Isi `C2:C5` memakai Fill Handle atau `Ctrl+D` lalu klik **Periksa**.",
        staticHints: [
          "Layer-1 Grader akan mensimulasikan autofill dari C2 ke C5 untuk memverifikasi tanda $.",
          "Gunakan Fill Down pada C2:C5.",
          "Isi C2:C5 dengan hasil autofill dari C2.",
        ],
      },
    ],
    gradingRules: {
      sheet: "Komisi",
      targetCells: ["C2", "C3", "C4", "C5"],
      expectedValues: { C2: 3600000, C3: 4960000, C4: 3040000, C5: 4080000 },
      expectedFormulasCanonical: {
        C2: "=B2*$F$2",
        C3: "=B3*$F$2",
        C4: "=B4*$F$2",
        C5: "=B5*$F$2",
      },
      hiddenTestSeeds: [
        {
          seedName: "Kenaikan tarif bonus menjadi 10%",
          cellPatches: { F2: 0.1 },
          expectedValues: { C2: 4500000, C3: 6200000, C4: 3800000, C5: 5100000 },
        },
      ],
      astChecks: {
        forbiddenNumericLiterals: [0.08],
        requireAnchorInvarianceOnRange: "C2:C5",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t1-rekap-kas-kafe",
    slug: "t1-rekap-kas-kafe",
    tier: 1,
    moduleCode: "Boss 1",
    trackSlug: "foundations",
    mode: "guided",
    isBoss: true,
    titleId: "Boss 1 — Laporan Kas Mingguan Kafe",
    subtitleId: "Gabungkan SUM, AVERAGE, MAX, dan MIN untuk ringkasan performa 5 hari kerja.",
    businessContextMd:
      "**Boss Challenge Tier 1!** Pemilik kafe butuh ringkasan omzet mingguan di panel kanan (`E2:E5`): Total Omzet (`SUM`), Rata-rata Harian (`AVERAGE`), Omzet Tertinggi (`MAX`), dan Omzet Terendah (`MIN`) berdasarkan data `B2:B6`.",
    skillWeights: { formulas: 0.7, pivot_analytics: 0.3 },
    estimatedMinutes: 7,
    tags: ["Boss Challenge", "SUM", "AVERAGE", "MAX", "MIN"],
    initialWorkbook: {
      activeSheet: "KasHarian",
      sheets: [
        {
          name: "KasHarian",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Hari", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            D1: { raw: "Metrik Ringkasan", header: true, bold: true },
            E1: { raw: "Nilai", header: true, bold: true, align: "right" },
            A2: { raw: "Senin" },
            B2: { raw: 3200000, format: "currency_idr", align: "right" },
            A3: { raw: "Selasa" },
            B3: { raw: 2850000, format: "currency_idr", align: "right" },
            A4: { raw: "Rabu" },
            B4: { raw: 3450000, format: "currency_idr", align: "right" },
            A5: { raw: "Kamis" },
            B5: { raw: 4100000, format: "currency_idr", align: "right" },
            A6: { raw: "Jumat" },
            B6: { raw: 5400000, format: "currency_idr", align: "right" },
            D2: { raw: "Total Omzet (SUM)", bold: true },
            E2: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: "Rata-rata (AVERAGE)", bold: true },
            E3: { raw: null, format: "currency_idr", align: "right" },
            D4: { raw: "Tertinggi (MAX)", bold: true },
            E4: { raw: null, format: "currency_idr", align: "right" },
            D5: { raw: "Terendah (MIN)", bold: true },
            E5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Isi Total & Rata-rata di E2 dan E3",
        targetRange: "E2:E3",
        instructionMd: "Gunakan `SUM` di `E2` dan `AVERAGE` di `E3` untuk rentang `B2:B6`.",
        staticHints: [
          "Gunakan fungsi agregasi rentang B2:B6, bukan penjumlahan manual B2+B3+...",
          "E2 memakai SUM(range) dan E3 memakai AVERAGE(range).",
          "=SUM(❬range_omzet❭) dan =AVERAGE(❬range_omzet❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Isi Tertinggi & Terendah di E4 dan E5",
        targetRange: "E4:E5",
        instructionMd: "Gunakan `MAX` di `E4` dan `MIN` di `E5` atas rentang `B2:B6`.",
        staticHints: [
          "Gunakan fungsi ekstremum bawaan Excel agar otomatis mengikuti perubahan angka harian.",
          "MAX mencari angka terbesar dan MIN mencari angka terkecil pada rentang B2:B6.",
          "=MAX(❬range_omzet❭) dan =MIN(❬range_omzet❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "KasHarian",
      targetCells: ["E2", "E3", "E4", "E5"],
      expectedValues: { E2: 19000000, E3: 3800000, E4: 5400000, E5: 2850000 },
      expectedFormulasCanonical: {
        E2: "=SUM(B2:B6)",
        E3: "=AVERAGE(B2:B6)",
        E4: "=MAX(B2:B6)",
        E5: "=MIN(B2:B6)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Lonjakan promo Rabu",
          cellPatches: { B4: 6000000 },
          expectedValues: { E2: 21550000, E3: 4310000, E4: 6000000, E5: 2850000 },
        },
      ],
      astChecks: {
        requiredFunctions: ["SUM", "AVERAGE", "MAX", "MIN"],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t1-mixed-ref-matriks-diskon",
    slug: "t1-mixed-ref-matriks-diskon",
    tier: 1,
    moduleCode: "1.5",
    trackSlug: "foundations",
    mode: "guided",
    titleId: "Referensi Campuran ($A2 & B$1): Matriks Harga 2D",
    subtitleId: "Isi tabel harga diskon 3×3 hanya dengan SATU rumus campuran yang ditarik ke kanan dan ke bawah.",
    businessContextMd:
      "Anda menyusun daftar harga promo untuk 3 paket produk (`A2:A4`) dengan 3 level diskon di baris header (`B1:D1`). Tulis **SATU rumus referensi campuran** di `B2` (`=$A2*(1-B$1)`), lalu salin ke seluruh area `B2:D4`!",
    skillWeights: { formulas: 0.8, speed_shortcuts: 0.2 },
    estimatedMinutes: 6,
    tags: ["Mixed Reference", "F4 2×/3×", "Matriks 2D"],
    initialWorkbook: {
      activeSheet: "Matriks",
      sheets: [
        {
          name: "Matriks",
          rows: 6,
          cols: 5,
          cells: {
            A1: { raw: "Harga Dasar", header: true, bold: true },
            B1: { raw: 0.1, header: true, format: "percent", bold: true, align: "right" },
            C1: { raw: 0.2, header: true, format: "percent", bold: true, align: "right" },
            D1: { raw: 0.3, header: true, format: "percent", bold: true, align: "right" },
            A2: { raw: 100000, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: 250000, format: "currency_idr", bold: true, align: "right" },
            A4: { raw: 400000, format: "currency_idr", bold: true, align: "right" },
            B2: { raw: null, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            B3: { raw: null, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            B4: { raw: null, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Kunci kolom A ($A2) dan baris 1 (B$1) di B2 lalu autofill ke B2:D4",
        targetRange: "B2:D4",
        instructionMd:
          "Di `B2`, tulis `=$A2*(1-B$1)` (tekan `F4` 3× pada `A2` dan `F4` 2× pada `B1`), lalu isi ke kanan hingga `D2` dan ke bawah hingga `B4:D4`.",
        staticHints: [
          "Tahan huruf A agar harga dasar tidak bergeser ke kolom B/C saat disalin ke kanan; tahan angka 1 agar diskon tetap di baris 1 saat disalin ke bawah.",
          "Rumus campuran: kolom-terkunci dikali (1 - baris-terkunci).",
          "=$❬kolom_harga❭*(1-❬baris_diskon❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "Matriks",
      targetCells: ["B2", "C2", "D2", "B3", "C3", "D3", "B4", "C4", "D4"],
      expectedValues: {
        B2: 90000,
        C2: 80000,
        D2: 70000,
        B3: 225000,
        C3: 200000,
        D3: 175000,
        B4: 360000,
        C4: 320000,
        D4: 280000,
      },
      expectedFormulasCanonical: {
        B2: "=$A2*(1-B$1)",
        C2: "=$A2*(1-C$1)",
        D2: "=$A2*(1-D$1)",
        B3: "=$A3*(1-B$1)",
        C3: "=$A3*(1-C$1)",
        D3: "=$A3*(1-D$1)",
        B4: "=$A4*(1-B$1)",
        C4: "=$A4*(1-C$1)",
        D4: "=$A4*(1-D$1)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Diskon kolom C diubah menjadi 25%",
          cellPatches: { C1: 0.25 },
          expectedValues: { C2: 75000, C3: 187500 },
        },
      ],
      astChecks: {
        requireAnchorInvarianceOnRange: "B2:D4",
        forbiddenNumericLiterals: [0.1, 0.2, 0.3, 100000, 250000, 400000],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  // ===================== TIER 2 =====================
  {
    id: "t2-if-dasar-and-or",
    slug: "t2-if-dasar-and-or",
    tier: 2,
    moduleCode: "2.1a",
    trackSlug: "logical-lookup",
    mode: "guided",
    titleId: "Logika Biner IF & Konjungsi AND",
    subtitleId: "Otomasi keputusan persetujuan beasiswa dengan 2 syarat wajib sekaligus.",
    businessContextMd:
      "Kandidat beasiswa bootcamp dinyatakan **\"Lolos\"** HANYA jika **Skor >= 75** (`B2`) **DAN** **Absen <= 2** (`C2`). Selain itu tampilkan **\"Tinjau\"**. Tulis rumus `IF(AND(...))` di `D2:D5`.",
    skillWeights: { formulas: 0.85, data_cleaning: 0.15 },
    estimatedMinutes: 5,
    tags: ["IF", "AND", "Logika Boolean"],
    initialWorkbook: {
      activeSheet: "Seleksi",
      sheets: [
        {
          name: "Seleksi",
          rows: 7,
          cols: 4,
          cells: {
            A1: { raw: "Kandidat", header: true, bold: true },
            B1: { raw: "Skor", header: true, bold: true, align: "right" },
            C1: { raw: "Absen", header: true, bold: true, align: "right" },
            D1: { raw: "Keputusan", header: true, bold: true, align: "center" },
            A2: { raw: "Andi" },
            B2: { raw: 82, align: "right" },
            C2: { raw: 1, align: "right" },
            D2: { raw: null, align: "center" },
            A3: { raw: "Bima" },
            B3: { raw: 90, align: "right" },
            C3: { raw: 4, align: "right" },
            D3: { raw: null, align: "center" },
            A4: { raw: "Citra" },
            B4: { raw: 74, align: "right" },
            C4: { raw: 0, align: "right" },
            D4: { raw: null, align: "center" },
            A5: { raw: "Dina" },
            B5: { raw: 75, align: "right" },
            C5: { raw: 2, align: "right" },
            D5: { raw: null, align: "center" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Gabungkan AND() di dalam IF() pada D2:D5",
        targetRange: "D2:D5",
        instructionMd:
          "Di `D2`, tulis `=IF(AND(B2>=75,C2<=2),\"Lolos\",\"Tinjau\")` lalu autofill ke `D5`.",
        staticHints: [
          "AND(syarat1, syarat2) bernilai TRUE hanya bila kedua syarat terpenuhi.",
          "Masukkan AND(...) sebagai argumen pertama fungsi IF().",
          '=IF(AND(❬skor_ok❭, ❬absen_ok❭), "Lolos", "Tinjau")',
        ],
      },
    ],
    gradingRules: {
      sheet: "Seleksi",
      targetCells: ["D2", "D3", "D4", "D5"],
      expectedValues: { D2: "Lolos", D3: "Tinjau", D4: "Tinjau", D5: "Lolos" },
      expectedFormulasCanonical: {
        D2: '=IF(AND(B2>=75,C2<=2),"Lolos","Tinjau")',
        D3: '=IF(AND(B3>=75,C3<=2),"Lolos","Tinjau")',
        D4: '=IF(AND(B4>=75,C4<=2),"Lolos","Tinjau")',
        D5: '=IF(AND(B5>=75,C5<=2),"Lolos","Tinjau")',
      },
      hiddenTestSeeds: [
        {
          seedName: "Bima memperbaiki absen menjadi 2",
          cellPatches: { C3: 2 },
          expectedValues: { D3: "Lolos" },
        },
      ],
      astChecks: {
        requiredFunctions: ["IF", "AND"],
        requireAnchorInvarianceOnRange: "D2:D5",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  {
    id: "t2-tanggal-jatuh-tempo-eomonth",
    slug: "t2-tanggal-jatuh-tempo-eomonth",
    tier: 2,
    moduleCode: "2.5",
    trackSlug: "logical-lookup",
    mode: "guided",
    titleId: "Sistem Tanggal Serial & Jatuh Tempo EOMONTH",
    subtitleId: "Hitung tanggal akhir bulan jatuh tempo faktur secara presisi termasuk tahun kabisat.",
    businessContextMd:
      "Kebijakan tagihan klien mewajibkan pembayaran pada **akhir bulan ke-N setelah tanggal faktur** (`B2:B4` bulan). Gunakan **`EOMONTH`** pada `C2:C4` agar tanggal akhir Februari (28/29 hari) dan bulan 30/31 hari tidak pernah meleset.",
    skillWeights: { formulas: 0.8, data_cleaning: 0.2 },
    estimatedMinutes: 5,
    tags: ["Tanggal Serial", "DATE", "EOMONTH"],
    initialWorkbook: {
      activeSheet: "Faktur",
      sheets: [
        {
          name: "Faktur",
          rows: 6,
          cols: 4,
          cells: {
            A1: { raw: "Tgl Faktur", header: true, bold: true },
            B1: { raw: "Tenor (Bulan)", header: true, bold: true, align: "right" },
            C1: { raw: "Jatuh Tempo", header: true, bold: true },
            A2: { raw: "=DATE(2026,1,15)", format: "date" },
            B2: { raw: 1, align: "right" },
            C2: { raw: null, format: "date", bold: true },
            A3: { raw: "=DATE(2026,1,20)", format: "date" },
            B3: { raw: 2, align: "right" },
            C3: { raw: null, format: "date", bold: true },
            A4: { raw: "=DATE(2026,2,10)", format: "date" },
            B4: { raw: 0, align: "right" },
            C4: { raw: null, format: "date", bold: true },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Gunakan EOMONTH(start_date, months) di C2:C4",
        targetRange: "C2:C4",
        instructionMd:
          "Di `C2`, tulis `=EOMONTH(A2,B2)` lalu autofill ke `C4`. Amati hasilnya otomatis jatuh pada 28 Feb & 31 Mar.",
        staticHints: [
          "Menambah +30 hari meleset di Februari; pakai fungsi kalender EOMONTH.",
          "Argumen pertama adalah tanggal faktur (A2), argumen kedua adalah jumlah bulan geser (B2).",
          "=EOMONTH(❬tgl_awal❭, ❬jml_bulan❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "Faktur",
      targetCells: ["C2", "C3", "C4"],
      expectedValues: { C2: 46081, C3: 46112, C4: 46081 },
      expectedFormulasCanonical: {
        C2: "=EOMONTH(A2,B2)",
        C3: "=EOMONTH(A3,B3)",
        C4: "=EOMONTH(A4,B4)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Tenor Faktur 3 dinaikkan menjadi 1 bulan",
          cellPatches: { B4: 1 },
          expectedValues: { C4: 46112 },
        },
      ],
      astChecks: {
        requiredFunctions: ["EOMONTH"],
        requireAnchorInvarianceOnRange: "C2:C4",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  {
    id: "t2-grade-kelulusan-ifs",
    slug: "t2-grade-kelulusan-ifs",
    tier: 2,
    moduleCode: "2.1",
    trackSlug: "logical-lookup",
    mode: "guided",
    titleId: "Penentuan Grade Evaluasi dengan IFS",
    subtitleId: "Gantikan nested IF bertumpuk dengan fungsi modern IFS yang bersih.",
    businessContextMd:
      "Divisi HR menilai hasil uji kompetensi Excel karyawan dengan 4 tingkatan: `>= 90` → `\"A\"`, `>= 80` → `\"B\"`, `>= 70` → `\"C\"`, selain itu (`TRUE`) → `\"Remedial\"`. Gunakan **`IFS`** pada `C2:C5`.",
    skillWeights: { formulas: 0.9, data_cleaning: 0.1 },
    estimatedMinutes: 6,
    tags: ["IFS", "Logika", "Clean Formula"],
    initialWorkbook: {
      activeSheet: "Evaluasi",
      sheets: [
        {
          name: "Evaluasi",
          rows: 8,
          cols: 5,
          cells: {
            A1: { raw: "Karyawan", header: true, bold: true },
            B1: { raw: "Skor", header: true, bold: true, align: "right" },
            C1: { raw: "Grade", header: true, bold: true, align: "center" },
            A2: { raw: "Ayu Lestari" },
            B2: { raw: 94, align: "right" },
            C2: { raw: null, align: "center" },
            A3: { raw: "Budi Santoso" },
            B3: { raw: 82, align: "right" },
            C3: { raw: null, align: "center" },
            A4: { raw: "Citra Dewi" },
            B4: { raw: 71, align: "right" },
            C4: { raw: null, align: "center" },
            A5: { raw: "Deni Gunawan" },
            B5: { raw: 64, align: "right" },
            C5: { raw: null, align: "center" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis IFS 4 tingkatan di C2:C5",
        targetRange: "C2:C5",
        instructionMd:
          "Urutkan syarat dari terbesar ke terkecil: `B2>=90`, `B2>=80`, `B2>=70`, lalu cabang default `TRUE` → `\"Remedial\"`.",
        staticHints: [
          "IFS mengevaluasi pasangan (kondisi, hasil) secara berurutan dari kiri ke kanan.",
          "Gunakan TRUE sebagai kondisi terakhir di IFS untuk bertindak sebagai 'else'.",
          '=IFS(❬skor❭>=90, "A", ❬skor❭>=80, "B", ❬skor❭>=70, "C", TRUE, "Remedial")',
        ],
      },
    ],
    gradingRules: {
      sheet: "Evaluasi",
      targetCells: ["C2", "C3", "C4", "C5"],
      expectedValues: { C2: "A", C3: "B", C4: "C", C5: "Remedial" },
      expectedFormulasCanonical: {
        C2: '=IFS(B2>=90,"A",B2>=80,"B",B2>=70,"C",TRUE,"Remedial")',
        C3: '=IFS(B3>=90,"A",B3>=80,"B",B3>=70,"C",TRUE,"Remedial")',
        C4: '=IFS(B4>=90,"A",B4>=80,"B",B4>=70,"C",TRUE,"Remedial")',
        C5: '=IFS(B5>=90,"A",B5>=80,"B",B5>=70,"C",TRUE,"Remedial")',
      },
      hiddenTestSeeds: [
        {
          seedName: "Batas tepat 90 dan 70",
          cellPatches: { B2: 69, B5: 90 },
          expectedValues: { C2: "Remedial", C5: "A" },
        },
      ],
      astChecks: {
        requiredFunctions: ["IFS"],
        requireAnchorInvarianceOnRange: "C2:C5",
        maxNestedIfDepth: 2,
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t2-sumifs-cabang",
    slug: "t2-sumifs-cabang",
    tier: 2,
    moduleCode: "2.2",
    trackSlug: "logical-lookup",
    mode: "guided",
    titleId: "Agregasi Multi-Kriteria SUMIFS & COUNTIFS",
    subtitleId: "Rekap total penjualan & jumlah transaksi berdasarkan Cabang dan Kategori.",
    businessContextMd:
      "Rekap data transaksi di `A2:C7` ke tabel ringkasan kanan (`E2:G4`). Gunakan **`SUMIFS`** di `G2:G4` (kriteria Cabang di kolom `E` dan Kategori di kolom `F`) dengan rentang sumber yang terkunci `$`.",
    skillWeights: { formulas: 0.65, pivot_analytics: 0.35 },
    estimatedMinutes: 7,
    tags: ["SUMIFS", "Multi-Kriteria", "F4"],
    initialWorkbook: {
      activeSheet: "Penjualan",
      sheets: [
        {
          name: "Penjualan",
          rows: 9,
          cols: 7,
          cells: {
            A1: { raw: "Cabang", header: true, bold: true },
            B1: { raw: "Kategori", header: true, bold: true },
            C1: { raw: "Omzet", header: true, bold: true, align: "right" },
            E1: { raw: "Filter Cabang", header: true, bold: true },
            F1: { raw: "Filter Kategori", header: true, bold: true },
            G1: { raw: "Total Omzet", header: true, bold: true, align: "right" },
            A2: { raw: "Jakarta" },
            B2: { raw: "Kopi" },
            C2: { raw: 1200000, format: "currency_idr", align: "right" },
            A3: { raw: "Jakarta" },
            B3: { raw: "Teh" },
            C3: { raw: 650000, format: "currency_idr", align: "right" },
            A4: { raw: "Jakarta" },
            B4: { raw: "Kopi" },
            C4: { raw: 1800000, format: "currency_idr", align: "right" },
            A5: { raw: "Bandung" },
            B5: { raw: "Kopi" },
            C5: { raw: 950000, format: "currency_idr", align: "right" },
            A6: { raw: "Bandung" },
            B6: { raw: "Teh" },
            C6: { raw: 700000, format: "currency_idr", align: "right" },
            A7: { raw: "Bandung" },
            B7: { raw: "Kopi" },
            C7: { raw: 1150000, format: "currency_idr", align: "right" },
            E2: { raw: "Jakarta" },
            F2: { raw: "Kopi" },
            G2: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: "Jakarta" },
            F3: { raw: "Teh" },
            G3: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: "Bandung" },
            F4: { raw: "Kopi" },
            G4: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis SUMIFS di G2 dengan rentang terkunci lalu autofill ke G4",
        targetRange: "G2:G4",
        instructionMd:
          "Ingat urutan argumen `SUMIFS`: `sum_range` (`$C$2:$C$7`) diletakkan **pertama**, diikuti pasangan `(criteria_range, criteria)` untuk Cabang dan Kategori.",
        staticHints: [
          "Berbeda dari SUMIF, di SUMIFS rentang yang dijumlahkan berada pada argumen PERTAMA.",
          "Kunci $C$2:$C$7, $A$2:$A$7, dan $B$2:$B$7 agar aman saat di-autofill ke G3:G4.",
          "=SUMIFS($❬omzet❭, $❬cabang❭, ❬filter_cabang❭, $❬kategori❭, ❬filter_kategori❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "Penjualan",
      targetCells: ["G2", "G3", "G4"],
      expectedValues: { G2: 3000000, G3: 650000, G4: 2100000 },
      expectedFormulasCanonical: {
        G2: "=SUMIFS($C$2:$C$7,$A$2:$A$7,E2,$B$2:$B$7,F2)",
        G3: "=SUMIFS($C$2:$C$7,$A$2:$A$7,E3,$B$2:$B$7,F3)",
        G4: "=SUMIFS($C$2:$C$7,$A$2:$A$7,E4,$B$2:$B$7,F4)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Perubahan omzet transaksi Jakarta Kopi",
          cellPatches: { C2: 2000000 },
          expectedValues: { G2: 3800000, G3: 650000, G4: 2100000 },
        },
      ],
      astChecks: {
        requiredFunctions: ["SUMIFS"],
        requireAnchorInvarianceOnRange: "G2:G4",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t2-pembersihan-teks-pelanggan",
    slug: "t2-pembersihan-teks-pelanggan",
    tier: 2,
    moduleCode: "2.3",
    trackSlug: "logical-lookup",
    mode: "guided",
    titleId: "Sanitasi Data Pelanggan E-Commerce",
    subtitleId: "Kombinasikan PROPER dan TRIM untuk merapikan nama berantakan penuh spasi ganda.",
    businessContextMd:
      "Data nama pelanggan hasil impor marketplace di kolom `A2:A5` penuh spasi ekstra dan kapitalisasi acak (`\"  bUdI   sAnToSo \"`). Rapikan di `B2:B5` menjadi format Title Case bersih tanpa spasi berlebih.",
    skillWeights: { data_cleaning: 0.75, formulas: 0.25 },
    estimatedMinutes: 5,
    tags: ["TRIM", "PROPER", "Data Cleaning"],
    initialWorkbook: {
      activeSheet: "Pelanggan",
      sheets: [
        {
          name: "Pelanggan",
          rows: 7,
          cols: 4,
          cells: {
            A1: { raw: "Nama Mentah", header: true, bold: true },
            B1: { raw: "Nama Bersih", header: true, bold: true },
            A2: { raw: "  bUdI   sAnToSo " },
            B2: { raw: null },
            A3: { raw: "  NADYA   kusuma  " },
            B3: { raw: null },
            A4: { raw: "raka    pratama" },
            B4: { raw: null },
            A5: { raw: "   SINTA  RAHAYU " },
            B5: { raw: null },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Bersihkan spasi & kapitalisasi di B2:B5",
        targetRange: "B2:B5",
        instructionMd:
          "Bungkus `TRIM(A2)` di dalam `PROPER(...)` (atau sebaliknya), lalu autofill ke `B5`.",
        staticHints: [
          "Ada dua masalah di setiap sel: spasi ekstra (awal/tengah/akhir) dan huruf besar-kecil tidak konsisten.",
          "TRIM menghapus spasi berlebih, PROPER mengubah huruf pertama setiap kata jadi kapital.",
          "=PROPER(TRIM(❬sel_nama❭))",
        ],
      },
    ],
    gradingRules: {
      sheet: "Pelanggan",
      targetCells: ["B2", "B3", "B4", "B5"],
      expectedValues: {
        B2: "Budi Santoso",
        B3: "Nadya Kusuma",
        B4: "Raka Pratama",
        B5: "Sinta Rahayu",
      },
      expectedFormulasCanonical: {
        B2: "=PROPER(TRIM(A2))",
        B3: "=PROPER(TRIM(A3))",
        B4: "=PROPER(TRIM(A4))",
        B5: "=PROPER(TRIM(A5))",
      },
      hiddenTestSeeds: [
        {
          seedName: "Nama baru berantakan",
          cellPatches: { A2: "   FATKHUL   barri  " },
          expectedValues: { B2: "Fatkhul Barri" },
        },
      ],
      astChecks: {
        requiredFunctions: ["TRIM", "PROPER"],
        requireAnchorInvarianceOnRange: "B2:B5",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t2-xlookup-master-produk",
    slug: "t2-xlookup-master-produk",
    tier: 2,
    moduleCode: "Boss 2",
    trackSlug: "logical-lookup",
    mode: "guided",
    isBoss: true,
    titleId: "Boss 2 — XLOOKUP Lintas Sheet & Penanganan Not-Found",
    subtitleId: "Cocokkan kode SKU dari sheet Transaksi ke sheet Master Produk dengan fallback rapi.",
    businessContextMd:
      "**Boss Challenge Tier 2!** Sheet `Transaksi` berisi kode SKU (termasuk `SKU-999` yang tidak terdaftar). Ambil harga dari sheet `Master` (`$A$2:$A$5` → `$C$2:$C$5`) ke kolom `C2:C5` memakai **`XLOOKUP`** dengan argumen ke-4 `\"Tidak Terdaftar\"`.",
    skillWeights: { formulas: 0.7, data_cleaning: 0.3 },
    estimatedMinutes: 8,
    tags: ["Boss Challenge", "XLOOKUP", "Multi-Sheet", "If-Not-Found"],
    initialWorkbook: {
      activeSheet: "Transaksi",
      sheets: [
        {
          name: "Transaksi",
          rows: 7,
          cols: 5,
          cells: {
            A1: { raw: "Kode SKU", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga Master", header: true, bold: true, align: "right" },
            A2: { raw: "SKU-002" },
            B2: { raw: 4, align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "SKU-004" },
            B3: { raw: 2, align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "SKU-999" },
            B4: { raw: 1, align: "right" },
            C4: { raw: null, align: "right" },
            A5: { raw: "SKU-001" },
            B5: { raw: 6, align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
        {
          name: "Master",
          rows: 6,
          cols: 4,
          cells: {
            A1: { raw: "Kode SKU", header: true, bold: true },
            B1: { raw: "Nama Produk", header: true, bold: true },
            C1: { raw: "Harga", header: true, bold: true, align: "right" },
            A2: { raw: "SKU-001" },
            B2: { raw: "Biji Arabika 250g" },
            C2: { raw: 85000, format: "currency_idr", align: "right" },
            A3: { raw: "SKU-002" },
            B3: { raw: "Biji Robusta 250g" },
            C3: { raw: 65000, format: "currency_idr", align: "right" },
            A4: { raw: "SKU-003" },
            B4: { raw: "Filter V60 (100pcs)" },
            C4: { raw: 55000, format: "currency_idr", align: "right" },
            A5: { raw: "SKU-004" },
            B5: { raw: "Timbangan Digital" },
            C5: { raw: 240000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Ambil harga lintas sheet memakai XLOOKUP di C2:C5",
        targetRange: "C2:C5",
        instructionMd:
          "Cocokkan `A2` terhadap `Master!$A$2:$A$5`, kembalikan `Master!$C$2:$C$5`, dan atur argumen ke-4 menjadi `\"Tidak Terdaftar\"`. Lalu autofill ke `C5`.",
        staticHints: [
          "Buka tab sheet Master di bawah grid untuk melihat kolom Kode SKU dan Harga.",
          "XLOOKUP menerima 4 argumen: nilai_dicari, range_kunci, range_hasil, dan teks_jika_tidak_ketemu.",
          '=XLOOKUP(❬sku❭, Master!$❬kolom_kunci❭, Master!$❬kolom_harga❭, "Tidak Terdaftar")',
        ],
      },
    ],
    gradingRules: {
      sheet: "Transaksi",
      targetCells: ["C2", "C3", "C4", "C5"],
      expectedValues: {
        C2: 65000,
        C3: 240000,
        C4: "Tidak Terdaftar",
        C5: 85000,
      },
      expectedFormulasCanonical: {
        C2: '=XLOOKUP(A2,Master!$A$2:$A$5,Master!$C$2:$C$5,"Tidak Terdaftar")',
        C3: '=XLOOKUP(A3,Master!$A$2:$A$5,Master!$C$2:$C$5,"Tidak Terdaftar")',
        C4: '=XLOOKUP(A4,Master!$A$2:$A$5,Master!$C$2:$C$5,"Tidak Terdaftar")',
        C5: '=XLOOKUP(A5,Master!$A$2:$A$5,Master!$C$2:$C$5,"Tidak Terdaftar")',
      },
      hiddenTestSeeds: [
        {
          seedName: "Perubahan harga Master SKU-002",
          sheet: "Master",
          cellPatches: { C3: 72000 },
          expectedValues: { C2: 72000, C4: "Tidak Terdaftar" },
        },
      ],
      astChecks: {
        requiredFunctions: ["XLOOKUP"],
        requireAnchorInvarianceOnRange: "C2:C5",
        requireModernLookup: true,
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  // ===================== TIER 3 =====================
  {
    id: "t3-margin-aging-piutang",
    slug: "t3-margin-aging-piutang",
    tier: 3,
    moduleCode: "3.1",
    trackSlug: "analytics-pivot",
    mode: "guided",
    titleId: "Analisis Margin & Status Aging Piutang",
    subtitleId: "Hitung persentase margin kotor dan klasifikasi risiko keterlambatan invoice.",
    businessContextMd:
      "Tim Finance memantau invoice B2B: hitung **Gross Margin %** di `D2:D5` (`(Harga Jual - HPP) / Harga Jual`) dan klasifikasi **Aging** di `F2:F5` berdasarkan hari terlambat (`E2:E5`): `>60` → `\"Kritis\"`, `>30` → `\"Waspada\"`, lainnya `\"Lancar\"`.",
    skillWeights: { pivot_analytics: 0.5, formulas: 0.5 },
    estimatedMinutes: 7,
    tags: ["Margin %", "Aging Piutang", "IFS", "Finance"],
    initialWorkbook: {
      activeSheet: "Piutang",
      sheets: [
        {
          name: "Piutang",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Invoice", header: true, bold: true },
            B1: { raw: "Harga Jual", header: true, bold: true, align: "right" },
            C1: { raw: "HPP", header: true, bold: true, align: "right" },
            D1: { raw: "Margin %", header: true, bold: true, align: "right" },
            E1: { raw: "Hari Telat", header: true, bold: true, align: "right" },
            F1: { raw: "Status Aging", header: true, bold: true, align: "center" },
            A2: { raw: "INV-101" },
            B2: { raw: 10000000, format: "currency_idr", align: "right" },
            C2: { raw: 6500000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "percent", align: "right" },
            E2: { raw: 12, align: "right" },
            F2: { raw: null, align: "center" },
            A3: { raw: "INV-102" },
            B3: { raw: 8000000, format: "currency_idr", align: "right" },
            C3: { raw: 6000000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "percent", align: "right" },
            E3: { raw: 45, align: "right" },
            F3: { raw: null, align: "center" },
            A4: { raw: "INV-103" },
            B4: { raw: 15000000, format: "currency_idr", align: "right" },
            C4: { raw: 9000000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "percent", align: "right" },
            E4: { raw: 74, align: "right" },
            F4: { raw: null, align: "center" },
            A5: { raw: "INV-104" },
            B5: { raw: 5000000, format: "currency_idr", align: "right" },
            C5: { raw: 3500000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "percent", align: "right" },
            E5: { raw: 30, align: "right" },
            F5: { raw: null, align: "center" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Gross Margin % di D2:D5",
        targetRange: "D2:D5",
        instructionMd: "Gunakan rumus `=(B2-C2)/B2` lalu salin sampai `D5`.",
        staticHints: [
          "Jangan lupa tanda kurung agar pengurangan dilakukan sebelum pembagian.",
          "Gross Margin = (Harga Jual - HPP) / Harga Jual.",
          "=(❬harga_jual❭-❬hpp❭)/❬harga_jual❭",
        ],
      },
      {
        id: "s2",
        titleId: "Klasifikasi Aging di F2:F5 dengan IFS",
        targetRange: "F2:F5",
        instructionMd:
          "Klasifikasikan `E2`: `>60` → `\"Kritis\"`, `>30` → `\"Waspada\"`, selain itu `\"Lancar\"`.",
        staticHints: [
          "Perhatikan batas 30 hari: 30 tidak lebih besar dari 30, sehingga masih 'Lancar'.",
          "Mulai pemeriksaan dari kondisi paling ketat (>60), lalu >30, lalu TRUE.",
          '=IFS(❬hari❭>60, "Kritis", ❬hari❭>30, "Waspada", TRUE, "Lancar")',
        ],
      },
    ],
    gradingRules: {
      sheet: "Piutang",
      targetCells: ["D2", "D3", "D4", "D5", "F2", "F3", "F4", "F5"],
      expectedValues: {
        D2: 0.35,
        D3: 0.25,
        D4: 0.4,
        D5: 0.3,
        F2: "Lancar",
        F3: "Waspada",
        F4: "Kritis",
        F5: "Lancar",
      },
      expectedFormulasCanonical: {
        D2: "=(B2-C2)/B2",
        D3: "=(B3-C3)/B3",
        D4: "=(B4-C4)/B4",
        D5: "=(B5-C5)/B5",
        F2: '=IFS(E2>60,"Kritis",E2>30,"Waspada",TRUE,"Lancar")',
        F3: '=IFS(E3>60,"Kritis",E3>30,"Waspada",TRUE,"Lancar")',
        F4: '=IFS(E4>60,"Kritis",E4>30,"Waspada",TRUE,"Lancar")',
        F5: '=IFS(E5>60,"Kritis",E5>30,"Waspada",TRUE,"Lancar")',
      },
      hiddenTestSeeds: [
        {
          seedName: "Invoice 104 menunggak jadi 61 hari",
          cellPatches: { E5: 61, C2: 5000000 },
          expectedValues: { D2: 0.5, F5: "Kritis" },
        },
      ],
      astChecks: {
        requiredFunctions: ["IFS"],
        requireAnchorInvarianceOnRange: "D2:D5",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t3-pareto-kontribusi-cabang",
    slug: "t3-pareto-kontribusi-cabang",
    tier: 3,
    moduleCode: "Boss 3",
    trackSlug: "analytics-pivot",
    mode: "guided",
    isBoss: true,
    titleId: "Boss 3 — Kontribusi Omzet % & Running Total Pareto",
    subtitleId: "Kombinasikan referensi absolut dan ekspansi range kumulatif $B$2:B2.",
    businessContextMd:
      "**Boss Challenge Tier 3!** Direksi ingin melihat kontribusi persentase tiap cabang (`C2:C5`) dan **Kumulatif Pareto %** (`D2:D5`) menggunakan teknik *expanding range* (`SUM($C$2:C2)`). Isi dulu Total Nasional di `B6` memakai `SUM`.",
    skillWeights: { pivot_analytics: 0.55, visualization: 0.25, formulas: 0.2 },
    estimatedMinutes: 8,
    tags: ["Boss Challenge", "Pareto", "Expanding Range", "Mixed Ref"],
    initialWorkbook: {
      activeSheet: "Pareto",
      sheets: [
        {
          name: "Pareto",
          rows: 8,
          cols: 5,
          cells: {
            A1: { raw: "Cabang", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Kontribusi %", header: true, bold: true, align: "right" },
            D1: { raw: "Kumulatif %", header: true, bold: true, align: "right" },
            A2: { raw: "Jakarta" },
            B2: { raw: 50000000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "percent", align: "right" },
            D2: { raw: null, format: "percent", align: "right" },
            A3: { raw: "Surabaya" },
            B3: { raw: 25000000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "percent", align: "right" },
            D3: { raw: null, format: "percent", align: "right" },
            A4: { raw: "Bandung" },
            B4: { raw: 15000000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "percent", align: "right" },
            D4: { raw: null, format: "percent", align: "right" },
            A5: { raw: "Medan" },
            B5: { raw: 10000000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "percent", align: "right" },
            D5: { raw: null, format: "percent", align: "right" },
            A6: { raw: "Total Nasional", bold: true },
            B6: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Total Nasional di B6",
        targetRange: "B6",
        instructionMd: "Gunakan `=SUM(B2:B5)` di sel `B6`.",
        staticHints: [
          "Gunakan fungsi SUM atas kolom omzet B2:B5.",
          "Ketik =SUM(B2:B5) di B6.",
          "=SUM(❬range_omzet❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Kontribusi % di C2:C5",
        targetRange: "C2:C5",
        instructionMd: "Di `C2`, bagi `B2` dengan `$B$6` lalu autofill ke `C5`.",
        staticHints: [
          "Pembagi total nasional B6 harus dikunci dengan $ agar tidak bergeser ke B7 yang kosong.",
          "Gunakan =B2/$B$6 di C2 lalu Fill Down.",
          "=❬omzet_baris❭/$❬sel_total❭",
        ],
      },
      {
        id: "s3",
        titleId: "Hitung Kumulatif Pareto % di D2:D5",
        targetRange: "D2:D5",
        instructionMd:
          "Gunakan *expanding range* `=SUM($C$2:C2)` di `D2` lalu autofill ke `D5` — ujung kiri terkunci, ujung kanan ikut turun!",
        staticHints: [
          "Dalam expanding range, sel awal dikunci ($C$2) sementara sel akhir dibiarkan relatif (C2).",
          "Saat disalin ke D3, rumusnya otomatis menjadi =SUM($C$2:C3).",
          "=SUM($❬awal❭:❬akhir_relatif❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "Pareto",
      targetCells: ["B6", "C2", "C3", "C4", "C5", "D2", "D3", "D4", "D5"],
      expectedValues: {
        B6: 100000000,
        C2: 0.5,
        C3: 0.25,
        C4: 0.15,
        C5: 0.1,
        D2: 0.5,
        D3: 0.75,
        D4: 0.9,
        D5: 1.0,
      },
      expectedFormulasCanonical: {
        B6: "=SUM(B2:B5)",
        C2: "=B2/$B$6",
        C3: "=B3/$B$6",
        C4: "=B4/$B$6",
        C5: "=B5/$B$6",
        D2: "=SUM($C$2:C2)",
        D3: "=SUM($C$2:C3)",
        D4: "=SUM($C$2:C4)",
        D5: "=SUM($C$2:C5)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Omzet Jakarta naik menjadi 100jt",
          cellPatches: { B2: 100000000 },
          expectedValues: { B6: 150000000, C2: 0.6667, D5: 1.0 },
        },
      ],
      astChecks: {
        requiredFunctions: ["SUM"],
        requireAnchorInvarianceOnRange: "C2:C5",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t3-statistik-bisnis-median-stdev",
    slug: "t3-statistik-bisnis-median-stdev",
    tier: 3,
    moduleCode: "3.2",
    trackSlug: "analytics-pivot",
    mode: "guided",
    titleId: "Statistik Bisnis: MEDIAN, STDEV.S & LARGE (Anti-Outlier)",
    subtitleId: "Jangan tertipu AVERAGE saat ada 1 pesanan proyek raksasa — ukur nilai tengah & volatilitas.",
    businessContextMd:
      "Penjualan 7 hari memiliki 1 angka ekstrem (`Rp 130 juta` di hari ke-7). Pada `B2:B8`, hitung **Nilai Tengah (`MEDIAN`)** di `D2`, **Simpangan Baku Sampel (`STDEV.S`)** di `D3`, dan **Omzet Terbesar Ke-2 (`LARGE`)** di `D4`.",
    skillWeights: { formulas: 0.65, pivot_analytics: 0.35 },
    estimatedMinutes: 6,
    tags: ["Statistik", "MEDIAN", "STDEV.S", "LARGE"],
    initialWorkbook: {
      activeSheet: "Statistik",
      sheets: [
        {
          name: "Statistik",
          rows: 9,
          cols: 5,
          cells: {
            A1: { raw: "Hari", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Metrik Analis", header: true, bold: true },
            D1: { raw: "Hasil", header: true, bold: true, align: "right" },
            A2: { raw: "Hari 1" },
            B2: { raw: 10000000, format: "currency_idr", align: "right" },
            C2: { raw: "Median (Tahan Outlier)", bold: true },
            D2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: "Hari 2" },
            B3: { raw: 12000000, format: "currency_idr", align: "right" },
            C3: { raw: "Std Deviasi (STDEV.S)", bold: true },
            D3: { raw: null, format: "number", bold: true, align: "right" },
            A4: { raw: "Hari 3" },
            B4: { raw: 11000000, format: "currency_idr", align: "right" },
            C4: { raw: "Top-2 Tertinggi (LARGE)", bold: true },
            D4: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A5: { raw: "Hari 4" },
            B5: { raw: 13000000, format: "currency_idr", align: "right" },
            A6: { raw: "Hari 5" },
            B6: { raw: 12000000, format: "currency_idr", align: "right" },
            A7: { raw: "Hari 6" },
            B7: { raw: 14000000, format: "currency_idr", align: "right" },
            A8: { raw: "Hari 7 (Proyek)" },
            B8: { raw: 130000000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung MEDIAN (D2), STDEV.S (D3), dan LARGE peringkat ke-2 (D4)",
        targetRange: "D2:D4",
        instructionMd:
          "Isi `D2` dengan `=MEDIAN(B2:B8)`, `D3` dengan `=STDEV.S(B2:B8)`, dan `D4` dengan `=LARGE(B2:B8,2)`.",
        staticHints: [
          "Gunakan rentang B2:B8 untuk ketiga fungsi statistik ini.",
          "LARGE membutuhkan argumen kedua berupa peringkat k (angka 2 untuk terbesar kedua).",
          "D2: =MEDIAN(❬range❭) | D3: =STDEV.S(❬range❭) | D4: =LARGE(❬range❭, 2)",
        ],
      },
    ],
    gradingRules: {
      sheet: "Statistik",
      targetCells: ["D2", "D3", "D4"],
      expectedValues: { D2: 12000000, D3: 44618488.587, D4: 14000000 },
      expectedFormulasCanonical: {
        D2: "=MEDIAN(B2:B8)",
        D3: "=STDEV.S(B2:B8)",
        D4: "=LARGE(B2:B8,2)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Outlier Hari 7 dinormalkan menjadi 15 juta",
          cellPatches: { B8: 15000000 },
          expectedValues: { D2: 12000000, D4: 14000000 },
        },
      ],
      astChecks: {
        requiredFunctions: ["MEDIAN", "STDEV.S", "LARGE"],
        forbiddenNumericLiterals: [12000000, 14000000],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  // ===================== TIER 4 =====================
  {
    id: "t4-dynamic-filter-sort",
    slug: "t4-dynamic-filter-sort",
    tier: 4,
    moduleCode: "4.1",
    trackSlug: "excel365-etl",
    mode: "guided",
    titleId: "Dynamic Arrays: SORT + FILTER Laporan Top Jakarta",
    subtitleId: "Satu rumus tunggal menumpahkan (spill) seluruh laporan terurut secara otomatis.",
    businessContextMd:
      "Excel 365 memungkinkan **satu rumus** menghasilkan seluruh tabel laporan dinamis! Di sel **`E2`** saja, saring baris dari `A2:C6` yang kotanya (`B2:B6`) sama dengan `\"Jakarta\"`, lalu urutkan berdasarkan kolom ke-3 (Omzet) secara **menurun (`-1`)**.",
    skillWeights: { formulas: 0.6, pivot_analytics: 0.4 },
    estimatedMinutes: 7,
    tags: ["Excel 365", "FILTER", "SORT", "Dynamic Spill"],
    initialWorkbook: {
      activeSheet: "DynamicArray",
      sheets: [
        {
          name: "DynamicArray",
          rows: 9,
          cols: 8,
          cells: {
            A1: { raw: "Produk", header: true, bold: true },
            B1: { raw: "Kota", header: true, bold: true },
            C1: { raw: "Omzet", header: true, bold: true, align: "right" },
            E1: { raw: "Top Produk", header: true, bold: true },
            F1: { raw: "Kota", header: true, bold: true },
            G1: { raw: "Omzet (Desc)", header: true, bold: true, align: "right" },
            A2: { raw: "Espresso" },
            B2: { raw: "Jakarta" },
            C2: { raw: 1200000, format: "currency_idr", align: "right" },
            A3: { raw: "Matcha" },
            B3: { raw: "Bandung" },
            C3: { raw: 900000, format: "currency_idr", align: "right" },
            A4: { raw: "Aren Latte" },
            B4: { raw: "Jakarta" },
            C4: { raw: 3100000, format: "currency_idr", align: "right" },
            A5: { raw: "Cold Brew" },
            B5: { raw: "Surabaya" },
            C5: { raw: 1500000, format: "currency_idr", align: "right" },
            A6: { raw: "Cappuccino" },
            B6: { raw: "Jakarta" },
            C6: { raw: 2050000, format: "currency_idr", align: "right" },
            E2: { raw: null },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis satu rumus SORT(FILTER(...)) di sel E2",
        targetRange: "E2",
        instructionMd:
          "Cukup tulis **satu rumus** di `E2`! Baris hasil akan otomatis *spill* ke `E2:G4` tanpa copy-paste.",
        staticHints: [
          "FILTER menyaring A2:C6 berdasarkan syarat B2:B6=\"Jakarta\".",
          "Bungkus hasil FILTER dengan SORT(..., 3, -1) untuk mengurutkan kolom ke-3 dari terbesar ke terkecil.",
          '=SORT(FILTER(❬tabel❭, ❬kolom_kota❭="Jakarta"), 3, -1)',
        ],
      },
    ],
    gradingRules: {
      sheet: "DynamicArray",
      targetCells: ["E2", "G2", "E3", "G3", "E4", "G4"],
      expectedValues: {
        E2: "Aren Latte",
        G2: 3100000,
        E3: "Cappuccino",
        G3: 2050000,
        E4: "Espresso",
        G4: 1200000,
      },
      expectedFormulasCanonical: {
        E2: '=SORT(FILTER(A2:C6,B2:B6="Jakarta"),3,-1)',
      },
      hiddenTestSeeds: [
        {
          seedName: "Espresso melonjak menjadi terlaris",
          cellPatches: { C2: 4500000 },
          expectedValues: { E2: "Espresso", G2: 4500000, E3: "Aren Latte" },
        },
      ],
      astChecks: {
        requiredFunctions: ["FILTER", "SORT"],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t4-unique-spill-count",
    slug: "t4-unique-spill-count",
    tier: 4,
    moduleCode: "4.1b",
    trackSlug: "excel365-etl",
    mode: "guided",
    titleId: "UNIQUE & Operator Referensi Spill (#)",
    subtitleId: "Ekstrak daftar kota unik lalu hitung jumlahnya otomatis memakai D2#.",
    businessContextMd:
      "Daftar pengiriman di `A2:A7` berisi banyak nama kota berulang. Ekstrak daftar kota unik di **`C2`** memakai `UNIQUE(A2:A7)`, lalu hitung berapa banyak kota unik yang ditemukan di **`E2`** menggunakan operator spill `=COUNTA(C2#)`!",
    skillWeights: { data_cleaning: 0.4, formulas: 0.6 },
    estimatedMinutes: 5,
    tags: ["UNIQUE", "Spill #", "COUNTA", "Excel 365"],
    initialWorkbook: {
      activeSheet: "SpillRef",
      sheets: [
        {
          name: "SpillRef",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Kota Kirim", header: true, bold: true },
            C1: { raw: "Kota Unik", header: true, bold: true },
            E1: { raw: "Jumlah Kota", header: true, bold: true, align: "right" },
            A2: { raw: "Jakarta" },
            A3: { raw: "Bandung" },
            A4: { raw: "Jakarta" },
            A5: { raw: "Surabaya" },
            A6: { raw: "Bandung" },
            A7: { raw: "Medan" },
            C2: { raw: null },
            E2: { raw: null, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Ekstrak daftar unik di C2",
        targetRange: "C2",
        instructionMd: "Tulis `=UNIQUE(A2:A7)` di `C2` dan lihat daftar kota otomatis tumpah ke `C2:C5`.",
        staticHints: [
          "Gunakan fungsi UNIQUE untuk menyaring duplikat.",
          "Cukup tulis di C2 saja.",
          "=UNIQUE(❬range_kota❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung panjang spill range di E2 memakai C2#",
        targetRange: "E2",
        instructionMd: "Tulis `=COUNTA(C2#)` di `E2`. Simbol `#` otomatis mengikuti panjang array hasil spill!",
        staticHints: [
          "Jika memakai C2:C5, rumus tidak ikut melebar saat kota baru muncul. Gunakan C2#.",
          "COUNTA menghitung seluruh sel teks/angka yang tidak kosong pada range spill C2#.",
          "=COUNTA(❬sel_asal_spill❭#)",
        ],
      },
    ],
    gradingRules: {
      sheet: "SpillRef",
      targetCells: ["C2", "C3", "C4", "C5", "E2"],
      expectedValues: {
        C2: "Jakarta",
        C3: "Bandung",
        C4: "Surabaya",
        C5: "Medan",
        E2: 4,
      },
      expectedFormulasCanonical: {
        C2: "=UNIQUE(A2:A7)",
        E2: "=COUNTA(C2#)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Kota baru Semarang menggantikan duplikat",
          cellPatches: { A4: "Semarang" },
          expectedValues: { E2: 5 },
        },
      ],
      astChecks: {
        requiredFunctions: ["UNIQUE", "COUNTA"],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t4-let-pph-diskon",
    slug: "t4-let-pph-diskon",
    tier: 4,
    moduleCode: "Boss 4",
    trackSlug: "excel365-etl",
    mode: "guided",
    isBoss: true,
    titleId: "Boss 4 — Functional Excel dengan LET",
    subtitleId: "Eliminasi pengulangan rumus panjang dengan variabel lokal LET.",
    businessContextMd:
      "**Boss Challenge Tier 4!** Toko grosir memberi diskon 10% bila subtotal (`Qty × Harga`) mencapai `>= 1.000.000`, selain itu `0%`. Hitung total bersih di `D2:D4` memakai **`LET`** agar `B2*C2` hanya dihitung satu kali dalam variabel `sub`.",
    skillWeights: { formulas: 0.7, automation: 0.3 },
    estimatedMinutes: 7,
    tags: ["Boss Challenge", "LET", "Excel 365", "Clean Architecture"],
    initialWorkbook: {
      activeSheet: "Grosir",
      sheets: [
        {
          name: "Grosir",
          rows: 7,
          cols: 5,
          cells: {
            A1: { raw: "Produk", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga", header: true, bold: true, align: "right" },
            D1: { raw: "Total Bersih", header: true, bold: true, align: "right" },
            A2: { raw: "Karton Kopi" },
            B2: { raw: 5, align: "right" },
            C2: { raw: 250000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Karton Susu" },
            B3: { raw: 4, align: "right" },
            C3: { raw: 180000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Sirup Karamel" },
            B4: { raw: 10, align: "right" },
            C4: { raw: 110000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Definisikan variabel sub & diskon di dalam LET pada D2:D4",
        targetRange: "D2:D4",
        instructionMd:
          "Simpan `B2*C2` sebagai variabel `sub`, tentukan tarif diskon `IF(sub>=1000000, 0.1, 0)`, lalu kembalikan `sub*(1-diskon)`.",
        staticHints: [
          "Sintaks LET: LET(nama1, nilai1, nama2, nilai2, ekspresi_akhir).",
          "Dengan variabel sub, Anda tidak perlu menulis B2*C2 berulang-ulang.",
          "=LET(sub, ❬qty*harga❭, d, IF(sub>=1000000, 0.1, 0), sub*(1-d))",
        ],
      },
    ],
    gradingRules: {
      sheet: "Grosir",
      targetCells: ["D2", "D3", "D4"],
      expectedValues: { D2: 1125000, D3: 720000, D4: 990000 },
      expectedFormulasCanonical: {
        D2: "=LET(sub,B2*C2,d,IF(sub>=1000000,0.1,0),sub*(1-d))",
        D3: "=LET(sub,B3*C3,d,IF(sub>=1000000,0.1,0),sub*(1-d))",
        D4: "=LET(sub,B4*C4,d,IF(sub>=1000000,0.1,0),sub*(1-d))",
      },
      hiddenTestSeeds: [
        {
          seedName: "Karton Susu naik qty jadi 6 (lewat 1jt -> dapat diskon 10%)",
          cellPatches: { B3: 6 },
          expectedValues: { D3: 972000 },
        },
      ],
      astChecks: {
        requiredFunctions: ["LET", "IF"],
        requireAnchorInvarianceOnRange: "D2:D4",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t4-textsplit-ekstrak-sku",
    slug: "t4-textsplit-ekstrak-sku",
    tier: 4,
    moduleCode: "4.3",
    trackSlug: "excel365-etl",
    mode: "guided",
    titleId: "Modern Text Parsing: TEXTSPLIT, TEXTBEFORE & TEXTAFTER",
    subtitleId: "Pecah kode invoice dan ekstrak segmen teks Excel 365 tanpa kombinasi MID/FIND yang rumit.",
    businessContextMd:
      "Sistem ERP menghasilkan kode gabungan di kolom `A`. Di `B2`, pecah seluruh segmen `\"INV-JKT-2026-0042\"` (`A2`) ke kolom `B2:E2` memakai **`TEXTSPLIT`**. Di `B3` dan `C3`, ekstrak segmen pertama (`TEXTBEFORE`) dan terakhir (`TEXTAFTER`) dari `A3`!",
    skillWeights: { data_cleaning: 0.7, formulas: 0.3 },
    estimatedMinutes: 6,
    tags: ["Excel 365", "TEXTSPLIT", "TEXTBEFORE", "TEXTAFTER"],
    initialWorkbook: {
      activeSheet: "Parsing",
      sheets: [
        {
          name: "Parsing",
          rows: 6,
          cols: 6,
          cells: {
            A1: { raw: "Kode Dokumen", header: true, bold: true },
            B1: { raw: "Segmen 1 / Spill", header: true, bold: true },
            C1: { raw: "Segmen 2 / Akhir", header: true, bold: true },
            D1: { raw: "Tahun", header: true, bold: true },
            E1: { raw: "No Urut", header: true, bold: true },
            A2: { raw: "INV-JKT-2026-0042" },
            B2: { raw: null },
            C2: { raw: null },
            D2: { raw: null },
            E2: { raw: null },
            A3: { raw: "PO-SBY-2026-0088" },
            B3: { raw: null },
            C3: { raw: null },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Pecah A2 horizontal menggunakan TEXTSPLIT di B2",
        targetRange: "B2:E2",
        instructionMd: "Di `B2`, tulis `=TEXTSPLIT(A2,\"-\")` sehingga 4 segmen langsung spill ke `B2:E2`.",
        staticHints: [
          "Gunakan tanda hubung \"-\" sebagai pemisah (delimiter).",
          "Pastikan sel C2:E2 tetap kosong supaya spill tidak terhalang.",
          '=TEXTSPLIT(❬sel_teks❭, "-")',
        ],
      },
      {
        id: "s2",
        titleId: "Ekstrak prefix (B3) dan nomor akhir (C3) dari A3",
        targetRange: "B3:C3",
        instructionMd:
          "Di `B3` tulis `=TEXTBEFORE(A3,\"-\")`, dan di `C3` tulis `=TEXTAFTER(A3,\"-\",-1)` untuk mengambil segmen setelah '-' terakhir.",
        staticHints: [
          "Instance_num bernilai -1 pada TEXTAFTER berarti mencari pemisah dari kanan (terakhir).",
          "Gunakan TEXTBEFORE untuk mengambil teks sebelum '-' pertama.",
          'B3: =TEXTBEFORE(❬sel❭,"-") | C3: =TEXTAFTER(❬sel❭,"-",-1)',
        ],
      },
    ],
    gradingRules: {
      sheet: "Parsing",
      targetCells: ["B2", "C2", "D2", "E2", "B3", "C3"],
      expectedValues: {
        B2: "INV",
        C2: "JKT",
        D2: "2026",
        E2: "0042",
        B3: "PO",
        C3: "0088",
      },
      expectedFormulasCanonical: {
        B2: '=TEXTSPLIT(A2,"-")',
        B3: '=TEXTBEFORE(A3,"-")',
        C3: '=TEXTAFTER(A3,"-",-1)',
      },
      hiddenTestSeeds: [
        {
          seedName: "Kode invoice berubah menjadi cabang BDG nomor 0099",
          cellPatches: { A2: "INV-BDG-2026-0099" },
          expectedValues: { C2: "BDG", E2: "0099" },
        },
      ],
      astChecks: {
        requiredFunctions: ["TEXTSPLIT", "TEXTBEFORE", "TEXTAFTER"],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  // ===================== TIER 5 =====================
  {
    id: "t5-simulasi-kpr-pmt",
    slug: "t5-simulasi-kpr-pmt",
    tier: 5,
    moduleCode: "5.2",
    trackSlug: "modeling-automation",
    mode: "guided",
    titleId: "Financial Modeling: Simulasi Cicilan KPR (PMT)",
    subtitleId: "Konversi suku bunga tahunan ke bulanan & hitung angsuran tetap tanpa hardcode.",
    businessContextMd:
      "Simulasikan cicilan KPR bulanan untuk 3 skenario tenor (`10`, `15`, `20` tahun) di `D2:D4`. Pokok pinjaman ada di `B2:B4`, bunga **tahunan** di `$F$2` (`9%`). Gunakan `-PMT($F$2/12, C2*12, B2)` agar tampil sebagai angka positif.",
    skillWeights: { formulas: 0.55, pivot_analytics: 0.45 },
    estimatedMinutes: 7,
    tags: ["PMT", "Financial Modeling", "KPR", "F4"],
    initialWorkbook: {
      activeSheet: "KPR",
      sheets: [
        {
          name: "KPR",
          rows: 7,
          cols: 6,
          cells: {
            A1: { raw: "Skenario", header: true, bold: true },
            B1: { raw: "Pokok Pinjaman", header: true, bold: true, align: "right" },
            C1: { raw: "Tenor (Thn)", header: true, bold: true, align: "right" },
            D1: { raw: "Cicilan / Bulan", header: true, bold: true, align: "right" },
            E1: { raw: "Asumsi", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Bunga / Tahun", bold: true },
            F2: { raw: 0.09, format: "percent", bold: true, align: "right" },
            A2: { raw: "Agresif 10 Thn" },
            B2: { raw: 500000000, format: "currency_idr", align: "right" },
            C2: { raw: 10, align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Seimbang 15 Thn" },
            B3: { raw: 500000000, format: "currency_idr", align: "right" },
            C3: { raw: 15, align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Ringan 20 Thn" },
            B4: { raw: 500000000, format: "currency_idr", align: "right" },
            C4: { raw: 20, align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung cicilan bulanan dengan PMT di D2:D4",
        targetRange: "D2:D4",
        instructionMd:
          "Bagi bunga tahunan `$F$2` dengan `12`, kalikan tenor `C2` dengan `12`, lalu masukkan pokok `B2`. Tambahkan tanda minus `-PMT(...)` agar hasilnya positif.",
        staticHints: [
          "Jebakan klasik PMT: lupa membagi bunga tahunan dengan 12 dan lupa mengalikan tenor tahun dengan 12!",
          "Kunci sel bunga $F$2 dengan F4 sebelum autofill ke D4.",
          "=-PMT($❬bunga_thn❭/12, ❬tenor_thn❭*12, ❬pokok❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "KPR",
      targetCells: ["D2", "D3", "D4"],
      expectedValues: { D2: 6333788.45, D3: 5071332.97, D4: 4498629.78 },
      expectedFormulasCanonical: {
        D2: "=-PMT($F$2/12,C2*12,B2)",
        D3: "=-PMT($F$2/12,C3*12,B3)",
        D4: "=-PMT($F$2/12,C4*12,B4)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Suku bunga naik menjadi 11%",
          cellPatches: { F2: 0.11 },
          expectedValues: { D2: 6887500.69 },
        },
      ],
      astChecks: {
        requiredFunctions: ["PMT"],
        forbiddenNumericLiterals: [0.09],
        requireAnchorInvarianceOnRange: "D2:D4",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t5-kelayakan-investasi-npv-irr",
    slug: "t5-kelayakan-investasi-npv-irr",
    tier: 5,
    moduleCode: "5.2",
    trackSlug: "modeling-automation",
    mode: "guided",
    titleId: "Time Value of Money: Kelayakan Investasi (NPV & IRR)",
    subtitleId: "Evaluasi investasi mesin Rp 100 juta dan hindari jebakan Tahun-0 di fungsi NPV() Excel.",
    businessContextMd:
      "Manajemen mempertimbangkan membeli mesin baru seharga `Rp 100 juta` (`B2 = -100.000.000`) dengan proyeksi arus kas Tahun 1–3 di `B3:B5` dan biaya modal (`Discount Rate`) `10%` di `E1`. Hitung **NPV bersih** di `D2` dan **IRR proyek** di `D3`!",
    skillWeights: { formulas: 0.7, pivot_analytics: 0.3 },
    estimatedMinutes: 7,
    tags: ["NPV", "IRR", "Time Value of Money", "DCF"],
    initialWorkbook: {
      activeSheet: "Investasi",
      sheets: [
        {
          name: "Investasi",
          rows: 7,
          cols: 5,
          cells: {
            A1: { raw: "Periode", header: true, bold: true },
            B1: { raw: "Arus Kas (CF)", header: true, bold: true, align: "right" },
            C1: { raw: "Evaluasi", header: true, bold: true },
            D1: { raw: "Discount Rate", header: true, bold: true },
            E1: { raw: 0.1, format: "percent", bold: true, align: "right" },
            A2: { raw: "Tahun 0 (Capex)" },
            B2: { raw: -100000000, format: "currency_idr", align: "right" },
            C2: { raw: "NPV Bersih", bold: true },
            D2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: "Tahun 1" },
            B3: { raw: 30000000, format: "currency_idr", align: "right" },
            C3: { raw: "IRR Proyek", bold: true },
            D3: { raw: null, format: "percent", bold: true, align: "right" },
            A4: { raw: "Tahun 2" },
            B4: { raw: 45000000, format: "currency_idr", align: "right" },
            A5: { raw: "Tahun 3" },
            B5: { raw: 60000000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung NPV bersih di D2 (Tahun 1..3 di dalam NPV + Tahun 0 di luar!)",
        targetRange: "D2",
        instructionMd: "Di `D2`, tulis `=NPV(E1,B3:B5)+B2`. Jangan masukkan `B2` ke dalam `NPV(...)`!",
        staticHints: [
          "Fungsi NPV() di Excel selalu mendiskontokan nilai pertamanya dengan (1+r)^1.",
          "Masukkan arus kas Tahun 1..3 (B3:B5) ke NPV(E1,...), lalu tambahkan sel Tahun 0 (B2) di luar fungsi.",
          "=NPV(❬discount_rate❭, ❬cf_1_sampai_3❭)+❬cf_0❭",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung IRR proyek di D3 (mencakup Tahun 0 hingga Tahun 3)",
        targetRange: "D3",
        instructionMd: "Di `D3`, tulis `=IRR(B2:B5)` untuk menemukan tingkat imbal hasil internal.",
        staticHints: [
          "Berbeda dari NPV, fungsi IRR wajib menerima Tahun 0 negatif hingga Tahun 3 sekaligus.",
          "Masukkan rentang penuh B2:B5 ke fungsi IRR.",
          "=IRR(❬cf_0_sampai_3❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "Investasi",
      targetCells: ["D2", "D3"],
      expectedValues: { D2: 9541697.97145, D3: 0.1476507971 },
      expectedFormulasCanonical: {
        D2: "=NPV(E1,B3:B5)+B2",
        D3: "=IRR(B2:B5)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Biaya modal naik menjadi 16% (melebihi IRR)",
          cellPatches: { E1: 0.16 },
          expectedValues: { D2: -2256140.0631 },
        },
      ],
      astChecks: {
        requiredFunctions: ["NPV", "IRR"],
        forbiddenNumericLiterals: [0.1, -100000000, 30000000, 45000000, 60000000],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
  // ===================== BROKEN SHEET CLINIC CASES =====================
  {
    id: "clinic-spasi-na",
    slug: "clinic-spasi-na",
    tier: 2,
    moduleCode: "Clinic 1",
    trackSlug: "logical-lookup",
    mode: "clinic",
    titleId: "Clinic #1 — Misteri #N/A Akibat Spasi Tersembunyi",
    subtitleId: "Temukan dan perbaiki penyebab #N/A pada lookup data hasil ekspor sistem lama.",
    businessContextMd:
      "**Kasus Forensik!** Di sel `B2:B4`, rumus `XLOOKUP` sudah mengarah ke kolom yang benar tetapi **semuanya menghasilkan `#N/A`** padahal kode `SKU-01` tampak sama persis! Inspeksi panjang karakter (`LEN`) atau cek spasi di `A2:A4`, lalu perbaiki `B2:B4` dengan membungkus `TRIM(...)` di dalam `XLOOKUP`.",
    skillWeights: { data_cleaning: 0.6, formulas: 0.4 },
    estimatedMinutes: 6,
    tags: ["Broken Sheet Clinic", "#N/A", "TRIM", "XLOOKUP"],
    initialWorkbook: {
      activeSheet: "ClinicNA",
      sheets: [
        {
          name: "ClinicNA",
          rows: 7,
          cols: 6,
          cells: {
            A1: { raw: "SKU Impor", header: true, bold: true },
            B1: { raw: "Harga (Rusak)", header: true, bold: true, align: "right" },
            D1: { raw: "Master SKU", header: true, bold: true },
            E1: { raw: "Harga Master", header: true, bold: true, align: "right" },
            A2: { raw: "SKU-01 " },
            B2: { raw: "=XLOOKUP(A2,$D$2:$D$4,$E$2:$E$4)", format: "currency_idr", align: "right" },
            A3: { raw: " SKU-02" },
            B3: { raw: "=XLOOKUP(A3,$D$2:$D$4,$E$2:$E$4)", format: "currency_idr", align: "right" },
            A4: { raw: "SKU-03  " },
            B4: { raw: "=XLOOKUP(A4,$D$2:$D$4,$E$2:$E$4)", format: "currency_idr", align: "right" },
            D2: { raw: "SKU-01" },
            E2: { raw: 45000, format: "currency_idr", align: "right" },
            D3: { raw: "SKU-02" },
            E3: { raw: 62000, format: "currency_idr", align: "right" },
            D4: { raw: "SKU-03" },
            E4: { raw: 89000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Perbaiki XLOOKUP di B2:B4 dengan TRIM pada lookup_value",
        targetRange: "B2:B4",
        instructionMd:
          "Bungkus `A2` dengan `TRIM(A2)` di dalam `XLOOKUP` pada `B2` lalu salin hingga `B4`.",
        staticHints: [
          "Klik sel A2 di Formula Bar — perhatikan ada spasi tambahan di akhir teks 'SKU-01 '!",
          "Bungkus argumen pertama XLOOKUP dengan fungsi TRIM.",
          "=XLOOKUP(TRIM(❬sku❭), $❬master_sku❭, $❬master_harga❭)",
        ],
      },
    ],
    gradingRules: {
      sheet: "ClinicNA",
      targetCells: ["B2", "B3", "B4"],
      expectedValues: { B2: 45000, B3: 62000, B4: 89000 },
      expectedFormulasCanonical: {
        B2: "=XLOOKUP(TRIM(A2),$D$2:$D$4,$E$2:$E$4)",
        B3: "=XLOOKUP(TRIM(A3),$D$2:$D$4,$E$2:$E$4)",
        B4: "=XLOOKUP(TRIM(A4),$D$2:$D$4,$E$2:$E$4)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Spasi ganda depan & belakang",
          cellPatches: { A2: "  SKU-03  " },
          expectedValues: { B2: 89000 },
        },
      ],
      astChecks: {
        requiredFunctions: ["XLOOKUP", "TRIM"],
        requireAnchorInvarianceOnRange: "B2:B4",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
    rootCauseQuestion: {
      promptId: "Apa akar penyebab #N/A pada sheet ini?",
      options: [
        "Rentang Master kurang panjang",
        "Spasi tersembunyi (leading/trailing whitespace) pada SKU impor membuat pencocokan eksak gagal",
        "XLOOKUP tidak mendukung kode berisi tanda hubung '-'",
      ],
      correctIndex: 1,
      explanationId:
        "Di Excel, 'SKU-01 ' (7 karakter) ≠ 'SKU-01' (6 karakter). Selalu cek dengan LEN() atau bungkus dengan TRIM().",
    },
  },

  {
    id: "clinic-vlookup-approx",
    slug: "clinic-vlookup-approx",
    tier: 2,
    moduleCode: "Clinic 2",
    trackSlug: "logical-lookup",
    mode: "clinic",
    titleId: "Clinic #2 — Silent Bug: Jebakan VLOOKUP Approximate Match",
    subtitleId: "Tidak ada pesan error, tapi harga yang keluar DIAM-DIAM SALAH!",
    businessContextMd:
      "**Silent Bug Forensik!** Perhatikan sel `B4`: `SKU-999` **tidak ada di tabel Master**, namun rumus lama `=VLOOKUP(A4,$D$2:$E$4,2)` diam-diam mengembalikan `Rp 90.000` (harga `SKU-03`)! Ganti `B2:B4` ke **`XLOOKUP`** dengan fallback `\"Tidak Ada\"` agar aman.",
    skillWeights: { data_cleaning: 0.45, formulas: 0.55 },
    estimatedMinutes: 6,
    tags: ["Silent Bug", "VLOOKUP Trap", "XLOOKUP", "Clinic"],
    initialWorkbook: {
      activeSheet: "SilentBug",
      sheets: [
        {
          name: "SilentBug",
          rows: 7,
          cols: 6,
          cells: {
            A1: { raw: "Kode Pesanan", header: true, bold: true },
            B1: { raw: "Harga (Silent Bug)", header: true, bold: true, align: "right" },
            D1: { raw: "Master SKU", header: true, bold: true },
            E1: { raw: "Harga", header: true, bold: true, align: "right" },
            A2: { raw: "SKU-01" },
            B2: { raw: "=VLOOKUP(A2,$D$2:$E$4,2)", format: "currency_idr", align: "right" },
            A3: { raw: "SKU-02" },
            B3: { raw: "=VLOOKUP(A3,$D$2:$E$4,2)", format: "currency_idr", align: "right" },
            A4: { raw: "SKU-999" },
            B4: { raw: "=VLOOKUP(A4,$D$2:$E$4,2)", format: "currency_idr", align: "right" },
            D2: { raw: "SKU-01" },
            E2: { raw: 30000, format: "currency_idr", align: "right" },
            D3: { raw: "SKU-02" },
            E3: { raw: 55000, format: "currency_idr", align: "right" },
            D4: { raw: "SKU-03" },
            E4: { raw: 90000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Migrasi B2:B4 ke XLOOKUP exact match dengan fallback 'Tidak Ada'",
        targetRange: "B2:B4",
        instructionMd:
          "Ubah `B2` menjadi `=XLOOKUP(A2,$D$2:$D$4,$E$2:$E$4,\"Tidak Ada\")` lalu autofill hingga `B4`.",
        staticHints: [
          "VLOOKUP tanpa argumen ke-4 default-nya TRUE (approximate match) sehingga cocok ke nilai terkecil sebelumnya.",
          "XLOOKUP default-nya sudah exact match (0) dan punya argumen ke-4 khusus untuk nilai tak ditemukan.",
          '=XLOOKUP(❬kode❭, $❬kolom_sku❭, $❬kolom_harga❭, "Tidak Ada")',
        ],
      },
    ],
    gradingRules: {
      sheet: "SilentBug",
      targetCells: ["B2", "B3", "B4"],
      expectedValues: { B2: 30000, B3: 55000, B4: "Tidak Ada" },
      expectedFormulasCanonical: {
        B2: '=XLOOKUP(A2,$D$2:$D$4,$E$2:$E$4,"Tidak Ada")',
        B3: '=XLOOKUP(A3,$D$2:$D$4,$E$2:$E$4,"Tidak Ada")',
        B4: '=XLOOKUP(A4,$D$2:$D$4,$E$2:$E$4,"Tidak Ada")',
      },
      hiddenTestSeeds: [
        {
          seedName: "SKU-02B yang tidak terdaftar tidak boleh cocok ke SKU-02",
          cellPatches: { A3: "SKU-02B" },
          expectedValues: { B3: "Tidak Ada" },
        },
      ],
      astChecks: {
        requiredFunctions: ["XLOOKUP"],
        forbiddenFunctions: ["VLOOKUP"],
        requireAnchorInvarianceOnRange: "B2:B4",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
    rootCauseQuestion: {
      promptId: "Mengapa VLOOKUP(A4,$D$2:$E$4,2) mengembalikan Rp 90.000 untuk SKU-999?",
      options: [
        "Karena argumen ke-4 kosong sehingga Excel memakai approximate match (TRUE) dan mengambil baris terdekat di bawahnya",
        "Karena kolom harga berada di kolom E",
        "Karena SKU-999 berupa angka",
      ],
      correctIndex: 0,
      explanationId:
        "VLOOKUP default-nya memakai approximate match (TRUE). Tanpa FALSE/0, atau lebih baik memakai XLOOKUP, kode tak dikenal menghasilkan angka palsu tanpa error!",
    },
  },

  {
    id: "clinic-div0-margin",
    slug: "clinic-div0-margin",
    tier: 1,
    moduleCode: "Clinic 3",
    trackSlug: "foundations",
    mode: "clinic",
    titleId: "Clinic #3 — Efek Domino #DIV/0! Merusak Rata-Rata",
    subtitleId: "Satu produk beromzet Rp 0 meracuni seluruh ringkasan AVERAGE di bawahnya.",
    businessContextMd:
      "**Kasus Forensik!** Produk baru `Teh Matcha` belum terjual (`B4 = 0`), menyebabkan `D4` menghasilkan `#DIV/0!`. Akibatnya sel rata-rata **`D5`** ikut error `#DIV/0!`! Bungkus rumus margin di `D2:D4` dengan **`IFERROR(..., 0)`** agar ringkasan pulih.",
    skillWeights: { data_cleaning: 0.5, formulas: 0.5 },
    estimatedMinutes: 5,
    tags: ["#DIV/0!", "IFERROR", "Clinic"],
    initialWorkbook: {
      activeSheet: "MarginError",
      sheets: [
        {
          name: "MarginError",
          rows: 7,
          cols: 5,
          cells: {
            A1: { raw: "Produk", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Laba", header: true, bold: true, align: "right" },
            D1: { raw: "Margin %", header: true, bold: true, align: "right" },
            A2: { raw: "Kopi Susu" },
            B2: { raw: 1000000, format: "currency_idr", align: "right" },
            C2: { raw: 400000, format: "currency_idr", align: "right" },
            D2: { raw: "=C2/B2", format: "percent", align: "right" },
            A3: { raw: "Americano" },
            B3: { raw: 800000, format: "currency_idr", align: "right" },
            C3: { raw: 400000, format: "currency_idr", align: "right" },
            D3: { raw: "=C3/B3", format: "percent", align: "right" },
            A4: { raw: "Teh Matcha" },
            B4: { raw: 0, format: "currency_idr", align: "right" },
            C4: { raw: 0, format: "currency_idr", align: "right" },
            D4: { raw: "=C4/B4", format: "percent", align: "right" },
            A5: { raw: "Rata-rata Margin", bold: true },
            D5: { raw: "=AVERAGE(D2:D4)", format: "percent", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Lindungi D2:D4 dengan IFERROR(..., 0)",
        targetRange: "D2:D4",
        instructionMd: "Ubah `D2` menjadi `=IFERROR(C2/B2,0)` lalu salin ke `D4` dan lihat `D5` pulih!",
        staticHints: [
          "Satu sel error saja di dalam rentang AVERAGE membuat seluruh AVERAGE ikut error.",
          "Bungkus pembagian C2/B2 dengan IFERROR(ekspresi, 0).",
          "=IFERROR(❬laba❭/❬omzet❭, 0)",
        ],
      },
    ],
    gradingRules: {
      sheet: "MarginError",
      targetCells: ["D2", "D3", "D4", "D5"],
      expectedValues: { D2: 0.4, D3: 0.5, D4: 0, D5: 0.3 },
      expectedFormulasCanonical: {
        D2: "=IFERROR(C2/B2,0)",
        D3: "=IFERROR(C3/B3,0)",
        D4: "=IFERROR(C4/B4,0)",
        D5: "=AVERAGE(D2:D4)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Kopi Susu juga 0 omzet",
          cellPatches: { B2: 0, C2: 0 },
          expectedValues: { D2: 0, D4: 0 },
        },
      ],
      astChecks: {
        requiredFunctions: ["IFERROR"],
        requireAnchorInvarianceOnRange: "D2:D4",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
    rootCauseQuestion: {
      promptId: "Mengapa sel D5 (=AVERAGE(D2:D4)) ikut menjadi #DIV/0!?",
      options: [
        "Fungsi AVERAGE menyebarkan (propagate) error bila salah satu sel di rentangnya error",
        "AVERAGE tidak bisa menghitung persentase",
        "Batas kolom D terlalu sempit",
      ],
      correctIndex: 0,
      explanationId:
        "Di Excel, satu error di tengah rentang langsung menular ke SUM/AVERAGE. Selalu tangani pembagi nol dengan IFERROR atau IF.",
    },
  },

  {
    id: "clinic-spill-blocked",
    slug: "clinic-spill-blocked",
    tier: 4,
    moduleCode: "Clinic 4",
    trackSlug: "excel365-etl",
    mode: "clinic",
    titleId: "Clinic #4 — Diagnosis #SPILL! pada Dynamic Array",
    subtitleId: "Bersihkan penghalang area spill agar UNIQUE kembali mengalir mulus.",
    businessContextMd:
      "**Kasus Forensik Excel 365!** Rumus `=UNIQUE(A2:A6)` di `C2` sudah benar 100%, tetapi menampilkan **`#SPILL!`** karena ada teks catatan sementara `\"HAPUS SAYA\"` yang menghalangi sel `C4`. Hapus isi sel penghalang `C4` lalu pastikan `E2` (`=COUNTA(C2#)`) menghitung jumlah kategori unik.",
    skillWeights: { data_cleaning: 0.5, formulas: 0.5 },
    estimatedMinutes: 4,
    tags: ["#SPILL!", "UNIQUE", "Excel 365", "Clinic"],
    initialWorkbook: {
      activeSheet: "SpillClinic",
      sheets: [
        {
          name: "SpillClinic",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Kategori", header: true, bold: true },
            C1: { raw: "Unik (Spill)", header: true, bold: true },
            E1: { raw: "Total Unik", header: true, bold: true, align: "right" },
            A2: { raw: "Kopi" },
            A3: { raw: "Teh" },
            A4: { raw: "Kopi" },
            A5: { raw: "Pastry" },
            A6: { raw: "Teh" },
            C2: { raw: "=UNIQUE(A2:A6)" },
            C4: { raw: "HAPUS SAYA" },
            E2: { raw: "=COUNTA(C2#)", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Kosongkan penghalang di sel C4",
        targetRange: "C4",
        instructionMd: "Pilih sel `C4` lalu tekan `Delete`/`Backspace` (kosongkan) agar `C2` bebas *spill* ke `C2:C4`.",
        staticHints: [
          "Error #SPILL! berarti ada sel terisi di jalur tumpahan hasil array.",
          "Klik sel C4 ('HAPUS SAYA') lalu hapus isinya.",
          "Kosongkan sel C4, jangan ubah rumus =UNIQUE(A2:A6) di C2.",
        ],
      },
    ],
    gradingRules: {
      sheet: "SpillClinic",
      targetCells: ["C2", "C3", "C4", "E2"],
      expectedValues: { C2: "Kopi", C3: "Teh", C4: "Pastry", E2: 3 },
      expectedFormulasCanonical: {
        C2: "=UNIQUE(A2:A6)",
        E2: "=COUNTA(C2#)",
      },
      hiddenTestSeeds: [
        {
          seedName: "Kategori ke-4 ditambahkan",
          cellPatches: { A6: "Merchandise" },
          expectedValues: { E2: 4 },
        },
      ],
      astChecks: {
        requiredFunctions: ["UNIQUE", "COUNTA"],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
    rootCauseQuestion: {
      promptId: "Apa penyebab utama error #SPILL! pada rumus Dynamic Array?",
      options: [
        "Fungsi UNIQUE hanya menerima angka",
        "Ada sel yang sudah terisi (tidak kosong) di dalam area tujuan tumpahan array",
        "Pemisah argumen salah antara koma dan titik koma",
      ],
      correctIndex: 1,
      explanationId:
        "Excel melindungi data Anda agar tidak tertimpa secara diam-diam oleh hasil Dynamic Array — solusinya adalah mengosongkan sel penghalang atau memindahkan rumus.",
    },
  },

  // ===================== CAPSTONE .XLSX PROJECTS =====================
  {
    id: "t5-capstone-laba-rugi",
    slug: "t5-capstone-laba-rugi",
    tier: 5,
    moduleCode: "Capstone 1",
    trackSlug: "modeling-automation",
    mode: "capstone",
    isBoss: true,
    titleId: "Capstone — Proyeksi Laba Rugi UMKM 3 Tahun (.xlsx)",
    subtitleId: "Bangun model keuangan Input–Kalkulasi–Output tanpa hardcode, siap ekspor ke Excel.",
    businessContextMd:
      "**Capstone Proyeksi Keuangan!** Semua asumsi ada di panel kanan (`F2:F4`): Pertumbuhan Omzet (`+20%/thn`), Rasio HPP (`55%`), dan Biaya Operasional tetap (`Rp 45.000.000`). Lengkapi proyeksi Tahun 2 (`C2`) & Tahun 3 (`D2`), baris HPP (`B3:D3`), Laba Kotor (`B4:D4`), dan Laba Bersih (`B6:D6`) — lalu unduh hasil `.xlsx`!",
    skillWeights: { formulas: 0.45, pivot_analytics: 0.35, visualization: 0.2 },
    estimatedMinutes: 12,
    tags: ["Capstone .xlsx", "Financial Model", "3-Year Projection", "Zero Hardcode"],
    initialWorkbook: {
      activeSheet: "LabaRugi",
      sheets: [
        {
          name: "LabaRugi",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Pos Keuangan", header: true, bold: true },
            B1: { raw: "Tahun 1", header: true, bold: true, align: "right" },
            C1: { raw: "Tahun 2", header: true, bold: true, align: "right" },
            D1: { raw: "Tahun 3", header: true, bold: true, align: "right" },
            E1: { raw: "Asumsi Model", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Growth Omzet/Thn", bold: true },
            F2: { raw: 0.2, format: "percent", bold: true, align: "right" },
            E3: { raw: "Rasio HPP", bold: true },
            F3: { raw: 0.55, format: "percent", bold: true, align: "right" },
            E4: { raw: "Opex / Tahun", bold: true },
            F4: { raw: 45000000, format: "currency_idr", bold: true, align: "right" },
            A2: { raw: "Pendapatan", bold: true },
            B2: { raw: 200000000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "HPP" },
            B3: { raw: null, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Laba Kotor", bold: true },
            B4: { raw: null, format: "currency_idr", bold: true, align: "right" },
            C4: { raw: null, format: "currency_idr", bold: true, align: "right" },
            D4: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A5: { raw: "Biaya Operasional" },
            B5: { raw: "=$F$4", format: "currency_idr", align: "right" },
            C5: { raw: "=$F$4", format: "currency_idr", align: "right" },
            D5: { raw: "=$F$4", format: "currency_idr", align: "right" },
            A6: { raw: "Laba Bersih", bold: true },
            B6: { raw: null, format: "currency_idr", bold: true, align: "right" },
            C6: { raw: null, format: "currency_idr", bold: true, align: "right" },
            D6: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Proyeksi Pendapatan Tahun 2 (C2) & Tahun 3 (D2)",
        targetRange: "C2:D2",
        instructionMd: "Di `C2` tulis `=B2*(1+$F$2)` dan di `D2` tulis `=C2*(1+$F$2)`.",
        staticHints: [
          "Gunakan asumsi pertumbuhan di $F$2 tanpa hardcode angka 0.2.",
          "Tahun berikutnya = Tahun sebelumnya × (1 + Growth).",
          "=❬tahun_sebelumnya❭*(1+$❬sel_growth❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung HPP (B3:D3), Laba Kotor (B4:D4), dan Laba Bersih (B6:D6)",
        targetRange: "B3:D6",
        instructionMd:
          "HPP = `Pendapatan * $F$3`, Laba Kotor = `Pendapatan - HPP`, Laba Bersih = `Laba Kotor - Opex`.",
        staticHints: [
          "Semua baris bisa diisi dari kolom B lalu disalin ke kanan hingga kolom D.",
          "Kunci $F$3 untuk rasio HPP agar tidak bergeser saat disalin ke kolom C dan D.",
          "HPP: =❬pendapatan❭*$❬rasio_hpp❭ | Laba Kotor: =❬pendapatan❭-❬hpp❭ | Laba Bersih: =❬laba_kotor❭-❬opex❭",
        ],
      },
    ],
    gradingRules: {
      sheet: "LabaRugi",
      targetCells: ["C2", "D2", "B3", "C3", "D3", "B4", "C4", "D4", "B6", "C6", "D6"],
      expectedValues: {
        C2: 240000000,
        D2: 288000000,
        B3: 110000000,
        C3: 132000000,
        D3: 158400000,
        B4: 90000000,
        C4: 108000000,
        D4: 129600000,
        B6: 45000000,
        C6: 63000000,
        D6: 84600000,
      },
      expectedFormulasCanonical: {
        C2: "=B2*(1+$F$2)",
        D2: "=C2*(1+$F$2)",
        B3: "=B2*$F$3",
        C3: "=C2*$F$3",
        D3: "=D2*$F$3",
        B4: "=B2-B3",
        C4: "=C2-C3",
        D4: "=D2-D3",
        B6: "=B4-B5",
        C6: "=C4-C5",
        D6: "=D4-D5",
      },
      hiddenTestSeeds: [
        {
          seedName: "Skenario konservatif growth 10% & HPP 60%",
          cellPatches: { F2: 0.1, F3: 0.6 },
          expectedValues: { C2: 220000000, B3: 120000000, B6: 35000000 },
        },
      ],
      astChecks: {
        forbiddenNumericLiterals: [0.2, 0.55],
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },

  {
    id: "t5-capstone-rekonsiliasi-bank",
    slug: "t5-capstone-rekonsiliasi-bank",
    tier: 5,
    moduleCode: "Capstone 2",
    trackSlug: "finance-accounting",
    mode: "capstone",
    titleId: "Capstone — Rekonsiliasi Pembayaran Marketplace vs Bank",
    subtitleId: "Cocokkan dana cair bank lintas sheet, hitung selisih, dan tandai status otomatis.",
    businessContextMd:
      "**Capstone Finance!** Cocokkan pencairan dari sheet `MutasiBank` ke daftar order di sheet `Order` menggunakan **`XLOOKUP`** di `C2:C5` (jika belum masuk bank → `0`), hitung selisih di `D2:D5` (`C2-B2`), lalu beri status di `E2:E5` (`\"Cocok\"` jika selisih `=0`, selain itu `\"Cek Selisih\"`).",
    skillWeights: { formulas: 0.55, data_cleaning: 0.25, pivot_analytics: 0.2 },
    estimatedMinutes: 10,
    tags: ["Capstone .xlsx", "Rekonsiliasi", "XLOOKUP", "Multi-Sheet"],
    initialWorkbook: {
      activeSheet: "Order",
      sheets: [
        {
          name: "Order",
          rows: 8,
          cols: 5,
          cells: {
            A1: { raw: "ID Order", header: true, bold: true },
            B1: { raw: "Tagihan", header: true, bold: true, align: "right" },
            C1: { raw: "Dana Bank", header: true, bold: true, align: "right" },
            D1: { raw: "Selisih", header: true, bold: true, align: "right" },
            E1: { raw: "Status", header: true, bold: true, align: "center" },
            A2: { raw: "ORD-501" },
            B2: { raw: 1250000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            E2: { raw: null, align: "center" },
            A3: { raw: "ORD-502" },
            B3: { raw: 890000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: null, align: "center" },
            A4: { raw: "ORD-503" },
            B4: { raw: 2100000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: null, align: "center" },
            A5: { raw: "ORD-504" },
            B5: { raw: 750000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: null, align: "center" },
          },
        },
        {
          name: "MutasiBank",
          rows: 6,
          cols: 3,
          cells: {
            A1: { raw: "Ref Order", header: true, bold: true },
            B1: { raw: "Nominal Cair", header: true, bold: true, align: "right" },
            A2: { raw: "ORD-501" },
            B2: { raw: 1250000, format: "currency_idr", align: "right" },
            A3: { raw: "ORD-502" },
            B3: { raw: 840000, format: "currency_idr", align: "right" },
            A4: { raw: "ORD-504" },
            B4: { raw: 750000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Ambil nominal cair dari MutasiBank di C2:C5",
        targetRange: "C2:C5",
        instructionMd: "Gunakan `=XLOOKUP(A2,MutasiBank!$A$2:$A$4,MutasiBank!$B$2:$B$4,0)` lalu autofill ke `C5`.",
        staticHints: [
          "ORD-503 belum masuk mutasi bank — argumen ke-4 XLOOKUP berupa angka 0 mencegah error #N/A.",
          "Kunci referensi range di MutasiBank dengan $.",
          "=XLOOKUP(❬id_order❭, MutasiBank!$❬ref❭, MutasiBank!$❬nominal❭, 0)",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung selisih di D2:D5 & status rekonsiliasi di E2:E5",
        targetRange: "D2:E5",
        instructionMd: "Di `D2` tulis `=C2-B2`, di `E2` tulis `=IF(D2=0,\"Cocok\",\"Cek Selisih\")`, lalu salin ke baris 5.",
        staticHints: [
          "Selisih negatif berarti dana cair lebih kecil daripada tagihan.",
          "Bandingkan D2=0 di dalam fungsi IF.",
          'D2: =C2-B2 | E2: =IF(D2=0, "Cocok", "Cek Selisih")',
        ],
      },
    ],
    gradingRules: {
      sheet: "Order",
      targetCells: ["C2", "C3", "C4", "C5", "D2", "D3", "D4", "D5", "E2", "E3", "E4", "E5"],
      expectedValues: {
        C2: 1250000,
        C3: 840000,
        C4: 0,
        C5: 750000,
        D2: 0,
        D3: -50000,
        D4: -2100000,
        D5: 0,
        E2: "Cocok",
        E3: "Cek Selisih",
        E4: "Cek Selisih",
        E5: "Cocok",
      },
      expectedFormulasCanonical: {
        C2: "=XLOOKUP(A2,MutasiBank!$A$2:$A$4,MutasiBank!$B$2:$B$4,0)",
        C3: "=XLOOKUP(A3,MutasiBank!$A$2:$A$4,MutasiBank!$B$2:$B$4,0)",
        C4: "=XLOOKUP(A4,MutasiBank!$A$2:$A$4,MutasiBank!$B$2:$B$4,0)",
        C5: "=XLOOKUP(A5,MutasiBank!$A$2:$A$4,MutasiBank!$B$2:$B$4,0)",
        D2: "=C2-B2",
        D3: "=C3-B3",
        D4: "=C4-B4",
        D5: "=C5-B5",
        E2: '=IF(D2=0,"Cocok","Cek Selisih")',
        E3: '=IF(D3=0,"Cocok","Cek Selisih")',
        E4: '=IF(D4=0,"Cocok","Cek Selisih")',
        E5: '=IF(D5=0,"Cocok","Cek Selisih")',
      },
      hiddenTestSeeds: [
        {
          seedName: "ORD-502 akhirnya cair penuh",
          sheet: "MutasiBank",
          cellPatches: { B3: 890000 },
          expectedValues: { D3: 0, E3: "Cocok" },
        },
      ],
      astChecks: {
        requiredFunctions: ["XLOOKUP", "IF"],
        requireAnchorInvarianceOnRange: "C2:C5",
      },
      efficiencyTarget: { maxHintsStage: 2 },
    },
  },
];

export const MISSIONS: MissionDefinition[] = RAW_MISSIONS.map((m) => {
  const deepLesson = DEEP_LESSONS_BY_MISSION_ID[m.id];
  if (!deepLesson) {
    throw new Error(`Missing DeepLessonSpec for mission: ${m.id}`);
  }
  return { ...m, deepLesson };
});

export function getMissionBySlug(slug: string): MissionDefinition | undefined {
  return MISSIONS.find((m) => m.slug === slug);
}

export function getMissionsByMode(mode: MissionDefinition["mode"]): MissionDefinition[] {
  return MISSIONS.filter((m) => m.mode === mode);
}

export function getSkillAxisSummary(weights: Partial<Record<SkillAxis, number>>): string {
  return Object.entries(weights)
    .map(([k, v]) => `${k} (${Math.round((v ?? 0) * 100)}%)`)
    .join(" · ");
}

export function getStarterMissionForTier(tier: SkillTierLevel): MissionDefinition {
  const guided = MISSIONS.find((m) => m.tier === tier && m.mode === "guided");
  if (guided) return guided;
  return MISSIONS.find((m) => m.tier === tier) ?? MISSIONS[0];
}

export function getMissionHref(
  mission: Pick<MissionDefinition, "mode" | "tier" | "slug">,
  studioMode?: StudioLearningMode,
  branchNumber?: number
): string {
  const base =
    mission.mode === "clinic"
      ? `/clinic/${mission.slug}`
      : mission.mode === "capstone"
        ? `/capstone/${mission.slug}`
        : `/learn/${mission.tier}/${mission.slug}`;
  const params = new URLSearchParams();
  if (studioMode) params.set("mode", studioMode);
  if (branchNumber && branchNumber > 1) params.set("branch", String(branchNumber));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}
