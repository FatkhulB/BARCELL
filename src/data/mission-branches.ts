import { cloneWorkbook } from "@/lib/engine/grader";
import { createSeededRng, mutateExamWorkbook } from "@/lib/engine/seeded-mutation";
import type {
  CellValue,
  DeepLessonSpec,
  HiddenTestSeed,
  MissionAstChecks,
  MissionBranchVariant,
  MissionDefinition,
  MissionStep,
  WorkbookSnapshot,
} from "@/lib/engine/types";
import { evaluateWorkbook } from "@/lib/engine/workbook-engine";
import { MISSIONS } from "./curriculum";

interface BranchDraftSpec {
  parentMissionId: string;
  branchIndex: 2 | 3;
  difficultyLabel: "Variasi Kasus" | "Kompleks & Lanjutan";
  complexityNoteId: string;
  titleId: string;
  subtitleId: string;
  businessContextMd: string;
  estimatedMinutes: number;
  tags: string[];
  initialWorkbook: WorkbookSnapshot;
  steps: MissionStep[];
  targetSheet?: string;
  targetCells: string[];
  expectedFormulasCanonical: Record<string, string>;
  /** Cells that must be cleared (deleted) by the learner (used in #SPILL! clinic branches) */
  clearCellsForSolution?: string[];
  hiddenSeedPatches: Array<{
    seedName: string;
    sheet?: string;
    cellPatches: Record<string, CellValue>;
    checkCells: string[];
  }>;
  astChecks: MissionAstChecks;
  rootCauseQuestion?: MissionDefinition["rootCauseQuestion"];
  deepLessonPatch?: Partial<DeepLessonSpec>;
}

const BASE_MISSION_MAP = new Map<string, MissionDefinition>(
  MISSIONS.map((m) => [m.id, m])
);

function buildSolvedWorkbook(
  initial: WorkbookSnapshot,
  targetSheet: string,
  expectedFormulasCanonical: Record<string, string>,
  clearCells: string[] = []
): WorkbookSnapshot {
  const solved = cloneWorkbook(initial);
  const sheet = solved.sheets.find((s) => s.name === targetSheet);
  if (!sheet) {
    throw new Error(`Sheet ${targetSheet} not found in branch workbook`);
  }
  for (const addr of clearCells) {
    delete sheet.cells[addr];
  }
  for (const [addr, formula] of Object.entries(expectedFormulasCanonical)) {
    sheet.cells[addr] = {
      ...(sheet.cells[addr] ?? {}),
      raw: formula,
    };
  }
  return solved;
}

function compileBranch(spec: BranchDraftSpec): MissionBranchVariant {
  const parent = BASE_MISSION_MAP.get(spec.parentMissionId);
  if (!parent) {
    throw new Error(`Unknown parentMissionId for branch: ${spec.parentMissionId}`);
  }

  const branchId = `${parent.id}__b${spec.branchIndex}`;
  const targetSheet = spec.targetSheet ?? spec.initialWorkbook.activeSheet;
  const solvedWb = buildSolvedWorkbook(
    spec.initialWorkbook,
    targetSheet,
    spec.expectedFormulasCanonical,
    spec.clearCellsForSolution
  );
  const evaluated = evaluateWorkbook(solvedWb, ",");
  const evalSheet = evaluated.sheets[targetSheet];

  const expectedValues: Record<string, CellValue> = {};
  for (const tc of spec.targetCells) {
    expectedValues[tc] = evalSheet?.cells[tc]?.value ?? null;
  }

  const hiddenTestSeeds: HiddenTestSeed[] = spec.hiddenSeedPatches.map((seed) => {
    const patched = cloneWorkbook(solvedWb);
    const patchSheetName = seed.sheet ?? targetSheet;
    const patchSheet = patched.sheets.find((s) => s.name === patchSheetName);
    if (patchSheet) {
      for (const [addr, val] of Object.entries(seed.cellPatches)) {
        patchSheet.cells[addr] = { ...(patchSheet.cells[addr] ?? {}), raw: val };
      }
    }
    const seedEval = evaluateWorkbook(patched, ",");
    const seedTarget = seedEval.sheets[targetSheet];
    const seedExpected: Record<string, CellValue> = {};
    for (const checkCell of seed.checkCells) {
      seedExpected[checkCell] = seedTarget?.cells[checkCell]?.value ?? null;
    }
    return {
      seedName: seed.seedName,
      sheet: seed.sheet,
      cellPatches: seed.cellPatches,
      expectedValues: seedExpected,
    };
  });

  const mergedDeepLesson: DeepLessonSpec = spec.deepLessonPatch
    ? {
        ...parent.deepLesson,
        ...spec.deepLessonPatch,
      }
    : parent.deepLesson;

  const mission: MissionDefinition = {
    id: branchId,
    slug: branchId,
    tier: parent.tier,
    moduleCode: `${parent.moduleCode}.${spec.branchIndex}`,
    trackSlug: parent.trackSlug,
    mode: parent.mode,
    isBoss: parent.isBoss,
    titleId: spec.titleId,
    subtitleId: spec.subtitleId,
    businessContextMd: spec.businessContextMd,
    deepLesson: mergedDeepLesson,
    skillWeights: parent.skillWeights,
    estimatedMinutes: spec.estimatedMinutes,
    tags: spec.tags,
    initialWorkbook: spec.initialWorkbook,
    steps: spec.steps,
    gradingRules: {
      sheet: targetSheet,
      targetCells: spec.targetCells,
      expectedValues,
      expectedFormulasCanonical: spec.expectedFormulasCanonical,
      hiddenTestSeeds,
      astChecks: spec.astChecks,
      efficiencyTarget: { maxHintsStage: 2 },
    },
    rootCauseQuestion: spec.rootCauseQuestion ?? parent.rootCauseQuestion,
  };

  return {
    branchId,
    parentMissionId: parent.id,
    branchIndex: spec.branchIndex,
    difficultyLabel: spec.difficultyLabel,
    complexityNoteId: spec.complexityNoteId,
    mission,
  };
}

const BRANCH_SPECS: BranchDraftSpec[] = [
  // ===================== TIER 0 BRANCHES =====================
  // 0.1 t0-anatomi-sel-aritmatika
  {
    parentMissionId: "t0-anatomi-sel-aritmatika",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "4 komponen arus kas Kedai Ramen (Tunai + QRIS + Ojol − Belanja Bahan) di alamat sel baru B6.",
    titleId: "Kas Harian Kedai Ramen (4 Komponen)",
    subtitleId: "Jumlahkan 3 sumber pemasukan (B2:B4) lalu kurangi pengeluaran bahan (B5) di sel B6.",
    businessContextMd:
      "Anda menutup kas harian **Kedai Ramen Ichiban**. Di sel `B6`, hitung **Laba Kas Bersih** dari `B2` (Tunai) + `B3` (QRIS) + `B4` (Pesanan Ojol) dikurangi `B5` (Belanja Bahan).",
    estimatedMinutes: 4,
    tags: ["Pemula Nol", "Aritmatika", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "KasRamen",
      sheets: [
        {
          name: "KasRamen",
          rows: 8,
          cols: 4,
          cells: {
            A1: { raw: "Pos Kas", header: true, bold: true },
            B1: { raw: "Nominal", header: true, bold: true, align: "right" },
            A2: { raw: "Omzet Tunai" },
            B2: { raw: 620000, format: "currency_idr", align: "right" },
            A3: { raw: "Omzet QRIS" },
            B3: { raw: 480000, format: "currency_idr", align: "right" },
            A4: { raw: "Omzet Ojol" },
            B4: { raw: 390000, format: "currency_idr", align: "right" },
            A5: { raw: "Belanja Bahan" },
            B5: { raw: 540000, format: "currency_idr", align: "right" },
            A6: { raw: "Laba Kas Bersih", bold: true },
            B6: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung laba kas bersih 4 komponen di B6",
        targetRange: "B6",
        instructionMd: "Klik `B6`, ketik `=B2+B3+B4-B5` lalu tekan Enter.",
        staticHints: [
          "Rumus selalu diawali tanda sama dengan (=).",
          "Tambahkan ketiga sel pemasukan (B2, B3, B4), lalu kurangi sel biaya (B5).",
          "=❬tunai❭+❬qris❭+❬ojol❭-❬bahan❭",
        ],
      },
    ],
    targetCells: ["B6"],
    expectedFormulasCanonical: { B6: "=B2+B3+B4-B5" },
    hiddenSeedPatches: [
      { seedName: "Omzet Ojol melonjak", cellPatches: { B4: 550000 }, checkCells: ["B6"] },
    ],
    astChecks: { forbiddenNumericLiterals: [620000, 480000, 390000, 540000, 950000] },
  },
  {
    parentMissionId: "t0-anatomi-sel-aritmatika",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "5 komponen kas sekaligus untuk 2 cabang (Pusat & Timur) + Total Gabungan di D7.",
    titleId: "Rekap Saldo Akhir 2 Cabang (5 Komponen)",
    subtitleId: "Hitung saldo akhir dua cabang dengan 3 pos tambah dan 2 pos kurang, lalu gabungkan.",
    businessContextMd:
      "**Kasus Kompleks!** Hitung **Saldo Akhir** untuk **Cabang Pusat** (`B7`) dan **Cabang Timur** (`C7`) dengan rumus `Saldo Awal + Tunai + Transfer - Bahan - Listrik`, lalu hitung **Total Gabungan 2 Cabang** di `D7` (`=B7+C7`).",
    estimatedMinutes: 6,
    tags: ["Pemula Nol", "Multi-Kolom", "Kompleks"],
    initialWorkbook: {
      activeSheet: "SaldoCabang",
      sheets: [
        {
          name: "SaldoCabang",
          rows: 9,
          cols: 5,
          cells: {
            A1: { raw: "Komponen", header: true, bold: true },
            B1: { raw: "Cabang Pusat", header: true, bold: true, align: "right" },
            C1: { raw: "Cabang Timur", header: true, bold: true, align: "right" },
            D1: { raw: "Gabungan", header: true, bold: true, align: "right" },
            A2: { raw: "Saldo Awal" },
            B2: { raw: 500000, format: "currency_idr", align: "right" },
            C2: { raw: 350000, format: "currency_idr", align: "right" },
            A3: { raw: "Omzet Tunai" },
            B3: { raw: 750000, format: "currency_idr", align: "right" },
            C3: { raw: 610000, format: "currency_idr", align: "right" },
            A4: { raw: "Omzet Transfer" },
            B4: { raw: 420000, format: "currency_idr", align: "right" },
            C4: { raw: 390000, format: "currency_idr", align: "right" },
            A5: { raw: "Biaya Bahan" },
            B5: { raw: 480000, format: "currency_idr", align: "right" },
            C5: { raw: 410000, format: "currency_idr", align: "right" },
            A6: { raw: "Biaya Listrik" },
            B6: { raw: 120000, format: "currency_idr", align: "right" },
            C6: { raw: 95000, format: "currency_idr", align: "right" },
            A7: { raw: "Saldo Akhir", bold: true },
            B7: { raw: null, format: "currency_idr", bold: true, align: "right" },
            C7: { raw: null, format: "currency_idr", bold: true, align: "right" },
            D7: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Saldo Akhir Cabang Pusat (B7) dan Timur (C7)",
        targetRange: "B7:C7",
        instructionMd: "Di `B7` tulis `=B2+B3+B4-B5-B6`, lalu lakukan pola yang sama di `C7` (atau salin ke kanan).",
        staticHints: [
          "Jumlahkan Saldo Awal, Tunai, dan Transfer, lalu kurangi Bahan dan Listrik.",
          "Gunakan operator + untuk pemasukan dan - untuk dua pos pengeluaran.",
          "=❬awal❭+❬tunai❭+❬transfer❭-❬bahan❭-❬listrik❭",
        ],
      },
      {
        id: "s2",
        titleId: "Jumlahkan kedua saldo akhir di D7",
        targetRange: "D7",
        instructionMd: "Di `D7`, jumlahkan hasil `B7` dan `C7` (`=B7+C7`).",
        staticHints: [
          "Rujuk langsung ke sel hasil B7 dan C7 agar otomatis terhitung ulang.",
          "Gunakan operator penjumlahan antar dua sel hasil.",
          "=❬saldo_pusat❭+❬saldo_timur❭",
        ],
      },
    ],
    targetCells: ["B7", "C7", "D7"],
    expectedFormulasCanonical: {
      B7: "=B2+B3+B4-B5-B6",
      C7: "=C2+C3+C4-C5-C6",
      D7: "=B7+C7",
    },
    hiddenSeedPatches: [
      { seedName: "Biaya listrik Pusat naik", cellPatches: { B6: 180000 }, checkCells: ["B7", "D7"] },
    ],
    astChecks: { forbiddenNumericLiterals: [1070000, 845000, 1915000] },
  },

  // 0.2 t0-pemdas-kurung-diskon
  {
    parentMissionId: "t0-pemdas-kurung-diskon",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "4 item peralatan olahraga dengan nominal potongan per unit berbeda — wajib kurung & autofill.",
    titleId: "Faktur Promo Toko Olahraga (4 Item)",
    subtitleId: "Terapkan kurung eksplisit (Harga - Diskon) × Qty pada 4 baris pesanan.",
    businessContextMd:
      "Klub futsal membeli 4 jenis perlengkapan olahraga dengan diskon khusus per unit (`C2:C5`). Hitung **Total Bayar** di `E2:E5` menggunakan tanda kurung agar pengurangan diprioritaskan sebelum perkalian Qty.",
    estimatedMinutes: 5,
    tags: ["PEMDAS", "Tanda Kurung", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "PromoSport",
      sheets: [
        {
          name: "PromoSport",
          rows: 7,
          cols: 5,
          cells: {
            A1: { raw: "Perlengkapan", header: true, bold: true },
            B1: { raw: "Harga", header: true, bold: true, align: "right" },
            C1: { raw: "Potongan", header: true, bold: true, align: "right" },
            D1: { raw: "Qty", header: true, bold: true, align: "right" },
            E1: { raw: "Total Bayar", header: true, bold: true, align: "right" },
            A2: { raw: "Bola Futsal Pro" },
            B2: { raw: 220000, format: "currency_idr", align: "right" },
            C2: { raw: 25000, format: "currency_idr", align: "right" },
            D2: { raw: 6, align: "right" },
            E2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Jersey Tim" },
            B3: { raw: 145000, format: "currency_idr", align: "right" },
            C3: { raw: 20000, format: "currency_idr", align: "right" },
            D3: { raw: 12, align: "right" },
            E3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Kaos Kaki" },
            B4: { raw: 45000, format: "currency_idr", align: "right" },
            C4: { raw: 5000, format: "currency_idr", align: "right" },
            D4: { raw: 15, align: "right" },
            E4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Rompi Latihan" },
            B5: { raw: 60000, format: "currency_idr", align: "right" },
            C5: { raw: 10000, format: "currency_idr", align: "right" },
            D5: { raw: 10, align: "right" },
            E5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Total Bayar pakai kurung di E2:E5",
        targetRange: "E2:E5",
        instructionMd: "Di `E2` ketik `=(B2-C2)*D2` lalu autofill sampai `E5`.",
        staticHints: [
          "Tanpa kurung, perkalian C2*D2 dikerjakan lebih dulu daripada pengurangan.",
          "Bungkus (Harga - Potongan) dalam kurung, lalu kalikan Qty.",
          "=(❬harga❭-❬potongan❭)*❬qty❭",
        ],
      },
    ],
    targetCells: ["E2", "E3", "E4", "E5"],
    expectedFormulasCanonical: {
      E2: "=(B2-C2)*D2",
      E3: "=(B3-C3)*D3",
      E4: "=(B4-C4)*D4",
      E5: "=(B5-C5)*D5",
    },
    hiddenSeedPatches: [
      { seedName: "Diskon Jersey naik ke Rp 30.000", cellPatches: { C3: 30000 }, checkCells: ["E3"] },
    ],
    astChecks: {
      requireAnchorInvarianceOnRange: "E2:E5",
      forbiddenNumericLiterals: [220000, 25000, 1170000],
    },
  },
  {
    parentMissionId: "t0-pemdas-kurung-diskon",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Gabungkan kurung diskon (B-C)*D ditambah Ongkir (E) per pesanan + Grand Total di F6!",
    titleId: "Faktur Marketplace: Diskon Unit + Ongkir & Total",
    subtitleId: "Gabungkan pengurangan berkurung, perkalian Qty, penambahan Ongkir, dan Grand Total.",
    businessContextMd:
      "**Kasus Kompleks!** Setiap pesanan di `F2:F5` dihitung sebagai `((Harga − Potongan) × Qty) + Ongkir`. Lalu hitung **Total Seluruh Pesanan** di `F6` menggunakan `SUM(F2:F5)`.",
    estimatedMinutes: 6,
    tags: ["PEMDAS", "Kurung + Ongkir", "SUM", "Kompleks"],
    initialWorkbook: {
      activeSheet: "OrderOnline",
      sheets: [
        {
          name: "OrderOnline",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Produk", header: true, bold: true },
            B1: { raw: "Harga", header: true, bold: true, align: "right" },
            C1: { raw: "Potongan", header: true, bold: true, align: "right" },
            D1: { raw: "Qty", header: true, bold: true, align: "right" },
            E1: { raw: "Ongkir", header: true, bold: true, align: "right" },
            F1: { raw: "Grand Total", header: true, bold: true, align: "right" },
            A2: { raw: "Keyboard Mech" },
            B2: { raw: 650000, format: "currency_idr", align: "right" },
            C2: { raw: 50000, format: "currency_idr", align: "right" },
            D2: { raw: 2, align: "right" },
            E2: { raw: 25000, format: "currency_idr", align: "right" },
            F2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Mouse Wireless" },
            B3: { raw: 280000, format: "currency_idr", align: "right" },
            C3: { raw: 30000, format: "currency_idr", align: "right" },
            D3: { raw: 3, align: "right" },
            E3: { raw: 18000, format: "currency_idr", align: "right" },
            F3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "USB-C Hub" },
            B4: { raw: 195000, format: "currency_idr", align: "right" },
            C4: { raw: 15000, format: "currency_idr", align: "right" },
            D4: { raw: 4, align: "right" },
            E4: { raw: 15000, format: "currency_idr", align: "right" },
            F4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Desk Mat XL" },
            B5: { raw: 120000, format: "currency_idr", align: "right" },
            C5: { raw: 20000, format: "currency_idr", align: "right" },
            D5: { raw: 5, align: "right" },
            E5: { raw: 20000, format: "currency_idr", align: "right" },
            F5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "Total Semua Pesanan", bold: true },
            F6: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Grand Total per baris (diskon dulu, kali Qty, tambah Ongkir)",
        targetRange: "F2:F5",
        instructionMd: "Di `F2`, tulis `=(B2-C2)*D2+E2` lalu autofill ke `F5`.",
        staticHints: [
          "Ongkir dibayar per pesanan (bukan per unit), jadi ditambahkan SETELAH perkalian Qty.",
          "Kurung (B2-C2) wajib agar pengurangan diskon terjadi sebelum dikali D2.",
          "=(❬harga❭-❬potongan❭)*❬qty❭+❬ongkir❭",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Total Semua Pesanan di F6",
        targetRange: "F6",
        instructionMd: "Gunakan `=SUM(F2:F5)` di sel `F6`.",
        staticHints: [
          "Jumlahkan seluruh kolom F2 sampai F5 memakai fungsi SUM.",
          "Masukkan rentang F2:F5 ke dalam SUM(...).",
          "=SUM(❬rentang_total❭)",
        ],
      },
    ],
    targetCells: ["F2", "F3", "F4", "F5", "F6"],
    expectedFormulasCanonical: {
      F2: "=(B2-C2)*D2+E2",
      F3: "=(B3-C3)*D3+E3",
      F4: "=(B4-C4)*D4+E4",
      F5: "=(B5-C5)*D5+E5",
      F6: "=SUM(F2:F5)",
    },
    hiddenSeedPatches: [
      { seedName: "Ongkir Keyboard gratis (0)", cellPatches: { E2: 0 }, checkCells: ["F2", "F6"] },
    ],
    astChecks: {
      requiredFunctions: ["SUM"],
      requireAnchorInvarianceOnRange: "F2:F5",
      forbiddenNumericLiterals: [650000, 1225000],
    },
  },

  // 0.3 t0-referensi-relatif-autofill
  {
    parentMissionId: "t0-referensi-relatif-autofill",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "6 baris upah lembur staf gudang dengan tarif jam bervariasi per peran.",
    titleId: "Rekap Upah Lembur Gudang (6 Baris)",
    subtitleId: "Tulis 1 rumus relatif di D2 lalu salin ke 6 baris karyawan sekaligus.",
    businessContextMd:
      "Hitung **Total Lembur** 6 staf gudang pada `D2:D7` dengan mengalikan `Jam Lembur` (`B`) × `Tarif/Jam` (`C`). Cukup ketik sekali di `D2` lalu tarik autofill hingga `D7`.",
    estimatedMinutes: 4,
    tags: ["Referensi Relatif", "Autofill", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Lembur",
      sheets: [
        {
          name: "Lembur",
          rows: 9,
          cols: 4,
          cells: {
            A1: { raw: "Staf", header: true, bold: true },
            B1: { raw: "Jam Lembur", header: true, bold: true, align: "right" },
            C1: { raw: "Tarif / Jam", header: true, bold: true, align: "right" },
            D1: { raw: "Total Lembur", header: true, bold: true, align: "right" },
            A2: { raw: "Bagas" },
            B2: { raw: 4, align: "right" },
            C2: { raw: 35000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Dewa" },
            B3: { raw: 6, align: "right" },
            C3: { raw: 35000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Farhan" },
            B4: { raw: 5, align: "right" },
            C4: { raw: 40000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Gilang" },
            B5: { raw: 3, align: "right" },
            C5: { raw: 40000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "Hendra" },
            B6: { raw: 8, align: "right" },
            C6: { raw: 45000, format: "currency_idr", align: "right" },
            D6: { raw: null, format: "currency_idr", align: "right" },
            A7: { raw: "Ilham" },
            B7: { raw: 2, align: "right" },
            C7: { raw: 35000, format: "currency_idr", align: "right" },
            D7: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Kalikan Jam × Tarif di D2 lalu autofill ke D7",
        targetRange: "D2:D7",
        instructionMd: "Tulis `=B2*C2` di `D2`, lalu tarik Fill Handle atau `Ctrl+D` hingga `D7`.",
        staticHints: [
          "Referensi relatif B2*C2 otomatis bergeser jadi B3*C3, B4*C4, dst.",
          "Ketik perkalian dua sel di baris 2 tanpa simbol $.",
          "=❬jam❭*❬tarif❭",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6", "D7"],
    expectedFormulasCanonical: {
      D2: "=B2*C2",
      D3: "=B3*C3",
      D4: "=B4*C4",
      D5: "=B5*C5",
      D6: "=B6*C6",
      D7: "=B7*C7",
    },
    hiddenSeedPatches: [
      { seedName: "Jam lembur Hendra naik jadi 10 jam", cellPatches: { B6: 10 }, checkCells: ["D6"] },
    ],
    astChecks: {
      requireAnchorInvarianceOnRange: "D2:D7",
      forbiddenNumericLiterals: [140000, 210000, 360000],
    },
  },
  {
    parentMissionId: "t0-referensi-relatif-autofill",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "2 kolom autofill berantai (Subtotal di D2:D6 lalu Total Bersih setelah Voucher di F2:F6) + Grand Total.",
    titleId: "Faktur Katering Berantai (2 Kolom Autofill)",
    subtitleId: "Isi kolom Subtotal (D) dan Total Setelah Voucher (F) memakai referensi relatif berantai.",
    businessContextMd:
      "**Kasus Kompleks!** Lengkapi 5 paket katering: hitung **Subtotal** di `D2:D6` (`Qty × Harga`), lalu hitung **Tagihan Bersih** di `F2:F6` (`Subtotal − Voucher` di kolom `E`), dan jumlahkan **Total Tagihan** di `F7`!",
    estimatedMinutes: 6,
    tags: ["Autofill Berantai", "Multi-Kolom", "Kompleks"],
    initialWorkbook: {
      activeSheet: "Katering",
      sheets: [
        {
          name: "Katering",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Paket", header: true, bold: true },
            B1: { raw: "Porsi", header: true, bold: true, align: "right" },
            C1: { raw: "Harga/Porsi", header: true, bold: true, align: "right" },
            D1: { raw: "Subtotal", header: true, bold: true, align: "right" },
            E1: { raw: "Voucher", header: true, bold: true, align: "right" },
            F1: { raw: "Tagihan Bersih", header: true, bold: true, align: "right" },
            A2: { raw: "Nasi Box A" },
            B2: { raw: 40, align: "right" },
            C2: { raw: 32000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            E2: { raw: 80000, format: "currency_idr", align: "right" },
            F2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Nasi Box B" },
            B3: { raw: 25, align: "right" },
            C3: { raw: 42000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: 50000, format: "currency_idr", align: "right" },
            F3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Snack Meeting" },
            B4: { raw: 60, align: "right" },
            C4: { raw: 18000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: 60000, format: "currency_idr", align: "right" },
            F4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Coffee Break" },
            B5: { raw: 50, align: "right" },
            C5: { raw: 22000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: 100000, format: "currency_idr", align: "right" },
            F5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "Prasmanan VIP" },
            B6: { raw: 30, align: "right" },
            C6: { raw: 85000, format: "currency_idr", align: "right" },
            D6: { raw: null, format: "currency_idr", align: "right" },
            E6: { raw: 150000, format: "currency_idr", align: "right" },
            F6: { raw: null, format: "currency_idr", align: "right" },
            A7: { raw: "Total Tagihan", bold: true },
            F7: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Autofill Subtotal di D2:D6",
        targetRange: "D2:D6",
        instructionMd: "Di `D2` tulis `=B2*C2` lalu autofill sampai `D6`.",
        staticHints: [
          "Kolom D menghitung Porsi × Harga per baris.",
          "Gunakan referensi relatif agar bisa ditarik ke bawah.",
          "=❬porsi❭*❬harga❭",
        ],
      },
      {
        id: "s2",
        titleId: "Autofill Tagihan Bersih di F2:F6 dan Total di F7",
        targetRange: "F2:F7",
        instructionMd: "Di `F2` tulis `=D2-E2` lalu autofill ke `F6`. Di `F7` tulis `=SUM(F2:F6)`.",
        staticHints: [
          "Tagihan Bersih merujuk ke hasil Subtotal di kolom D dikurangi Voucher kolom E.",
          "Jumlahkan seluruh kolom F2:F6 di F7 menggunakan SUM.",
          "F2: =❬subtotal❭-❬voucher❭ | F7: =SUM(❬rentang_tagihan❭)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6", "F2", "F3", "F4", "F5", "F6", "F7"],
    expectedFormulasCanonical: {
      D2: "=B2*C2",
      D3: "=B3*C3",
      D4: "=B4*C4",
      D5: "=B5*C5",
      D6: "=B6*C6",
      F2: "=D2-E2",
      F3: "=D3-E3",
      F4: "=D4-E4",
      F5: "=D5-E5",
      F6: "=D6-E6",
      F7: "=SUM(F2:F6)",
    },
    hiddenSeedPatches: [
      { seedName: "Porsi Prasmanan VIP naik jadi 40", cellPatches: { B6: 40 }, checkCells: ["D6", "F6", "F7"] },
    ],
    astChecks: {
      requiredFunctions: ["SUM"],
      requireAnchorInvarianceOnRange: "D2:D6",
    },
  },

  // Boss 0 t0-agregat-pertama-sum-avg
  {
    parentMissionId: "t0-agregat-pertama-sum-avg",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Rekap penjualan 8 produk Toko Roti (rentang B2:B9 lebih panjang).",
    titleId: "Evaluasi Penjualan 8 Produk Toko Roti",
    subtitleId: "Gunakan SUM, AVERAGE, MIN, dan MAX pada rentang 8 produk (B2:B9).",
    businessContextMd:
      "Rangkum omzet harian 8 jenis roti pada rentang `B2:B9`: **Total** (`D2`), **Rata-rata** (`D3`), **Terendah** (`D4`), dan **Tertinggi** (`D5`).",
    estimatedMinutes: 5,
    tags: ["SUM", "AVERAGE", "MIN", "MAX", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "TokoRoti",
      sheets: [
        {
          name: "TokoRoti",
          rows: 10,
          cols: 5,
          cells: {
            A1: { raw: "Produk Roti", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Metrik", header: true, bold: true },
            D1: { raw: "Hasil", header: true, bold: true, align: "right" },
            A2: { raw: "Sourdough" },
            B2: { raw: 420000, format: "currency_idr", align: "right" },
            C2: { raw: "Total Omzet", bold: true },
            D2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: "Croissant" },
            B3: { raw: 580000, format: "currency_idr", align: "right" },
            C3: { raw: "Rata-rata Produk", bold: true },
            D3: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A4: { raw: "Brioche" },
            B4: { raw: 310000, format: "currency_idr", align: "right" },
            C4: { raw: "Terendah (MIN)", bold: true },
            D4: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A5: { raw: "Cinnamon Roll" },
            B5: { raw: 490000, format: "currency_idr", align: "right" },
            C5: { raw: "Tertinggi (MAX)", bold: true },
            D5: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A6: { raw: "Baguette" },
            B6: { raw: 260000, format: "currency_idr", align: "right" },
            A7: { raw: "Focaccia" },
            B7: { raw: 340000, format: "currency_idr", align: "right" },
            A8: { raw: "Pain au Choc" },
            B8: { raw: 510000, format: "currency_idr", align: "right" },
            A9: { raw: "Donat Gula" },
            B9: { raw: 290000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Isi Total (D2), Rata-rata (D3), Min (D4), dan Max (D5)",
        targetRange: "D2:D5",
        instructionMd: "Gunakan `SUM`, `AVERAGE`, `MIN`, dan `MAX` pada rentang `B2:B9`.",
        staticHints: [
          "Pastikan rentang mencakup seluruh 8 produk dari B2 hingga B9.",
          "Keempat fungsi statistik memakai notasi rentang yang sama.",
          "=SUM(❬range❭) | =AVERAGE(❬range❭) | =MIN(❬range❭) | =MAX(❬range❭)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5"],
    expectedFormulasCanonical: {
      D2: "=SUM(B2:B9)",
      D3: "=AVERAGE(B2:B9)",
      D4: "=MIN(B2:B9)",
      D5: "=MAX(B2:B9)",
    },
    hiddenSeedPatches: [
      { seedName: "Croissant laris manis naik ke 800rb", cellPatches: { B3: 800000 }, checkCells: ["D2", "D3", "D5"] },
    ],
    astChecks: { requiredFunctions: ["SUM", "AVERAGE", "MIN", "MAX"] },
  },
  {
    parentMissionId: "t0-agregat-pertama-sum-avg",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "6 metrik sekaligus: SUM, AVERAGE, MIN, MAX, COUNT, plus Rentang Fluktuasi (=MAX-MIN)!",
    titleId: "Audit Omzet 8 Hari: 6 Metrik & Rentang Fluktuasi",
    subtitleId: "Tambahkan COUNT dan selisih MAX−MIN untuk mengukur sebaran omzet harian.",
    businessContextMd:
      "**Kasus Kompleks!** Analisis data omzet 8 hari (`B2:B9`) ke 6 metrik ringkasan: `D2` (`SUM`), `D3` (`AVERAGE`), `D4` (`MIN`), `D5` (`MAX`), `D6` (**Jumlah Hari Terdata** dengan `COUNT`), dan `D7` (**Rentang Fluktuasi** `=MAX(B2:B9)-MIN(B2:B9)`).",
    estimatedMinutes: 7,
    tags: ["SUM", "AVERAGE", "COUNT", "Fluktuasi", "Kompleks"],
    initialWorkbook: {
      activeSheet: "AuditOmzet",
      sheets: [
        {
          name: "AuditOmzet",
          rows: 10,
          cols: 5,
          cells: {
            A1: { raw: "Hari", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Metrik Audit", header: true, bold: true },
            D1: { raw: "Nilai", header: true, bold: true, align: "right" },
            A2: { raw: "Hari 1" },
            B2: { raw: 1200000, format: "currency_idr", align: "right" },
            C2: { raw: "Total Omzet", bold: true },
            D2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: "Hari 2" },
            B3: { raw: 1450000, format: "currency_idr", align: "right" },
            C3: { raw: "Rata-rata", bold: true },
            D3: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A4: { raw: "Hari 3" },
            B4: { raw: 980000, format: "currency_idr", align: "right" },
            C4: { raw: "Minimum", bold: true },
            D4: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A5: { raw: "Hari 4" },
            B5: { raw: 1620000, format: "currency_idr", align: "right" },
            C5: { raw: "Maksimum", bold: true },
            D5: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A6: { raw: "Hari 5" },
            B6: { raw: 1380000, format: "currency_idr", align: "right" },
            C6: { raw: "Jumlah Data (COUNT)", bold: true },
            D6: { raw: null, align: "right", bold: true },
            A7: { raw: "Hari 6" },
            B7: { raw: 2100000, format: "currency_idr", align: "right" },
            C7: { raw: "Rentang (MAX-MIN)", bold: true },
            D7: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A8: { raw: "Hari 7" },
            B8: { raw: 1950000, format: "currency_idr", align: "right" },
            A9: { raw: "Hari 8" },
            B9: { raw: 1320000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Lengkapi SUM, AVERAGE, MIN, dan MAX di D2:D5",
        targetRange: "D2:D5",
        instructionMd: "Gunakan `SUM`, `AVERAGE`, `MIN`, dan `MAX` atas `B2:B9`.",
        staticHints: [
          "Gunakan rentang B2:B9 secara konsisten.",
          "Keempat fungsi statistik dasar mengisi D2 sampai D5.",
          "=SUM(❬range❭) | =AVERAGE(❬range❭) | =MIN(❬range❭) | =MAX(❬range❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung COUNT di D6 dan Rentang MAX-MIN di D7",
        targetRange: "D6:D7",
        instructionMd: "Di `D6` tulis `=COUNT(B2:B9)`, dan di `D7` tulis `=MAX(B2:B9)-MIN(B2:B9)` (atau `=D5-D4`).",
        staticHints: [
          "COUNT menghitung berapa banyak sel bernilai angka pada B2:B9.",
          "Rentang fluktuasi adalah selisih nilai terbesar dikurangi nilai terkecil.",
          "D6: =COUNT(❬range❭) | D7: =MAX(❬range❭)-MIN(❬range❭)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6", "D7"],
    expectedFormulasCanonical: {
      D2: "=SUM(B2:B9)",
      D3: "=AVERAGE(B2:B9)",
      D4: "=MIN(B2:B9)",
      D5: "=MAX(B2:B9)",
      D6: "=COUNT(B2:B9)",
      D7: "=MAX(B2:B9)-MIN(B2:B9)",
    },
    hiddenSeedPatches: [
      { seedName: "Hari 6 naik ke 2.5 juta", cellPatches: { B7: 2500000 }, checkCells: ["D2", "D5", "D7"] },
    ],
    astChecks: { requiredFunctions: ["SUM", "AVERAGE", "MIN", "MAX", "COUNT"] },
  },

  // ===================== TIER 1 BRANCHES =====================
  // 1.3 t1-subtotal-ppn
  {
    parentMissionId: "t1-subtotal-ppn",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Pengadaan perangkat IT 5 item dengan tarif PPN 12% di sel F2 (bukan F1).",
    titleId: "Faktur Pengadaan IT & PPN 12% (5 Item)",
    subtitleId: "Kunci sel tarif PPN di $F$2 memakai F4 lalu autofill ke 5 baris pengadaan.",
    businessContextMd:
      "Tim IT membeli 5 jenis perangkat kerja. Tarif PPN baru `12%` disimpan di sel **`F2`**. Hitung total setelah PPN pada `D2:D6` dengan mengunci `$F$2` agar siap jika tarif berubah.",
    estimatedMinutes: 5,
    tags: ["F4", "PPN 12%", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "PengadaanIT",
      sheets: [
        {
          name: "PengadaanIT",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Perangkat", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga", header: true, bold: true, align: "right" },
            D1: { raw: "Total + PPN", header: true, bold: true, align: "right" },
            E1: { raw: "Parameter", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Tarif PPN", bold: true },
            F2: { raw: 0.12, format: "percent", bold: true, align: "right" },
            A2: { raw: "Monitor 27\"" },
            B2: { raw: 4, align: "right" },
            C2: { raw: 3200000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Docking USB-C" },
            B3: { raw: 6, align: "right" },
            C3: { raw: 850000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Webcam 4K" },
            B4: { raw: 5, align: "right" },
            C4: { raw: 1400000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Headset ANC" },
            B5: { raw: 8, align: "right" },
            C5: { raw: 950000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "UPS 1200VA" },
            B6: { raw: 3, align: "right" },
            C6: { raw: 1650000, format: "currency_idr", align: "right" },
            D6: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis rumus Subtotal × (1+$F$2) di D2 lalu autofill ke D6",
        targetRange: "D2:D6",
        instructionMd: "Di `D2`, ketik `=B2*C2*(1+$F$2)` dan kunci `F2` dengan F4, lalu salin hingga `D6`.",
        staticHints: [
          "Perhatikan tarif PPN berada di sel F2 (bukan F1).",
          "Jangan ketik 0.12 — rujuk ke $F$2 agar otomatis menyesuaikan perubahan tarif.",
          "=❬qty❭*❬harga❭*(1+$❬sel_ppn❭)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6"],
    expectedFormulasCanonical: {
      D2: "=B2*C2*(1+$F$2)",
      D3: "=B3*C3*(1+$F$2)",
      D4: "=B4*C4*(1+$F$2)",
      D5: "=B5*C5*(1+$F$2)",
      D6: "=B6*C6*(1+$F$2)",
    },
    hiddenSeedPatches: [
      { seedName: "PPN diturunkan ke 10%", cellPatches: { F2: 0.1 }, checkCells: ["D2", "D6"] },
    ],
    astChecks: {
      forbiddenNumericLiterals: [0.12, 1.12],
      requireAnchorInvarianceOnRange: "D2:D6",
    },
  },
  {
    parentMissionId: "t1-subtotal-ppn",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Double F4 lock: Diskon Member ($F$1) sekaligus PPN ($F$2) dalam satu rumus + Grand Total (D7).",
    titleId: "Faktur Grosir: Double F4 Lock (Diskon + PPN)",
    subtitleId: "Kunci dua parameter sekaligus ($F$1 Diskon & $F$2 PPN) tanpa hardcode angka.",
    businessContextMd:
      "**Kasus Kompleks!** Pelanggan grosir mendapat **Diskon Member `5%` (`F1`)** lalu dikenai **PPN `11%` (`F2`)**. Di `D2:D6`, tulis `=B2*C2*(1-$F$1)*(1+$F$2)` lalu jumlahkan total akhir di `D7` (`=SUM(D2:D6)`).",
    estimatedMinutes: 7,
    tags: ["Double F4", "Diskon + PPN", "Anti-Hardcode", "Kompleks"],
    initialWorkbook: {
      activeSheet: "GrosirPPN",
      sheets: [
        {
          name: "GrosirPPN",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Barang", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga", header: true, bold: true, align: "right" },
            D1: { raw: "Netto + PPN", header: true, bold: true, align: "right" },
            E1: { raw: "Diskon Member", bold: true },
            F1: { raw: 0.05, format: "percent", bold: true, align: "right" },
            E2: { raw: "Tarif PPN", bold: true },
            F2: { raw: 0.11, format: "percent", bold: true, align: "right" },
            A2: { raw: "Beras 25kg" },
            B2: { raw: 10, align: "right" },
            C2: { raw: 340000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Minyak 18L" },
            B3: { raw: 8, align: "right" },
            C3: { raw: 290000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Gula 50kg" },
            B4: { raw: 5, align: "right" },
            C4: { raw: 780000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Tepung 25kg" },
            B5: { raw: 12, align: "right" },
            C5: { raw: 240000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "Kopi Biji 5kg" },
            B6: { raw: 4, align: "right" },
            C6: { raw: 620000, format: "currency_idr", align: "right" },
            D6: { raw: null, format: "currency_idr", align: "right" },
            A7: { raw: "Total Faktur", bold: true },
            D7: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Kunci Diskon ($F$1) dan PPN ($F$2) di D2:D6",
        targetRange: "D2:D6",
        instructionMd: "Di `D2`, ketik `=B2*C2*(1-$F$1)*(1+$F$2)` lalu autofill ke `D6`.",
        staticHints: [
          "Kedua sel asumsi (F1 dan F2) wajib dikunci dengan $ agar tidak bergeser saat autofill.",
          "Diskon mengurangi faktor (1-$F$1), sedangkan PPN menambah faktor (1+$F$2).",
          "=❬qty❭*❬harga❭*(1-$❬diskon❭)*(1+$❬ppn❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Total seluruh faktur di D7",
        targetRange: "D7",
        instructionMd: "Di `D7`, tulis `=SUM(D2:D6)`.",
        staticHints: [
          "Jumlahkan seluruh kolom D2:D6 dengan fungsi SUM.",
          "Gunakan rentang D2:D6.",
          "=SUM(❬rentang_netto❭)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6", "D7"],
    expectedFormulasCanonical: {
      D2: "=B2*C2*(1-$F$1)*(1+$F$2)",
      D3: "=B3*C3*(1-$F$1)*(1+$F$2)",
      D4: "=B4*C4*(1-$F$1)*(1+$F$2)",
      D5: "=B5*C5*(1-$F$1)*(1+$F$2)",
      D6: "=B6*C6*(1-$F$1)*(1+$F$2)",
      D7: "=SUM(D2:D6)",
    },
    hiddenSeedPatches: [
      { seedName: "Diskon member naik 10% & PPN 12%", cellPatches: { F1: 0.1, F2: 0.12 }, checkCells: ["D2", "D7"] },
    ],
    astChecks: {
      requiredFunctions: ["SUM"],
      forbiddenNumericLiterals: [0.05, 0.11, 0.95, 1.11],
      requireAnchorInvarianceOnRange: "D2:D6",
    },
  },

  // 1.4 t1-komisi-absolut-f4
  {
    parentMissionId: "t1-komisi-absolut-f4",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "5 agen properti dengan nilai transaksi ratusan juta dan tarif fee 3% di $F$2.",
    titleId: "Fee Penjualan Agen Properti (5 Agen)",
    subtitleId: "Hitung fee 3% terkunci F4 untuk 5 transaksi rumah.",
    businessContextMd:
      "Kantor agen properti memberikan fee tetap **`3%` (`F2`)** dari nilai jual rumah. Hitung fee masing-masing agen di `C2:C6` dengan penguncian `$F$2`.",
    estimatedMinutes: 5,
    tags: ["F4", "Absolut $", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Properti",
      sheets: [
        {
          name: "Properti",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Agen", header: true, bold: true },
            B1: { raw: "Nilai Jual", header: true, bold: true, align: "right" },
            C1: { raw: "Fee Agen", header: true, bold: true, align: "right" },
            E1: { raw: "Parameter", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Tarif Fee", bold: true },
            F2: { raw: 0.03, format: "percent", bold: true, align: "right" },
            A2: { raw: "Arif" },
            B2: { raw: 850000000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Bella" },
            B3: { raw: 1200000000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Chandra" },
            B4: { raw: 640000000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Dara" },
            B5: { raw: 950000000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "Eko" },
            B6: { raw: 720000000, format: "currency_idr", align: "right" },
            C6: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Kalikan Nilai Jual dengan $F$2 di C2:C6",
        targetRange: "C2:C6",
        instructionMd: "Di `C2` ketik `=B2*$F$2` lalu autofill hingga `C6`.",
        staticHints: [
          "Tekan F4 pada F2 agar terkunci menjadi $F$2.",
          "Jangan ketik 0.03 langsung di rumus.",
          "=❬nilai_jual❭*$❬tarif_fee❭",
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "C6"],
    expectedFormulasCanonical: {
      C2: "=B2*$F$2",
      C3: "=B3*$F$2",
      C4: "=B4*$F$2",
      C5: "=B5*$F$2",
      C6: "=B6*$F$2",
    },
    hiddenSeedPatches: [
      { seedName: "Tarif fee naik jadi 3.5%", cellPatches: { F2: 0.035 }, checkCells: ["C2", "C6"] },
    ],
    astChecks: { forbiddenNumericLiterals: [0.03], requireAnchorInvarianceOnRange: "C2:C6" },
  },
  {
    parentMissionId: "t1-komisi-absolut-f4",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Komisi % ($F$2) + Uang Transport Tetap ($F$3) untuk 5 sales + Total Anggaran di C7.",
    titleId: "Payroll Sales: Komisi % + Tunjangan Tetap (2× F4)",
    subtitleId: "Kunci dua parameter payroll ($F$2 dan $F$3) dalam satu rumus lalu jumlahkan di C7.",
    businessContextMd:
      "**Kasus Kompleks!** Setiap sales menerima **Komisi (`7%` di `$F$2`)** dari omzet PLUS **Tunjangan Transport Tetap (`Rp 750.000` di `$F$3`)**. Hitung total terima di `C2:C6` dan **Total Anggaran Sales** di `C7`!",
    estimatedMinutes: 6,
    tags: ["Double F4", "Payroll", "SUM", "Kompleks"],
    initialWorkbook: {
      activeSheet: "PayrollSales",
      sheets: [
        {
          name: "PayrollSales",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Sales", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Total Terima", header: true, bold: true, align: "right" },
            E1: { raw: "Asumsi Payroll", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Tarif Komisi", bold: true },
            F2: { raw: 0.07, format: "percent", bold: true, align: "right" },
            E3: { raw: "Transport Tetap", bold: true },
            F3: { raw: 750000, format: "currency_idr", bold: true, align: "right" },
            A2: { raw: "Raka" },
            B2: { raw: 40000000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Nadya" },
            B3: { raw: 58000000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Dimas" },
            B4: { raw: 35000000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Sinta" },
            B5: { raw: 49000000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "Yusuf" },
            B6: { raw: 64000000, format: "currency_idr", align: "right" },
            C6: { raw: null, format: "currency_idr", align: "right" },
            A7: { raw: "Total Anggaran", bold: true },
            C7: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Komisi + Transport di C2:C6 dengan 2 kunci F4",
        targetRange: "C2:C6",
        instructionMd: "Di `C2` tulis `=B2*$F$2+$F$3` lalu autofill hingga `C6`.",
        staticHints: [
          "Kedua sel di kolom F (F2 dan F3) wajib dikunci $ agar tetap saat di-autofill.",
          "Kalikan Omzet dengan tarif komisi, lalu tambahkan transport tetap.",
          "=❬omzet❭*$❬tarif❭+$❬transport❭",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Total Anggaran Sales di C7",
        targetRange: "C7",
        instructionMd: "Di `C7` ketik `=SUM(C2:C6)`.",
        staticHints: [
          "Jumlahkan seluruh sel hasil di C2:C6.",
          "Gunakan fungsi SUM.",
          "=SUM(❬rentang_terima❭)",
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "C6", "C7"],
    expectedFormulasCanonical: {
      C2: "=B2*$F$2+$F$3",
      C3: "=B3*$F$2+$F$3",
      C4: "=B4*$F$2+$F$3",
      C5: "=B5*$F$2+$F$3",
      C6: "=B6*$F$2+$F$3",
      C7: "=SUM(C2:C6)",
    },
    hiddenSeedPatches: [
      { seedName: "Transport naik jadi 1jt", cellPatches: { F3: 1000000 }, checkCells: ["C2", "C7"] },
    ],
    astChecks: {
      requiredFunctions: ["SUM"],
      forbiddenNumericLiterals: [0.07, 750000],
      requireAnchorInvarianceOnRange: "C2:C6",
    },
  },

  // Boss 1 t1-rekap-kas-kafe
  {
    parentMissionId: "t1-rekap-kas-kafe",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "7 hari penuh operasional Klinik Gigi (B2:B8) dengan 4 fungsi ringkasan.",
    titleId: "Laporan Omzet 7 Hari Klinik Gigi",
    subtitleId: "Rangkum performa 7 hari penuh klinik menggunakan SUM, AVERAGE, MAX, dan MIN.",
    businessContextMd:
      "Buat ringkasan omzet 7 hari **Klinik Gigi Senyum** (`B2:B8`) pada `E2:E5`: Total (`SUM`), Rata-rata (`AVERAGE`), Puncak (`MAX`), dan Terendah (`MIN`).",
    estimatedMinutes: 6,
    tags: ["SUM", "AVERAGE", "MAX", "MIN", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Klinik",
      sheets: [
        {
          name: "Klinik",
          rows: 10,
          cols: 6,
          cells: {
            A1: { raw: "Hari", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            D1: { raw: "Ringkasan", header: true, bold: true },
            E1: { raw: "Nilai", header: true, bold: true, align: "right" },
            A2: { raw: "Senin" },
            B2: { raw: 4800000, format: "currency_idr", align: "right" },
            A3: { raw: "Selasa" },
            B3: { raw: 5200000, format: "currency_idr", align: "right" },
            A4: { raw: "Rabu" },
            B4: { raw: 4100000, format: "currency_idr", align: "right" },
            A5: { raw: "Kamis" },
            B5: { raw: 5900000, format: "currency_idr", align: "right" },
            A6: { raw: "Jumat" },
            B6: { raw: 6300000, format: "currency_idr", align: "right" },
            A7: { raw: "Sabtu" },
            B7: { raw: 8400000, format: "currency_idr", align: "right" },
            A8: { raw: "Minggu" },
            B8: { raw: 7300000, format: "currency_idr", align: "right" },
            D2: { raw: "Total 7 Hari", bold: true },
            E2: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: "Rata-rata", bold: true },
            E3: { raw: null, format: "currency_idr", align: "right" },
            D4: { raw: "Tertinggi", bold: true },
            E4: { raw: null, format: "currency_idr", align: "right" },
            D5: { raw: "Terendah", bold: true },
            E5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Isi 4 metrik ringkasan klinik di E2:E5",
        targetRange: "E2:E5",
        instructionMd: "Gunakan `SUM`, `AVERAGE`, `MAX`, dan `MIN` atas `B2:B8`.",
        staticHints: [
          "Data mencakup 7 hari dari baris 2 hingga baris 8.",
          "E2=SUM, E3=AVERAGE, E4=MAX, E5=MIN.",
          "=SUM(❬range❭) | =AVERAGE(❬range❭) | =MAX(❬range❭) | =MIN(❬range❭)",
        ],
      },
    ],
    targetCells: ["E2", "E3", "E4", "E5"],
    expectedFormulasCanonical: {
      E2: "=SUM(B2:B8)",
      E3: "=AVERAGE(B2:B8)",
      E4: "=MAX(B2:B8)",
      E5: "=MIN(B2:B8)",
    },
    hiddenSeedPatches: [
      { seedName: "Promo Minggu naik ke 9jt", cellPatches: { B8: 9000000 }, checkCells: ["E2", "E4"] },
    ],
    astChecks: { requiredFunctions: ["SUM", "AVERAGE", "MAX", "MIN"] },
  },
  {
    parentMissionId: "t1-rekap-kas-kafe",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Gabungan 2 kolom (Omzet B & Biaya C) + 4 metrik Omzet + Laba Mingguan (=SUM(B2:B8)-SUM(C2:C8)).",
    titleId: "Laporan Laba Mingguan 2 Kolom (Omzet vs Biaya)",
    subtitleId: "Rangkum 4 metrik omzet plus hitung total laba bersih langsung dari selisih dua SUM.",
    businessContextMd:
      "**Kasus Kompleks!** Sheet memiliki 7 hari **Omzet (`B2:B8`)** dan **Biaya (`C2:C8`)**. Isi `F2:F5` (`SUM`, `AVERAGE`, `MAX`, `MIN` atas `B2:B8`), lalu hitung **Laba Bersih Mingguan** di `F6` dengan `=SUM(B2:B8)-SUM(C2:C8)`!",
    estimatedMinutes: 7,
    tags: ["Boss 1", "Omzet vs Biaya", "Kompleks"],
    initialWorkbook: {
      activeSheet: "LabaMingguan",
      sheets: [
        {
          name: "LabaMingguan",
          rows: 10,
          cols: 7,
          cells: {
            A1: { raw: "Hari", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Biaya", header: true, bold: true, align: "right" },
            E1: { raw: "Ringkasan", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            A2: { raw: "Senin" },
            B2: { raw: 3100000, format: "currency_idr", align: "right" },
            C2: { raw: 1900000, format: "currency_idr", align: "right" },
            A3: { raw: "Selasa" },
            B3: { raw: 2900000, format: "currency_idr", align: "right" },
            C3: { raw: 1750000, format: "currency_idr", align: "right" },
            A4: { raw: "Rabu" },
            B4: { raw: 3600000, format: "currency_idr", align: "right" },
            C4: { raw: 2050000, format: "currency_idr", align: "right" },
            A5: { raw: "Kamis" },
            B5: { raw: 4000000, format: "currency_idr", align: "right" },
            C5: { raw: 2200000, format: "currency_idr", align: "right" },
            A6: { raw: "Jumat" },
            B6: { raw: 5200000, format: "currency_idr", align: "right" },
            C6: { raw: 2600000, format: "currency_idr", align: "right" },
            A7: { raw: "Sabtu" },
            B7: { raw: 6800000, format: "currency_idr", align: "right" },
            C7: { raw: 3100000, format: "currency_idr", align: "right" },
            A8: { raw: "Minggu" },
            B8: { raw: 5900000, format: "currency_idr", align: "right" },
            C8: { raw: 2900000, format: "currency_idr", align: "right" },
            E2: { raw: "Total Omzet", bold: true },
            F2: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: "Rata-rata Omzet", bold: true },
            F3: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: "Omzet Puncak", bold: true },
            F4: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: "Omzet Terendah", bold: true },
            F5: { raw: null, format: "currency_idr", align: "right" },
            E6: { raw: "Laba Bersih 7 Hari", bold: true },
            F6: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung 4 metrik Omzet di F2:F5",
        targetRange: "F2:F5",
        instructionMd: "Gunakan `SUM`, `AVERAGE`, `MAX`, dan `MIN` atas `B2:B8`.",
        staticHints: [
          "Keempat metrik pertama merujuk pada kolom Omzet (B2:B8).",
          "Pastikan semua 7 baris hari masuk dalam rentang.",
          "=SUM(❬omzet❭) | =AVERAGE(❬omzet❭) | =MAX(❬omzet❭) | =MIN(❬omzet❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Laba Bersih 7 Hari di F6",
        targetRange: "F6",
        instructionMd: "Kurangi total Omzet dengan total Biaya di `F6`: `=SUM(B2:B8)-SUM(C2:C8)`.",
        staticHints: [
          "Total Laba = Total Omzet (kolom B) dikurangi Total Biaya (kolom C).",
          "Gabungkan dua fungsi SUM dalam satu ekspresi pengurangan.",
          "=SUM(❬omzet❭)-SUM(❬biaya❭)",
        ],
      },
    ],
    targetCells: ["F2", "F3", "F4", "F5", "F6"],
    expectedFormulasCanonical: {
      F2: "=SUM(B2:B8)",
      F3: "=AVERAGE(B2:B8)",
      F4: "=MAX(B2:B8)",
      F5: "=MIN(B2:B8)",
      F6: "=SUM(B2:B8)-SUM(C2:C8)",
    },
    hiddenSeedPatches: [
      { seedName: "Biaya Sabtu melonjak jadi 4jt", cellPatches: { C7: 4000000 }, checkCells: ["F6"] },
    ],
    astChecks: { requiredFunctions: ["SUM", "AVERAGE", "MAX", "MIN"] },
  },

  // 1.5 t1-mixed-ref-matriks-diskon
  {
    parentMissionId: "t1-mixed-ref-matriks-diskon",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Matriks grosir 4 baris × 3 kolom (12 sel) — satu rumus mixed reference mengisi seluruh tabel.",
    titleId: "Matriks Diskon Grosir 4×3 (12 Sel)",
    subtitleId: "Isi 12 sel harga promo dengan satu rumus campuran =$A2*(1-B$1).",
    businessContextMd:
      "Susun matriks harga grosir untuk 4 SKU (`A2:A5`) dan 3 tier diskon (`B1:D1`: 5%, 15%, 25%). Tulis **satu rumus** di `B2` (`=$A2*(1-B$1)`) lalu salin ke seluruh `B2:D5`.",
    estimatedMinutes: 6,
    tags: ["Mixed Reference", "Matriks 4×3", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "MatriksGrosir",
      sheets: [
        {
          name: "MatriksGrosir",
          rows: 7,
          cols: 5,
          cells: {
            A1: { raw: "Harga Normal", header: true, bold: true },
            B1: { raw: 0.05, header: true, format: "percent", bold: true, align: "right" },
            C1: { raw: 0.15, header: true, format: "percent", bold: true, align: "right" },
            D1: { raw: 0.25, header: true, format: "percent", bold: true, align: "right" },
            A2: { raw: 120000, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: 200000, format: "currency_idr", bold: true, align: "right" },
            A4: { raw: 360000, format: "currency_idr", bold: true, align: "right" },
            A5: { raw: 500000, format: "currency_idr", bold: true, align: "right" },
            B2: { raw: null, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            B3: { raw: null, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            B4: { raw: null, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            B5: { raw: null, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis mixed ref di B2 lalu isi seluruh B2:D5",
        targetRange: "B2:D5",
        instructionMd: "Di `B2` ketik `=$A2*(1-B$1)` lalu salin ke kanan (`D2`) dan ke bawah (`B5:D5`).",
        staticHints: [
          "Kunci huruf kolom A ($A2) agar tidak bergeser ke kanan.",
          "Kunci angka baris 1 (B$1) agar tidak bergeser ke bawah.",
          "=$❬kolom_harga❭*(1-❬baris_diskon❭)",
        ],
      },
    ],
    targetCells: ["B2", "C2", "D2", "B3", "C3", "D3", "B4", "C4", "D4", "B5", "C5", "D5"],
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
      B5: "=$A5*(1-B$1)",
      C5: "=$A5*(1-C$1)",
      D5: "=$A5*(1-D$1)",
    },
    hiddenSeedPatches: [
      { seedName: "Diskon kolom D jadi 30%", cellPatches: { D1: 0.3 }, checkCells: ["D2", "D5"] },
    ],
    astChecks: {
      requireAnchorInvarianceOnRange: "B2:D5",
      forbiddenNumericLiterals: [0.05, 0.15, 0.25],
    },
  },
  {
    parentMissionId: "t1-mixed-ref-matriks-diskon",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Triple Lock (Mixed $A2 + Mixed B$1 + Absolut PPN $G$1) mengisi matriks 4×4 (16 sel)!",
    titleId: "Matriks 4×4 Harga Diskon + PPN (Triple Lock)",
    subtitleId: "Gabungkan $A2, B$1, dan $G$1 dalam 1 rumus untuk mengisi 16 sel harga final.",
    businessContextMd:
      "**Kasus Kompleks!** Hitung harga final **sudah termasuk PPN (`11%` di `$G$1`)** untuk 4 produk (`A2:A5`) dan 4 tier diskon (`B1:E1`). Gunakan 1 rumus `=$A2*(1-B$1)*(1+$G$1)` di `B2` lalu salin ke seluruh `B2:E5`!",
    estimatedMinutes: 8,
    tags: ["Triple Lock", "Mixed + Absolut", "Matriks 4×4", "Kompleks"],
    initialWorkbook: {
      activeSheet: "MatriksPPN",
      sheets: [
        {
          name: "MatriksPPN",
          rows: 7,
          cols: 7,
          cells: {
            A1: { raw: "Harga Dasar", header: true, bold: true },
            B1: { raw: 0.05, header: true, format: "percent", bold: true, align: "right" },
            C1: { raw: 0.1, header: true, format: "percent", bold: true, align: "right" },
            D1: { raw: 0.15, header: true, format: "percent", bold: true, align: "right" },
            E1: { raw: 0.2, header: true, format: "percent", bold: true, align: "right" },
            F1: { raw: "PPN", header: true, bold: true },
            G1: { raw: 0.11, format: "percent", bold: true, align: "right" },
            A2: { raw: 100000, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: 200000, format: "currency_idr", bold: true, align: "right" },
            A4: { raw: 300000, format: "currency_idr", bold: true, align: "right" },
            A5: { raw: 500000, format: "currency_idr", bold: true, align: "right" },
            B2: { raw: null, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            E2: { raw: null, format: "currency_idr", align: "right" },
            B3: { raw: null, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: null, format: "currency_idr", align: "right" },
            B4: { raw: null, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: null, format: "currency_idr", align: "right" },
            B5: { raw: null, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Gabungkan $A2, B$1, dan $G$1 di B2 lalu autofill ke B2:E5",
        targetRange: "B2:E5",
        instructionMd: "Ketik `=$A2*(1-B$1)*(1+$G$1)` di `B2` lalu salin ke seluruh area 4×4 `B2:E5`.",
        staticHints: [
          "Ada tiga jenis kunci sekaligus: kolom-terkunci ($A2), baris-terkunci (B$1), dan absolut penuh ($G$1).",
          "Kalikan harga diskon dengan faktor (1+$G$1).",
          "=$❬harga❭*(1-❬diskon❭)*(1+$❬ppn❭)",
        ],
      },
    ],
    targetCells: [
      "B2", "C2", "D2", "E2",
      "B3", "C3", "D3", "E3",
      "B4", "C4", "D4", "E4",
      "B5", "C5", "D5", "E5",
    ],
    expectedFormulasCanonical: {
      B2: "=$A2*(1-B$1)*(1+$G$1)",
      C2: "=$A2*(1-C$1)*(1+$G$1)",
      D2: "=$A2*(1-D$1)*(1+$G$1)",
      E2: "=$A2*(1-E$1)*(1+$G$1)",
      B3: "=$A3*(1-B$1)*(1+$G$1)",
      C3: "=$A3*(1-C$1)*(1+$G$1)",
      D3: "=$A3*(1-D$1)*(1+$G$1)",
      E3: "=$A3*(1-E$1)*(1+$G$1)",
      B4: "=$A4*(1-B$1)*(1+$G$1)",
      C4: "=$A4*(1-C$1)*(1+$G$1)",
      D4: "=$A4*(1-D$1)*(1+$G$1)",
      E4: "=$A4*(1-E$1)*(1+$G$1)",
      B5: "=$A5*(1-B$1)*(1+$G$1)",
      C5: "=$A5*(1-C$1)*(1+$G$1)",
      D5: "=$A5*(1-D$1)*(1+$G$1)",
      E5: "=$A5*(1-E$1)*(1+$G$1)",
    },
    hiddenSeedPatches: [
      { seedName: "PPN berubah ke 12%", cellPatches: { G1: 0.12 }, checkCells: ["B2", "E5"] },
    ],
    astChecks: {
      requireAnchorInvarianceOnRange: "B2:E5",
      forbiddenNumericLiterals: [0.11, 1.11],
    },
  },

  // ===================== TIER 2 BRANCHES =====================
  // 2.1a t2-if-dasar-and-or
  {
    parentMissionId: "t2-if-dasar-and-or",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "5 kurir ekspedisi dengan 2 syarat desimal & bilangan bulat (Paket>=120 DAN Rating>=4.7).",
    titleId: "Kelayakan Bonus Kurir Ekspedisi (IF + AND)",
    subtitleId: "Berikan status \"Bonus\" hanya jika Paket >= 120 DAN Rating >= 4.7.",
    businessContextMd:
      "Kurir mendapat **\"Bonus\"** bila mengantar minimal **120 paket** (`B2>=120`) **DAN** memiliki **Rating >= 4.7** (`C2>=4.7`), selain itu **\"Standar\"**. Tulis rumus di `D2:D6`.",
    estimatedMinutes: 5,
    tags: ["IF", "AND", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Kurir",
      sheets: [
        {
          name: "Kurir",
          rows: 8,
          cols: 4,
          cells: {
            A1: { raw: "Kurir", header: true, bold: true },
            B1: { raw: "Paket", header: true, bold: true, align: "right" },
            C1: { raw: "Rating", header: true, bold: true, align: "right" },
            D1: { raw: "Status", header: true, bold: true, align: "center" },
            A2: { raw: "Agus" },
            B2: { raw: 135, align: "right" },
            C2: { raw: 4.8, align: "right" },
            D2: { raw: null, align: "center" },
            A3: { raw: "Beni" },
            B3: { raw: 150, align: "right" },
            C3: { raw: 4.5, align: "right" },
            D3: { raw: null, align: "center" },
            A4: { raw: "Cahyo" },
            B4: { raw: 118, align: "right" },
            C4: { raw: 4.9, align: "right" },
            D4: { raw: null, align: "center" },
            A5: { raw: "Doni" },
            B5: { raw: 120, align: "right" },
            C5: { raw: 4.7, align: "right" },
            D5: { raw: null, align: "center" },
            A6: { raw: "Eri" },
            B6: { raw: 142, align: "right" },
            C6: { raw: 4.9, align: "right" },
            D6: { raw: null, align: "center" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis IF(AND(...)) di D2:D6",
        targetRange: "D2:D6",
        instructionMd: "Di `D2` tulis `=IF(AND(B2>=120,C2>=4.7),\"Bonus\",\"Standar\")` lalu autofill ke `D6`.",
        staticHints: [
          "Kedua syarat harus terpenuhi sekaligus, maka pakai AND(...).",
          "Batas tepat 120 dan 4.7 tetap berhak Bonus (>=).",
          '=IF(AND(❬paket_ok❭, ❬rating_ok❭), "Bonus", "Standar")',
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6"],
    expectedFormulasCanonical: {
      D2: '=IF(AND(B2>=120,C2>=4.7),"Bonus","Standar")',
      D3: '=IF(AND(B3>=120,C3>=4.7),"Bonus","Standar")',
      D4: '=IF(AND(B4>=120,C4>=4.7),"Bonus","Standar")',
      D5: '=IF(AND(B5>=120,C5>=4.7),"Bonus","Standar")',
      D6: '=IF(AND(B6>=120,C6>=4.7),"Bonus","Standar")',
    },
    hiddenSeedPatches: [
      { seedName: "Rating Beni membaik jadi 4.8", cellPatches: { C3: 4.8 }, checkCells: ["D3"] },
    ],
    astChecks: { requiredFunctions: ["IF", "AND"], requireAnchorInvarianceOnRange: "D2:D6" },
  },
  {
    parentMissionId: "t2-if-dasar-and-or",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "3 syarat wajib sekaligus dalam AND (Tes >= 80, Praktik >= 75, Absen <= 1) pada 6 kandidat.",
    titleId: "Seleksi 3 Syarat Sekaligus (IF + 3-Kondisi AND)",
    subtitleId: "Verifikasi 3 kriteria kandidat (Tes, Praktik, Absen) sekaligus dalam satu AND.",
    businessContextMd:
      "**Kasus Kompleks!** Peserta lolos **\"Diterima\"** HANYA jika **Tes >= 80** (`B`), **Praktik >= 75** (`C`), **DAN Absen <= 1** (`D`). Selain itu **\"Tinjau\"**. Lengkapi `E2:E7`.",
    estimatedMinutes: 6,
    tags: ["IF", "AND 3-Syarat", "Kompleks"],
    initialWorkbook: {
      activeSheet: "SeleksiPro",
      sheets: [
        {
          name: "SeleksiPro",
          rows: 9,
          cols: 5,
          cells: {
            A1: { raw: "Kandidat", header: true, bold: true },
            B1: { raw: "Tes", header: true, bold: true, align: "right" },
            C1: { raw: "Praktik", header: true, bold: true, align: "right" },
            D1: { raw: "Absen", header: true, bold: true, align: "right" },
            E1: { raw: "Hasil", header: true, bold: true, align: "center" },
            A2: { raw: "Fajar" },
            B2: { raw: 85, align: "right" },
            C2: { raw: 80, align: "right" },
            D2: { raw: 0, align: "right" },
            E2: { raw: null, align: "center" },
            A3: { raw: "Gita" },
            B3: { raw: 88, align: "right" },
            C3: { raw: 72, align: "right" },
            D3: { raw: 0, align: "right" },
            E3: { raw: null, align: "center" },
            A4: { raw: "Hani" },
            B4: { raw: 80, align: "right" },
            C4: { raw: 75, align: "right" },
            D4: { raw: 1, align: "right" },
            E4: { raw: null, align: "center" },
            A5: { raw: "Indra" },
            B5: { raw: 92, align: "right" },
            C5: { raw: 90, align: "right" },
            D5: { raw: 2, align: "right" },
            E5: { raw: null, align: "center" },
            A6: { raw: "Joko" },
            B6: { raw: 79, align: "right" },
            C6: { raw: 85, align: "right" },
            D6: { raw: 0, align: "right" },
            E6: { raw: null, align: "center" },
            A7: { raw: "Kiki" },
            B7: { raw: 91, align: "right" },
            C7: { raw: 84, align: "right" },
            D7: { raw: 1, align: "right" },
            E7: { raw: null, align: "center" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Evaluasi 3 syarat dalam AND di E2:E7",
        targetRange: "E2:E7",
        instructionMd: "Di `E2` ketik `=IF(AND(B2>=80,C2>=75,D2<=1),\"Diterima\",\"Tinjau\")` lalu autofill ke `E7`.",
        staticHints: [
          "Fungsi AND menerima lebih dari 2 syarat sekaligus (pisahkan dengan argumen separator).",
          "Periksa B2>=80, C2>=75, dan D2<=1 sekaligus.",
          '=IF(AND(❬tes❭, ❬praktik❭, ❬absen❭), "Diterima", "Tinjau")',
        ],
      },
    ],
    targetCells: ["E2", "E3", "E4", "E5", "E6", "E7"],
    expectedFormulasCanonical: {
      E2: '=IF(AND(B2>=80,C2>=75,D2<=1),"Diterima","Tinjau")',
      E3: '=IF(AND(B3>=80,C3>=75,D3<=1),"Diterima","Tinjau")',
      E4: '=IF(AND(B4>=80,C4>=75,D4<=1),"Diterima","Tinjau")',
      E5: '=IF(AND(B5>=80,C5>=75,D5<=1),"Diterima","Tinjau")',
      E6: '=IF(AND(B6>=80,C6>=75,D6<=1),"Diterima","Tinjau")',
      E7: '=IF(AND(B7>=80,C7>=75,D7<=1),"Diterima","Tinjau")',
    },
    hiddenSeedPatches: [
      { seedName: "Praktik Gita naik menjadi 78", cellPatches: { C3: 78 }, checkCells: ["E3"] },
    ],
    astChecks: { requiredFunctions: ["IF", "AND"], requireAnchorInvarianceOnRange: "E2:E7" },
  },

  // 2.5 t2-tanggal-jatuh-tempo-eomonth
  {
    parentMissionId: "t2-tanggal-jatuh-tempo-eomonth",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "4 kontrak sewa ruko lintas bulan & tahun (tenor 1, 3, 6, 12 bulan).",
    titleId: "Jadwal Berakhir Kontrak Sewa Kios (EOMONTH)",
    subtitleId: "Tentukan akhir bulan kontrak sewa untuk 4 tenor (1, 3, 6, dan 12 bulan).",
    businessContextMd:
      "Hitung tanggal berakhir kontrak sewa kios pada `C2:C5` yang selalu jatuh pada **akhir bulan ke-N** (`B2:B5` bulan dari tanggal mulai `A2:A5`) memakai `EOMONTH`.",
    estimatedMinutes: 5,
    tags: ["EOMONTH", "Kalender", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "SewaKios",
      sheets: [
        {
          name: "SewaKios",
          rows: 7,
          cols: 4,
          cells: {
            A1: { raw: "Mulai Sewa", header: true, bold: true },
            B1: { raw: "Durasi (Bln)", header: true, bold: true, align: "right" },
            C1: { raw: "Berakhir", header: true, bold: true },
            A2: { raw: "=DATE(2026,3,10)", format: "date" },
            B2: { raw: 1, align: "right" },
            C2: { raw: null, format: "date", bold: true },
            A3: { raw: "=DATE(2026,5,25)", format: "date" },
            B3: { raw: 3, align: "right" },
            C3: { raw: null, format: "date", bold: true },
            A4: { raw: "=DATE(2026,8,1)", format: "date" },
            B4: { raw: 6, align: "right" },
            C4: { raw: null, format: "date", bold: true },
            A5: { raw: "=DATE(2026,11,14)", format: "date" },
            B5: { raw: 12, align: "right" },
            C5: { raw: null, format: "date", bold: true },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis EOMONTH di C2:C5",
        targetRange: "C2:C5",
        instructionMd: "Di `C2` ketik `=EOMONTH(A2,B2)` lalu autofill hingga `C5`.",
        staticHints: [
          "EOMONTH otomatis menangani peralihan tahun & jumlah hari 28/30/31.",
          "Masukkan tanggal mulai di argumen 1 dan durasi bulan di argumen 2.",
          "=EOMONTH(❬tgl_mulai❭, ❬durasi_bln❭)",
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5"],
    expectedFormulasCanonical: {
      C2: "=EOMONTH(A2,B2)",
      C3: "=EOMONTH(A3,B3)",
      C4: "=EOMONTH(A4,B4)",
      C5: "=EOMONTH(A5,B5)",
    },
    hiddenSeedPatches: [
      { seedName: "Kontrak 1 diperpanjang 6 bulan", cellPatches: { B2: 6 }, checkCells: ["C2"] },
    ],
    astChecks: { requiredFunctions: ["EOMONTH"], requireAnchorInvarianceOnRange: "C2:C5" },
  },
  {
    parentMissionId: "t2-tanggal-jatuh-tempo-eomonth",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Tahun kabisat 2028 (29 Feb!) + kolom Pengingat Tagihan H-5 (=C2-5) dari tanggal jatuh tempo.",
    titleId: "Jatuh Tempo Kabisat 2028 + Pengingat H-5",
    subtitleId: "Hitung akhir bulan termasuk 29 Feb 2028, lalu buat tanggal pengingat otomatis H-5.",
    businessContextMd:
      "**Kasus Kompleks!** Hitung **Jatuh Tempo** di `C2:C5` dengan `EOMONTH(A2,B2)` (termasuk tahun kabisat **2028** yang punya 29 Februari!), lalu hitung **Tanggal Pengingat H-5** di `D2:D5` dengan mengurangi 5 hari serial (`=C2-5`).",
    estimatedMinutes: 6,
    tags: ["EOMONTH", "Kabisat 2028", "Aritmatika Tanggal", "Kompleks"],
    initialWorkbook: {
      activeSheet: "Kabisat",
      sheets: [
        {
          name: "Kabisat",
          rows: 7,
          cols: 5,
          cells: {
            A1: { raw: "Tgl Faktur", header: true, bold: true },
            B1: { raw: "Tenor (Bln)", header: true, bold: true, align: "right" },
            C1: { raw: "Jatuh Tempo", header: true, bold: true },
            D1: { raw: "Pengingat H-5", header: true, bold: true },
            A2: { raw: "=DATE(2028,1,12)", format: "date" },
            B2: { raw: 1, align: "right" },
            C2: { raw: null, format: "date", bold: true },
            D2: { raw: null, format: "date" },
            A3: { raw: "=DATE(2028,2,5)", format: "date" },
            B3: { raw: 0, align: "right" },
            C3: { raw: null, format: "date", bold: true },
            D3: { raw: null, format: "date" },
            A4: { raw: "=DATE(2027,11,20)", format: "date" },
            B4: { raw: 3, align: "right" },
            C4: { raw: null, format: "date", bold: true },
            D4: { raw: null, format: "date" },
            A5: { raw: "=DATE(2028,1,31)", format: "date" },
            B5: { raw: 2, align: "right" },
            C5: { raw: null, format: "date", bold: true },
            D5: { raw: null, format: "date" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Jatuh Tempo EOMONTH di C2:C5",
        targetRange: "C2:C5",
        instructionMd: "Di `C2` tulis `=EOMONTH(A2,B2)` lalu autofill ke `C5`.",
        staticHints: [
          "Tahun 2028 adalah tahun kabisat — EOMONTH otomatis memberi 29 Feb 2028!",
          "Pakai EOMONTH dengan argumen tanggal dan bulan tenor.",
          "=EOMONTH(❬tgl❭, ❬tenor❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Pengingat H-5 di D2:D5",
        targetRange: "D2:D5",
        instructionMd: "Karena tanggal Excel adalah angka serial harian, di `D2` tulis `=C2-5` lalu autofill ke `D5`.",
        staticHints: [
          "1 hari di Excel bernilai tepat angka 1 pada serial tanggal.",
          "Kurangi sel jatuh tempo kolom C dengan 5.",
          "=❬jatuh_tempo❭-5",
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "D2", "D3", "D4", "D5"],
    expectedFormulasCanonical: {
      C2: "=EOMONTH(A2,B2)",
      C3: "=EOMONTH(A3,B3)",
      C4: "=EOMONTH(A4,B4)",
      C5: "=EOMONTH(A5,B5)",
      D2: "=C2-5",
      D3: "=C3-5",
      D4: "=C4-5",
      D5: "=C5-5",
    },
    hiddenSeedPatches: [
      { seedName: "Tenor baris 5 ditambah jadi 3 bulan", cellPatches: { B5: 3 }, checkCells: ["C5", "D5"] },
    ],
    astChecks: { requiredFunctions: ["EOMONTH"], requireAnchorInvarianceOnRange: "C2:C5" },
  },

  // 2.1 t2-grade-kelulusan-ifs
  {
    parentMissionId: "t2-grade-kelulusan-ifs",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Klasifikasi skor kepuasan NPS 5 cabang dengan batas 85 / 70 / 55.",
    titleId: "Klasifikasi Skor NPS Cabang (IFS 4 Level)",
    subtitleId: "Kelompokkan 5 cabang ke Unggul, Baik, Cukup, atau Perlu Aksi memakai IFS.",
    businessContextMd:
      "Kategorikan skor NPS 5 cabang pada `C2:C6`: `>=85` → `\"Unggul\"`, `>=70` → `\"Baik\"`, `>=55` → `\"Cukup\"`, selain itu (`TRUE`) → `\"Perlu Aksi\"`.",
    estimatedMinutes: 6,
    tags: ["IFS", "NPS", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "NPS",
      sheets: [
        {
          name: "NPS",
          rows: 8,
          cols: 4,
          cells: {
            A1: { raw: "Cabang", header: true, bold: true },
            B1: { raw: "Skor NPS", header: true, bold: true, align: "right" },
            C1: { raw: "Kategori", header: true, bold: true, align: "center" },
            A2: { raw: "Jakarta" },
            B2: { raw: 89, align: "right" },
            C2: { raw: null, align: "center" },
            A3: { raw: "Bandung" },
            B3: { raw: 74, align: "right" },
            C3: { raw: null, align: "center" },
            A4: { raw: "Surabaya" },
            B4: { raw: 58, align: "right" },
            C4: { raw: null, align: "center" },
            A5: { raw: "Medan" },
            B5: { raw: 46, align: "right" },
            C5: { raw: null, align: "center" },
            A6: { raw: "Bali" },
            B6: { raw: 85, align: "right" },
            C6: { raw: null, align: "center" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis IFS 4 kategori NPS di C2:C6",
        targetRange: "C2:C6",
        instructionMd: "Susun syarat dari `>=85`, `>=70`, `>=55`, dan cabang default `TRUE` → `\"Perlu Aksi\"`.",
        staticHints: [
          "Urutkan batas nilai dari paling tinggi ke paling rendah.",
          "Cabang terakhir di IFS memakai TRUE sebagai fallback.",
          '=IFS(❬skor❭>=85, "Unggul", ❬skor❭>=70, "Baik", ❬skor❭>=55, "Cukup", TRUE, "Perlu Aksi")',
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "C6"],
    expectedFormulasCanonical: {
      C2: '=IFS(B2>=85,"Unggul",B2>=70,"Baik",B2>=55,"Cukup",TRUE,"Perlu Aksi")',
      C3: '=IFS(B3>=85,"Unggul",B3>=70,"Baik",B3>=55,"Cukup",TRUE,"Perlu Aksi")',
      C4: '=IFS(B4>=85,"Unggul",B4>=70,"Baik",B4>=55,"Cukup",TRUE,"Perlu Aksi")',
      C5: '=IFS(B5>=85,"Unggul",B5>=70,"Baik",B5>=55,"Cukup",TRUE,"Perlu Aksi")',
      C6: '=IFS(B6>=85,"Unggul",B6>=70,"Baik",B6>=55,"Cukup",TRUE,"Perlu Aksi")',
    },
    hiddenSeedPatches: [
      { seedName: "Skor Medan melompat ke 70", cellPatches: { B5: 70 }, checkCells: ["C5"] },
    ],
    astChecks: { requiredFunctions: ["IFS"], requireAnchorInvarianceOnRange: "C2:C6", maxNestedIfDepth: 2 },
  },
  {
    parentMissionId: "t2-grade-kelulusan-ifs",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "5 tingkatan grade (A+, A, B, C, Remedial) pada 6 karyawan — uji ketelitian urutan ambang batas.",
    titleId: "Penilaian 5 Grade Kompetensi (A+ hingga Remedial)",
    subtitleId: "Kelola 5 tingkatan nilai secara datar dan rapi memakai IFS tanpa nested IF.",
    businessContextMd:
      "**Kasus Kompleks!** Tentukan 5 grade pada `C2:C7`: `>=95` → `\"A+\"`, `>=85` → `\"A\"`, `>=75` → `\"B\"`, `>=65` → `\"C\"`, selain itu (`TRUE`) → `\"Remedial\"`.",
    estimatedMinutes: 7,
    tags: ["IFS 5-Level", "Clean Formula", "Kompleks"],
    initialWorkbook: {
      activeSheet: "Grade5",
      sheets: [
        {
          name: "Grade5",
          rows: 9,
          cols: 4,
          cells: {
            A1: { raw: "Peserta", header: true, bold: true },
            B1: { raw: "Nilai Akhir", header: true, bold: true, align: "right" },
            C1: { raw: "Grade", header: true, bold: true, align: "center" },
            A2: { raw: "Aulia" },
            B2: { raw: 97, align: "right" },
            C2: { raw: null, align: "center" },
            A3: { raw: "Bagus" },
            B3: { raw: 88, align: "right" },
            C3: { raw: null, align: "center" },
            A4: { raw: "Clara" },
            B4: { raw: 76, align: "right" },
            C4: { raw: null, align: "center" },
            A5: { raw: "Dodi" },
            B5: { raw: 68, align: "right" },
            C5: { raw: null, align: "center" },
            A6: { raw: "Eka" },
            B6: { raw: 59, align: "right" },
            C6: { raw: null, align: "center" },
            A7: { raw: "Farah" },
            B7: { raw: 95, align: "right" },
            C7: { raw: null, align: "center" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis IFS 5 tingkatan di C2:C7",
        targetRange: "C2:C7",
        instructionMd: "Gunakan `IFS` berurutan dari `>=95`, `>=85`, `>=75`, `>=65`, hingga `TRUE` → `\"Remedial\"`.",
        staticHints: [
          "Pastikan A+ (>=95) diperiksa sebelum A (>=85).",
          "Ada 5 pasangan (kondisi, hasil) di dalam IFS.",
          '=IFS(❬n❭>=95, "A+", ❬n❭>=85, "A", ❬n❭>=75, "B", ❬n❭>=65, "C", TRUE, "Remedial")',
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "C6", "C7"],
    expectedFormulasCanonical: {
      C2: '=IFS(B2>=95,"A+",B2>=85,"A",B2>=75,"B",B2>=65,"C",TRUE,"Remedial")',
      C3: '=IFS(B3>=95,"A+",B3>=85,"A",B3>=75,"B",B3>=65,"C",TRUE,"Remedial")',
      C4: '=IFS(B4>=95,"A+",B4>=85,"A",B4>=75,"B",B4>=65,"C",TRUE,"Remedial")',
      C5: '=IFS(B5>=95,"A+",B5>=85,"A",B5>=75,"B",B5>=65,"C",TRUE,"Remedial")',
      C6: '=IFS(B6>=95,"A+",B6>=85,"A",B6>=75,"B",B6>=65,"C",TRUE,"Remedial")',
      C7: '=IFS(B7>=95,"A+",B7>=85,"A",B7>=75,"B",B7>=65,"C",TRUE,"Remedial")',
    },
    hiddenSeedPatches: [
      { seedName: "Eka naik ke tepat 65 (C)", cellPatches: { B6: 65 }, checkCells: ["C6"] },
    ],
    astChecks: { requiredFunctions: ["IFS"], requireAnchorInvarianceOnRange: "C2:C7", maxNestedIfDepth: 2 },
  },

  // 2.2 t2-sumifs-cabang
  {
    parentMissionId: "t2-sumifs-cabang",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "8 transaksi retail fashion lintas 2 kota × 2 kategori dengan 4 baris ringkasan SUMIFS.",
    titleId: "Rekap Omzet Retail Fashion (8 Transaksi)",
    subtitleId: "Gunakan SUMIFS terkunci F4 untuk meringkas 8 transaksi ke 4 kombinasi Kota × Kategori.",
    businessContextMd:
      "Rekap 8 baris penjualan fashion di `A2:C9` ke 4 baris ringkasan `G2:G5` berdasarkan filter Kota (`E`) dan Kategori (`F`) memakai `SUMIFS`.",
    estimatedMinutes: 7,
    tags: ["SUMIFS", "F4", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Fashion",
      sheets: [
        {
          name: "Fashion",
          rows: 11,
          cols: 7,
          cells: {
            A1: { raw: "Kota", header: true, bold: true },
            B1: { raw: "Kategori", header: true, bold: true },
            C1: { raw: "Omzet", header: true, bold: true, align: "right" },
            E1: { raw: "Filter Kota", header: true, bold: true },
            F1: { raw: "Filter Kategori", header: true, bold: true },
            G1: { raw: "Total Omzet", header: true, bold: true, align: "right" },
            A2: { raw: "Surabaya" },
            B2: { raw: "Jaket" },
            C2: { raw: 2400000, format: "currency_idr", align: "right" },
            A3: { raw: "Surabaya" },
            B3: { raw: "Sepatu" },
            C3: { raw: 3100000, format: "currency_idr", align: "right" },
            A4: { raw: "Surabaya" },
            B4: { raw: "Jaket" },
            C4: { raw: 1850000, format: "currency_idr", align: "right" },
            A5: { raw: "Jogja" },
            B5: { raw: "Jaket" },
            C5: { raw: 1500000, format: "currency_idr", align: "right" },
            A6: { raw: "Jogja" },
            B6: { raw: "Sepatu" },
            C6: { raw: 2200000, format: "currency_idr", align: "right" },
            A7: { raw: "Jogja" },
            B7: { raw: "Sepatu" },
            C7: { raw: 1950000, format: "currency_idr", align: "right" },
            A8: { raw: "Surabaya" },
            B8: { raw: "Sepatu" },
            C8: { raw: 2700000, format: "currency_idr", align: "right" },
            A9: { raw: "Jogja" },
            B9: { raw: "Jaket" },
            C9: { raw: 1300000, format: "currency_idr", align: "right" },
            E2: { raw: "Surabaya" },
            F2: { raw: "Jaket" },
            G2: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: "Surabaya" },
            F3: { raw: "Sepatu" },
            G3: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: "Jogja" },
            F4: { raw: "Jaket" },
            G4: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: "Jogja" },
            F5: { raw: "Sepatu" },
            G5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis SUMIFS terkunci di G2:G5",
        targetRange: "G2:G5",
        instructionMd: "Gunakan `=SUMIFS($C$2:$C$9,$A$2:$A$9,E2,$B$2:$B$9,F2)` di `G2` lalu autofill hingga `G5`.",
        staticHints: [
          "Rentang data kini baris 2 sampai baris 9 ($C$2:$C$9, $A$2:$A$9, $B$2:$B$9).",
          "Jangan kunci E2 dan F2 agar filter ikut turun saat autofill.",
          "=SUMIFS($❬omzet❭, $❬kota❭, ❬f_kota❭, $❬kat❭, ❬f_kat❭)",
        ],
      },
    ],
    targetCells: ["G2", "G3", "G4", "G5"],
    expectedFormulasCanonical: {
      G2: "=SUMIFS($C$2:$C$9,$A$2:$A$9,E2,$B$2:$B$9,F2)",
      G3: "=SUMIFS($C$2:$C$9,$A$2:$A$9,E3,$B$2:$B$9,F3)",
      G4: "=SUMIFS($C$2:$C$9,$A$2:$A$9,E4,$B$2:$B$9,F4)",
      G5: "=SUMIFS($C$2:$C$9,$A$2:$A$9,E5,$B$2:$B$9,F5)",
    },
    hiddenSeedPatches: [
      { seedName: "Transaksi Jogja Jaket bertambah", cellPatches: { C5: 2500000 }, checkCells: ["G4"] },
    ],
    astChecks: { requiredFunctions: ["SUMIFS"], requireAnchorInvarianceOnRange: "G2:G5" },
  },
  {
    parentMissionId: "t2-sumifs-cabang",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "SUMIFS 3 kriteria sekaligus (Cabang + Kategori + Metode Bayar) PLUS COUNTIFS di kolom J!",
    titleId: "SUMIFS 3 Kriteria & COUNTIFS Transaksi",
    subtitleId: "Ringkas omzet & frekuensi transaksi sekaligus dengan 3 dimensi filter.",
    businessContextMd:
      "**Kasus Kompleks!** Data transaksi `A2:D9` punya 3 atribut (Cabang, Kategori, Bayar). Hitung **Total Omzet** di `I2:I4` memakai **SUMIFS 3 kriteria**, lalu hitung **Jumlah Transaksi** di `J2:J4` memakai **COUNTIFS 3 kriteria**!",
    estimatedMinutes: 8,
    tags: ["SUMIFS 3-Kriteria", "COUNTIFS", "Kompleks"],
    initialWorkbook: {
      activeSheet: "MultiKriteria",
      sheets: [
        {
          name: "MultiKriteria",
          rows: 11,
          cols: 10,
          cells: {
            A1: { raw: "Cabang", header: true, bold: true },
            B1: { raw: "Kategori", header: true, bold: true },
            C1: { raw: "Bayar", header: true, bold: true },
            D1: { raw: "Omzet", header: true, bold: true, align: "right" },
            F1: { raw: "Cabang", header: true, bold: true },
            G1: { raw: "Kategori", header: true, bold: true },
            H1: { raw: "Bayar", header: true, bold: true },
            I1: { raw: "Total Omzet", header: true, bold: true, align: "right" },
            J1: { raw: "Jml Trx", header: true, bold: true, align: "right" },
            A2: { raw: "Jakarta" },
            B2: { raw: "Kopi" },
            C2: { raw: "QRIS" },
            D2: { raw: 1500000, format: "currency_idr", align: "right" },
            A3: { raw: "Jakarta" },
            B3: { raw: "Kopi" },
            C3: { raw: "Tunai" },
            D3: { raw: 800000, format: "currency_idr", align: "right" },
            A4: { raw: "Jakarta" },
            B4: { raw: "Kopi" },
            C4: { raw: "QRIS" },
            D4: { raw: 2100000, format: "currency_idr", align: "right" },
            A5: { raw: "Jakarta" },
            B5: { raw: "Teh" },
            C5: { raw: "QRIS" },
            D5: { raw: 950000, format: "currency_idr", align: "right" },
            A6: { raw: "Bandung" },
            B6: { raw: "Kopi" },
            C6: { raw: "QRIS" },
            D6: { raw: 1200000, format: "currency_idr", align: "right" },
            A7: { raw: "Bandung" },
            B7: { raw: "Kopi" },
            C7: { raw: "QRIS" },
            D7: { raw: 1400000, format: "currency_idr", align: "right" },
            A8: { raw: "Bandung" },
            B8: { raw: "Teh" },
            C8: { raw: "Tunai" },
            D8: { raw: 600000, format: "currency_idr", align: "right" },
            A9: { raw: "Jakarta" },
            B9: { raw: "Kopi" },
            C9: { raw: "QRIS" },
            D9: { raw: 1100000, format: "currency_idr", align: "right" },
            F2: { raw: "Jakarta" },
            G2: { raw: "Kopi" },
            H2: { raw: "QRIS" },
            I2: { raw: null, format: "currency_idr", align: "right" },
            J2: { raw: null, align: "right" },
            F3: { raw: "Bandung" },
            G3: { raw: "Kopi" },
            H3: { raw: "QRIS" },
            I3: { raw: null, format: "currency_idr", align: "right" },
            J3: { raw: null, align: "right" },
            F4: { raw: "Jakarta" },
            G4: { raw: "Kopi" },
            H4: { raw: "Tunai" },
            I4: { raw: null, format: "currency_idr", align: "right" },
            J4: { raw: null, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung SUMIFS 3 kriteria di I2:I4",
        targetRange: "I2:I4",
        instructionMd: "Di `I2` tulis `=SUMIFS($D$2:$D$9,$A$2:$A$9,F2,$B$2:$B$9,G2,$C$2:$C$9,H2)` lalu autofill ke `I4`.",
        staticHints: [
          "Tambahkan pasangan kriteria ke-3 ($C$2:$C$9, H2) untuk Metode Bayar.",
          "Kunci semua rentang sumber ($D, $A, $B, $C) dengan F4.",
          "=SUMIFS($❬omzet❭, $❬cab❭, ❬f_cab❭, $❬kat❭, ❬f_kat❭, $❬bayar❭, ❬f_bayar❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung jumlah transaksi COUNTIFS di J2:J4",
        targetRange: "J2:J4",
        instructionMd: "Di `J2` tulis `=COUNTIFS($A$2:$A$9,F2,$B$2:$B$9,G2,$C$2:$C$9,H2)` lalu autofill ke `J4`.",
        staticHints: [
          "COUNTIFS tidak punya argumen sum_range — langsung pasangan (range, kriteria).",
          "Gunakan 3 pasangan kriteria yang sama persis dengan SUMIFS.",
          "=COUNTIFS($❬cab❭, ❬f_cab❭, $❬kat❭, ❬f_kat❭, $❬bayar❭, ❬f_bayar❭)",
        ],
      },
    ],
    targetCells: ["I2", "I3", "I4", "J2", "J3", "J4"],
    expectedFormulasCanonical: {
      I2: "=SUMIFS($D$2:$D$9,$A$2:$A$9,F2,$B$2:$B$9,G2,$C$2:$C$9,H2)",
      I3: "=SUMIFS($D$2:$D$9,$A$2:$A$9,F3,$B$2:$B$9,G3,$C$2:$C$9,H3)",
      I4: "=SUMIFS($D$2:$D$9,$A$2:$A$9,F4,$B$2:$B$9,G4,$C$2:$C$9,H4)",
      J2: "=COUNTIFS($A$2:$A$9,F2,$B$2:$B$9,G2,$C$2:$C$9,H2)",
      J3: "=COUNTIFS($A$2:$A$9,F3,$B$2:$B$9,G3,$C$2:$C$9,H3)",
      J4: "=COUNTIFS($A$2:$A$9,F4,$B$2:$B$9,G4,$C$2:$C$9,H4)",
    },
    hiddenSeedPatches: [
      { seedName: "Baris 3 diubah ke QRIS", cellPatches: { C3: "QRIS" }, checkCells: ["I2", "J2", "J4"] },
    ],
    astChecks: {
      requiredFunctions: ["SUMIFS", "COUNTIFS"],
      requireAnchorInvarianceOnRange: "I2:I4",
    },
  },

  // 2.3 t2-pembersihan-teks-pelanggan
  {
    parentMissionId: "t2-pembersihan-teks-pelanggan",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "6 nama vendor logistik dengan kombinasi huruf kapital acak dan spasi berlebih.",
    titleId: "Sanitasi 6 Nama Vendor Logistik",
    subtitleId: "Rapikan 6 nama perusahaan dengan PROPER(TRIM(...)) di B2:B7.",
    businessContextMd:
      "Data master 6 vendor logistik di `A2:A7` penuh spasi ganda dan huruf tak konsisten. Bersihkan seluruhnya ke Title Case rapi di `B2:B7`.",
    estimatedMinutes: 5,
    tags: ["TRIM", "PROPER", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Vendor",
      sheets: [
        {
          name: "Vendor",
          rows: 9,
          cols: 4,
          cells: {
            A1: { raw: "Vendor Mentah", header: true, bold: true },
            B1: { raw: "Vendor Bersih", header: true, bold: true },
            A2: { raw: "  sInAr   lOgIsTiK  " },
            B2: { raw: null },
            A3: { raw: "kArGo   nUsAnTaRa " },
            B3: { raw: null },
            A4: { raw: "  kilat    ekspres  " },
            B4: { raw: null },
            A5: { raw: "MITRA   antar   jaya" },
            B5: { raw: null },
            A6: { raw: "  prima   kirim " },
            B6: { raw: null },
            A7: { raw: "bintang   SELATAN   " },
            B7: { raw: null },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Gabungkan PROPER dan TRIM di B2:B7",
        targetRange: "B2:B7",
        instructionMd: "Di `B2` ketik `=PROPER(TRIM(A2))` lalu autofill sampai `B7`.",
        staticHints: [
          "TRIM membuang spasi di awal, akhir, dan spasi ganda di tengah.",
          "PROPER mengubah huruf awal tiap kata menjadi kapital.",
          "=PROPER(TRIM(❬sel_vendor❭))",
        ],
      },
    ],
    targetCells: ["B2", "B3", "B4", "B5", "B6", "B7"],
    expectedFormulasCanonical: {
      B2: "=PROPER(TRIM(A2))",
      B3: "=PROPER(TRIM(A3))",
      B4: "=PROPER(TRIM(A4))",
      B5: "=PROPER(TRIM(A5))",
      B6: "=PROPER(TRIM(A6))",
      B7: "=PROPER(TRIM(A7))",
    },
    hiddenSeedPatches: [
      { seedName: "Vendor baru berantakan", cellPatches: { A2: "  BARCELL   express  " }, checkCells: ["B2"] },
    ],
    astChecks: { requiredFunctions: ["TRIM", "PROPER"], requireAnchorInvarianceOnRange: "B2:B7" },
  },
  {
    parentMissionId: "t2-pembersihan-teks-pelanggan",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Sanitasi nama (PROPER+TRIM) sekaligus audit berapa spasi sampah yang berhasil dibuang (=LEN(A2)-LEN(B2))!",
    titleId: "Sanitasi Teks + Audit Jumlah Spasi Terbuang (LEN)",
    subtitleId: "Bersihkan teks lalu ukur persis berapa karakter spasi sampah yang berhasil dieliminasi.",
    businessContextMd:
      "**Kasus Kompleks!** Di `B2:B6`, bersihkan nama pelanggan memakai `=PROPER(TRIM(A2))`. Lalu di `C2:C6`, hitung **Jumlah Spasi Sampah Terbuang** menggunakan `=LEN(A2)-LEN(B2)` agar tim Data Quality tahu tingkat kekotoran sumber data!",
    estimatedMinutes: 6,
    tags: ["TRIM", "PROPER", "LEN", "Audit Data", "Kompleks"],
    initialWorkbook: {
      activeSheet: "AuditTeks",
      sheets: [
        {
          name: "AuditTeks",
          rows: 8,
          cols: 4,
          cells: {
            A1: { raw: "Nama Mentah", header: true, bold: true },
            B1: { raw: "Nama Bersih", header: true, bold: true },
            C1: { raw: "Spasi Dibuang", header: true, bold: true, align: "right" },
            A2: { raw: "   dIaN   pErMaTa  " },
            B2: { raw: null },
            C2: { raw: null, align: "right" },
            A3: { raw: "  rEzA    hAkIm " },
            B3: { raw: null },
            C3: { raw: null, align: "right" },
            A4: { raw: "nOvI   sArI   " },
            B4: { raw: null },
            C4: { raw: null, align: "right" },
            A5: { raw: "   aGuS     sEtIaWaN" },
            B5: { raw: null },
            C5: { raw: null, align: "right" },
            A6: { raw: "  mAyA   lEsTaRi  " },
            B6: { raw: null },
            C6: { raw: null, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Rapikan nama di B2:B6 memakai PROPER(TRIM(...))",
        targetRange: "B2:B6",
        instructionMd: "Di `B2` ketik `=PROPER(TRIM(A2))` lalu autofill sampai `B6`.",
        staticHints: [
          "Gunakan PROPER dan TRIM secara bersarang.",
          "Autofill sampai B6.",
          "=PROPER(TRIM(❬nama_mentah❭))",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung selisih panjang karakter dengan LEN di C2:C6",
        targetRange: "C2:C6",
        instructionMd: "Di `C2` ketik `=LEN(A2)-LEN(B2)` lalu autofill ke `C6`.",
        staticHints: [
          "LEN(A2) menghitung jumlah karakter asli termasuk spasi ekstra.",
          "Kurangi panjang teks mentah dengan panjang teks bersih di B2.",
          "=LEN(❬mentah❭)-LEN(❬bersih❭)",
        ],
      },
    ],
    targetCells: ["B2", "B3", "B4", "B5", "B6", "C2", "C3", "C4", "C5", "C6"],
    expectedFormulasCanonical: {
      B2: "=PROPER(TRIM(A2))",
      B3: "=PROPER(TRIM(A3))",
      B4: "=PROPER(TRIM(A4))",
      B5: "=PROPER(TRIM(A5))",
      B6: "=PROPER(TRIM(A6))",
      C2: "=LEN(A2)-LEN(B2)",
      C3: "=LEN(A3)-LEN(B3)",
      C4: "=LEN(A4)-LEN(B4)",
      C5: "=LEN(A5)-LEN(B5)",
      C6: "=LEN(A6)-LEN(B6)",
    },
    hiddenSeedPatches: [
      { seedName: "Tambahan spasi di A2", cellPatches: { A2: "     dIaN    pErMaTa   " }, checkCells: ["B2", "C2"] },
    ],
    astChecks: {
      requiredFunctions: ["TRIM", "PROPER", "LEN"],
      requireAnchorInvarianceOnRange: "B2:B6",
    },
  },

  // Boss 2 t2-xlookup-master-produk
  {
    parentMissionId: "t2-xlookup-master-produk",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "5 pengiriman mencari ongkir/kg lintas sheet TarifKota dengan fallback \"Cek Rute\".",
    titleId: "XLOOKUP Tarif Kirim Lintas Sheet TarifKota",
    subtitleId: "Cocokkan kode kota tujuan ke sheet TarifKota lengkap dengan fallback rute baru.",
    businessContextMd:
      "Cocokkan kode kota di sheet `Kirim` (`A2:A6`) terhadap `TarifKota!$A$2:$A$5` untuk mengambil tarif/kg (`TarifKota!$B$2:$B$5`) ke `C2:C6`. Jika kota belum terdaftar, tampilkan `\"Cek Rute\"`.",
    estimatedMinutes: 7,
    tags: ["XLOOKUP", "Multi-Sheet", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Kirim",
      sheets: [
        {
          name: "Kirim",
          rows: 8,
          cols: 4,
          cells: {
            A1: { raw: "Kode Kota", header: true, bold: true },
            B1: { raw: "Berat (kg)", header: true, bold: true, align: "right" },
            C1: { raw: "Tarif / kg", header: true, bold: true, align: "right" },
            A2: { raw: "SBY" },
            B2: { raw: 5, align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "BDG" },
            B3: { raw: 3, align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "PAP" },
            B4: { raw: 2, align: "right" },
            C4: { raw: null, align: "right" },
            A5: { raw: "JKT" },
            B5: { raw: 8, align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "MDN" },
            B6: { raw: 4, align: "right" },
            C6: { raw: null, format: "currency_idr", align: "right" },
          },
        },
        {
          name: "TarifKota",
          rows: 6,
          cols: 3,
          cells: {
            A1: { raw: "Kode", header: true, bold: true },
            B1: { raw: "Tarif/kg", header: true, bold: true, align: "right" },
            A2: { raw: "JKT" },
            B2: { raw: 12000, format: "currency_idr", align: "right" },
            A3: { raw: "BDG" },
            B3: { raw: 15000, format: "currency_idr", align: "right" },
            A4: { raw: "SBY" },
            B4: { raw: 22000, format: "currency_idr", align: "right" },
            A5: { raw: "MDN" },
            B5: { raw: 34000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Ambil tarif lintas sheet TarifKota di C2:C6",
        targetRange: "C2:C6",
        instructionMd: "Ketik `=XLOOKUP(A2,TarifKota!$A$2:$A$5,TarifKota!$B$2:$B$5,\"Cek Rute\")` di `C2` lalu autofill ke `C6`.",
        staticHints: [
          "Gunakan prefix sheet TarifKota! sebelum range kunci dan hasil.",
          "Kunci kedua range dengan $ agar tidak bergeser saat autofill.",
          '=XLOOKUP(❬kode❭, TarifKota!$❬kunci❭, TarifKota!$❬tarif❭, "Cek Rute")',
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "C6"],
    expectedFormulasCanonical: {
      C2: '=XLOOKUP(A2,TarifKota!$A$2:$A$5,TarifKota!$B$2:$B$5,"Cek Rute")',
      C3: '=XLOOKUP(A3,TarifKota!$A$2:$A$5,TarifKota!$B$2:$B$5,"Cek Rute")',
      C4: '=XLOOKUP(A4,TarifKota!$A$2:$A$5,TarifKota!$B$2:$B$5,"Cek Rute")',
      C5: '=XLOOKUP(A5,TarifKota!$A$2:$A$5,TarifKota!$B$2:$B$5,"Cek Rute")',
      C6: '=XLOOKUP(A6,TarifKota!$A$2:$A$5,TarifKota!$B$2:$B$5,"Cek Rute")',
    },
    hiddenSeedPatches: [
      { seedName: "Tarif SBY naik jadi 25.000", sheet: "TarifKota", cellPatches: { B4: 25000 }, checkCells: ["C2"] },
    ],
    astChecks: {
      requiredFunctions: ["XLOOKUP"],
      requireAnchorInvarianceOnRange: "C2:C6",
      requireModernLookup: true,
    },
  },
  {
    parentMissionId: "t2-xlookup-master-produk",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "2 kolom XLOOKUP lintas sheet (Nama Produk + Harga fallback 0) dilanjutkan hitung Subtotal (Qty × Harga)!",
    titleId: "Invoice Otomatis: Dual XLOOKUP + Subtotal Lintas Sheet",
    subtitleId: "Ambil Nama Produk & Harga dari sheet Master sekaligus, lalu hitung total order tanpa #N/A.",
    businessContextMd:
      "**Kasus Kompleks!** Di sheet `Order`, tarik **Nama Produk** (`C2:C6`, fallback `\"Tidak Ada\"`) dan **Harga** (`D2:D6`, fallback `0`) dari sheet `Master`, lalu hitung **Subtotal** (`E2:E6` = `B2*D2`) dan **Grand Total** (`E7` = `SUM(E2:E6)`)!",
    estimatedMinutes: 9,
    tags: ["Dual XLOOKUP", "Invoice Otomatis", "Multi-Sheet", "Kompleks"],
    initialWorkbook: {
      activeSheet: "Order",
      sheets: [
        {
          name: "Order",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Kode SKU", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Nama Produk", header: true, bold: true },
            D1: { raw: "Harga", header: true, bold: true, align: "right" },
            E1: { raw: "Subtotal", header: true, bold: true, align: "right" },
            A2: { raw: "SKU-003" },
            B2: { raw: 5, align: "right" },
            C2: { raw: null },
            D2: { raw: null, format: "currency_idr", align: "right" },
            E2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "SKU-001" },
            B3: { raw: 3, align: "right" },
            C3: { raw: null },
            D3: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "SKU-404" },
            B4: { raw: 2, align: "right" },
            C4: { raw: null },
            D4: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "SKU-004" },
            B5: { raw: 1, align: "right" },
            C5: { raw: null },
            D5: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: null, format: "currency_idr", align: "right" },
            A6: { raw: "SKU-002" },
            B6: { raw: 4, align: "right" },
            C6: { raw: null },
            D6: { raw: null, format: "currency_idr", align: "right" },
            E6: { raw: null, format: "currency_idr", align: "right" },
            A7: { raw: "Grand Total", bold: true },
            E7: { raw: null, format: "currency_idr", bold: true, align: "right" },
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
            B2: { raw: "Arabika Gayo" },
            C2: { raw: 95000, format: "currency_idr", align: "right" },
            A3: { raw: "SKU-002" },
            B3: { raw: "Robusta Lampung" },
            C3: { raw: 68000, format: "currency_idr", align: "right" },
            A4: { raw: "SKU-003" },
            B4: { raw: "Paper Filter V60" },
            C4: { raw: 52000, format: "currency_idr", align: "right" },
            A5: { raw: "SKU-004" },
            B5: { raw: "Gooseneck Kettle" },
            C5: { raw: 310000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tarik Nama Produk (C2:C6) & Harga (D2:D6) dari Master",
        targetRange: "C2:D6",
        instructionMd:
          "Di `C2` tulis `=XLOOKUP(A2,Master!$A$2:$A$5,Master!$B$2:$B$5,\"Tidak Ada\")` dan di `D2` tulis `=XLOOKUP(A2,Master!$A$2:$A$5,Master!$C$2:$C$5,0)`, lalu autofill ke baris 6.",
        staticHints: [
          "Fallback Harga harus angka 0 (bukan teks) agar perkalian Subtotal di kolom E tidak menghasilkan #VALUE!.",
          "Kunci range Master!$A$2:$A$5, $B$2:$B$5, dan $C$2:$C$5.",
          'C2: =XLOOKUP(❬sku❭, Master!$❬kunci❭, Master!$❬nama❭, "Tidak Ada") | D2: =XLOOKUP(❬sku❭, Master!$❬kunci❭, Master!$❬harga❭, 0)',
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Subtotal (E2:E6) & Grand Total (E7)",
        targetRange: "E2:E7",
        instructionMd: "Di `E2` ketik `=B2*D2` lalu autofill ke `E6`, dan di `E7` tulis `=SUM(E2:E6)`.",
        staticHints: [
          "Kalikan Qty (kolom B) dengan Harga hasil XLOOKUP (kolom D).",
          "Jumlahkan seluruh E2:E6 di E7.",
          "E2: =❬qty❭*❬harga❭ | E7: =SUM(❬subtotal❭)",
        ],
      },
    ],
    targetCells: [
      "C2", "C3", "C4", "C5", "C6",
      "D2", "D3", "D4", "D5", "D6",
      "E2", "E3", "E4", "E5", "E6", "E7",
    ],
    expectedFormulasCanonical: {
      C2: '=XLOOKUP(A2,Master!$A$2:$A$5,Master!$B$2:$B$5,"Tidak Ada")',
      C3: '=XLOOKUP(A3,Master!$A$2:$A$5,Master!$B$2:$B$5,"Tidak Ada")',
      C4: '=XLOOKUP(A4,Master!$A$2:$A$5,Master!$B$2:$B$5,"Tidak Ada")',
      C5: '=XLOOKUP(A5,Master!$A$2:$A$5,Master!$B$2:$B$5,"Tidak Ada")',
      C6: '=XLOOKUP(A6,Master!$A$2:$A$5,Master!$B$2:$B$5,"Tidak Ada")',
      D2: "=XLOOKUP(A2,Master!$A$2:$A$5,Master!$C$2:$C$5,0)",
      D3: "=XLOOKUP(A3,Master!$A$2:$A$5,Master!$C$2:$C$5,0)",
      D4: "=XLOOKUP(A4,Master!$A$2:$A$5,Master!$C$2:$C$5,0)",
      D5: "=XLOOKUP(A5,Master!$A$2:$A$5,Master!$C$2:$C$5,0)",
      D6: "=XLOOKUP(A6,Master!$A$2:$A$5,Master!$C$2:$C$5,0)",
      E2: "=B2*D2",
      E3: "=B3*D3",
      E4: "=B4*D4",
      E5: "=B5*D5",
      E6: "=B6*D6",
      E7: "=SUM(E2:E6)",
    },
    hiddenSeedPatches: [
      { seedName: "Harga Arabika naik ke 105rb", sheet: "Master", cellPatches: { C2: 105000 }, checkCells: ["D3", "E3", "E7"] },
    ],
    astChecks: {
      requiredFunctions: ["XLOOKUP", "SUM"],
      requireAnchorInvarianceOnRange: "D2:D6",
      requireModernLookup: true,
    },
  },

  // ===================== TIER 3 BRANCHES =====================
  // 3.1 t3-margin-aging-piutang
  {
    parentMissionId: "t3-margin-aging-piutang",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "5 invoice distributor farmasi dengan margin ketat & klasifikasi aging 3 tingkat.",
    titleId: "Audit Margin & Aging Distributor Farmasi (5 Invoice)",
    subtitleId: "Hitung Gross Margin % (D2:D6) dan status keterlambatan (F2:F6) untuk 5 faktur.",
    businessContextMd:
      "Evaluasi 5 faktur farmasi: hitung **Margin %** di `D2:D6` (`(Harga Jual - HPP) / Harga Jual`) dan klasifikasi **Aging** di `F2:F6` (`>60` → `\"Kritis\"`, `>30` → `\"Waspada\"`, lainnya `\"Lancar\"`).",
    estimatedMinutes: 7,
    tags: ["Margin %", "Aging", "IFS", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Farmasi",
      sheets: [
        {
          name: "Farmasi",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Faktur", header: true, bold: true },
            B1: { raw: "Nilai Jual", header: true, bold: true, align: "right" },
            C1: { raw: "HPP", header: true, bold: true, align: "right" },
            D1: { raw: "Margin %", header: true, bold: true, align: "right" },
            E1: { raw: "Telat (Hr)", header: true, bold: true, align: "right" },
            F1: { raw: "Aging", header: true, bold: true, align: "center" },
            A2: { raw: "FAR-201" },
            B2: { raw: 20000000, format: "currency_idr", align: "right" },
            C2: { raw: 14400000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "percent", align: "right" },
            E2: { raw: 18, align: "right" },
            F2: { raw: null, align: "center" },
            A3: { raw: "FAR-202" },
            B3: { raw: 12000000, format: "currency_idr", align: "right" },
            C3: { raw: 9000000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "percent", align: "right" },
            E3: { raw: 38, align: "right" },
            F3: { raw: null, align: "center" },
            A4: { raw: "FAR-203" },
            B4: { raw: 25000000, format: "currency_idr", align: "right" },
            C4: { raw: 17500000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "percent", align: "right" },
            E4: { raw: 65, align: "right" },
            F4: { raw: null, align: "center" },
            A5: { raw: "FAR-204" },
            B5: { raw: 16000000, format: "currency_idr", align: "right" },
            C5: { raw: 12800000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "percent", align: "right" },
            E5: { raw: 60, align: "right" },
            F5: { raw: null, align: "center" },
            A6: { raw: "FAR-205" },
            B6: { raw: 10000000, format: "currency_idr", align: "right" },
            C6: { raw: 6800000, format: "currency_idr", align: "right" },
            D6: { raw: null, format: "percent", align: "right" },
            E6: { raw: 7, align: "right" },
            F6: { raw: null, align: "center" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Gross Margin % di D2:D6",
        targetRange: "D2:D6",
        instructionMd: "Di `D2` tulis `=(B2-C2)/B2` lalu autofill hingga `D6`.",
        staticHints: [
          "Margin selalu dibagi Nilai Jual (B), bukan HPP (C).",
          "Gunakan kurung di pembilang.",
          "=(❬jual❭-❬hpp❭)/❬jual❭",
        ],
      },
      {
        id: "s2",
        titleId: "Klasifikasi Aging 3 level di F2:F6",
        targetRange: "F2:F6",
        instructionMd: "Gunakan `=IFS(E2>60,\"Kritis\",E2>30,\"Waspada\",TRUE,\"Lancar\")` lalu autofill ke `F6`.",
        staticHints: [
          "Perhatikan 60 hari belum >60, jadi masih Waspada.",
          "Urutkan kondisi dari >60 lalu >30 lalu TRUE.",
          '=IFS(❬hari❭>60, "Kritis", ❬hari❭>30, "Waspada", TRUE, "Lancar")',
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6", "F2", "F3", "F4", "F5", "F6"],
    expectedFormulasCanonical: {
      D2: "=(B2-C2)/B2",
      D3: "=(B3-C3)/B3",
      D4: "=(B4-C4)/B4",
      D5: "=(B5-C5)/B5",
      D6: "=(B6-C6)/B6",
      F2: '=IFS(E2>60,"Kritis",E2>30,"Waspada",TRUE,"Lancar")',
      F3: '=IFS(E3>60,"Kritis",E3>30,"Waspada",TRUE,"Lancar")',
      F4: '=IFS(E4>60,"Kritis",E4>30,"Waspada",TRUE,"Lancar")',
      F5: '=IFS(E5>60,"Kritis",E5>30,"Waspada",TRUE,"Lancar")',
      F6: '=IFS(E6>60,"Kritis",E6>30,"Waspada",TRUE,"Lancar")',
    },
    hiddenSeedPatches: [
      { seedName: "FAR-204 menunggak 62 hari", cellPatches: { E5: 62 }, checkCells: ["F5"] },
    ],
    astChecks: { requiredFunctions: ["IFS"], requireAnchorInvarianceOnRange: "D2:D6" },
  },
  {
    parentMissionId: "t3-margin-aging-piutang",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "4 level aging (>90 Macet, >60 Kritis, >30 Waspada, Lancar) + Total Piutang Berisiko di B8 (SUMIF).",
    titleId: "Aging 4 Tingkat & Agregasi Piutang Macet",
    subtitleId: "Tambahkan kategori \"Macet\" (>90 hari) dan hitung total piutang macet memakai SUMIF.",
    businessContextMd:
      "**Kasus Kompleks!** Hitung **Margin %** (`D2:D7`), klasifikasi **Aging 4 Level** (`F2:F7`: `>90` → `\"Macet\"`, `>60` → `\"Kritis\"`, `>30` → `\"Waspada\"`, else `\"Lancar\"`), dan **Total Nilai Faktur Macet** di `B8` (`=SUMIF(F2:F7,\"Macet\",B2:B7)`)!",
    estimatedMinutes: 8,
    tags: ["Aging 4-Level", "IFS", "SUMIF", "Kompleks"],
    initialWorkbook: {
      activeSheet: "PiutangPro",
      sheets: [
        {
          name: "PiutangPro",
          rows: 10,
          cols: 6,
          cells: {
            A1: { raw: "Invoice", header: true, bold: true },
            B1: { raw: "Nilai Jual", header: true, bold: true, align: "right" },
            C1: { raw: "HPP", header: true, bold: true, align: "right" },
            D1: { raw: "Margin %", header: true, bold: true, align: "right" },
            E1: { raw: "Hari Telat", header: true, bold: true, align: "right" },
            F1: { raw: "Aging 4-Lvl", header: true, bold: true, align: "center" },
            A2: { raw: "INV-301" },
            B2: { raw: 18000000, format: "currency_idr", align: "right" },
            C2: { raw: 11700000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "percent", align: "right" },
            E2: { raw: 15, align: "right" },
            F2: { raw: null, align: "center" },
            A3: { raw: "INV-302" },
            B3: { raw: 24000000, format: "currency_idr", align: "right" },
            C3: { raw: 16800000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "percent", align: "right" },
            E3: { raw: 95, align: "right" },
            F3: { raw: null, align: "center" },
            A4: { raw: "INV-303" },
            B4: { raw: 15000000, format: "currency_idr", align: "right" },
            C4: { raw: 9750000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "percent", align: "right" },
            E4: { raw: 48, align: "right" },
            F4: { raw: null, align: "center" },
            A5: { raw: "INV-304" },
            B5: { raw: 30000000, format: "currency_idr", align: "right" },
            C5: { raw: 21000000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "percent", align: "right" },
            E5: { raw: 72, align: "right" },
            F5: { raw: null, align: "center" },
            A6: { raw: "INV-305" },
            B6: { raw: 12000000, format: "currency_idr", align: "right" },
            C6: { raw: 8400000, format: "currency_idr", align: "right" },
            D6: { raw: null, format: "percent", align: "right" },
            E6: { raw: 110, align: "right" },
            F6: { raw: null, align: "center" },
            A7: { raw: "INV-306" },
            B7: { raw: 10000000, format: "currency_idr", align: "right" },
            C7: { raw: 6000000, format: "currency_idr", align: "right" },
            D7: { raw: null, format: "percent", align: "right" },
            E7: { raw: 28, align: "right" },
            F7: { raw: null, align: "center" },
            A8: { raw: "Total Piutang Macet", bold: true },
            B8: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Gross Margin % (D2:D7) dan Aging 4 Level (F2:F7)",
        targetRange: "D2:F7",
        instructionMd:
          "Di `D2` tulis `=(B2-C2)/B2` dan di `F2` tulis `=IFS(E2>90,\"Macet\",E2>60,\"Kritis\",E2>30,\"Waspada\",TRUE,\"Lancar\")`, lalu autofill hingga baris 7.",
        staticHints: [
          "Cek >90 terlebih dahulu sebelum >60 agar kategori Macet tidak tertangkap Kritis.",
          "Autofill kedua kolom sampai baris 7.",
          'D2: =(❬jual❭-❬hpp❭)/❬jual❭ | F2: =IFS(❬hr❭>90,"Macet",❬hr❭>60,"Kritis",❬hr❭>30,"Waspada",TRUE,"Lancar")',
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Total Piutang Macet di B8",
        targetRange: "B8",
        instructionMd: "Gunakan `=SUMIF(F2:F7,\"Macet\",B2:B7)` di `B8`.",
        staticHints: [
          "SUMIF menjumlahkan kolom B khusus baris yang kolom F-nya berstatus 'Macet'.",
          "Urutan SUMIF: (range_kriteria, kriteria, range_jumlah).",
          '=SUMIF(❬kolom_aging❭, "Macet", ❬kolom_jual❭)',
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6", "D7", "F2", "F3", "F4", "F5", "F6", "F7", "B8"],
    expectedFormulasCanonical: {
      D2: "=(B2-C2)/B2",
      D3: "=(B3-C3)/B3",
      D4: "=(B4-C4)/B4",
      D5: "=(B5-C5)/B5",
      D6: "=(B6-C6)/B6",
      D7: "=(B7-C7)/B7",
      F2: '=IFS(E2>90,"Macet",E2>60,"Kritis",E2>30,"Waspada",TRUE,"Lancar")',
      F3: '=IFS(E3>90,"Macet",E3>60,"Kritis",E3>30,"Waspada",TRUE,"Lancar")',
      F4: '=IFS(E4>90,"Macet",E4>60,"Kritis",E4>30,"Waspada",TRUE,"Lancar")',
      F5: '=IFS(E5>90,"Macet",E5>60,"Kritis",E5>30,"Waspada",TRUE,"Lancar")',
      F6: '=IFS(E6>90,"Macet",E6>60,"Kritis",E6>30,"Waspada",TRUE,"Lancar")',
      F7: '=IFS(E7>90,"Macet",E7>60,"Kritis",E7>30,"Waspada",TRUE,"Lancar")',
      B8: '=SUMIF(F2:F7,"Macet",B2:B7)',
    },
    hiddenSeedPatches: [
      { seedName: "INV-304 jatuh ke Macet (92 hari)", cellPatches: { E5: 92 }, checkCells: ["F5", "B8"] },
    ],
    astChecks: { requiredFunctions: ["IFS", "SUMIF"], requireAnchorInvarianceOnRange: "D2:D7" },
  },

  // Boss 3 t3-pareto-kontribusi-cabang
  {
    parentMissionId: "t3-pareto-kontribusi-cabang",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "5 kategori produk E-Commerce dengan total di B7 dan expanding range Pareto D2:D6.",
    titleId: "Pareto 5 Kategori Produk E-Commerce",
    subtitleId: "Hitung Total di B7, Kontribusi % (C2:C6), dan Kumulatif Pareto (D2:D6).",
    businessContextMd:
      "Susun analisis Pareto 5 kategori produk e-commerce: isi **Total** di `B7` (`=SUM(B2:B6)`), **Kontribusi %** di `C2:C6` (`=B2/$B$7`), dan **Kumulatif %** di `D2:D6` (`=SUM($C$2:C2)`).",
    estimatedMinutes: 7,
    tags: ["Pareto", "Expanding Range", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "ParetoSKU",
      sheets: [
        {
          name: "ParetoSKU",
          rows: 9,
          cols: 5,
          cells: {
            A1: { raw: "Kategori", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Kontribusi %", header: true, bold: true, align: "right" },
            D1: { raw: "Kumulatif %", header: true, bold: true, align: "right" },
            A2: { raw: "Skincare" },
            B2: { raw: 80000000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "percent", align: "right" },
            D2: { raw: null, format: "percent", align: "right" },
            A3: { raw: "Fashion" },
            B3: { raw: 50000000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "percent", align: "right" },
            D3: { raw: null, format: "percent", align: "right" },
            A4: { raw: "Elektronik" },
            B4: { raw: 36000000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "percent", align: "right" },
            D4: { raw: null, format: "percent", align: "right" },
            A5: { raw: "Rumah Tangga" },
            B5: { raw: 24000000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "percent", align: "right" },
            D5: { raw: null, format: "percent", align: "right" },
            A6: { raw: "Aksesoris" },
            B6: { raw: 10000000, format: "currency_idr", align: "right" },
            C6: { raw: null, format: "percent", align: "right" },
            D6: { raw: null, format: "percent", align: "right" },
            A7: { raw: "Total Omzet", bold: true },
            B7: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Total di B7, Kontribusi di C2:C6, dan Kumulatif di D2:D6",
        targetRange: "B7:D6",
        instructionMd:
          "Isi `B7` (`=SUM(B2:B6)`), `C2:C6` (`=B2/$B$7`), dan `D2:D6` (`=SUM($C$2:C2)`).",
        staticHints: [
          "Kunci $B$7 untuk pembagi total.",
          "Pada expanding range, ujung awal dikunci ($C$2) dan ujung akhir dibiarkan relatif (C2).",
          "B7: =SUM(❬omzet❭) | C2: =❬omzet❭/$❬total❭ | D2: =SUM($❬awal❭:❬akhir❭)",
        ],
      },
    ],
    targetCells: ["B7", "C2", "C3", "C4", "C5", "C6", "D2", "D3", "D4", "D5", "D6"],
    expectedFormulasCanonical: {
      B7: "=SUM(B2:B6)",
      C2: "=B2/$B$7",
      C3: "=B3/$B$7",
      C4: "=B4/$B$7",
      C5: "=B5/$B$7",
      C6: "=B6/$B$7",
      D2: "=SUM($C$2:C2)",
      D3: "=SUM($C$2:C3)",
      D4: "=SUM($C$2:C4)",
      D5: "=SUM($C$2:C5)",
      D6: "=SUM($C$2:C6)",
    },
    hiddenSeedPatches: [
      { seedName: "Omzet Skincare naik ke 120jt", cellPatches: { B2: 120000000 }, checkCells: ["B7", "C2", "D6"] },
    ],
    astChecks: { requiredFunctions: ["SUM"], requireAnchorInvarianceOnRange: "C2:C6" },
  },
  {
    parentMissionId: "t3-pareto-kontribusi-cabang",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Pareto 6 cabang lengkap dengan Klasifikasi ABC Otomatis (Kelas A <= 80% kumulatif) di kolom E!",
    titleId: "Pareto 6 Cabang + Klasifikasi ABC Otomatis",
    subtitleId: "Kombinasikan Expanding Range dengan IF untuk menandai kontributor inti 80% (Kelas A).",
    businessContextMd:
      "**Kasus Kompleks!** Lengkapi analisis Pareto 6 cabang: `B8` (`=SUM(B2:B7)`), `C2:C7` (`=B2/$B$8`), `D2:D7` (`=SUM($C$2:C2)`), dan **Kelas ABC** di `E2:E7`: jika `D2<=0.8` → `\"Kelas A\"`, selain itu `\"Kelas B/C\"`!",
    estimatedMinutes: 9,
    tags: ["Pareto", "Klasifikasi ABC", "IF", "Kompleks"],
    initialWorkbook: {
      activeSheet: "ParetoABC",
      sheets: [
        {
          name: "ParetoABC",
          rows: 10,
          cols: 6,
          cells: {
            A1: { raw: "Cabang", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Share %", header: true, bold: true, align: "right" },
            D1: { raw: "Kumulatif %", header: true, bold: true, align: "right" },
            E1: { raw: "Kelas ABC", header: true, bold: true, align: "center" },
            A2: { raw: "Jakarta" },
            B2: { raw: 90000000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "percent", align: "right" },
            D2: { raw: null, format: "percent", align: "right" },
            E2: { raw: null, align: "center" },
            A3: { raw: "Surabaya" },
            B3: { raw: 50000000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "percent", align: "right" },
            D3: { raw: null, format: "percent", align: "right" },
            E3: { raw: null, align: "center" },
            A4: { raw: "Bandung" },
            B4: { raw: 20000000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "percent", align: "right" },
            D4: { raw: null, format: "percent", align: "right" },
            E4: { raw: null, align: "center" },
            A5: { raw: "Semarang" },
            B5: { raw: 18000000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "percent", align: "right" },
            D5: { raw: null, format: "percent", align: "right" },
            E5: { raw: null, align: "center" },
            A6: { raw: "Medan" },
            B6: { raw: 12000000, format: "currency_idr", align: "right" },
            C6: { raw: null, format: "percent", align: "right" },
            D6: { raw: null, format: "percent", align: "right" },
            E6: { raw: null, align: "center" },
            A7: { raw: "Makassar" },
            B7: { raw: 10000000, format: "currency_idr", align: "right" },
            C7: { raw: null, format: "percent", align: "right" },
            D7: { raw: null, format: "percent", align: "right" },
            E7: { raw: null, align: "center" },
            A8: { raw: "Total", bold: true },
            B8: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Total di B8, Share di C2:C7, dan Kumulatif di D2:D7",
        targetRange: "B8:D7",
        instructionMd: "Isi `B8` (`=SUM(B2:B7)`), `C2:C7` (`=B2/$B$8`), dan `D2:D7` (`=SUM($C$2:C2)`).",
        staticHints: [
          "Total 6 cabang ada di B8.",
          "Gunakan expanding range =SUM($C$2:C2) pada D2 lalu autofill ke D7.",
          "B8: =SUM(❬omzet❭) | C2: =❬omzet❭/$❬total❭ | D2: =SUM($❬awal❭:❬akhir❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Klasifikasi Kelas A (<= 80%) di E2:E7",
        targetRange: "E2:E7",
        instructionMd: "Di `E2` ketik `=IF(D2<=0.8,\"Kelas A\",\"Kelas B/C\")` lalu autofill ke `E7`.",
        staticHints: [
          "80% dalam angka desimal Excel adalah 0.8.",
          "Bandingkan kumulatif D2<=0.8 di dalam fungsi IF.",
          '=IF(❬kumulatif❭<=0.8, "Kelas A", "Kelas B/C")',
        ],
      },
    ],
    targetCells: [
      "B8",
      "C2", "C3", "C4", "C5", "C6", "C7",
      "D2", "D3", "D4", "D5", "D6", "D7",
      "E2", "E3", "E4", "E5", "E6", "E7",
    ],
    expectedFormulasCanonical: {
      B8: "=SUM(B2:B7)",
      C2: "=B2/$B$8",
      C3: "=B3/$B$8",
      C4: "=B4/$B$8",
      C5: "=B5/$B$8",
      C6: "=B6/$B$8",
      C7: "=B7/$B$8",
      D2: "=SUM($C$2:C2)",
      D3: "=SUM($C$2:C3)",
      D4: "=SUM($C$2:C4)",
      D5: "=SUM($C$2:C5)",
      D6: "=SUM($C$2:C6)",
      D7: "=SUM($C$2:C7)",
      E2: '=IF(D2<=0.8,"Kelas A","Kelas B/C")',
      E3: '=IF(D3<=0.8,"Kelas A","Kelas B/C")',
      E4: '=IF(D4<=0.8,"Kelas A","Kelas B/C")',
      E5: '=IF(D5<=0.8,"Kelas A","Kelas B/C")',
      E6: '=IF(D6<=0.8,"Kelas A","Kelas B/C")',
      E7: '=IF(D7<=0.8,"Kelas A","Kelas B/C")',
    },
    hiddenSeedPatches: [
      { seedName: "Jakarta naik ke 150jt (Bandung jadi Kelas B/C)", cellPatches: { B2: 150000000 }, checkCells: ["B8", "E4"] },
    ],
    astChecks: { requiredFunctions: ["SUM", "IF"], requireAnchorInvarianceOnRange: "C2:C7" },
  },

  // 3.2 t3-statistik-bisnis-median-stdev
  {
    parentMissionId: "t3-statistik-bisnis-median-stdev",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "8 hari waktu kirim paket (menit) dengan 1 insiden gangguan ekstrem — hitung MEDIAN, STDEV.S & LARGE #2.",
    titleId: "Audit SLA Pengiriman 8 Hari (Anti-Outlier)",
    subtitleId: "Ukur waktu kirim tipikal (MEDIAN), sebaran (STDEV.S), dan rekor terlama ke-2 (LARGE).",
    businessContextMd:
      "Data SLA waktu kirim 8 hari (`B2:B9`, satuan menit) mengandung 1 hari mogok ekstrem (`185 menit`). Hitung `MEDIAN` di `D2`, `STDEV.S` di `D3`, dan **Terlama Ke-2 (`LARGE`)** di `D4`.",
    estimatedMinutes: 6,
    tags: ["MEDIAN", "STDEV.S", "LARGE", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "SLA",
      sheets: [
        {
          name: "SLA",
          rows: 10,
          cols: 5,
          cells: {
            A1: { raw: "Hari", header: true, bold: true },
            B1: { raw: "Menit Kirim", header: true, bold: true, align: "right" },
            C1: { raw: "Metrik SLA", header: true, bold: true },
            D1: { raw: "Nilai", header: true, bold: true, align: "right" },
            A2: { raw: "Hari 1" },
            B2: { raw: 28, align: "right" },
            C2: { raw: "Median (Menit)", bold: true },
            D2: { raw: null, format: "number", bold: true, align: "right" },
            A3: { raw: "Hari 2" },
            B3: { raw: 31, align: "right" },
            C3: { raw: "Volatilitas (STDEV.S)", bold: true },
            D3: { raw: null, format: "number", bold: true, align: "right" },
            A4: { raw: "Hari 3" },
            B4: { raw: 29, align: "right" },
            C4: { raw: "Terlama Ke-2 (LARGE)", bold: true },
            D4: { raw: null, format: "number", bold: true, align: "right" },
            A5: { raw: "Hari 4" },
            B5: { raw: 34, align: "right" },
            A6: { raw: "Hari 5" },
            B6: { raw: 30, align: "right" },
            A7: { raw: "Hari 6" },
            B7: { raw: 33, align: "right" },
            A8: { raw: "Hari 7" },
            B8: { raw: 35, align: "right" },
            A9: { raw: "Hari 8 (Insiden)" },
            B9: { raw: 185, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung MEDIAN (D2), STDEV.S (D3), dan LARGE #2 (D4)",
        targetRange: "D2:D4",
        instructionMd: "Gunakan rentang `B2:B9` untuk `MEDIAN`, `STDEV.S`, dan `LARGE(...,2)`.",
        staticHints: [
          "Data mencakup 8 hari dari B2 sampai B9.",
          "Argumen kedua LARGE adalah angka peringkat 2.",
          "D2: =MEDIAN(❬range❭) | D3: =STDEV.S(❬range❭) | D4: =LARGE(❬range❭, 2)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4"],
    expectedFormulasCanonical: {
      D2: "=MEDIAN(B2:B9)",
      D3: "=STDEV.S(B2:B9)",
      D4: "=LARGE(B2:B9,2)",
    },
    hiddenSeedPatches: [
      { seedName: "Insiden Hari 8 diperbaiki jadi 32 mnt", cellPatches: { B9: 32 }, checkCells: ["D2", "D3", "D4"] },
    ],
    astChecks: { requiredFunctions: ["MEDIAN", "STDEV.S", "LARGE"] },
  },
  {
    parentMissionId: "t3-statistik-bisnis-median-stdev",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "5 metrik statistik lengkap 9 hari: MEDIAN, AVERAGE, STDEV.S, LARGE #2, plus SMALL #2!",
    titleId: "Dashboard Statistik 9 Hari (5 Metrik + SMALL #2)",
    subtitleId: "Bandingkan langsung distorsi AVERAGE vs MEDIAN sekaligus pantau Top-2 & Bottom-2.",
    businessContextMd:
      "**Kasus Kompleks!** Pada 9 hari omzet (`B2:B10`), hitung 5 metrik lengkap: `D2` (`MEDIAN`), `D3` (`AVERAGE`), `D4` (`STDEV.S`), `D5` (`LARGE` peringkat 2), dan `D6` (**Terendah Ke-2** memakai `SMALL(B2:B10,2)`).",
    estimatedMinutes: 7,
    tags: ["MEDIAN", "AVERAGE", "STDEV.S", "LARGE", "SMALL", "Kompleks"],
    initialWorkbook: {
      activeSheet: "StatistikPro",
      sheets: [
        {
          name: "StatistikPro",
          rows: 11,
          cols: 5,
          cells: {
            A1: { raw: "Hari", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Metrik", header: true, bold: true },
            D1: { raw: "Nilai", header: true, bold: true, align: "right" },
            A2: { raw: "H1" },
            B2: { raw: 15000000, format: "currency_idr", align: "right" },
            C2: { raw: "Median", bold: true },
            D2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: "H2" },
            B3: { raw: 16500000, format: "currency_idr", align: "right" },
            C3: { raw: "Average (Terdampak Outlier)", bold: true },
            D3: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A4: { raw: "H3" },
            B4: { raw: 14000000, format: "currency_idr", align: "right" },
            C4: { raw: "STDEV.S", bold: true },
            D4: { raw: null, format: "number", bold: true, align: "right" },
            A5: { raw: "H4" },
            B5: { raw: 17500000, format: "currency_idr", align: "right" },
            C5: { raw: "Terbesar Ke-2 (LARGE)", bold: true },
            D5: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A6: { raw: "H5" },
            B6: { raw: 15500000, format: "currency_idr", align: "right" },
            C6: { raw: "Terkecil Ke-2 (SMALL)", bold: true },
            D6: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A7: { raw: "H6" },
            B7: { raw: 18000000, format: "currency_idr", align: "right" },
            A8: { raw: "H7" },
            B8: { raw: 12000000, format: "currency_idr", align: "right" },
            A9: { raw: "H8" },
            B9: { raw: 16000000, format: "currency_idr", align: "right" },
            A10: { raw: "H9 (Tender Besar)" },
            B10: { raw: 195000000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Lengkapi 5 metrik statistik pada D2:D6",
        targetRange: "D2:D6",
        instructionMd:
          "Isi `D2` (`MEDIAN`), `D3` (`AVERAGE`), `D4` (`STDEV.S`), `D5` (`LARGE(...,2)`), dan `D6` (`SMALL(...,2)`) atas `B2:B10`.",
        staticHints: [
          "SMALL(range, 2) adalah kebalikan LARGE(range, 2) — mengambil nilai terkecil urutan ke-2.",
          "Gunakan rentang penuh B2:B10.",
          "D2: =MEDIAN(❬r❭) | D3: =AVERAGE(❬r❭) | D4: =STDEV.S(❬r❭) | D5: =LARGE(❬r❭,2) | D6: =SMALL(❬r❭,2)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6"],
    expectedFormulasCanonical: {
      D2: "=MEDIAN(B2:B10)",
      D3: "=AVERAGE(B2:B10)",
      D4: "=STDEV.S(B2:B10)",
      D5: "=LARGE(B2:B10,2)",
      D6: "=SMALL(B2:B10,2)",
    },
    hiddenSeedPatches: [
      { seedName: "Tender H9 dibatalkan jadi 17jt", cellPatches: { B10: 17000000 }, checkCells: ["D3", "D4"] },
    ],
    astChecks: { requiredFunctions: ["MEDIAN", "AVERAGE", "STDEV.S", "LARGE", "SMALL"] },
  },

  // ===================== TIER 4 BRANCHES =====================
  // 4.1 t4-dynamic-filter-sort
  {
    parentMissionId: "t4-dynamic-filter-sort",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "6 baris katalog produk — saring kategori \"Elektronik\" dan urutkan menurun dari kolom ke-3.",
    titleId: "SORT + FILTER Top Produk Elektronik",
    subtitleId: "Satu rumus tunggal di E2 menyaring kategori \"Elektronik\" & mengurutkan omzet tertinggi.",
    businessContextMd:
      "Di sel **`E2`** saja, saring tabel `A2:C7` yang kategorinya (`B2:B7`) adalah `\"Elektronik\"`, lalu urutkan berdasarkan kolom ke-3 (Omzet) secara menurun (`-1`).",
    estimatedMinutes: 6,
    tags: ["FILTER", "SORT", "Dynamic Spill", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "TopElektronik",
      sheets: [
        {
          name: "TopElektronik",
          rows: 9,
          cols: 8,
          cells: {
            A1: { raw: "Produk", header: true, bold: true },
            B1: { raw: "Kategori", header: true, bold: true },
            C1: { raw: "Omzet", header: true, bold: true, align: "right" },
            E1: { raw: "Produk", header: true, bold: true },
            F1: { raw: "Kategori", header: true, bold: true },
            G1: { raw: "Omzet (Desc)", header: true, bold: true, align: "right" },
            A2: { raw: "Laptop Pro" },
            B2: { raw: "Elektronik" },
            C2: { raw: 18500000, format: "currency_idr", align: "right" },
            A3: { raw: "Kursi Kerja" },
            B3: { raw: "Furnitur" },
            C3: { raw: 4200000, format: "currency_idr", align: "right" },
            A4: { raw: "Monitor 4K" },
            B4: { raw: "Elektronik" },
            C4: { raw: 24000000, format: "currency_idr", align: "right" },
            A5: { raw: "Meja Standing" },
            B5: { raw: "Furnitur" },
            C5: { raw: 7100000, format: "currency_idr", align: "right" },
            A6: { raw: "SSD 2TB" },
            B6: { raw: "Elektronik" },
            C6: { raw: 9500000, format: "currency_idr", align: "right" },
            A7: { raw: "Tablet Air" },
            B7: { raw: "Elektronik" },
            C7: { raw: 14200000, format: "currency_idr", align: "right" },
            E2: { raw: null },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis 1 rumus SORT(FILTER(...)) di E2",
        targetRange: "E2",
        instructionMd: "Di `E2` ketik `=SORT(FILTER(A2:C7,B2:B7=\"Elektronik\"),3,-1)` dan amati spill otomatis ke 4 baris!",
        staticHints: [
          "Gunakan FILTER atas A2:C7 dengan syarat B2:B7=\"Elektronik\".",
          "Bungkus dengan SORT(..., 3, -1) untuk urut menurun menurut kolom 3.",
          '=SORT(FILTER(❬tabel❭, ❬kolom_kat❭="Elektronik"), 3, -1)',
        ],
      },
    ],
    targetCells: ["E2", "G2", "E3", "G3", "E4", "G4", "E5", "G5"],
    expectedFormulasCanonical: { E2: '=SORT(FILTER(A2:C7,B2:B7="Elektronik"),3,-1)' },
    hiddenSeedPatches: [
      { seedName: "SSD 2TB meledak jadi 30jt", cellPatches: { C6: 30000000 }, checkCells: ["E2", "G2"] },
    ],
    astChecks: { requiredFunctions: ["FILTER", "SORT"] },
  },
  {
    parentMissionId: "t4-dynamic-filter-sort",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "FILTER multi-kondisi boolean ((Kota=\"Jakarta\")*(Omzet>=2000000)) dibungkus SORT menurun!",
    titleId: "FILTER Multi-Kondisi Boolean (AND = *) + SORT",
    subtitleId: "Saring 2 syarat sekaligus dalam Excel 365 menggunakan perkalian kondisi (syarat1)*(syarat2).",
    businessContextMd:
      "**Kasus Kompleks!** Di Excel 365, `AND()` tidak bekerja di dalam `FILTER` — gunakan **perkalian boolean `(kondisi1)*(kondisi2)`**! Di `E2`, saring `A2:C8` yang kotanya `\"Jakarta\"` **DAN** omzetnya `>= 2000000`, lalu urutkan menurun (`3`, `-1`)!",
    estimatedMinutes: 8,
    tags: ["FILTER Multi-Kondisi", "Boolean *", "SORT", "Kompleks"],
    initialWorkbook: {
      activeSheet: "FilterPro",
      sheets: [
        {
          name: "FilterPro",
          rows: 10,
          cols: 8,
          cells: {
            A1: { raw: "Menu", header: true, bold: true },
            B1: { raw: "Kota", header: true, bold: true },
            C1: { raw: "Omzet", header: true, bold: true, align: "right" },
            E1: { raw: "Menu Top JKT", header: true, bold: true },
            F1: { raw: "Kota", header: true, bold: true },
            G1: { raw: "Omzet >=2jt", header: true, bold: true, align: "right" },
            A2: { raw: "Espresso" },
            B2: { raw: "Jakarta" },
            C2: { raw: 1400000, format: "currency_idr", align: "right" },
            A3: { raw: "Aren Latte" },
            B3: { raw: "Jakarta" },
            C3: { raw: 3800000, format: "currency_idr", align: "right" },
            A4: { raw: "Matcha" },
            B4: { raw: "Bandung" },
            C4: { raw: 2900000, format: "currency_idr", align: "right" },
            A5: { raw: "Cold Brew" },
            B5: { raw: "Jakarta" },
            C5: { raw: 2300000, format: "currency_idr", align: "right" },
            A6: { raw: "Caramel Macch" },
            B6: { raw: "Jakarta" },
            C6: { raw: 4500000, format: "currency_idr", align: "right" },
            A7: { raw: "V60 Gayo" },
            B7: { raw: "Jakarta" },
            C7: { raw: 1800000, format: "currency_idr", align: "right" },
            A8: { raw: "Croissant" },
            B8: { raw: "Surabaya" },
            C8: { raw: 3200000, format: "currency_idr", align: "right" },
            E2: { raw: null },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Gabungkan 2 syarat FILTER dengan tanda * lalu SORT di E2",
        targetRange: "E2",
        instructionMd:
          "Ketik `=SORT(FILTER(A2:C8,(B2:B8=\"Jakarta\")*(C2:C8>=2000000)),3,-1)` di `E2`.",
        staticHints: [
          "Dalam array dinamis, TRUE*TRUE=1 (lolos) sedangkan TRUE*FALSE=0 (dibuang).",
          "Bungkus masing-masing kondisi dalam tanda kurung sebelum dikalikan dengan *.",
          '=SORT(FILTER(❬tabel❭, (❬kota❭="Jakarta")*(❬omzet❭>=2000000)), 3, -1)',
        ],
      },
    ],
    targetCells: ["E2", "G2", "E3", "G3", "E4", "G4"],
    expectedFormulasCanonical: { E2: '=SORT(FILTER(A2:C8,(B2:B8="Jakarta")*(C2:C8>=2000000)),3,-1)' },
    hiddenSeedPatches: [
      { seedName: "Cold Brew melonjak jadi 5jt", cellPatches: { C5: 5000000 }, checkCells: ["E2", "G2"] },
    ],
    astChecks: { requiredFunctions: ["FILTER", "SORT"] },
  },

  // 4.1b t4-unique-spill-count
  {
    parentMissionId: "t4-unique-spill-count",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "8 data karyawan dari berbagai divisi — ekstrak divisi unik + hitung spill C2#.",
    titleId: "Daftar Divisi Unik & Spill Count (8 Baris)",
    subtitleId: "Ekstrak nama divisi unik dengan UNIQUE lalu hitung panjang dinamisnya dengan C2#.",
    businessContextMd:
      "Daftar absensi 8 staf di `A2:A9` berisi nama divisi berulang. Ekstrak divisi unik di `C2` (`=UNIQUE(A2:A9)`) dan hitung jumlahnya di `E2` (`=COUNTA(C2#)`).",
    estimatedMinutes: 5,
    tags: ["UNIQUE", "Spill #", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Divisi",
      sheets: [
        {
          name: "Divisi",
          rows: 10,
          cols: 6,
          cells: {
            A1: { raw: "Divisi", header: true, bold: true },
            C1: { raw: "Divisi Unik", header: true, bold: true },
            E1: { raw: "Jumlah Divisi", header: true, bold: true, align: "right" },
            A2: { raw: "Finance" },
            A3: { raw: "Marketing" },
            A4: { raw: "Finance" },
            A5: { raw: "Engineering" },
            A6: { raw: "HR" },
            A7: { raw: "Marketing" },
            A8: { raw: "Operations" },
            A9: { raw: "Engineering" },
            C2: { raw: null },
            E2: { raw: null, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Ekstrak UNIQUE di C2 dan COUNTA(C2#) di E2",
        targetRange: "C2:E2",
        instructionMd: "Isi `C2` dengan `=UNIQUE(A2:A9)` dan `E2` dengan `=COUNTA(C2#)`.",
        staticHints: [
          "Gunakan operator # setelah C2 agar hitungan otomatis membesar jika ada divisi baru.",
          "Rentang sumber adalah A2:A9.",
          "C2: =UNIQUE(❬range❭) | E2: =COUNTA(❬sel_spill❭#)",
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "C6", "E2"],
    expectedFormulasCanonical: { C2: "=UNIQUE(A2:A9)", E2: "=COUNTA(C2#)" },
    hiddenSeedPatches: [
      { seedName: "Divisi baru Legal ditambahkan", cellPatches: { A4: "Legal" }, checkCells: ["E2"] },
    ],
    astChecks: { requiredFunctions: ["UNIQUE", "COUNTA"] },
  },
  {
    parentMissionId: "t4-unique-spill-count",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Kombinasikan SORT(UNIQUE(...)) agar daftar otomatis rapi A→Z + hitung dinamis dengan COUNTA(C2#)!",
    titleId: "SORT + UNIQUE Daftar Terurut A-Z & Spill Count",
    subtitleId: "Bungkus UNIQUE dengan SORT agar dropdown/daftar cabang otomatis urut alfabetis.",
    businessContextMd:
      "**Kasus Kompleks!** Di `C2`, ekstrak daftar kota unik dari `A2:A9` sekaligus **mengurutkannya A→Z** dengan `=SORT(UNIQUE(A2:A9))`, lalu hitung panjang dinamisnya di `E2` memakai `=COUNTA(C2#)`!",
    estimatedMinutes: 6,
    tags: ["SORT", "UNIQUE", "Spill #", "Kompleks"],
    initialWorkbook: {
      activeSheet: "SortedUnique",
      sheets: [
        {
          name: "SortedUnique",
          rows: 10,
          cols: 6,
          cells: {
            A1: { raw: "Kota Asal", header: true, bold: true },
            C1: { raw: "Kota Unik (A-Z)", header: true, bold: true },
            E1: { raw: "Total Kota", header: true, bold: true, align: "right" },
            A2: { raw: "Surabaya" },
            A3: { raw: "Bandung" },
            A4: { raw: "Medan" },
            A5: { raw: "Bandung" },
            A6: { raw: "Bali" },
            A7: { raw: "Jakarta" },
            A8: { raw: "Medan" },
            A9: { raw: "Surabaya" },
            C2: { raw: null },
            E2: { raw: null, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis SORT(UNIQUE(A2:A9)) di C2 dan COUNTA(C2#) di E2",
        targetRange: "C2:E2",
        instructionMd: "Di `C2` ketik `=SORT(UNIQUE(A2:A9))` dan di `E2` ketik `=COUNTA(C2#)`.",
        staticHints: [
          "SORT tanpa argumen ke-2/ke-3 secara default mengurutkan kolom 1 secara menaik (A→Z).",
          "Operator C2# otomatis merujuk seluruh panjang array hasil spill.",
          "C2: =SORT(UNIQUE(❬range❭)) | E2: =COUNTA(❬sel_spill❭#)",
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "C6", "E2"],
    expectedFormulasCanonical: { C2: "=SORT(UNIQUE(A2:A9))", E2: "=COUNTA(C2#)" },
    hiddenSeedPatches: [
      { seedName: "Kota baru Aceh muncul di urutan teratas", cellPatches: { A5: "Aceh" }, checkCells: ["C2", "E2"] },
    ],
    astChecks: { requiredFunctions: ["SORT", "UNIQUE", "COUNTA"] },
  },

  // Boss 4 t4-let-pph-diskon
  {
    parentMissionId: "t4-let-pph-diskon",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "4 produk alat medis dengan ambang diskon 15% untuk subtotal >= Rp 2.000.000.",
    titleId: "Grosir Alat Medis dengan Variabel LET (15%)",
    subtitleId: "Simpan subtotal sekali di variabel LET lalu terapkan diskon 15% jika >= 2 juta.",
    businessContextMd:
      "Distributor alat medis memberi diskon **15%** bila subtotal (`Qty × Harga`) mencapai `>= 2.000.000`, selain itu `0%`. Gunakan **`LET`** pada `D2:D5`.",
    estimatedMinutes: 7,
    tags: ["LET", "IF", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "AlatMedis",
      sheets: [
        {
          name: "AlatMedis",
          rows: 7,
          cols: 5,
          cells: {
            A1: { raw: "Alat Medis", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga", header: true, bold: true, align: "right" },
            D1: { raw: "Total Bersih", header: true, bold: true, align: "right" },
            A2: { raw: "Stetoskop Pro" },
            B2: { raw: 4, align: "right" },
            C2: { raw: 650000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Tensimeter" },
            B3: { raw: 3, align: "right" },
            C3: { raw: 420000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Oximeter Box" },
            B4: { raw: 10, align: "right" },
            C4: { raw: 210000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Termometer IR" },
            B5: { raw: 5, align: "right" },
            C5: { raw: 350000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis LET dengan diskon 15% (>=2jt) di D2:D5",
        targetRange: "D2:D5",
        instructionMd:
          "Di `D2` tulis `=LET(sub,B2*C2,d,IF(sub>=2000000,0.15,0),sub*(1-d))` lalu autofill ke `D5`.",
        staticHints: [
          "Definisikan variabel sub = B2*C2 dan d = IF(sub>=2000000, 0.15, 0).",
          "Ekspresi akhir LET mengembalikan sub*(1-d).",
          "=LET(sub, ❬qty*harga❭, d, IF(sub>=2000000, 0.15, 0), sub*(1-d))",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5"],
    expectedFormulasCanonical: {
      D2: "=LET(sub,B2*C2,d,IF(sub>=2000000,0.15,0),sub*(1-d))",
      D3: "=LET(sub,B3*C3,d,IF(sub>=2000000,0.15,0),sub*(1-d))",
      D4: "=LET(sub,B4*C4,d,IF(sub>=2000000,0.15,0),sub*(1-d))",
      D5: "=LET(sub,B5*C5,d,IF(sub>=2000000,0.15,0),sub*(1-d))",
    },
    hiddenSeedPatches: [
      { seedName: "Tensimeter naik jadi 5 unit (lewat 2jt)", cellPatches: { B3: 5 }, checkCells: ["D3"] },
    ],
    astChecks: { requiredFunctions: ["LET", "IF"], requireAnchorInvarianceOnRange: "D2:D5" },
  },
  {
    parentMissionId: "t4-let-pph-diskon",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "LET + IFS diskon bertingkat (15% / 5% / 0%) + PPN terkunci ($F$1) — arsitektur Excel 365 bersih!",
    titleId: "LET Bertingkat: Diskon 3 Tier (IFS) + PPN $F$1",
    subtitleId: "Gabungkan LET, IFS, dan referensi absolut $F$1 untuk kalkulasi harga B2B.",
    businessContextMd:
      "**Kasus Kompleks!** Di `D2:D5`, gunakan **`LET`** + **`IFS`**: simpan `sub = B2*C2`, lalu tentukan diskon bertingkat `d` (`>=3.000.000` → `15%`, `>=1.000.000` → `5%`, selain itu `0%`), dan kembalikan `sub*(1-d)*(1+$F$1)` dengan tarif PPN di `$F$1`!",
    estimatedMinutes: 8,
    tags: ["LET", "IFS", "F4", "Kompleks"],
    initialWorkbook: {
      activeSheet: "GrosirPro",
      sheets: [
        {
          name: "GrosirPro",
          rows: 7,
          cols: 6,
          cells: {
            A1: { raw: "Item", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga", header: true, bold: true, align: "right" },
            D1: { raw: "Final + PPN", header: true, bold: true, align: "right" },
            E1: { raw: "PPN", bold: true },
            F1: { raw: 0.11, format: "percent", bold: true, align: "right" },
            A2: { raw: "Server Rack" },
            B2: { raw: 2, align: "right" },
            C2: { raw: 2000000, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Switch 24P" },
            B3: { raw: 1, align: "right" },
            C3: { raw: 1500000, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Kabel LAN Box" },
            B4: { raw: 2, align: "right" },
            C4: { raw: 380000, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Router Enterprise" },
            B5: { raw: 3, align: "right" },
            C5: { raw: 1200000, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tulis LET + IFS + $F$1 di D2:D5",
        targetRange: "D2:D5",
        instructionMd:
          "Ketik `=LET(sub,B2*C2,d,IFS(sub>=3000000,0.15,sub>=1000000,0.05,TRUE,0),sub*(1-d)*(1+$F$1))` di `D2` lalu autofill ke `D5`.",
        staticHints: [
          "Jangan hardcode 0.11 — rujuk sel PPN $F$1 dengan kunci F4.",
          "IFS mengevaluasi ambang 3jt dulu, lalu 1jt, lalu default TRUE -> 0.",
          "=LET(sub, ❬b*c❭, d, IFS(sub>=3000000, 0.15, sub>=1000000, 0.05, TRUE, 0), sub*(1-d)*(1+$❬ppn❭))",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5"],
    expectedFormulasCanonical: {
      D2: "=LET(sub,B2*C2,d,IFS(sub>=3000000,0.15,sub>=1000000,0.05,TRUE,0),sub*(1-d)*(1+$F$1))",
      D3: "=LET(sub,B3*C3,d,IFS(sub>=3000000,0.15,sub>=1000000,0.05,TRUE,0),sub*(1-d)*(1+$F$1))",
      D4: "=LET(sub,B4*C4,d,IFS(sub>=3000000,0.15,sub>=1000000,0.05,TRUE,0),sub*(1-d)*(1+$F$1))",
      D5: "=LET(sub,B5*C5,d,IFS(sub>=3000000,0.15,sub>=1000000,0.05,TRUE,0),sub*(1-d)*(1+$F$1))",
    },
    hiddenSeedPatches: [
      { seedName: "PPN naik menjadi 12%", cellPatches: { F1: 0.12 }, checkCells: ["D2", "D4"] },
    ],
    astChecks: {
      requiredFunctions: ["LET", "IFS"],
      forbiddenNumericLiterals: [0.11, 1.11],
      requireAnchorInvarianceOnRange: "D2:D5",
    },
  },

  // 4.3 t4-textsplit-ekstrak-sku
  {
    parentMissionId: "t4-textsplit-ekstrak-sku",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Pemisah garis miring (\"/\") pada resi ekspedisi (JNE/BDG/2026/7710).",
    titleId: "Parsing Resi Ekspedisi Pemisah '/' (TEXTSPLIT)",
    subtitleId: "Pecah kode resi bergaris miring '/' ke 4 kolom dan ekstrak kurir & nomor akhir.",
    businessContextMd:
      "Sistem ekspedisi memakai pemisah **`/`**. Di `B2`, pecah `A2` (`\"JNE/BDG/2026/7710\"`) memakai `TEXTSPLIT(A2,\"/\")`. Di `B3` dan `C3`, ekstrak kurir (`TEXTBEFORE`) dan nomor akhir (`TEXTAFTER(..., -1)`) dari `A3`.",
    estimatedMinutes: 5,
    tags: ["TEXTSPLIT", "TEXTBEFORE", "TEXTAFTER", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Resi",
      sheets: [
        {
          name: "Resi",
          rows: 6,
          cols: 6,
          cells: {
            A1: { raw: "Kode Resi", header: true, bold: true },
            B1: { raw: "Kurir / Spill", header: true, bold: true },
            C1: { raw: "Kota / Akhir", header: true, bold: true },
            D1: { raw: "Tahun", header: true, bold: true },
            E1: { raw: "Nomor", header: true, bold: true },
            A2: { raw: "JNE/BDG/2026/7710" },
            B2: { raw: null },
            C2: { raw: null },
            D2: { raw: null },
            E2: { raw: null },
            A3: { raw: "SICEPAT/JKT/2026/9921" },
            B3: { raw: null },
            C3: { raw: null },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Pecah A2 di B2 dan ekstrak segmen A3 di B3:C3",
        targetRange: "B2:C3",
        instructionMd:
          "Di `B2` ketik `=TEXTSPLIT(A2,\"/\")`, di `B3` ketik `=TEXTBEFORE(A3,\"/\")`, dan di `C3` ketik `=TEXTAFTER(A3,\"/\",-1)`.",
        staticHints: [
          "Delimiter pada kasus ini adalah garis miring \"/\".",
          "Argumen -1 pada TEXTAFTER mengambil potongan setelah '/' paling kanan.",
          'B2: =TEXTSPLIT(❬sel❭,"/") | B3: =TEXTBEFORE(❬sel❭,"/") | C3: =TEXTAFTER(❬sel❭,"/",-1)',
        ],
      },
    ],
    targetCells: ["B2", "C2", "D2", "E2", "B3", "C3"],
    expectedFormulasCanonical: {
      B2: '=TEXTSPLIT(A2,"/")',
      B3: '=TEXTBEFORE(A3,"/")',
      C3: '=TEXTAFTER(A3,"/",-1)',
    },
    hiddenSeedPatches: [
      { seedName: "Resi berubah cabang SBY", cellPatches: { A2: "JNE/SBY/2026/1120" }, checkCells: ["C2", "E2"] },
    ],
    astChecks: { requiredFunctions: ["TEXTSPLIT", "TEXTBEFORE", "TEXTAFTER"] },
  },
  {
    parentMissionId: "t4-textsplit-ekstrak-sku",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "SKU 5 segmen (spill B2:F2) + TEXTBEFORE instance ke-2 (\"SKU-ELK\") & TEXTAFTER instance ke-3!",
    titleId: "Parsing SKU 5 Segmen + Instance Ke-N (TEXTBEFORE/AFTER)",
    subtitleId: "Gunakan parameter instance_num (+2 dan -2) untuk memotong kode SKU bertingkat.",
    businessContextMd:
      "**Kasus Kompleks!** Di `B2`, pecah 5 segmen `A2` (`\"SKU-ELK-JKT-2026-8841\"`) memakai `=TEXTSPLIT(A2,\"-\")` (spill ke `B2:F2`). Pada `A3`, ambil **2 segmen awal** di `B3` memakai `=TEXTBEFORE(A3,\"-\",2)` dan **2 segmen akhir** di `C3` memakai `=TEXTAFTER(A3,\"-\",-2)`!",
    estimatedMinutes: 7,
    tags: ["TEXTSPLIT 5-Segmen", "instance_num", "Kompleks"],
    initialWorkbook: {
      activeSheet: "SkuPro",
      sheets: [
        {
          name: "SkuPro",
          rows: 6,
          cols: 7,
          cells: {
            A1: { raw: "Kode SKU 5 Segmen", header: true, bold: true },
            B1: { raw: "S1 / 2 Awal", header: true, bold: true },
            C1: { raw: "S2 / 2 Akhir", header: true, bold: true },
            D1: { raw: "Cabang", header: true, bold: true },
            E1: { raw: "Tahun", header: true, bold: true },
            F1: { raw: "Urut", header: true, bold: true },
            A2: { raw: "SKU-ELK-JKT-2026-8841" },
            B2: { raw: null },
            C2: { raw: null },
            D2: { raw: null },
            E2: { raw: null },
            F2: { raw: null },
            A3: { raw: "SKU-FSH-BDG-2026-3305" },
            B3: { raw: null },
            C3: { raw: null },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Spill 5 segmen di B2 dan potong 2 segmen di B3:C3",
        targetRange: "B2:C3",
        instructionMd:
          "Di `B2` tulis `=TEXTSPLIT(A2,\"-\")`, di `B3` tulis `=TEXTBEFORE(A3,\"-\",2)`, dan di `C3` tulis `=TEXTAFTER(A3,\"-\",-2)`.",
        staticHints: [
          "instance_num = 2 mengambil semua teks sebelum tanda '-' ke-2.",
          "instance_num = -2 mengambil semua teks setelah tanda '-' ke-2 dari kanan.",
          'B2: =TEXTSPLIT(❬sel❭,"-") | B3: =TEXTBEFORE(❬sel❭,"-",2) | C3: =TEXTAFTER(❬sel❭,"-",-2)',
        ],
      },
    ],
    targetCells: ["B2", "C2", "D2", "E2", "F2", "B3", "C3"],
    expectedFormulasCanonical: {
      B2: '=TEXTSPLIT(A2,"-")',
      B3: '=TEXTBEFORE(A3,"-",2)',
      C3: '=TEXTAFTER(A3,"-",-2)',
    },
    hiddenSeedPatches: [
      { seedName: "A3 berubah tahun 2027 nomor 9901", cellPatches: { A3: "SKU-FSH-BDG-2027-9901" }, checkCells: ["B3", "C3"] },
    ],
    astChecks: { requiredFunctions: ["TEXTSPLIT", "TEXTBEFORE", "TEXTAFTER"] },
  },

  // ===================== TIER 5 BRANCHES =====================
  // 5.2 t5-simulasi-kpr-pmt
  {
    parentMissionId: "t5-simulasi-kpr-pmt",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Kredit kendaraan niaga 3 tenor (3, 4, 5 tahun) dengan suku bunga 11%/tahun di $F$2.",
    titleId: "Simulasi Kredit Armada Niaga (PMT 3–5 Thn)",
    subtitleId: "Hitung cicilan bulanan armada logistik untuk tenor 3, 4, dan 5 tahun.",
    businessContextMd:
      "Perusahaan logistik mensimulasikan kredit truk box Rp 320 juta dengan bunga **11%/tahun** (`$F$2`) untuk tenor `3`, `4`, dan `5` tahun. Hitung cicilan bulanan positif di `D2:D4` memakai `-PMT($F$2/12, C2*12, B2)`.",
    estimatedMinutes: 6,
    tags: ["PMT", "Kredit Armada", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Armada",
      sheets: [
        {
          name: "Armada",
          rows: 7,
          cols: 6,
          cells: {
            A1: { raw: "Opsi Tenor", header: true, bold: true },
            B1: { raw: "Pokok Kredit", header: true, bold: true, align: "right" },
            C1: { raw: "Tenor (Thn)", header: true, bold: true, align: "right" },
            D1: { raw: "Cicilan/Bln", header: true, bold: true, align: "right" },
            E1: { raw: "Asumsi", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Bunga / Thn", bold: true },
            F2: { raw: 0.11, format: "percent", bold: true, align: "right" },
            A2: { raw: "Cepat 3 Thn" },
            B2: { raw: 320000000, format: "currency_idr", align: "right" },
            C2: { raw: 3, align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Standar 4 Thn" },
            B3: { raw: 320000000, format: "currency_idr", align: "right" },
            C3: { raw: 4, align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Ringan 5 Thn" },
            B4: { raw: 320000000, format: "currency_idr", align: "right" },
            C4: { raw: 5, align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung cicilan bulanan PMT di D2:D4",
        targetRange: "D2:D4",
        instructionMd: "Di `D2` ketik `=-PMT($F$2/12,C2*12,B2)` lalu autofill ke `D4`.",
        staticHints: [
          "Konversi bunga tahunan ke bulanan (/12) dan tenor tahun ke bulan (*12).",
          "Kunci $F$2 dengan F4 dan beri tanda minus di depan PMT.",
          "=-PMT($❬bunga❭/12, ❬tenor❭*12, ❬pokok❭)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4"],
    expectedFormulasCanonical: {
      D2: "=-PMT($F$2/12,C2*12,B2)",
      D3: "=-PMT($F$2/12,C3*12,B3)",
      D4: "=-PMT($F$2/12,C4*12,B4)",
    },
    hiddenSeedPatches: [
      { seedName: "Bunga turun jadi 9%", cellPatches: { F2: 0.09 }, checkCells: ["D2", "D4"] },
    ],
    astChecks: {
      requiredFunctions: ["PMT"],
      forbiddenNumericLiterals: [0.11],
      requireAnchorInvarianceOnRange: "D2:D4",
    },
  },
  {
    parentMissionId: "t5-simulasi-kpr-pmt",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Simulasi KPR dengan Uang Muka/DP ($F$3 = 20%) + Total Pembayaran Selama Tenor (E2:E5) untuk 4 tenor!",
    titleId: "KPR Lengkap: Harga Rumah − DP ($F$3) & Total Bayar",
    subtitleId: "Hitung cicilan atas Plafon (Harga × (1−DP)) lalu hitung total uang yang dibayar hingga lunas.",
    businessContextMd:
      "**Kasus Kompleks!** Harga rumah di `B2:B5`, **Bunga Tahunan** di `$G$2` (`8.5%`), dan **DP** di `$G$3` (`20%`). Di `D2:D5`, hitung cicilan bulanan `=-PMT($G$2/12,C2*12,B2*(1-$G$3))`. Di `E2:E5`, hitung **Total Pembayaran Selama Tenor** (`=D2*C2*12`)!",
    estimatedMinutes: 8,
    tags: ["PMT + DP", "Total Bayar", "Double F4", "Kompleks"],
    initialWorkbook: {
      activeSheet: "KprPro",
      sheets: [
        {
          name: "KprPro",
          rows: 8,
          cols: 7,
          cells: {
            A1: { raw: "Paket", header: true, bold: true },
            B1: { raw: "Harga Rumah", header: true, bold: true, align: "right" },
            C1: { raw: "Tenor (Thn)", header: true, bold: true, align: "right" },
            D1: { raw: "Cicilan/Bln", header: true, bold: true, align: "right" },
            E1: { raw: "Total Bayar", header: true, bold: true, align: "right" },
            F1: { raw: "Asumsi", header: true, bold: true },
            G1: { raw: "Nilai", header: true, bold: true, align: "right" },
            F2: { raw: "Bunga / Thn", bold: true },
            G2: { raw: 0.085, format: "percent", bold: true, align: "right" },
            F3: { raw: "Uang Muka (DP)", bold: true },
            G3: { raw: 0.2, format: "percent", bold: true, align: "right" },
            A2: { raw: "Tenor 10 Thn" },
            B2: { raw: 900000000, format: "currency_idr", align: "right" },
            C2: { raw: 10, align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            E2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "Tenor 15 Thn" },
            B3: { raw: 900000000, format: "currency_idr", align: "right" },
            C3: { raw: 15, align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: null, format: "currency_idr", align: "right" },
            A4: { raw: "Tenor 20 Thn" },
            B4: { raw: 900000000, format: "currency_idr", align: "right" },
            C4: { raw: 20, align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: null, format: "currency_idr", align: "right" },
            A5: { raw: "Tenor 25 Thn" },
            B5: { raw: 900000000, format: "currency_idr", align: "right" },
            C5: { raw: 25, align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: null, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung Cicilan Bulanan dengan DP di D2:D5",
        targetRange: "D2:D5",
        instructionMd: "Ketik `=-PMT($G$2/12,C2*12,B2*(1-$G$3))` di `D2` lalu autofill ke `D5`.",
        staticHints: [
          "Pokok pinjaman (plafon) = Harga Rumah × (1 - DP).",
          "Kunci kedua asumsi $G$2 (Bunga) dan $G$3 (DP).",
          "=-PMT($❬bunga❭/12, ❬tenor❭*12, ❬harga❭*(1-$❬dp❭))",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Total Pembayaran Selama Tenor di E2:E5",
        targetRange: "E2:E5",
        instructionMd: "Di `E2` ketik `=D2*C2*12` lalu autofill hingga `E5` untuk melihat efek bunga jangka panjang.",
        staticHints: [
          "Total bayar = Cicilan per bulan × jumlah total bulan (Tenor × 12).",
          "Kalikan D2 dengan C2*12.",
          "=❬cicilan❭*❬tenor❭*12",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "E2", "E3", "E4", "E5"],
    expectedFormulasCanonical: {
      D2: "=-PMT($G$2/12,C2*12,B2*(1-$G$3))",
      D3: "=-PMT($G$2/12,C3*12,B3*(1-$G$3))",
      D4: "=-PMT($G$2/12,C4*12,B4*(1-$G$3))",
      D5: "=-PMT($G$2/12,C5*12,B5*(1-$G$3))",
      E2: "=D2*C2*12",
      E3: "=D3*C3*12",
      E4: "=D4*C4*12",
      E5: "=D5*C5*12",
    },
    hiddenSeedPatches: [
      { seedName: "DP dinaikkan jadi 30%", cellPatches: { G3: 0.3 }, checkCells: ["D2", "E2"] },
    ],
    astChecks: {
      requiredFunctions: ["PMT"],
      forbiddenNumericLiterals: [0.085, 0.2],
      requireAnchorInvarianceOnRange: "D2:D5",
    },
  },

  // 5.2 t5-kelayakan-investasi-npv-irr
  {
    parentMissionId: "t5-kelayakan-investasi-npv-irr",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Ekspansi cabang kafe 4 tahun arus kas (Capex -250jt, Discount Rate 12%).",
    titleId: "Kelayakan Ekspansi Cabang Kafe 4 Tahun (NPV & IRR)",
    subtitleId: "Evaluasi proyek 4 tahun dengan Capex Rp 250 juta & biaya modal 12%.",
    businessContextMd:
      "Buka cabang kafe baru membutuhkan Capex `Rp 250 juta` (`B2 = -250.000.000`) dengan proyeksi arus kas Tahun 1–4 (`B3:B6`) dan Discount Rate `12%` (`E1`). Hitung **NPV** di `D2` dan **IRR** di `D3`.",
    estimatedMinutes: 7,
    tags: ["NPV", "IRR", "DCF 4-Thn", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "Ekspansi",
      sheets: [
        {
          name: "Ekspansi",
          rows: 8,
          cols: 5,
          cells: {
            A1: { raw: "Periode", header: true, bold: true },
            B1: { raw: "Arus Kas", header: true, bold: true, align: "right" },
            C1: { raw: "Evaluasi", header: true, bold: true },
            D1: { raw: "Discount Rate", header: true, bold: true },
            E1: { raw: 0.12, format: "percent", bold: true, align: "right" },
            A2: { raw: "Tahun 0 (Capex)" },
            B2: { raw: -250000000, format: "currency_idr", align: "right" },
            C2: { raw: "NPV Bersih", bold: true },
            D2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: "Tahun 1" },
            B3: { raw: 75000000, format: "currency_idr", align: "right" },
            C3: { raw: "IRR Proyek", bold: true },
            D3: { raw: null, format: "percent", bold: true, align: "right" },
            A4: { raw: "Tahun 2" },
            B4: { raw: 95000000, format: "currency_idr", align: "right" },
            A5: { raw: "Tahun 3" },
            B5: { raw: 110000000, format: "currency_idr", align: "right" },
            A6: { raw: "Tahun 4" },
            B6: { raw: 120000000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung NPV di D2 (B3:B6 di dalam, +B2 di luar) dan IRR di D3",
        targetRange: "D2:D3",
        instructionMd: "Di `D2` tulis `=NPV(E1,B3:B6)+B2`, dan di `D3` tulis `=IRR(B2:B6)`.",
        staticHints: [
          "Tahun 0 (B2) wajib dijumlahkan di luar fungsi NPV Excel.",
          "IRR menggunakan seluruh rentang dari Tahun 0 sampai Tahun 4 (B2:B6).",
          "D2: =NPV(❬rate❭, ❬cf1_4❭)+❬cf0❭ | D3: =IRR(❬cf0_4❭)",
        ],
      },
    ],
    targetCells: ["D2", "D3"],
    expectedFormulasCanonical: {
      D2: "=NPV(E1,B3:B6)+B2",
      D3: "=IRR(B2:B6)",
    },
    hiddenSeedPatches: [
      { seedName: "Biaya modal naik ke 18%", cellPatches: { E1: 0.18 }, checkCells: ["D2"] },
    ],
    astChecks: { requiredFunctions: ["NPV", "IRR"], forbiddenNumericLiterals: [0.12] },
  },
  {
    parentMissionId: "t5-kelayakan-investasi-npv-irr",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Komparasi Capital Budgeting 2 proyek kompetitor (Proyek A vs B) + Keputusan otomatis IF berdasarkan NPV tertinggi!",
    titleId: "Capital Budgeting: Komparasi Proyek A vs B (NPV, IRR, IF)",
    subtitleId: "Bandingkan 2 alternatif investasi secara paralel lalu pilih proyek bernilai NPV lebih besar.",
    businessContextMd:
      "**Kasus Kompleks!** Bandingkan **Proyek A** (`B2:B6`) vs **Proyek B** (`C2:C6`) dengan Discount Rate **`11%` (`$F$1`)**: hitung NPV & IRR masing-masing di `F2:G3`, lalu buat keputusan otomatis di `F4`: `=IF(F2>G2,\"Proyek A\",\"Proyek B\")`!",
    estimatedMinutes: 9,
    tags: ["Capital Budgeting", "NPV", "IRR", "IF", "Kompleks"],
    initialWorkbook: {
      activeSheet: "KomparasiDCF",
      sheets: [
        {
          name: "KomparasiDCF",
          rows: 8,
          cols: 7,
          cells: {
            A1: { raw: "Periode", header: true, bold: true },
            B1: { raw: "Proyek A", header: true, bold: true, align: "right" },
            C1: { raw: "Proyek B", header: true, bold: true, align: "right" },
            E1: { raw: "Discount Rate", header: true, bold: true },
            F1: { raw: 0.11, format: "percent", bold: true, align: "right" },
            G1: { raw: "Proyek B", header: true, bold: true, align: "right" },
            A2: { raw: "Tahun 0" },
            B2: { raw: -150000000, format: "currency_idr", align: "right" },
            C2: { raw: -180000000, format: "currency_idr", align: "right" },
            E2: { raw: "NPV Bersih", bold: true },
            F2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            G2: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A3: { raw: "Tahun 1" },
            B3: { raw: 55000000, format: "currency_idr", align: "right" },
            C3: { raw: 50000000, format: "currency_idr", align: "right" },
            E3: { raw: "IRR Proyek", bold: true },
            F3: { raw: null, format: "percent", bold: true, align: "right" },
            G3: { raw: null, format: "percent", bold: true, align: "right" },
            A4: { raw: "Tahun 2" },
            B4: { raw: 60000000, format: "currency_idr", align: "right" },
            C4: { raw: 75000000, format: "currency_idr", align: "right" },
            E4: { raw: "Rekomendasi", bold: true },
            F4: { raw: null, bold: true, align: "center" },
            A5: { raw: "Tahun 3" },
            B5: { raw: 65000000, format: "currency_idr", align: "right" },
            C5: { raw: 90000000, format: "currency_idr", align: "right" },
            A6: { raw: "Tahun 4" },
            B6: { raw: 50000000, format: "currency_idr", align: "right" },
            C6: { raw: 105000000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Hitung NPV (F2, G2) dan IRR (F3, G3) untuk Proyek A & B",
        targetRange: "F2:G3",
        instructionMd:
          "Isi `F2` (`=NPV($F$1,B3:B6)+B2`), `G2` (`=NPV($F$1,C3:C6)+C2`), `F3` (`=IRR(B2:B6)`), dan `G3` (`=IRR(C2:C6)`).",
        staticHints: [
          "Kunci $F$1 agar rate dapat dipakai ulang untuk Proyek A dan Proyek B.",
          "Ingat: Tahun 0 (+B2 / +C2) selalu di luar fungsi NPV.",
          "F2: =NPV($F$1,❬A1_4❭)+❬A0❭ | G2: =NPV($F$1,❬B1_4❭)+❬B0❭",
        ],
      },
      {
        id: "s2",
        titleId: "Pilih proyek terbaik di F4 memakai IF",
        targetRange: "F4",
        instructionMd: "Di `F4`, ketik `=IF(F2>G2,\"Proyek A\",\"Proyek B\")`.",
        staticHints: [
          "Proyek terbaik menurut standar Finance adalah yang memiliki NPV lebih tinggi.",
          "Bandingkan F2>G2 di dalam IF.",
          '=IF(❬npv_a❭>❬npv_b❭, "Proyek A", "Proyek B")',
        ],
      },
    ],
    targetCells: ["F2", "G2", "F3", "G3", "F4"],
    expectedFormulasCanonical: {
      F2: "=NPV($F$1,B3:B6)+B2",
      G2: "=NPV($F$1,C3:C6)+C2",
      F3: "=IRR(B2:B6)",
      G3: "=IRR(C2:C6)",
      F4: '=IF(F2>G2,"Proyek A","Proyek B")',
    },
    hiddenSeedPatches: [
      { seedName: "Arus kas Tahun 4 Proyek B turun drastis -> Proyek A menang", cellPatches: { C6: 10000000 }, checkCells: ["G2", "F4"] },
    ],
    astChecks: { requiredFunctions: ["NPV", "IRR", "IF"], forbiddenNumericLiterals: [0.11] },
  },

  // ===================== BROKEN SHEET CLINIC BRANCHES =====================
  // Clinic 1: clinic-spasi-na
  {
    parentMissionId: "clinic-spasi-na",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "5 kode karyawan impor HR penuh spasi tersembunyi di depan & belakang yang memicu #N/A.",
    titleId: "Clinic #1B — #N/A Data Karyawan Impor HR (5 Baris)",
    subtitleId: "Perbaiki XLOOKUP gaji 5 karyawan yang gagal karena spasi tak kasatmata.",
    businessContextMd:
      "**Kasus Forensik Variasi!** Kelima rumus `XLOOKUP` di `B2:B6` menghasilkan `#N/A` karena kode karyawan di `A2:A6` mengandung spasi ekstra. Bungkus `A2` dengan `TRIM(...)` lalu autofill hingga `B6`.",
    estimatedMinutes: 6,
    tags: ["Clinic", "#N/A", "TRIM", "XLOOKUP", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "ClinicHR",
      sheets: [
        {
          name: "ClinicHR",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "NIK Impor", header: true, bold: true },
            B1: { raw: "Gaji (Rusak)", header: true, bold: true, align: "right" },
            D1: { raw: "Master NIK", header: true, bold: true },
            E1: { raw: "Gaji Pokok", header: true, bold: true, align: "right" },
            A2: { raw: "EMP-101  " },
            B2: { raw: "=XLOOKUP(A2,$D$2:$D$5,$E$2:$E$5)", format: "currency_idr", align: "right" },
            A3: { raw: "  EMP-102" },
            B3: { raw: "=XLOOKUP(A3,$D$2:$D$5,$E$2:$E$5)", format: "currency_idr", align: "right" },
            A4: { raw: " EMP-103 " },
            B4: { raw: "=XLOOKUP(A4,$D$2:$D$5,$E$2:$E$5)", format: "currency_idr", align: "right" },
            A5: { raw: "EMP-104   " },
            B5: { raw: "=XLOOKUP(A5,$D$2:$D$5,$E$2:$E$5)", format: "currency_idr", align: "right" },
            A6: { raw: " EMP-102  " },
            B6: { raw: "=XLOOKUP(A6,$D$2:$D$5,$E$2:$E$5)", format: "currency_idr", align: "right" },
            D2: { raw: "EMP-101" },
            E2: { raw: 7500000, format: "currency_idr", align: "right" },
            D3: { raw: "EMP-102" },
            E3: { raw: 9200000, format: "currency_idr", align: "right" },
            D4: { raw: "EMP-103" },
            E4: { raw: 8400000, format: "currency_idr", align: "right" },
            D5: { raw: "EMP-104" },
            E5: { raw: 11000000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Bungkus lookup_value dengan TRIM di B2:B6",
        targetRange: "B2:B6",
        instructionMd: "Ubah `B2` menjadi `=XLOOKUP(TRIM(A2),$D$2:$D$5,$E$2:$E$5)` lalu autofill ke `B6`.",
        staticHints: [
          "Spasi di depan/belakang NIK membuat panjang teks tidak sama dengan Master.",
          "Gunakan TRIM(A2) di argumen pertama XLOOKUP.",
          "=XLOOKUP(TRIM(❬nik❭), $❬master_nik❭, $❬master_gaji❭)",
        ],
      },
    ],
    targetCells: ["B2", "B3", "B4", "B5", "B6"],
    expectedFormulasCanonical: {
      B2: "=XLOOKUP(TRIM(A2),$D$2:$D$5,$E$2:$E$5)",
      B3: "=XLOOKUP(TRIM(A3),$D$2:$D$5,$E$2:$E$5)",
      B4: "=XLOOKUP(TRIM(A4),$D$2:$D$5,$E$2:$E$5)",
      B5: "=XLOOKUP(TRIM(A5),$D$2:$D$5,$E$2:$E$5)",
      B6: "=XLOOKUP(TRIM(A6),$D$2:$D$5,$E$2:$E$5)",
    },
    hiddenSeedPatches: [
      { seedName: "EMP-104 dengan 3 spasi di depan", cellPatches: { A2: "   EMP-104 " }, checkCells: ["B2"] },
    ],
    astChecks: { requiredFunctions: ["XLOOKUP", "TRIM"], requireAnchorInvarianceOnRange: "B2:B6" },
  },
  {
    parentMissionId: "clinic-spasi-na",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Spasi tersembunyi + 1 SKU memang tak terdaftar (butuh TRIM + fallback 0) agar kolom Subtotal D2:D6 & Total D7 sembuh!",
    titleId: "Clinic #1C — Domino #N/A: TRIM + Fallback 0 + Subtotal",
    subtitleId: "Sembuhkan spasi tersembunyi sekaligus kode tak terdaftar agar Grand Total tidak lagi #N/A.",
    businessContextMd:
      "**Kasus Forensik Kompleks!** `A2:A6` memiliki spasi ekstra DAN `A5` (`SKU-999`) memang tidak ada di Master, sehingga `C2:C6`, `D2:D6`, dan `D7` semuanya rusak `#N/A`! Perbaiki `C2:C6` memakai `=XLOOKUP(TRIM(A2),$F$2:$F$4,$G$2:$G$4,0)` agar seluruh tabel & `D7` pulih!",
    estimatedMinutes: 7,
    tags: ["Clinic", "#N/A", "TRIM", "Fallback 0", "Kompleks"],
    initialWorkbook: {
      activeSheet: "ClinicDomino",
      sheets: [
        {
          name: "ClinicDomino",
          rows: 9,
          cols: 7,
          cells: {
            A1: { raw: "SKU Kotor", header: true, bold: true },
            B1: { raw: "Qty", header: true, bold: true, align: "right" },
            C1: { raw: "Harga (Rusak)", header: true, bold: true, align: "right" },
            D1: { raw: "Subtotal", header: true, bold: true, align: "right" },
            F1: { raw: "Master SKU", header: true, bold: true },
            G1: { raw: "Harga", header: true, bold: true, align: "right" },
            A2: { raw: "SKU-01 " },
            B2: { raw: 3, align: "right" },
            C2: { raw: "=XLOOKUP(A2,$F$2:$F$4,$G$2:$G$4)", format: "currency_idr", align: "right" },
            D2: { raw: "=B2*C2", format: "currency_idr", align: "right" },
            A3: { raw: " SKU-02" },
            B3: { raw: 2, align: "right" },
            C3: { raw: "=XLOOKUP(A3,$F$2:$F$4,$G$2:$G$4)", format: "currency_idr", align: "right" },
            D3: { raw: "=B3*C3", format: "currency_idr", align: "right" },
            A4: { raw: " SKU-03  " },
            B4: { raw: 4, align: "right" },
            C4: { raw: "=XLOOKUP(A4,$F$2:$F$4,$G$2:$G$4)", format: "currency_idr", align: "right" },
            D4: { raw: "=B4*C4", format: "currency_idr", align: "right" },
            A5: { raw: "SKU-999 " },
            B5: { raw: 1, align: "right" },
            C5: { raw: "=XLOOKUP(A5,$F$2:$F$4,$G$2:$G$4)", format: "currency_idr", align: "right" },
            D5: { raw: "=B5*C5", format: "currency_idr", align: "right" },
            A6: { raw: "  SKU-01" },
            B6: { raw: 5, align: "right" },
            C6: { raw: "=XLOOKUP(A6,$F$2:$F$4,$G$2:$G$4)", format: "currency_idr", align: "right" },
            D6: { raw: "=B6*C6", format: "currency_idr", align: "right" },
            A7: { raw: "Grand Total", bold: true },
            D7: { raw: "=SUM(D2:D6)", format: "currency_idr", bold: true, align: "right" },
            F2: { raw: "SKU-01" },
            G2: { raw: 50000, format: "currency_idr", align: "right" },
            F3: { raw: "SKU-02" },
            G3: { raw: 75000, format: "currency_idr", align: "right" },
            F4: { raw: "SKU-03" },
            G4: { raw: 100000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Perbaiki XLOOKUP di C2:C6 dengan TRIM dan fallback 0",
        targetRange: "C2:C6",
        instructionMd: "Ubah `C2` menjadi `=XLOOKUP(TRIM(A2),$F$2:$F$4,$G$2:$G$4,0)` lalu autofill ke `C6` — perhatikan `D2:D7` langsung sembuh!",
        staticHints: [
          "Ada dua akar masalah: spasi ekstra (butuh TRIM) dan SKU-999 yang tak ada di Master (butuh fallback 0).",
          "Gunakan angka 0 di argumen ke-4 XLOOKUP agar perkalian D5 (=B5*C5) tetap valid.",
          "=XLOOKUP(TRIM(❬sku❭), $❬m_sku❭, $❬m_harga❭, 0)",
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "C6", "D7"],
    expectedFormulasCanonical: {
      C2: "=XLOOKUP(TRIM(A2),$F$2:$F$4,$G$2:$G$4,0)",
      C3: "=XLOOKUP(TRIM(A3),$F$2:$F$4,$G$2:$G$4,0)",
      C4: "=XLOOKUP(TRIM(A4),$F$2:$F$4,$G$2:$G$4,0)",
      C5: "=XLOOKUP(TRIM(A5),$F$2:$F$4,$G$2:$G$4,0)",
      C6: "=XLOOKUP(TRIM(A6),$F$2:$F$4,$G$2:$G$4,0)",
      D7: "=SUM(D2:D6)",
    },
    hiddenSeedPatches: [
      { seedName: "SKU-02 dengan spasi depan-belakang", cellPatches: { A2: "  SKU-02  " }, checkCells: ["C2", "D7"] },
    ],
    astChecks: { requiredFunctions: ["XLOOKUP", "TRIM"], requireAnchorInvarianceOnRange: "C2:C6" },
  },

  // Clinic 2: clinic-vlookup-approx
  {
    parentMissionId: "clinic-vlookup-approx",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "5 kode obat apotek (2 kode tidak terdaftar) yang diam-diam salah harga akibat VLOOKUP approx.",
    titleId: "Clinic #2B — Silent Bug Harga Obat Apotek (5 Baris)",
    subtitleId: "Ganti VLOOKUP tanpa argumen ke-4 dengan XLOOKUP exact match & fallback \"Tidak Ada\".",
    businessContextMd:
      "**Kasus Forensik Variasi!** Resep obat `OBT-09` dan `OBT-02X` tidak ada di Master Apotek, namun `VLOOKUP` lama diam-diam meminjam harga obat lain! Migrasikan `B2:B6` ke `XLOOKUP` dengan fallback `\"Tidak Ada\"`.",
    estimatedMinutes: 6,
    tags: ["Clinic", "Silent Bug", "XLOOKUP", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "ApotekBug",
      sheets: [
        {
          name: "ApotekBug",
          rows: 8,
          cols: 6,
          cells: {
            A1: { raw: "Kode Obat", header: true, bold: true },
            B1: { raw: "Harga (Bug)", header: true, bold: true, align: "right" },
            D1: { raw: "Master Obat", header: true, bold: true },
            E1: { raw: "Harga", header: true, bold: true, align: "right" },
            A2: { raw: "OBT-01" },
            B2: { raw: "=VLOOKUP(A2,$D$2:$E$5,2)", format: "currency_idr", align: "right" },
            A3: { raw: "OBT-02X" },
            B3: { raw: "=VLOOKUP(A3,$D$2:$E$5,2)", format: "currency_idr", align: "right" },
            A4: { raw: "OBT-03" },
            B4: { raw: "=VLOOKUP(A4,$D$2:$E$5,2)", format: "currency_idr", align: "right" },
            A5: { raw: "OBT-09" },
            B5: { raw: "=VLOOKUP(A5,$D$2:$E$5,2)", format: "currency_idr", align: "right" },
            A6: { raw: "OBT-04" },
            B6: { raw: "=VLOOKUP(A6,$D$2:$E$5,2)", format: "currency_idr", align: "right" },
            D2: { raw: "OBT-01" },
            E2: { raw: 18000, format: "currency_idr", align: "right" },
            D3: { raw: "OBT-02" },
            E3: { raw: 32000, format: "currency_idr", align: "right" },
            D4: { raw: "OBT-03" },
            E4: { raw: 45000, format: "currency_idr", align: "right" },
            D5: { raw: "OBT-04" },
            E5: { raw: 72000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Migrasikan B2:B6 dari VLOOKUP ke XLOOKUP",
        targetRange: "B2:B6",
        instructionMd: "Di `B2` ketik `=XLOOKUP(A2,$D$2:$D$5,$E$2:$E$5,\"Tidak Ada\")` lalu autofill ke `B6`.",
        staticHints: [
          "Dilarang memakai VLOOKUP — ganti ke XLOOKUP modern.",
          "Sertakan \"Tidak Ada\" pada argumen ke-4.",
          '=XLOOKUP(❬kode❭, $❬m_kode❭, $❬m_harga❭, "Tidak Ada")',
        ],
      },
    ],
    targetCells: ["B2", "B3", "B4", "B5", "B6"],
    expectedFormulasCanonical: {
      B2: '=XLOOKUP(A2,$D$2:$D$5,$E$2:$E$5,"Tidak Ada")',
      B3: '=XLOOKUP(A3,$D$2:$D$5,$E$2:$E$5,"Tidak Ada")',
      B4: '=XLOOKUP(A4,$D$2:$D$5,$E$2:$E$5,"Tidak Ada")',
      B5: '=XLOOKUP(A5,$D$2:$D$5,$E$2:$E$5,"Tidak Ada")',
      B6: '=XLOOKUP(A6,$D$2:$D$5,$E$2:$E$5,"Tidak Ada")',
    },
    hiddenSeedPatches: [
      { seedName: "OBT-03B tak terdaftar harus jadi Tidak Ada", cellPatches: { A4: "OBT-03B" }, checkCells: ["B4"] },
    ],
    astChecks: {
      requiredFunctions: ["XLOOKUP"],
      forbiddenFunctions: ["VLOOKUP"],
      requireAnchorInvarianceOnRange: "B2:B6",
    },
  },
  {
    parentMissionId: "clinic-vlookup-approx",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Silent bug VLOOKUP menggembungkan Total Tagihan palsu di C7 — ganti ke XLOOKUP fallback 0 + SUM akurat!",
    titleId: "Clinic #2C — Audit Overbilling: VLOOKUP → XLOOKUP + Total",
    subtitleId: "Hentikan kebocoran tagihan fiktif akibat VLOOKUP approx dan hitung ulang Total Tagihan sah.",
    businessContextMd:
      "**Kasus Forensik Kompleks!** `B2:B6` memakai `VLOOKUP` tanpa `FALSE` sehingga 2 item batal (`SKU-99`, `SKU-02Z`) tetap tertagih harga fiktif di `C7`! Ganti `B2:B6` ke `=XLOOKUP(A2,$E$2:$E$5,$F$2:$F$5,0)` dan pastikan `B7` (`=SUM(B2:B6)`) menampilkan tagihan sah!",
    estimatedMinutes: 7,
    tags: ["Clinic", "Overbilling", "XLOOKUP", "SUM", "Kompleks"],
    initialWorkbook: {
      activeSheet: "AuditBill",
      sheets: [
        {
          name: "AuditBill",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Kode Item", header: true, bold: true },
            B1: { raw: "Tagihan (Bug)", header: true, bold: true, align: "right" },
            E1: { raw: "Master", header: true, bold: true },
            F1: { raw: "Harga", header: true, bold: true, align: "right" },
            A2: { raw: "SKU-01" },
            B2: { raw: "=VLOOKUP(A2,$E$2:$F$5,2)", format: "currency_idr", align: "right" },
            A3: { raw: "SKU-02Z" },
            B3: { raw: "=VLOOKUP(A3,$E$2:$F$5,2)", format: "currency_idr", align: "right" },
            A4: { raw: "SKU-03" },
            B4: { raw: "=VLOOKUP(A4,$E$2:$F$5,2)", format: "currency_idr", align: "right" },
            A5: { raw: "SKU-99" },
            B5: { raw: "=VLOOKUP(A5,$E$2:$F$5,2)", format: "currency_idr", align: "right" },
            A6: { raw: "SKU-04" },
            B6: { raw: "=VLOOKUP(A6,$E$2:$F$5,2)", format: "currency_idr", align: "right" },
            A7: { raw: "Total Tagihan Sah", bold: true },
            B7: { raw: "=SUM(B2:B6)", format: "currency_idr", bold: true, align: "right" },
            E2: { raw: "SKU-01" },
            F2: { raw: 100000, format: "currency_idr", align: "right" },
            E3: { raw: "SKU-02" },
            F3: { raw: 200000, format: "currency_idr", align: "right" },
            E4: { raw: "SKU-03" },
            F4: { raw: 350000, format: "currency_idr", align: "right" },
            E5: { raw: "SKU-04" },
            F5: { raw: 500000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Migrasikan B2:B6 ke XLOOKUP dengan fallback 0",
        targetRange: "B2:B6",
        instructionMd: "Di `B2` ketik `=XLOOKUP(A2,$E$2:$E$5,$F$2:$F$5,0)` lalu autofill ke `B6` agar item tak dikenal bernilai `0`.",
        staticHints: [
          "Fallback 0 memastikan SUM di B7 tidak error dan tidak menagih item fiktif.",
          "Gunakan $E$2:$E$5 dan $F$2:$F$5 terkunci absolut.",
          "=XLOOKUP(❬kode❭, $❬m_kode❭, $❬m_harga❭, 0)",
        ],
      },
    ],
    targetCells: ["B2", "B3", "B4", "B5", "B6", "B7"],
    expectedFormulasCanonical: {
      B2: "=XLOOKUP(A2,$E$2:$E$5,$F$2:$F$5,0)",
      B3: "=XLOOKUP(A3,$E$2:$E$5,$F$2:$F$5,0)",
      B4: "=XLOOKUP(A4,$E$2:$E$5,$F$2:$F$5,0)",
      B5: "=XLOOKUP(A5,$E$2:$E$5,$F$2:$F$5,0)",
      B6: "=XLOOKUP(A6,$E$2:$E$5,$F$2:$F$5,0)",
      B7: "=SUM(B2:B6)",
    },
    hiddenSeedPatches: [
      { seedName: "SKU-03 diubah jadi tak terdaftar", cellPatches: { A4: "SKU-XX" }, checkCells: ["B4", "B7"] },
    ],
    astChecks: {
      requiredFunctions: ["XLOOKUP"],
      forbiddenFunctions: ["VLOOKUP"],
      requireAnchorInvarianceOnRange: "B2:B6",
    },
  },

  // Clinic 3: clinic-div0-margin
  {
    parentMissionId: "clinic-div0-margin",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "5 cabang dengan 2 cabang baru beromzet 0 meracuni AVERAGE di D7.",
    titleId: "Clinic #3B — #DIV/0! pada 5 Cabang (2 Cabang Nol)",
    subtitleId: "Lindungi 5 baris margin cabang dengan IFERROR(..., 0) agar rata-rata nasional pulih.",
    businessContextMd:
      "**Kasus Forensik Variasi!** 2 cabang baru (`Medan` & `Bali`) belum mencatat omzet (`0`), meracuni `D7` (`=AVERAGE(D2:D6)`) dengan `#DIV/0!`. Lindungi `D2:D6` memakai `=IFERROR(C2/B2,0)`.",
    estimatedMinutes: 5,
    tags: ["Clinic", "#DIV/0!", "IFERROR", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "CabangDiv0",
      sheets: [
        {
          name: "CabangDiv0",
          rows: 9,
          cols: 5,
          cells: {
            A1: { raw: "Cabang", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "Laba", header: true, bold: true, align: "right" },
            D1: { raw: "Margin %", header: true, bold: true, align: "right" },
            A2: { raw: "Jakarta" },
            B2: { raw: 50000000, format: "currency_idr", align: "right" },
            C2: { raw: 20000000, format: "currency_idr", align: "right" },
            D2: { raw: "=C2/B2", format: "percent", align: "right" },
            A3: { raw: "Bandung" },
            B3: { raw: 30000000, format: "currency_idr", align: "right" },
            C3: { raw: 9000000, format: "currency_idr", align: "right" },
            D3: { raw: "=C3/B3", format: "percent", align: "right" },
            A4: { raw: "Medan (Baru)" },
            B4: { raw: 0, format: "currency_idr", align: "right" },
            C4: { raw: 0, format: "currency_idr", align: "right" },
            D4: { raw: "=C4/B4", format: "percent", align: "right" },
            A5: { raw: "Surabaya" },
            B5: { raw: 40000000, format: "currency_idr", align: "right" },
            C5: { raw: 12000000, format: "currency_idr", align: "right" },
            D5: { raw: "=C5/B5", format: "percent", align: "right" },
            A6: { raw: "Bali (Baru)" },
            B6: { raw: 0, format: "currency_idr", align: "right" },
            C6: { raw: 0, format: "currency_idr", align: "right" },
            D6: { raw: "=C6/B6", format: "percent", align: "right" },
            A7: { raw: "Rata-rata Margin", bold: true },
            D7: { raw: "=AVERAGE(D2:D6)", format: "percent", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Bungkus D2:D6 dengan IFERROR(..., 0)",
        targetRange: "D2:D6",
        instructionMd: "Di `D2` tulis `=IFERROR(C2/B2,0)` lalu autofill hingga `D6`.",
        staticHints: [
          "IFERROR menangkap #DIV/0! dan menggantinya dengan 0.",
          "Autofill ke seluruh 5 cabang (D2:D6).",
          "=IFERROR(❬laba❭/❬omzet❭, 0)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6", "D7"],
    expectedFormulasCanonical: {
      D2: "=IFERROR(C2/B2,0)",
      D3: "=IFERROR(C3/B3,0)",
      D4: "=IFERROR(C4/B4,0)",
      D5: "=IFERROR(C5/B5,0)",
      D6: "=IFERROR(C6/B6,0)",
      D7: "=AVERAGE(D2:D6)",
    },
    hiddenSeedPatches: [
      { seedName: "Bandung juga 0 omzet", cellPatches: { B3: 0, C3: 0 }, checkCells: ["D3", "D7"] },
    ],
    astChecks: { requiredFunctions: ["IFERROR"], requireAnchorInvarianceOnRange: "D2:D6" },
  },
  {
    parentMissionId: "clinic-div0-margin",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Hitung Gross Margin ((B-C)/B) anti-#DIV/0! lalu pulihkan D7 (AVERAGE) dan tambah D8 (MAX Margin).",
    titleId: "Clinic #3C — Pemulihan Gross Margin + AVERAGE & MAX",
    subtitleId: "Gabungkan pembilang (Jual−HPP) di dalam IFERROR lalu pulihkan 2 ringkasan KPI sekaligus.",
    businessContextMd:
      "**Kasus Forensik Kompleks!** Rumus Gross Margin `=(B2-C2)/B2` di `D2:D6` pecah karena 2 SKU stok kosong (`B=0`), membuat `D7` (`AVERAGE`) dan `D8` (`MAX`) ikut `#DIV/0!`. Lindungi `D2:D6` dengan `=IFERROR((B2-C2)/B2,0)`!",
    estimatedMinutes: 6,
    tags: ["Clinic", "#DIV/0!", "IFERROR", "MAX", "Kompleks"],
    initialWorkbook: {
      activeSheet: "GrossDiv0",
      sheets: [
        {
          name: "GrossDiv0",
          rows: 10,
          cols: 5,
          cells: {
            A1: { raw: "SKU", header: true, bold: true },
            B1: { raw: "Omzet", header: true, bold: true, align: "right" },
            C1: { raw: "HPP", header: true, bold: true, align: "right" },
            D1: { raw: "Gross Margin", header: true, bold: true, align: "right" },
            A2: { raw: "Item A" },
            B2: { raw: 2000000, format: "currency_idr", align: "right" },
            C2: { raw: 1200000, format: "currency_idr", align: "right" },
            D2: { raw: "=(B2-C2)/B2", format: "percent", align: "right" },
            A3: { raw: "Item B" },
            B3: { raw: 0, format: "currency_idr", align: "right" },
            C3: { raw: 0, format: "currency_idr", align: "right" },
            D3: { raw: "=(B3-C3)/B3", format: "percent", align: "right" },
            A4: { raw: "Item C" },
            B4: { raw: 4000000, format: "currency_idr", align: "right" },
            C4: { raw: 2000000, format: "currency_idr", align: "right" },
            D4: { raw: "=(B4-C4)/B4", format: "percent", align: "right" },
            A5: { raw: "Item D" },
            B5: { raw: 0, format: "currency_idr", align: "right" },
            C5: { raw: 0, format: "currency_idr", align: "right" },
            D5: { raw: "=(B5-C5)/B5", format: "percent", align: "right" },
            A6: { raw: "Item E" },
            B6: { raw: 5000000, format: "currency_idr", align: "right" },
            C6: { raw: 3500000, format: "currency_idr", align: "right" },
            D6: { raw: "=(B6-C6)/B6", format: "percent", align: "right" },
            A7: { raw: "Rata-rata Margin", bold: true },
            D7: { raw: "=AVERAGE(D2:D6)", format: "percent", bold: true, align: "right" },
            A8: { raw: "Margin Tertinggi", bold: true },
            D8: { raw: "=MAX(D2:D6)", format: "percent", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Lindungi Gross Margin D2:D6 dengan IFERROR(..., 0)",
        targetRange: "D2:D6",
        instructionMd: "Di `D2` tulis `=IFERROR((B2-C2)/B2,0)` lalu autofill ke `D6` hingga `D7` dan `D8` pulih.",
        staticHints: [
          "Pertahankan tanda kurung (B2-C2) sebelum dibagi B2 di dalam IFERROR.",
          "Autofill ke D6 untuk memulihkan AVERAGE di D7 dan MAX di D8.",
          "=IFERROR((❬omzet❭-❬hpp❭)/❬omzet❭, 0)",
        ],
      },
    ],
    targetCells: ["D2", "D3", "D4", "D5", "D6", "D7", "D8"],
    expectedFormulasCanonical: {
      D2: "=IFERROR((B2-C2)/B2,0)",
      D3: "=IFERROR((B3-C3)/B3,0)",
      D4: "=IFERROR((B4-C4)/B4,0)",
      D5: "=IFERROR((B5-C5)/B5,0)",
      D6: "=IFERROR((B6-C6)/B6,0)",
      D7: "=AVERAGE(D2:D6)",
      D8: "=MAX(D2:D6)",
    },
    hiddenSeedPatches: [
      { seedName: "Item C jadi 0 omzet", cellPatches: { B4: 0, C4: 0 }, checkCells: ["D4", "D7", "D8"] },
    ],
    astChecks: { requiredFunctions: ["IFERROR"], requireAnchorInvarianceOnRange: "D2:D6" },
  },

  // Clinic 4: clinic-spill-blocked
  {
    parentMissionId: "clinic-spill-blocked",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "UNIQUE 7 baris kota terhalang catatan di sel C5 — bersihkan C5 agar 4 kota unik spill mulus.",
    titleId: "Clinic #4B — #SPILL! Daftar Kota Terhalang di C5",
    subtitleId: "Temukan dan hapus penghalang area spill pada sel C5 untuk memulihkan UNIQUE.",
    businessContextMd:
      "**Kasus Forensik Variasi!** Rumus `=UNIQUE(A2:A8)` di `C2` menghasilkan `#SPILL!` karena sel **`C5`** berisi catatan `\"CATATAN LAMA\"`. Hapus isi sel `C5` (tekan `Delete`) agar `C2:C5` dan `E2` (`=COUNTA(C2#)`) kembali berfungsi!",
    estimatedMinutes: 4,
    tags: ["Clinic", "#SPILL!", "UNIQUE", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "SpillKota",
      sheets: [
        {
          name: "SpillKota",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Kota", header: true, bold: true },
            C1: { raw: "Kota Unik", header: true, bold: true },
            E1: { raw: "Jumlah", header: true, bold: true, align: "right" },
            A2: { raw: "Jakarta" },
            A3: { raw: "Bandung" },
            A4: { raw: "Jakarta" },
            A5: { raw: "Surabaya" },
            A6: { raw: "Bandung" },
            A7: { raw: "Bali" },
            A8: { raw: "Surabaya" },
            C2: { raw: "=UNIQUE(A2:A8)" },
            C5: { raw: "CATATAN LAMA" },
            E2: { raw: "=COUNTA(C2#)", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Kosongkan sel penghalang C5",
        targetRange: "C5",
        instructionMd: "Klik sel `C5` (`\"CATATAN LAMA\"`) lalu tekan `Delete` / `Backspace`.",
        staticHints: [
          "Area spill dari C2 membutuhkan 4 sel kosong (C2:C5).",
          "Jangan ubah rumus di C2 — cukup kosongkan sel penghalang C5.",
          "Hapus isi C5 lalu klik Periksa.",
        ],
      },
    ],
    targetCells: ["C2", "C3", "C4", "C5", "E2"],
    expectedFormulasCanonical: { C2: "=UNIQUE(A2:A8)", E2: "=COUNTA(C2#)" },
    clearCellsForSolution: ["C5"],
    hiddenSeedPatches: [
      { seedName: "Kota baru Medan menggantikan duplikat", cellPatches: { A8: "Medan" }, checkCells: ["E2"] },
    ],
    astChecks: { requiredFunctions: ["UNIQUE", "COUNTA"] },
  },
  {
    parentMissionId: "clinic-spill-blocked",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Dynamic Array FILTER 2D (3 kolom × 3 baris) terhalang oleh DUA sel pengganggu sekaligus (E3 & F4)!",
    titleId: "Clinic #4C — #SPILL! 2D FILTER Terhalang 2 Sel Sekaligus",
    subtitleId: "Bersihkan 2 penghalang terpisah di area spill 2D (E3 dan F4) agar tabel FILTER pulih.",
    businessContextMd:
      "**Kasus Forensik Kompleks!** Rumus `=FILTER(A2:C6,B2:B6=\"Lunas\")` di `E2` butuh area 3×3 (`E2:G4`), namun terhalang **2 catatan pengganggu sekaligus** di **`E3`** dan **`F4`**. Hapus isi kedua sel tersebut agar seluruh tabel 2D mengalir normal!",
    estimatedMinutes: 5,
    tags: ["Clinic", "#SPILL! 2D", "FILTER", "Kompleks"],
    initialWorkbook: {
      activeSheet: "Spill2D",
      sheets: [
        {
          name: "Spill2D",
          rows: 8,
          cols: 8,
          cells: {
            A1: { raw: "Invoice", header: true, bold: true },
            B1: { raw: "Status", header: true, bold: true },
            C1: { raw: "Nominal", header: true, bold: true, align: "right" },
            E1: { raw: "Invoice Lunas", header: true, bold: true },
            F1: { raw: "Status", header: true, bold: true },
            G1: { raw: "Nominal", header: true, bold: true, align: "right" },
            A2: { raw: "INV-01" },
            B2: { raw: "Lunas" },
            C2: { raw: 1200000, format: "currency_idr", align: "right" },
            A3: { raw: "INV-02" },
            B3: { raw: "Pending" },
            C3: { raw: 800000, format: "currency_idr", align: "right" },
            A4: { raw: "INV-03" },
            B4: { raw: "Lunas" },
            C4: { raw: 2500000, format: "currency_idr", align: "right" },
            A5: { raw: "INV-04" },
            B5: { raw: "Lunas" },
            C5: { raw: 1750000, format: "currency_idr", align: "right" },
            A6: { raw: "INV-05" },
            B6: { raw: "Pending" },
            C6: { raw: 950000, format: "currency_idr", align: "right" },
            E2: { raw: '=FILTER(A2:C6,B2:B6="Lunas")' },
            E3: { raw: "BLOKIR 1" },
            F4: { raw: "BLOKIR 2" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Kosongkan kedua sel penghalang (E3 dan F4)",
        targetRange: "E3:F4",
        instructionMd: "Pilih `E3` lalu tekan `Delete`, kemudian pilih `F4` lalu tekan `Delete` hingga `E2:G4` tampil utuh.",
        staticHints: [
          "Menghapus 1 sel saja masih menyisakan #SPILL! karena penghalang kedua masih ada.",
          "Kosongkan kedua sel E3 ('BLOKIR 1') dan F4 ('BLOKIR 2').",
          "Hapus isi E3 dan F4 tanpa mengubah rumus di E2.",
        ],
      },
    ],
    targetCells: ["E2", "G2", "E3", "G3", "E4", "G4"],
    expectedFormulasCanonical: { E2: '=FILTER(A2:C6,B2:B6="Lunas")' },
    clearCellsForSolution: ["E3", "F4"],
    hiddenSeedPatches: [
      { seedName: "Nominal INV-01 naik ke 3jt", cellPatches: { C2: 3000000 }, checkCells: ["G2"] },
    ],
    astChecks: { requiredFunctions: ["FILTER"] },
  },

  // ===================== CAPSTONE BRANCHES =====================
  // Capstone 1: t5-capstone-laba-rugi
  {
    parentMissionId: "t5-capstone-laba-rugi",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Model proyeksi Laba Rugi Startup SaaS 3 Tahun (Growth 35%, Rasio HPP Cloud 25%, Opex 60jt).",
    titleId: "Capstone 1B — Proyeksi Laba Rugi SaaS 3 Tahun",
    subtitleId: "Bangun model proyeksi SaaS bermargin tinggi (HPP 25%, Growth 35%) tanpa hardcode.",
    businessContextMd:
      "**Capstone Variasi!** Susun proyeksi 3 tahun bisnis SaaS dengan asumsi di `F2:F4` (`Growth 35%`, `HPP 25%`, `Opex Rp 60jt`). Lengkapi Pendapatan `C2:D2`, HPP `B3:D3`, Laba Kotor `B4:D4`, dan Laba Bersih `B6:D6`.",
    estimatedMinutes: 10,
    tags: ["Capstone .xlsx", "SaaS Model", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "SaaSModel",
      sheets: [
        {
          name: "SaaSModel",
          rows: 9,
          cols: 6,
          cells: {
            A1: { raw: "Pos SaaS", header: true, bold: true },
            B1: { raw: "Tahun 1", header: true, bold: true, align: "right" },
            C1: { raw: "Tahun 2", header: true, bold: true, align: "right" },
            D1: { raw: "Tahun 3", header: true, bold: true, align: "right" },
            E1: { raw: "Asumsi SaaS", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Growth ARR", bold: true },
            F2: { raw: 0.35, format: "percent", bold: true, align: "right" },
            E3: { raw: "Rasio HPP Cloud", bold: true },
            F3: { raw: 0.25, format: "percent", bold: true, align: "right" },
            E4: { raw: "Opex / Tahun", bold: true },
            F4: { raw: 60000000, format: "currency_idr", bold: true, align: "right" },
            A2: { raw: "Pendapatan ARR", bold: true },
            B2: { raw: 150000000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            A3: { raw: "HPP Cloud" },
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
        titleId: "Proyeksi ARR C2:D2, HPP B3:D3, Laba Kotor B4:D4, & Laba Bersih B6:D6",
        targetRange: "B3:D6",
        instructionMd:
          "Tulis `=B2*(1+$F$2)` di `C2:D2`, `=B2*$F$3` di `B3:D3`, `=B2-B3` di `B4:D4`, dan `=B4-B5` di `B6:D6`.",
        staticHints: [
          "Kunci $F$2 dan $F$3 agar bebas hardcode.",
          "Salin setiap baris rumus ke kanan hingga kolom D.",
          "C2: =❬thn_sblm❭*(1+$❬growth❭) | B3: =❬arr❭*$❬hpp❭ | B4: =❬arr❭-❬hpp❭ | B6: =❬kotor❭-❬opex❭",
        ],
      },
    ],
    targetCells: ["C2", "D2", "B3", "C3", "D3", "B4", "C4", "D4", "B6", "C6", "D6"],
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
    hiddenSeedPatches: [
      { seedName: "Growth melambat ke 20%", cellPatches: { F2: 0.2 }, checkCells: ["C2", "D6"] },
    ],
    astChecks: { forbiddenNumericLiterals: [0.35, 0.25] },
  },
  {
    parentMissionId: "t5-capstone-laba-rugi",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Model 3 Tahun Lengkap dengan Pajak Penghasilan (22% di $F$5) → Laba Sebelum Pajak (EBT), Pajak, dan Net Profit!",
    titleId: "Capstone 1C — Model P&L 3 Tahun Lengkap + Pajak 22%",
    subtitleId: "Tambahkan lapisan EBT (Laba Sebelum Pajak), Beban Pajak ($F$5), dan Laba Bersih Setelah Pajak.",
    businessContextMd:
      "**Capstone Kompleks!** Lengkapi model P&L korporasi 3 tahun dengan 4 asumsi (`F2:F5`): Pendapatan (`C2:D2`), HPP (`B3:D3`), Laba Kotor (`B4:D4`), **Laba Sebelum Pajak / EBT** (`B6:D6 = B4-B5`), **Pajak 22%** (`B7:D7 = B6*$F$5`), dan **Laba Bersih Final** (`B8:D8 = B6-B7`)!",
    estimatedMinutes: 13,
    tags: ["Capstone .xlsx", "P&L + Pajak", "Financial Model", "Kompleks"],
    initialWorkbook: {
      activeSheet: "PLCorporate",
      sheets: [
        {
          name: "PLCorporate",
          rows: 10,
          cols: 6,
          cells: {
            A1: { raw: "Pos P&L", header: true, bold: true },
            B1: { raw: "Tahun 1", header: true, bold: true, align: "right" },
            C1: { raw: "Tahun 2", header: true, bold: true, align: "right" },
            D1: { raw: "Tahun 3", header: true, bold: true, align: "right" },
            E1: { raw: "Asumsi", header: true, bold: true },
            F1: { raw: "Nilai", header: true, bold: true, align: "right" },
            E2: { raw: "Growth Omzet", bold: true },
            F2: { raw: 0.25, format: "percent", bold: true, align: "right" },
            E3: { raw: "Rasio HPP", bold: true },
            F3: { raw: 0.5, format: "percent", bold: true, align: "right" },
            E4: { raw: "Opex / Tahun", bold: true },
            F4: { raw: 50000000, format: "currency_idr", bold: true, align: "right" },
            E5: { raw: "Tarif Pajak", bold: true },
            F5: { raw: 0.22, format: "percent", bold: true, align: "right" },
            A2: { raw: "Pendapatan", bold: true },
            B2: { raw: 300000000, format: "currency_idr", align: "right" },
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
            A5: { raw: "Opex" },
            B5: { raw: "=$F$4", format: "currency_idr", align: "right" },
            C5: { raw: "=$F$4", format: "currency_idr", align: "right" },
            D5: { raw: "=$F$4", format: "currency_idr", align: "right" },
            A6: { raw: "Laba Sebelum Pajak", bold: true },
            B6: { raw: null, format: "currency_idr", bold: true, align: "right" },
            C6: { raw: null, format: "currency_idr", bold: true, align: "right" },
            D6: { raw: null, format: "currency_idr", bold: true, align: "right" },
            A7: { raw: "Beban Pajak" },
            B7: { raw: null, format: "currency_idr", align: "right" },
            C7: { raw: null, format: "currency_idr", align: "right" },
            D7: { raw: null, format: "currency_idr", align: "right" },
            A8: { raw: "Laba Bersih Final", bold: true },
            B8: { raw: null, format: "currency_idr", bold: true, align: "right" },
            C8: { raw: null, format: "currency_idr", bold: true, align: "right" },
            D8: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Lengkapi Pendapatan (C2:D2), HPP (B3:D3), Laba Kotor (B4:D4), & EBT (B6:D6)",
        targetRange: "B3:D6",
        instructionMd: "Gunakan `$F$2` untuk growth dan `$F$3` untuk HPP, lalu `Laba Kotor = Pendapatan - HPP` dan `EBT = Laba Kotor - Opex`.",
        staticHints: [
          "Kunci $F$2 dan $F$3 dengan F4.",
          "Setiap baris dapat ditulis di kolom B lalu disalin ke kanan sampai D.",
          "C2: =❬sblm❭*(1+$❬growth❭) | B3: =❬rev❭*$❬hpp❭ | B4: =❬rev❭-❬hpp❭ | B6: =❬kotor❭-❬opex❭",
        ],
      },
      {
        id: "s2",
        titleId: "Hitung Beban Pajak (B7:D7) dan Laba Bersih Final (B8:D8)",
        targetRange: "B7:D8",
        instructionMd: "Di `B7:D7` tulis `=B6*$F$5` dan di `B8:D8` tulis `=B6-B7`.",
        staticHints: [
          "Kunci tarif pajak $F$5 dengan F4 — jangan hardcode 0.22.",
          "Laba Bersih Final = Laba Sebelum Pajak dikurangi Beban Pajak.",
          "B7: =❬ebt❭*$❬pajak❭ | B8: =❬ebt❭-❬beban_pajak❭",
        ],
      },
    ],
    targetCells: [
      "C2", "D2",
      "B3", "C3", "D3",
      "B4", "C4", "D4",
      "B6", "C6", "D6",
      "B7", "C7", "D7",
      "B8", "C8", "D8",
    ],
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
      B7: "=B6*$F$5",
      C7: "=C6*$F$5",
      D7: "=D6*$F$5",
      B8: "=B6-B7",
      C8: "=C6-C7",
      D8: "=D6-D7",
    },
    hiddenSeedPatches: [
      { seedName: "Tarif pajak turun jadi 18%", cellPatches: { F5: 0.18 }, checkCells: ["B7", "D8"] },
    ],
    astChecks: { forbiddenNumericLiterals: [0.25, 0.5, 0.22] },
  },

  // Capstone 2: t5-capstone-rekonsiliasi-bank
  {
    parentMissionId: "t5-capstone-rekonsiliasi-bank",
    branchIndex: 2,
    difficultyLabel: "Variasi Kasus",
    complexityNoteId: "Rekonsiliasi 5 settlement QRIS lintas sheet Settlement dengan XLOOKUP + Selisih + Status.",
    titleId: "Capstone 2B — Rekonsiliasi 5 Transaksi QRIS vs Settlement",
    subtitleId: "Cocokkan 5 transaksi QRIS terhadap dana cair bank dan deteksi selisih otomatis.",
    businessContextMd:
      "**Capstone Variasi!** Tarik dana cair dari sheet `Settlement` ke `C2:C6` memakai `XLOOKUP` (fallback `0`), hitung selisih di `D2:D6` (`=C2-B2`), dan beri status di `E2:E6` (`=IF(D2=0,\"Cocok\",\"Cek Selisih\")`).",
    estimatedMinutes: 10,
    tags: ["Capstone .xlsx", "QRIS Recon", "XLOOKUP", "Variasi Kasus"],
    initialWorkbook: {
      activeSheet: "QRIS",
      sheets: [
        {
          name: "QRIS",
          rows: 8,
          cols: 5,
          cells: {
            A1: { raw: "ID QRIS", header: true, bold: true },
            B1: { raw: "Tagihan", header: true, bold: true, align: "right" },
            C1: { raw: "Dana Cair", header: true, bold: true, align: "right" },
            D1: { raw: "Selisih", header: true, bold: true, align: "right" },
            E1: { raw: "Status", header: true, bold: true, align: "center" },
            A2: { raw: "QR-101" },
            B2: { raw: 500000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            E2: { raw: null, align: "center" },
            A3: { raw: "QR-102" },
            B3: { raw: 1200000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: null, align: "center" },
            A4: { raw: "QR-103" },
            B4: { raw: 780000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: null, align: "center" },
            A5: { raw: "QR-104" },
            B5: { raw: 950000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: null, align: "center" },
            A6: { raw: "QR-105" },
            B6: { raw: 640000, format: "currency_idr", align: "right" },
            C6: { raw: null, format: "currency_idr", align: "right" },
            D6: { raw: null, format: "currency_idr", align: "right" },
            E6: { raw: null, align: "center" },
          },
        },
        {
          name: "Settlement",
          rows: 6,
          cols: 3,
          cells: {
            A1: { raw: "Ref QRIS", header: true, bold: true },
            B1: { raw: "Cair Bank", header: true, bold: true, align: "right" },
            A2: { raw: "QR-101" },
            B2: { raw: 500000, format: "currency_idr", align: "right" },
            A3: { raw: "QR-102" },
            B3: { raw: 1185000, format: "currency_idr", align: "right" },
            A4: { raw: "QR-104" },
            B4: { raw: 950000, format: "currency_idr", align: "right" },
            A5: { raw: "QR-105" },
            B5: { raw: 640000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tarik Dana Cair (C2:C6), Selisih (D2:D6), dan Status (E2:E6)",
        targetRange: "C2:E6",
        instructionMd:
          "Di `C2` tulis `=XLOOKUP(A2,Settlement!$A$2:$A$5,Settlement!$B$2:$B$5,0)`, di `D2` tulis `=C2-B2`, di `E2` tulis `=IF(D2=0,\"Cocok\",\"Cek Selisih\")`, lalu autofill hingga baris 6.",
        staticHints: [
          "Gunakan prefix sheet Settlement! dan kunci range dengan $.",
          "Fallback 0 membuat QR-103 yang belum cair tidak menghasilkan #N/A.",
          'C2: =XLOOKUP(❬id❭, Settlement!$❬ref❭, Settlement!$❬cair❭, 0) | D2: =C2-B2 | E2: =IF(D2=0,"Cocok","Cek Selisih")',
        ],
      },
    ],
    targetCells: [
      "C2", "C3", "C4", "C5", "C6",
      "D2", "D3", "D4", "D5", "D6",
      "E2", "E3", "E4", "E5", "E6",
    ],
    expectedFormulasCanonical: {
      C2: "=XLOOKUP(A2,Settlement!$A$2:$A$5,Settlement!$B$2:$B$5,0)",
      C3: "=XLOOKUP(A3,Settlement!$A$2:$A$5,Settlement!$B$2:$B$5,0)",
      C4: "=XLOOKUP(A4,Settlement!$A$2:$A$5,Settlement!$B$2:$B$5,0)",
      C5: "=XLOOKUP(A5,Settlement!$A$2:$A$5,Settlement!$B$2:$B$5,0)",
      C6: "=XLOOKUP(A6,Settlement!$A$2:$A$5,Settlement!$B$2:$B$5,0)",
      D2: "=C2-B2",
      D3: "=C3-B3",
      D4: "=C4-B4",
      D5: "=C5-B5",
      D6: "=C6-B6",
      E2: '=IF(D2=0,"Cocok","Cek Selisih")',
      E3: '=IF(D3=0,"Cocok","Cek Selisih")',
      E4: '=IF(D4=0,"Cocok","Cek Selisih")',
      E5: '=IF(D5=0,"Cocok","Cek Selisih")',
      E6: '=IF(D6=0,"Cocok","Cek Selisih")',
    },
    hiddenSeedPatches: [
      { seedName: "QR-102 dibayar penuh 1.2jt", sheet: "Settlement", cellPatches: { B3: 1200000 }, checkCells: ["D3", "E3"] },
    ],
    astChecks: { requiredFunctions: ["XLOOKUP", "IF"], requireAnchorInvarianceOnRange: "C2:C6" },
  },
  {
    parentMissionId: "t5-capstone-rekonsiliasi-bank",
    branchIndex: 3,
    difficultyLabel: "Kompleks & Lanjutan",
    complexityNoteId: "Rekonsiliasi 6 order + Status 3 tingkat dengan IFS (\"Cocok\" / \"Belum Cair\" / \"Kurang Bayar\") + Total Selisih (SUM)!",
    titleId: "Capstone 2C — Rekonsiliasi Audit 3 Status (XLOOKUP + IFS + SUM)",
    subtitleId: "Bedakan otomatis antara order Cocok, Belum Cair sama sekali, dan Kurang Bayar + total selisih.",
    businessContextMd:
      "**Capstone Kompleks!** Pada 6 order, tarik dana cair dari `MutasiBank` di `C2:C7` (fallback `0`), hitung selisih `D2:D7` (`=C2-B2`), lalu beri **Status 3 Tingkat** di `E2:E7` memakai `IFS`: `D2=0` → `\"Cocok\"`, `C2=0` → `\"Belum Cair\"`, selain itu (`TRUE`) → `\"Kurang Bayar\"`. Terakhir hitung **Total Selisih** di `D8` (`=SUM(D2:D7)`)!",
    estimatedMinutes: 12,
    tags: ["Capstone .xlsx", "XLOOKUP", "IFS 3-Status", "SUM", "Kompleks"],
    initialWorkbook: {
      activeSheet: "AuditRecon",
      sheets: [
        {
          name: "AuditRecon",
          rows: 10,
          cols: 5,
          cells: {
            A1: { raw: "ID Order", header: true, bold: true },
            B1: { raw: "Tagihan", header: true, bold: true, align: "right" },
            C1: { raw: "Dana Bank", header: true, bold: true, align: "right" },
            D1: { raw: "Selisih", header: true, bold: true, align: "right" },
            E1: { raw: "Status Audit", header: true, bold: true, align: "center" },
            A2: { raw: "ORD-701" },
            B2: { raw: 1500000, format: "currency_idr", align: "right" },
            C2: { raw: null, format: "currency_idr", align: "right" },
            D2: { raw: null, format: "currency_idr", align: "right" },
            E2: { raw: null, align: "center" },
            A3: { raw: "ORD-702" },
            B3: { raw: 920000, format: "currency_idr", align: "right" },
            C3: { raw: null, format: "currency_idr", align: "right" },
            D3: { raw: null, format: "currency_idr", align: "right" },
            E3: { raw: null, align: "center" },
            A4: { raw: "ORD-703" },
            B4: { raw: 1850000, format: "currency_idr", align: "right" },
            C4: { raw: null, format: "currency_idr", align: "right" },
            D4: { raw: null, format: "currency_idr", align: "right" },
            E4: { raw: null, align: "center" },
            A5: { raw: "ORD-704" },
            B5: { raw: 640000, format: "currency_idr", align: "right" },
            C5: { raw: null, format: "currency_idr", align: "right" },
            D5: { raw: null, format: "currency_idr", align: "right" },
            E5: { raw: null, align: "center" },
            A6: { raw: "ORD-705" },
            B6: { raw: 2300000, format: "currency_idr", align: "right" },
            C6: { raw: null, format: "currency_idr", align: "right" },
            D6: { raw: null, format: "currency_idr", align: "right" },
            E6: { raw: null, align: "center" },
            A7: { raw: "ORD-706" },
            B7: { raw: 810000, format: "currency_idr", align: "right" },
            C7: { raw: null, format: "currency_idr", align: "right" },
            D7: { raw: null, format: "currency_idr", align: "right" },
            E7: { raw: null, align: "center" },
            A8: { raw: "Total Selisih", bold: true },
            D8: { raw: null, format: "currency_idr", bold: true, align: "right" },
          },
        },
        {
          name: "MutasiBank",
          rows: 7,
          cols: 3,
          cells: {
            A1: { raw: "Ref", header: true, bold: true },
            B1: { raw: "Nominal", header: true, bold: true, align: "right" },
            A2: { raw: "ORD-701" },
            B2: { raw: 1500000, format: "currency_idr", align: "right" },
            A3: { raw: "ORD-702" },
            B3: { raw: 880000, format: "currency_idr", align: "right" },
            A4: { raw: "ORD-704" },
            B4: { raw: 640000, format: "currency_idr", align: "right" },
            A5: { raw: "ORD-705" },
            B5: { raw: 2250000, format: "currency_idr", align: "right" },
          },
        },
      ],
    },
    steps: [
      {
        id: "s1",
        titleId: "Tarik Dana Bank (C2:C7) dan hitung Selisih (D2:D7 & Total D8)",
        targetRange: "C2:D8",
        instructionMd:
          "Di `C2` tulis `=XLOOKUP(A2,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,0)`, di `D2` tulis `=C2-B2`, autofill ke baris 7, lalu di `D8` tulis `=SUM(D2:D7)`.",
        staticHints: [
          "ORD-703 dan ORD-706 belum cair di MutasiBank sehingga XLOOKUP mengembalikan 0.",
          "Total selisih di D8 memakai SUM(D2:D7).",
          "C2: =XLOOKUP(❬id❭, MutasiBank!$❬ref❭, MutasiBank!$❬nom❭, 0) | D2: =C2-B2 | D8: =SUM(❬selisih❭)",
        ],
      },
      {
        id: "s2",
        titleId: "Klasifikasi Status Audit 3 Tingkat dengan IFS di E2:E7",
        targetRange: "E2:E7",
        instructionMd:
          "Di `E2` ketik `=IFS(D2=0,\"Cocok\",C2=0,\"Belum Cair\",TRUE,\"Kurang Bayar\")` lalu autofill ke `E7`.",
        staticHints: [
          "Urutan IFS: cek D2=0 (Cocok) dulu, lalu C2=0 (Belum Cair), terakhir TRUE (Kurang Bayar).",
          "Autofill hingga E7.",
          '=IFS(❬selisih❭=0, "Cocok", ❬bank❭=0, "Belum Cair", TRUE, "Kurang Bayar")',
        ],
      },
    ],
    targetCells: [
      "C2", "C3", "C4", "C5", "C6", "C7",
      "D2", "D3", "D4", "D5", "D6", "D7", "D8",
      "E2", "E3", "E4", "E5", "E6", "E7",
    ],
    expectedFormulasCanonical: {
      C2: "=XLOOKUP(A2,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,0)",
      C3: "=XLOOKUP(A3,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,0)",
      C4: "=XLOOKUP(A4,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,0)",
      C5: "=XLOOKUP(A5,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,0)",
      C6: "=XLOOKUP(A6,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,0)",
      C7: "=XLOOKUP(A7,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,0)",
      D2: "=C2-B2",
      D3: "=C3-B3",
      D4: "=C4-B4",
      D5: "=C5-B5",
      D6: "=C6-B6",
      D7: "=C7-B7",
      D8: "=SUM(D2:D7)",
      E2: '=IFS(D2=0,"Cocok",C2=0,"Belum Cair",TRUE,"Kurang Bayar")',
      E3: '=IFS(D3=0,"Cocok",C3=0,"Belum Cair",TRUE,"Kurang Bayar")',
      E4: '=IFS(D4=0,"Cocok",C4=0,"Belum Cair",TRUE,"Kurang Bayar")',
      E5: '=IFS(D5=0,"Cocok",C5=0,"Belum Cair",TRUE,"Kurang Bayar")',
      E6: '=IFS(D6=0,"Cocok",C6=0,"Belum Cair",TRUE,"Kurang Bayar")',
      E7: '=IFS(D7=0,"Cocok",C7=0,"Belum Cair",TRUE,"Kurang Bayar")',
    },
    hiddenSeedPatches: [
      { seedName: "ORD-702 dilunasi penuh 920rb", sheet: "MutasiBank", cellPatches: { B3: 920000 }, checkCells: ["D3", "E3", "D8"] },
    ],
    astChecks: { requiredFunctions: ["XLOOKUP", "IFS", "SUM"], requireAnchorInvarianceOnRange: "C2:C7" },
  },
];

export const HANDCRAFTED_BRANCHES: MissionBranchVariant[] = BRANCH_SPECS.map(compileBranch);

const BRANCHES_BY_PARENT = new Map<string, MissionBranchVariant[]>();
const BRANCH_BY_ID = new Map<string, MissionBranchVariant>();

for (const base of MISSIONS) {
  const baseVariant: MissionBranchVariant = {
    branchId: base.id,
    parentMissionId: base.id,
    branchIndex: 1,
    difficultyLabel: "Dasar Subbab",
    complexityNoteId: "Kasus inti untuk membangun pemahaman konsep utama subbab ini.",
    mission: base,
  };
  BRANCHES_BY_PARENT.set(base.id, [baseVariant]);
  BRANCH_BY_ID.set(base.id, baseVariant);
}

for (const variant of HANDCRAFTED_BRANCHES) {
  const list = BRANCHES_BY_PARENT.get(variant.parentMissionId) ?? [];
  list.push(variant);
  BRANCHES_BY_PARENT.set(variant.parentMissionId, list);
  BRANCH_BY_ID.set(variant.branchId, variant);
}

export const ALL_CURATED_CASE_IDS: string[] = [
  ...MISSIONS.map((m) => m.id),
  ...HANDCRAFTED_BRANCHES.map((b) => b.branchId),
];

export function getBranchesForMission(parentMissionId: string): MissionBranchVariant[] {
  return BRANCHES_BY_PARENT.get(parentMissionId) ?? [];
}

function pickDynamicTemplateBranch(
  branches: MissionBranchVariant[],
  dynamicIndex: number
): MissionBranchVariant | undefined {
  if (branches.length === 0) return undefined;
  if (branches.length >= 3) {
    // Rotate between Branch 3 (Kompleks, even #4/#6) and Branch 2 (Variasi, odd #5/#7)
    return dynamicIndex % 2 === 0 ? branches[2] : branches[1];
  }
  return branches[branches.length - 1];
}

export function getMissionOrBranchBySlug(slug: string): MissionDefinition | undefined {
  const found = BRANCH_BY_ID.get(slug);
  if (found) return found.mission;
  const dynMatch = /^(.+)__dyn_(\d+)$/.exec(slug);
  if (dynMatch) {
    const branches = BRANCHES_BY_PARENT.get(dynMatch[1]);
    const dynIndex = Number.parseInt(dynMatch[2], 10);
    if (branches && branches.length > 0) {
      return pickDynamicTemplateBranch(branches, Number.isFinite(dynIndex) ? dynIndex : 4)?.mission;
    }
  }
  return MISSIONS.find((m) => m.slug === slug);
}

/**
 * Known blocker cells that must be deleted in #SPILL! Clinic missions/branches
 * (used by both Tutorial Engine and automated tests).
 */
export const SPILL_BLOCKER_CELLS_BY_MISSION_ID: Record<string, string[]> = {
  "clinic-spill-blocked": ["C4"],
  "clinic-spill-blocked__b2": ["C5"],
  "clinic-spill-blocked__b3": ["E3", "F4"],
};

function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function messifyTextForTrimProper(cleanText: string, rng: () => number): string {
  const words = cleanText.trim().split(/\s+/);
  const scrambledWords = words.map((word, wIdx) => {
    let out = "";
    const flipOffset = (wIdx + Math.floor(rng() * 2)) % 2;
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const makeUpper =
        i === 0
          ? rng() < 0.25
          : (i + flipOffset) % 2 === 1
            ? rng() < 0.75
            : rng() < 0.35;
      out += makeUpper ? ch.toUpperCase() : ch.toLowerCase();
    }
    const titleCase = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    if (out === titleCase) {
      out = word.toLowerCase();
    }
    return out;
  });
  const lead = " ".repeat(1 + Math.floor(rng() * 4));
  const trail = " ".repeat(1 + Math.floor(rng() * 3));
  const joined = scrambledWords
    .map((w, idx) => (idx === 0 ? w : `${" ".repeat(2 + Math.floor(rng() * 4))}${w}`))
    .join("");
  return `${lead}${joined}${trail}`;
}

const DYNAMIC_VENDOR_POOL = [
  "Cahaya Ekspres",
  "Garuda Logistik",
  "Nusa Kargo",
  "Sentosa Kirim",
  "Mandiri Kurir",
  "Jaya Trans",
  "Samudra Ekspedisi",
  "Laju Paket",
  "Andalas Kargo",
  "Berlian Logistik",
  "Karya Antar",
  "Puncak Ekspres",
  "Surya Distribusi",
  "Bakti Kargo",
  "Harapan Logistik",
  "Elang Ekspedisi",
] as const;

const DYNAMIC_CUSTOMER_POOL = [
  "Bagus Pratama",
  "Citra Wulandari",
  "Dimas Saputra",
  "Eka Kusuma",
  "Fajar Nugroho",
  "Gita Rahmawati",
  "Hendra Wijaya",
  "Intan Kartika",
  "Joko Santoso",
  "Kirana Putri",
  "Lukman Hakim",
  "Melati Sari",
  "Naufal Hidayat",
  "Putri Anggraini",
  "Raka Mahendra",
  "Sinta Dewi",
] as const;

const DYNAMIC_DIVISION_POOL = [
  "Produk",
  "Desain",
  "Keuangan",
  "Logistik",
  "Pengadaan",
  "Penjualan",
  "Analitik",
  "Kepatuhan",
  "Riset",
  "Kemitraan",
  "Layanan",
  "Keamanan",
] as const;

// All cities start with B..Z so hidden seed "Aceh" always sorts first in SORT(UNIQUE(...))
const DYNAMIC_CITY_POOL = [
  "Semarang",
  "Makassar",
  "Palembang",
  "Yogyakarta",
  "Malang",
  "Balikpapan",
  "Pontianak",
  "Denpasar",
  "Manado",
  "Padang",
  "Solo",
  "Bogor",
] as const;

const DYNAMIC_COURIER_POOL = [
  "ANTERAJA",
  "TIKI",
  "POSID",
  "NINJA",
  "LION",
  "PAXEL",
  "WAHANA",
  "REX",
] as const;

const DYNAMIC_CITY_CODE_POOL = [
  "SMG",
  "YOG",
  "MKS",
  "MLG",
  "PLG",
  "BPP",
  "DPS",
  "PDG",
] as const;

const DYNAMIC_SKU_PREFIX_POOL = ["PRD", "INV", "CAT", "BRG", "LOT", "ITM"] as const;
const DYNAMIC_SKU_CATEGORY_POOL = ["KSM", "OTM", "FNB", "HME", "SPT", "GAD", "MED", "ATK"] as const;

/**
 * Deterministic seeded text-dataset mutation for text-only sub-chapters
 * (t2-pembersihan-teks-pelanggan, t4-unique-spill-count, t4-textsplit-ekstrak-sku,
 * and text-only clinic-spill-blocked__b2) so Dynamic #4/#5+ always produce genuinely fresh data.
 */
function applySeededTextDatasetMutation(
  baseMissionId: string,
  workbook: WorkbookSnapshot,
  targetSheetName: string,
  seedKey: string
): { mutated: boolean; contextReplacements: Array<[string, string]> } {
  const sheet = workbook.sheets.find((s) => s.name === targetSheetName);
  if (!sheet) return { mutated: false, contextReplacements: [] };

  const rng = createSeededRng(`${seedKey}-text`);

  if (baseMissionId === "t2-pembersihan-teks-pelanggan") {
    const inputAddrs = Object.keys(sheet.cells)
      .filter((addr) => /^A([2-9]|\d{2,})$/.test(addr))
      .filter((addr) => {
        const c = sheet.cells[addr];
        return c && !c.header && typeof c.raw === "string";
      })
      .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));

    if (inputAddrs.length === 0) return { mutated: false, contextReplacements: [] };

    const pool = targetSheetName === "Vendor" ? DYNAMIC_VENDOR_POOL : DYNAMIC_CUSTOMER_POOL;
    const picked = shuffleDeterministic(pool, rng);
    inputAddrs.forEach((addr, idx) => {
      const cleanName = picked[idx % picked.length];
      sheet.cells[addr] = {
        ...sheet.cells[addr],
        raw: messifyTextForTrimProper(cleanName, rng),
      };
    });
    return { mutated: true, contextReplacements: [] };
  }

  if (baseMissionId === "t4-unique-spill-count") {
    const pool = targetSheetName === "Divisi" ? DYNAMIC_DIVISION_POOL : DYNAMIC_CITY_POOL;
    const picked = shuffleDeterministic(pool, rng).slice(0, 5);
    const [u0, u1, u2, u3, u4] = picked;
    // Every 8-row pattern preserves exactly 5 unique items (spilling C2:C6) AND keeps
    // both A4 (idx 2) and A5 (idx 3) duplicated elsewhere so hidden seeds bump COUNTA(C2#) from 5 -> 6.
    const patterns: ReadonlyArray<readonly string[]> = [
      [u0, u1, u0, u2, u3, u1, u4, u2],
      [u1, u2, u1, u0, u4, u0, u3, u2],
      [u3, u0, u3, u4, u1, u4, u2, u0],
    ];
    const chosen = patterns[Math.floor(rng() * patterns.length)];
    for (let i = 0; i < chosen.length; i++) {
      const addr = `A${i + 2}`;
      if (sheet.cells[addr]) {
        sheet.cells[addr] = { ...sheet.cells[addr], raw: chosen[i] };
      }
    }
    return { mutated: true, contextReplacements: [] };
  }

  if (baseMissionId === "t4-textsplit-ekstrak-sku") {
    const years = ["2025", "2026", "2027"] as const;
    const oldA2 = typeof sheet.cells["A2"]?.raw === "string" ? sheet.cells["A2"].raw : "";

    if (targetSheetName === "Resi") {
      // Branch 2: 4-segment '/' expedition tracking codes (KURIR/KOTA/TAHUN/NOMOR)
      const couriers = shuffleDeterministic(DYNAMIC_COURIER_POOL, rng);
      const cities = shuffleDeterministic(DYNAMIC_CITY_CODE_POOL, rng);
      const y1 = years[Math.floor(rng() * years.length)];
      const y2 = years[Math.floor(rng() * years.length)];
      const n1 = 1100 + Math.floor(rng() * 8700);
      const n2 = 1100 + Math.floor(rng() * 8700);
      const newA2 = `${couriers[0]}/${cities[0]}/${y1}/${n1}`;
      const newA3 = `${couriers[1]}/${cities[1]}/${y2}/${n2}`;
      sheet.cells["A2"] = { ...(sheet.cells["A2"] ?? {}), raw: newA2 };
      sheet.cells["A3"] = { ...(sheet.cells["A3"] ?? {}), raw: newA3 };
      return {
        mutated: true,
        contextReplacements: oldA2 ? [[oldA2, newA2]] : [],
      };
    }

    // Branch 3 (SkuPro): 5-segment '-' SKU codes (PREFIX-KATEGORI-KOTA-TAHUN-KODE)
    const prefixes = shuffleDeterministic(DYNAMIC_SKU_PREFIX_POOL, rng);
    const categories = shuffleDeterministic(DYNAMIC_SKU_CATEGORY_POOL, rng);
    const cities = shuffleDeterministic(DYNAMIC_CITY_CODE_POOL, rng);
    const y1 = years[Math.floor(rng() * years.length)];
    const y2 = years[Math.floor(rng() * years.length)];
    const n1 = 1100 + Math.floor(rng() * 8700);
    const n2 = 1100 + Math.floor(rng() * 8700);
    const newA2 = `${prefixes[0]}-${categories[0]}-${cities[0]}-${y1}-${n1}`;
    const newA3 = `${prefixes[1]}-${categories[1]}-${cities[1]}-${y2}-${n2}`;
    sheet.cells["A2"] = { ...(sheet.cells["A2"] ?? {}), raw: newA2 };
    sheet.cells["A3"] = { ...(sheet.cells["A3"] ?? {}), raw: newA3 };
    return {
      mutated: true,
      contextReplacements: oldA2 ? [[oldA2, newA2]] : [],
    };
  }

  if (baseMissionId === "t2-tanggal-jatuh-tempo-eomonth") {
    if (targetSheetName === "SewaKios") {
      // Branch 2: 4 kiosk rental start dates & tenors (keep B2 !== 6 so hidden seed B2=6 always shifts C2)
      const months = shuffleDeterministic([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], rng).slice(0, 4);
      const tenorsB2 = [1, 2, 3, 4, 5];
      const tenorsRest = shuffleDeterministic([2, 3, 4, 5, 6, 9, 12], rng);
      const rowTenors = [
        tenorsB2[Math.floor(rng() * tenorsB2.length)],
        tenorsRest[0],
        tenorsRest[1],
        tenorsRest[2],
      ];
      for (let i = 0; i < 4; i++) {
        const day = 2 + Math.floor(rng() * 25);
        const aAddr = `A${i + 2}`;
        const bAddr = `B${i + 2}`;
        sheet.cells[aAddr] = { ...(sheet.cells[aAddr] ?? {}), raw: `=DATE(2026,${months[i]},${day})`, format: "date" };
        sheet.cells[bAddr] = { ...(sheet.cells[bAddr] ?? {}), raw: rowTenors[i], align: "right" };
      }
      return { mutated: true, contextReplacements: [] };
    }

    // Branch 3 (Kabisat): preserve leap-year Feb 2028 dates while varying days/months & tenors (keep B5 !== 3 for hidden seed)
    const d1 = 3 + Math.floor(rng() * 24);
    const d2 = 2 + Math.floor(rng() * 23);
    const m3 = [10, 11, 12][Math.floor(rng() * 3)];
    const d3 = 3 + Math.floor(rng() * 24);
    const m4 = [1, 2, 3][Math.floor(rng() * 3)];
    const d4 = 5 + Math.floor(rng() * 22);
    const b4Choices = [2, 3, 4, 5];
    const b5Choices = [1, 2, 4, 5, 6];
    sheet.cells["A2"] = { ...(sheet.cells["A2"] ?? {}), raw: `=DATE(2028,1,${d1})`, format: "date" };
    sheet.cells["B2"] = { ...(sheet.cells["B2"] ?? {}), raw: 1, align: "right" };
    sheet.cells["A3"] = { ...(sheet.cells["A3"] ?? {}), raw: `=DATE(2028,2,${d2})`, format: "date" };
    sheet.cells["B3"] = { ...(sheet.cells["B3"] ?? {}), raw: 0, align: "right" };
    sheet.cells["A4"] = { ...(sheet.cells["A4"] ?? {}), raw: `=DATE(2027,${m3},${d3})`, format: "date" };
    sheet.cells["B4"] = { ...(sheet.cells["B4"] ?? {}), raw: b4Choices[Math.floor(rng() * b4Choices.length)], align: "right" };
    sheet.cells["A5"] = { ...(sheet.cells["A5"] ?? {}), raw: `=DATE(2028,${m4},${d4})`, format: "date" };
    sheet.cells["B5"] = { ...(sheet.cells["B5"] ?? {}), raw: b5Choices[Math.floor(rng() * b5Choices.length)], align: "right" };
    return { mutated: true, contextReplacements: [] };
  }

  if (baseMissionId === "clinic-spill-blocked" && targetSheetName === "SpillKota") {
    // Branch 2 (SpillKota): 7-row city list with 4 unique values (spilling C2:C5, blocked at C5)
    // A8 duplicates A5 so hidden seed A8="Medan" bumps unique count from 4 -> 5.
    const [c0, c1, c2, c3] = shuffleDeterministic(DYNAMIC_CITY_POOL, rng).slice(0, 4);
    const rows = [c0, c1, c0, c2, c1, c3, c2];
    for (let i = 0; i < rows.length; i++) {
      const addr = `A${i + 2}`;
      if (sheet.cells[addr]) {
        sheet.cells[addr] = { ...sheet.cells[addr], raw: rows[i] };
      }
    }
    return { mutated: true, contextReplacements: [] };
  }

  return { mutated: false, contextReplacements: [] };
}

/**
 * Dynamically generates an infinite fresh practice variant (#4, #5, #6...) for any sub-chapter
 * using deterministic seeded numeric + text-dataset mutation + automatic Layer-1 expected value recomputation.
 */
export function createDynamicMutatedBranch(
  baseMission: MissionDefinition,
  dynamicIndex: number
): MissionBranchVariant {
  const branches = getBranchesForMission(baseMission.id);
  const templateVariant = pickDynamicTemplateBranch(branches, dynamicIndex) ?? branches[0];
  const templateMission = templateVariant ? templateVariant.mission : baseMission;
  const targetSheet = templateMission.gradingRules.sheet ?? templateMission.initialWorkbook.activeSheet;
  const seedKey = `${baseMission.id}-dyn-${dynamicIndex}`;
  const templateWorkbookJson = JSON.stringify(templateMission.initialWorkbook);

  const excludeSet = new Set<string>([
    ...templateMission.gradingRules.targetCells.map((c) => `${targetSheet}!${c}`),
    ...Object.keys(templateMission.gradingRules.expectedFormulasCanonical).map(
      (c) => `${targetSheet}!${c}`
    ),
    ...(SPILL_BLOCKER_CELLS_BY_MISSION_ID[templateMission.id] ?? []).map(
      (c) => `${targetSheet}!${c}`
    ),
  ]);

  const clearCells = SPILL_BLOCKER_CELLS_BY_MISSION_ID[templateMission.id] ?? [];

  let chosenInitial: WorkbookSnapshot | null = null;
  let chosenSolved: WorkbookSnapshot | null = null;
  let chosenTextMutation: { mutated: boolean; contextReplacements: Array<[string, string]> } = {
    mutated: false,
    contextReplacements: [],
  };

  // Deterministic bounded retry loop ensures threshold-sensitive missions (e.g. FILTER >= 2jt, IRR)
  // never fall back to an identical unmutated template workbook.
  for (let attempt = 0; attempt < 12; attempt++) {
    const attemptSeed = attempt === 0 ? seedKey : `${seedKey}-r${attempt}`;
    const mutated = mutateExamWorkbook(templateMission.initialWorkbook, attemptSeed, excludeSet);
    const textMutation = applySeededTextDatasetMutation(
      baseMission.id,
      mutated.workbook,
      targetSheet,
      attemptSeed
    );

    if (JSON.stringify(mutated.workbook) === templateWorkbookJson) {
      continue;
    }

    const solvedWb = buildSolvedWorkbook(
      mutated.workbook,
      targetSheet,
      templateMission.gradingRules.expectedFormulasCanonical,
      clearCells
    );
    const evalRes = evaluateWorkbook(solvedWb, ",");
    const evalSheet = evalRes.sheets[targetSheet];

    const hasError = templateMission.gradingRules.targetCells.some((tc) => {
      const cell = evalSheet?.cells[tc];
      const templateExp = templateMission.gradingRules.expectedValues[tc];
      if (!cell || cell.isError) return true;
      if (
        templateExp !== null &&
        templateExp !== undefined &&
        (cell.value === null || cell.value === undefined)
      ) {
        return true;
      }
      return false;
    });

    if (hasError) continue;

    // Also confirm hidden test seeds evaluate cleanly without introducing errors/nulls
    const hasSeedError = templateMission.gradingRules.hiddenTestSeeds.some((s) => {
      const patched = cloneWorkbook(solvedWb);
      const pSheet = patched.sheets.find((sh) => sh.name === (s.sheet ?? targetSheet));
      if (pSheet) {
        for (const [addr, v] of Object.entries(s.cellPatches)) {
          pSheet.cells[addr] = { ...(pSheet.cells[addr] ?? {}), raw: v };
        }
      }
      const pTarget = evaluateWorkbook(patched, ",").sheets[targetSheet];
      return Object.keys(s.expectedValues).some((checkCell) => {
        const c = pTarget?.cells[checkCell];
        return !c || c.isError || c.value === null || c.value === undefined;
      });
    });

    if (hasSeedError) continue;

    chosenInitial = mutated.workbook;
    chosenSolved = solvedWb;
    chosenTextMutation = textMutation;
    break;
  }

  const usedFallback = chosenInitial === null || chosenSolved === null;
  const finalInitial: WorkbookSnapshot =
    chosenInitial ?? cloneWorkbook(templateMission.initialWorkbook);
  const finalSolved: WorkbookSnapshot =
    chosenSolved ??
    buildSolvedWorkbook(
      finalInitial,
      targetSheet,
      templateMission.gradingRules.expectedFormulasCanonical,
      clearCells
    );
  const finalEval = evaluateWorkbook(finalSolved, ",");
  const finalEvalSheet = finalEval.sheets[targetSheet];

  const expectedValues: Record<string, CellValue> = {};
  for (const tc of templateMission.gradingRules.targetCells) {
    expectedValues[tc] = finalEvalSheet?.cells[tc]?.value ?? null;
  }

  const hiddenTestSeeds: HiddenTestSeed[] = templateMission.gradingRules.hiddenTestSeeds.map((s) => {
    const patched = cloneWorkbook(finalSolved);
    const pSheet = patched.sheets.find((sh) => sh.name === (s.sheet ?? targetSheet));
    if (pSheet) {
      for (const [addr, v] of Object.entries(s.cellPatches)) {
        pSheet.cells[addr] = { ...(pSheet.cells[addr] ?? {}), raw: v };
      }
    }
    const pEval = evaluateWorkbook(patched, ",");
    const pTarget = pEval.sheets[targetSheet];
    const nextExp: Record<string, CellValue> = {};
    for (const checkCell of Object.keys(s.expectedValues)) {
      nextExp[checkCell] = pTarget?.cells[checkCell]?.value ?? null;
    }
    return { ...s, expectedValues: nextExp };
  });

  // Update forbidden numeric literals so mutated inputs cannot be hardcoded either
  const forbiddenNums = new Set<number>(
    templateMission.gradingRules.astChecks.forbiddenNumericLiterals ?? []
  );
  if (!usedFallback) {
    const tSheet = finalInitial.sheets.find((s) => s.name === targetSheet);
    if (tSheet) {
      for (const cell of Object.values(tSheet.cells)) {
        if (cell.format === "percent" && typeof cell.raw === "number") {
          forbiddenNums.add(cell.raw);
        }
      }
    }
  }

  let updatedBusinessContext = templateMission.businessContextMd;
  if (!usedFallback && chosenTextMutation.contextReplacements.length > 0) {
    for (const [oldStr, newStr] of chosenTextMutation.contextReplacements) {
      if (oldStr && updatedBusinessContext.includes(oldStr)) {
        updatedBusinessContext = updatedBusinessContext.replaceAll(oldStr, newStr);
      }
    }
  }

  const branchId = `${baseMission.id}__dyn_${dynamicIndex}`;
  const dynamicMission: MissionDefinition = {
    ...templateMission,
    id: branchId,
    slug: branchId,
    moduleCode: `${baseMission.moduleCode}.D${dynamicIndex}`,
    titleId: `${templateMission.titleId} (Latihan Baru #${dynamicIndex})`,
    businessContextMd: updatedBusinessContext,
    initialWorkbook: finalInitial,
    gradingRules: {
      ...templateMission.gradingRules,
      expectedValues,
      hiddenTestSeeds,
      astChecks: {
        ...templateMission.gradingRules.astChecks,
        forbiddenNumericLiterals:
          forbiddenNums.size > 0 ? Array.from(forbiddenNums) : undefined,
      },
    },
  };

  if (clearCells.length > 0) {
    SPILL_BLOCKER_CELLS_BY_MISSION_ID[branchId] = clearCells;
  }

  return {
    branchId,
    parentMissionId: baseMission.id,
    branchIndex: dynamicIndex,
    difficultyLabel: "Latihan Dinamis",
    complexityNoteId: chosenTextMutation.mutated
      ? `Dataset kasus acak terverifikasi #${dynamicIndex} dengan data bisnis baru agar muscle memory rumus makin kuat!`
      : `Dataset acak terverifikasi #${dynamicIndex} dengan angka bisnis baru agar muscle memory rumus makin kuat!`,
    isDynamic: true,
    mission: dynamicMission,
  };
}
