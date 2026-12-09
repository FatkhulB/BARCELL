import type { DeepLessonSpec } from "@/lib/engine/types";

/**
 * Rich pedagogical breakdowns (Concept + Mathematical Equation + Excel Syntax Mapping + Why Use This)
 * attached to every mission across Tier 0 -> Tier 5 (29 missions).
 */
export const DEEP_LESSONS_BY_MISSION_ID: Record<string, DeepLessonSpec> = {
  // ===================== TIER 0: EXCEL DARI NOL =====================
  "t0-anatomi-sel-aritmatika": {
    conceptOverviewId:
      "Spreadsheet adalah papan koordinat raksasa: setiap kotak (sel) punya alamat unik berupa Huruf Kolom + Angka Baris (seperti B2). Jika Anda mengetik angka biasa, Excel hanya menyimpannya. Jika Anda mengawali dengan tanda sama dengan (=), Excel berubah menjadi kalkulator otomatis yang membaca isi sel lain secara live.",
    mathSection: {
      titleId: "Persamaan Laba Kas Bersih Harian",
      equationDisplay: "Laba Bersih = (Omzet Tunai + Omzet QRIS) − Biaya Operasional",
      variables: [
        { symbol: "Omzet Tunai", meaningId: "Pemasukan uang fisik di laci kasir", excelRef: "B2" },
        { symbol: "Omzet QRIS", meaningId: "Pemasukan transfer/QRIS digital", excelRef: "B3" },
        { symbol: "Biaya Ops", meaningId: "Pengeluaran bahan & listrik hari ini", excelRef: "B4" },
      ],
      workedExampleId:
        "Jika Omzet Tunai = 450.000, QRIS = 350.000, dan Biaya Ops = 220.000, maka Laba Bersih = (450.000 + 350.000) - 220.000 = 800.000 - 220.000 = 580.000.",
    },
    excelMapping: {
      formulaPatternCanonical: "=B2+B3-B4",
      argumentBreakdown: [
        { arg: "=", roleId: "Tanda wajib di awal agar Excel mengevaluasi rumus, bukan menyimpannya sebagai teks", example: "=..." },
        { arg: "B2+B3", roleId: "Operator penjumlahan (+) menjumlahkan isi sel B2 dan B3", example: "450.000 + 350.000" },
        { arg: "-B4", roleId: "Operator pengurangan (-) mengurangi hasil dengan isi sel B4", example: "- 220.000" },
      ],
      stepByStepExecutionId: [
        "Excel melihat '=' lalu mengaktifkan parser rumus.",
        "Membaca nilai numerik B2 (450.000) dan B3 (350.000), menjumlahkannya menjadi 800.000.",
        "Mengurangi 800.000 dengan nilai B4 (220.000) → menampilkan Rp 580.000 di B5.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Menghitung dengan alamat sel (bukan mengetik ulang angka) membuat seluruh laporan otomatis ikut berubah saat ada koreksi pemasukan atau pengeluaran.",
      comparison: {
        badWayLabel: "Mengetik angka manual",
        badWayExample: "=450000+350000-220000 atau mengetik 580000",
        goodWayLabel: "Referensi alamat sel",
        goodWayExample: "=B2+B3-B4",
        verdictId: "Jika B2 berubah jadi 500.000, referensi sel langsung mengupdate hasil jadi 630.000 tanpa Anda sentuh ulang.",
      },
      realWorldUseCasesId: [
        "Rekap tutup kasir harian warung, kedai kopi, atau toko kelontong.",
        "Menghitung saldo akhir rekening bank: Saldo Awal + Debit - Kredit.",
      ],
      commonPitfallId:
        "Lupa mengetik tanda '=' di depan (hasilnya tampil tulisan 'B2+B3-B4' bukan angkanya), atau salah membaca huruf kolom dan angka baris.",
    },
  },

  "t0-pemdas-kurung-diskon": {
    conceptOverviewId:
      "Sama seperti aljabar di sekolah, Excel selalu mematuhi aturan prioritas operator PEMDAS/BODMAS: Tanda Kurung () dikerjakan lebih dulu, lalu Pangkat (^), lalu Perkalian/Pembagian (* /), dan terakhir Penjumlahan/Pengurangan (+ -). Tanpa kurung, hasil diskon atau pajak bisa meleset fatal.",
    mathSection: {
      titleId: "Persamaan Total Belanja Setelah Potongan Harga",
      equationDisplay: "Total = (Harga Satuan − Potongan) × Qty",
      variables: [
        { symbol: "Harga Satuan", meaningId: "Harga normal per unit barang", excelRef: "B2" },
        { symbol: "Potongan", meaningId: "Diskon nominal per unit barang", excelRef: "C2" },
        { symbol: "Qty", meaningId: "Jumlah unit yang dibeli", excelRef: "D2" },
      ],
      workedExampleId:
        "Misal Harga = 100.000, Potongan = 15.000, Qty = 4. Dengan kurung: (100.000 - 15.000) × 4 = 85.000 × 4 = 340.000. TANPA kurung: 100.000 - (15.000 × 4) = 40.000 (salah total!).",
    },
    excelMapping: {
      formulaPatternCanonical: "=(B2-C2)*D2",
      argumentBreakdown: [
        { arg: "(B2-C2)", roleId: "Kurung memaksa Excel mengurangi Harga dengan Potongan terlebih dulu", example: "(100.000 - 15.000) = 85.000" },
        { arg: "*D2", roleId: "Mengalikan harga bersih per unit dengan Qty", example: "85.000 * 4 = 340.000" },
      ],
      stepByStepExecutionId: [
        "Excel mendeteksi tanda kurung () sehingga B2 - C2 dievaluasi paling awal.",
        "Hasil sementara 85.000 kemudian dikalikan dengan isi D2 (4).",
        "Mengembalikan hasil akhir Rp 340.000 secara akurat.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Mengandalkan ingatan prioritas operator saja berisiko tinggi menimbulkan bug diam-diam (rumus tidak error, tapi angkanya salah).",
      comparison: {
        badWayLabel: "Tanpa kurung (jebakan PEMDAS)",
        badWayExample: "=B2-C2*D2",
        goodWayLabel: "Kurung eksplisit",
        goodWayExample: "=(B2-C2)*D2",
        verdictId: "Kurung eksplisit bukan cuma memastikan kebenaran hitung, tetapi juga membuat rumus langsung jelas terbaca oleh rekan kerja.",
      },
      realWorldUseCasesId: [
        "Menghitung harga neto sebelum pajak: =(Subtotal - Diskon) * (1 + PPN).",
        "Menghitung persentase pertumbuhan (YoY Growth): =(TahunIni - TahunLalu) / TahunLalu.",
      ],
      commonPitfallId:
        "Menulis =(TahunIni - TahunLalu / TahunLalu) tanpa kurung pembilang; Excel membagi TahunLalu/TahunLalu = 1 terlebih dahulu.",
    },
  },

  "t0-referensi-relatif-autofill": {
    conceptOverviewId:
      "Secara default, referensi sel seperti B2 dan C2 bersifat RELATIF: Excel sebenarnya mengingat posisi relatif seperti '2 sel di sebelah kiri dikali 1 sel di sebelah kiri'. Karena sifat inilah, saat rumus di D2 ditarik (autofill) ke D3..D6, alamatnya otomatis turun menjadi B3*C3, B4*C4, dst.",
    mathSection: {
      titleId: "Persamaan Baris-ke-i (Vektor Elemen-demi-Elemen)",
      equationDisplay: "Totalᵢ = Qtyᵢ × Hargaᵢ   untuk setiap baris i ∈ {2, 3, 4, 5}",
      variables: [
        { symbol: "Qtyᵢ", meaningId: "Kuantitas pada baris ke-i", excelRef: "B2..B5" },
        { symbol: "Hargaᵢ", meaningId: "Harga satuan pada baris ke-i", excelRef: "C2..C5" },
        { symbol: "Totalᵢ", meaningId: "Hasil perkalian pada baris ke-i", excelRef: "D2..D5" },
      ],
      workedExampleId:
        "Untuk baris i=2: Total₂ = 3 × 18.000 = 54.000. Untuk baris i=3: Total₃ = 2 × 42.000 = 84.000.",
    },
    excelMapping: {
      formulaPatternCanonical: "=B2*C2",
      argumentBreakdown: [
        { arg: "B2", roleId: "Referensi relatif ke kolom B pada baris yang sama", example: "Saat disalin ke baris 3 otomatis berubah menjadi B3" },
        { arg: "C2", roleId: "Referensi relatif ke kolom C pada baris yang sama", example: "Saat disalin ke baris 3 otomatis berubah menjadi C3" },
      ],
      stepByStepExecutionId: [
        "Tulis =B2*C2 hanya sekali di sel paling atas (D2).",
        "Tarik Fill Handle (kotak kecil di kanan bawah sel D2) ke D5 atau tekan Ctrl+D.",
        "Excel menggeser indeks baris (+1 per baris turun) pada B2 dan C2 secara otomatis.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Membuat 1 rumus lalu menyalinnya ke 1.000 baris memakan waktu 2 detik, dibanding mengetik rumus satu per satu per baris.",
      comparison: {
        badWayLabel: "Mengetik manual tiap baris",
        badWayExample: "Ketik =B2*C2, lalu ketik =B3*C3, =B4*C4 satu-satu",
        goodWayLabel: "Autofill referensi relatif",
        goodWayExample: "Tulis =B2*C2 di D2 lalu drag Fill Handle / Ctrl+D ke D5",
        verdictId: "Menghemat 99% waktu dan menghilangkan risiko salah ketik nomor baris di tengah tabel panjang.",
      },
      realWorldUseCasesId: [
        "Menghitung subtotal ribuan baris faktur belanja sekaligus.",
        "Mengalikan jam kerja lembur × tarif lembur untuk seluruh daftar karyawan.",
      ],
      commonPitfallId:
        "Menggunakan referensi relatif ketika ada sel pengali tetap (seperti tarif pajak di satu sel H1) — itu sebabnya di Tier 1 kita belajar mengunci dengan F4 ($).",
    },
  },

  "t0-agregat-pertama-sum-avg": {
    conceptOverviewId:
      "Alih-alih menulis =B2+B3+B4+B5+B6+B7+B8 yang panjang dan mudah melewatkan sel baru, Excel menyediakan fungsi agregat berbentuk rentang (Range) seperti B2:B8. Lima fungsi paling fundamental di dunia kerja adalah SUM (jumlah), AVERAGE (rata-rata), COUNT (cacah sel angka), MIN (terkecil), dan MAX (terbesar).",
    mathSection: {
      titleId: "Persamaan Statistik Deskriptif Dasar",
      equationDisplay: "Total = Σxᵢ   |   Mean (x̄) = (1/n) Σxᵢ   |   Rentang = max(x) − min(x)",
      variables: [
        { symbol: "Σxᵢ", meaningId: "Jumlah seluruh angka pengeluaran harian", excelRef: "SUM(B2:B8)" },
        { symbol: "x̄", meaningId: "Rata-rata pengeluaran per hari", excelRef: "AVERAGE(B2:B8)" },
        { symbol: "n", meaningId: "Banyaknya hari yang memiliki data angka", excelRef: "COUNT(B2:B8)" },
      ],
      workedExampleId:
        "Untuk 7 hari pengeluaran [45k, 50k, 40k, 65k, 55k, 80k, 65k]: SUM = 400.000, n = 7, AVERAGE = 400.000 / 7 ≈ 57.143, MIN = 40.000, MAX = 80.000.",
    },
    excelMapping: {
      formulaPatternCanonical: "=SUM(B2:B8)",
      argumentBreakdown: [
        { arg: "B2:B8", roleId: "Notasi rentang (Range): titik dua (:) berarti 'dari B2 sampai B8 secara kontinu'", example: "7 sel berurutan" },
        { arg: "SUM / AVERAGE / MIN / MAX", roleId: "Nama fungsi statistik yang menerima 1 atau lebih rentang sel", example: "=AVERAGE(B2:B8)" },
      ],
      stepByStepExecutionId: [
        "Excel membaca seluruh nilai numerik dalam rentang B2:B8 (sel teks/kosong otomatis dilewati).",
        "SUM menjumlahkan semuanya; AVERAGE membagi hasil SUM dengan COUNT; MIN & MAX mencari nilai ekstrem.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Penjumlahan manual dengan tanda '+' sangat rapuh ketika ada baris disisipkan atau dihapus, sedangkan fungsi rentang otomatis beradaptasi.",
      comparison: {
        badWayLabel: "Penjumlahan berantai '+'",
        badWayExample: "=B2+B3+B4+B5+B6+B7+B8",
        goodWayLabel: "Fungsi Rentang (Range)",
        goodWayExample: "=SUM(B2:B8)",
        verdictId: "Jauh lebih ringkas, kebal terhadap sel teks di tengah rentang (tidak menghasilkan #VALUE!), dan siap disisipkan baris baru.",
      },
      realWorldUseCasesId: [
        "Ringkasan KPI di bagian atas/bawah laporan kas, absensi, dan nilai ujian.",
        "Mencari harga terendah (MIN) dan tertinggi (MAX) dari penawaran vendor.",
      ],
      commonPitfallId:
        "Memasukkan sel teks angka (rata kiri) ke dalam rentang — SUM dan AVERAGE akan mengabaikannya sehingga total lebih kecil dari seharusnya.",
    },
  },

  // ===================== TIER 1 =====================
  "t1-subtotal-ppn": {
    conceptOverviewId:
      "Saat membuat model harga atau pajak, memisahkan angka asumsi (Tarif PPN 11%) ke satu sel khusus lalu merujuknya dengan referensi absolut ($F$1) adalah prinsip emas Financial Modeling: satu sumber kebenaran, nol angka tersembunyi di dalam rumus.",
    mathSection: {
      titleId: "Persamaan Harga Bruto Setelah Pajak Pertambahan Nilai (PPN)",
      equationDisplay: "Totalᵢ = Qtyᵢ × Hargaᵢ × (1 + τ)",
      variables: [
        { symbol: "Qtyᵢ", meaningId: "Jumlah unit menu pada baris ke-i", excelRef: "B2..B5" },
        { symbol: "Hargaᵢ", meaningId: "Harga satuan menu sebelum PPN", excelRef: "C2..C5" },
        { symbol: "τ (tau)", meaningId: "Tarif PPN konstan (11% = 0,11)", excelRef: "$F$1" },
      ],
      workedExampleId:
        "Kopi Susu: Qty = 10, Harga = 25.000, τ = 0,11 → Subtotal = 250.000 → Total + PPN = 250.000 × (1 + 0,11) = 250.000 × 1,11 = 277.500.",
    },
    excelMapping: {
      formulaPatternCanonical: "=B2*C2*(1+$F$1)",
      argumentBreakdown: [
        { arg: "B2*C2", roleId: "Subtotal baris relatif (Qty × Harga)", example: "10 * 25.000 = 250.000" },
        { arg: "(1+$F$1)", roleId: "Faktor pengali pajak dengan referensi absolut ($F$1) agar tidak bergeser saat autofill", example: "1 + 0.11 = 1.11" },
      ],
      stepByStepExecutionId: [
        "Kurung (1+$F$1) dihitung lebih dulu menjadi 1.11.",
        "B2*C2 dikalikan menjadi 250.000, lalu dikali 1.11 menghasilkan Rp 277.500.",
        "Saat ditarik ke D3:D5, B2 dan C2 berubah menjadi B3/C3, sementara $F$1 tetap terkunci.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Regulasi pajak bisa berubah (misalnya 11% → 12%). Mengunci ke sel input $F$1 memungkinkan update 1.000 baris transaksi hanya dengan mengedit satu sel.",
      comparison: {
        badWayLabel: "Hardcode & tanpa kunci $",
        badWayExample: "=B2*C2*1.11 atau =B2*C2*(1+F1)",
        goodWayLabel: "Model dinamis terkunci F4",
        goodWayExample: "=B2*C2*(1+$F$1)",
        verdictId: "Lolos 100% uji perubahan tarif di sel F1 maupun autofill ke baris di bawahnya.",
      },
      realWorldUseCasesId: [
        "Kalkulasi PPN/PPh pada invoice penjualan dan purchase order.",
        "Simulasi kurs mata uang (USD → IDR) dengan 1 sel kurs acuan di atas tabel.",
      ],
      commonPitfallId:
        "Menulis F1 tanpa simbol $: baris pertama benar, namun baris kedua membaca F2 (kosong) sehingga pajak dihitung 0%!",
    },
  },

  "t1-komisi-absolut-f4": {
    conceptOverviewId:
      "Referensi absolut menggunakan tanda dolar ($) sebelum huruf kolom dan angka baris ($E$1) untuk menghentikan pergeseran koordinat saat disalin ke arah mana pun. Tombol shortcut F4 menyiklus keempat status penguncian dalam sekali tekan.",
    mathSection: {
      titleId: "Persamaan Komisi Penjualan Proporsional",
      equationDisplay: "Komisiᵢ = Omzetᵢ × r_komisi",
      variables: [
        { symbol: "Omzetᵢ", meaningId: "Total penjualan tiap staf sales", excelRef: "B2..B5" },
        { symbol: "r_komisi", meaningId: "Persentase komisi seragam (5% = 0,05)", excelRef: "$E$1" },
      ],
      workedExampleId:
        "Untuk Rani: Omzet = 40.000.000 dan r_komisi = 0,05 → Komisi = 40.000.000 × 0,05 = 2.000.000.",
    },
    excelMapping: {
      formulaPatternCanonical: "=B2*$E$1",
      argumentBreakdown: [
        { arg: "B2", roleId: "Omzet sales (relatif, ikut turun ke B3, B4, B5)", example: "40.000.000" },
        { arg: "$E$1", roleId: "Tarif komisi (absolut penuh via F4, terkunci di kolom E baris 1)", example: "5%" },
      ],
      stepByStepExecutionId: [
        "Ketik =B2*E1 di C2, lalu tekan F4 sebelum menekan Enter sehingga menjadi =B2*$E$1.",
        "Salin ke C3:C5 — B2 bergeser ke B3:B5 sedangkan $E$1 tetap menunjuk E1.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Memisahkan asumsi persentase komisi di sel header membuat tim HR/Sales bisa melakukan uji skenario komisi (5% vs 7%) dalam hitungan detik.",
      comparison: {
        badWayLabel: "Tanpa kunci absolut",
        badWayExample: "=B2*E1 (saat disalin ke C3 menjadi =B3*E2 yang bernilai 0)",
        goodWayLabel: "Terkunci absolut dengan F4",
        goodWayExample: "=B2*$E$1",
        verdictId: "Menghilangkan bug paling umum bagi pemula Excel saat menarik rumus ke bawah.",
      },
      realWorldUseCasesId: [
        "Perhitungan komisi tim sales, royalti, atau alokasi biaya overhead per divisi.",
        "Konversi persentase kontribusi: =OmzetCabang / $B$20 (Total Nasional).",
      ],
      commonPitfallId:
        "Mengetik simbol $ secara manual satu per satu — jauh lebih lambat dibanding menekan F4 (atau Fn+F4 di beberapa laptop).",
    },
  },

  "t1-mixed-ref-matriks-diskon": {
    conceptOverviewId:
      "Referensi campuran (Mixed Reference) adalah senjata rahasia tingkat lanjut dari F4: Anda mengunci HANYA kolomnya ($A2) ATAU HANYA barisnya (B$1). Dengan cara ini, sebuah matriks 2 dimensi penuh bisa diisi dengan SATU rumus saja yang ditarik ke kanan DAN ke bawah sekaligus!",
    mathSection: {
      titleId: "Persamaan Matriks Harga Bersih 2-Dimensi",
      equationDisplay: "H[i, j] = Pᵢ × (1 − dⱼ)",
      variables: [
        { symbol: "Pᵢ", meaningId: "Harga dasar produk pada baris ke-i (kolom A tetap)", excelRef: "$A2" },
        { symbol: "dⱼ", meaningId: "Tingkat diskon promo pada kolom ke-j (baris 1 tetap)", excelRef: "B$1" },
      ],
      workedExampleId:
        "Produk baris 2 (P₂ = 100.000) dengan kolom diskon B (d_B = 10%): H[2,B] = 100.000 × (1 - 0,10) = 90.000. Geser ke kolom C (20%): kolom A tetap terkunci ($A2), kolom diskon pindah ke C$1 → 80.000.",
    },
    excelMapping: {
      formulaPatternCanonical: "=$A2*(1-B$1)",
      argumentBreakdown: [
        { arg: "$A2", roleId: "Tekan F4 3×: kunci Kolom A saja ($A) supaya saat ditarik ke kanan tidak lari ke kolom B/C, tapi saat ditarik ke bawah ikut turun ke A3/A4", example: "Harga Dasar" },
        { arg: "B$1", roleId: "Tekan F4 2×: kunci Baris 1 saja ($1) supaya saat ditarik ke bawah tidak turun ke baris 2/3, tapi saat ditarik ke kanan ikut bergeser ke C$1/D$1", example: "Diskon 10%, 20%, 30%" },
      ],
      stepByStepExecutionId: [
        "Tulis =$A2*(1-B$1) di sel B2 (pojok kiri atas area matriks).",
        "Tarik ke kanan hingga D2, lalu tarik ke bawah hingga D4.",
        "Contoh hasil di sel D4: =$A4*(1-D$1) — tepat membaca harga produk 4 dan diskon kolom D!",
      ],
    },
    whyUseThis: {
      reasonId:
        "Tanpa referensi campuran, Anda harus menulis rumus terpisah untuk setiap kolom atau baris tabel perkalian / sensitivity matrix.",
      comparison: {
        badWayLabel: "Mengunci penuh ($A$2) atau menulis rumus per kolom",
        badWayExample: "Harus membuat 3 rumus berbeda untuk diskon 10%, 20%, 30%",
        goodWayLabel: "Satu rumus Mixed Reference",
        goodWayExample: "=$A2*(1-B$1) untuk seluruh matriks B2:D4",
        verdictId: "Keterampilan wajib Financial Analyst untuk membangun Data Table, matriks harga grosir, dan tabel jadwal cicilan.",
      },
      realWorldUseCasesId: [
        "Daftar harga bertingkat (Tier Silver/Gold/Platinum) per SKU produk.",
        "Sensitivity matrix laba terhadap perubahan harga jual (baris) vs biaya bahan (kolom).",
      ],
      commonPitfallId:
        "Tertukar letak '$' antara $A2 (kunci kolom) dan A$2 (kunci baris). Ingat mantra: 'Dolar tepat di sebelah huruf/angka yang ingin ditahan!'",
    },
  },

  "t1-rekap-kas-kafe": {
    conceptOverviewId:
      "Boss Challenge Tier 1 menggabungkan agregasi menyeluruh (SUM, AVERAGE) dengan konsep keamanan rentang agar penambahan baris transaksi baru di akhir hari tidak terlewat dari rekap total.",
    mathSection: {
      titleId: "Persamaan Agregasi Omzet & Rata-Rata Transaksi",
      equationDisplay: "Total = Σ(B₂..B₅)   |   Rata-Rata = (1/n) Σ(B₂..B₅)",
      variables: [
        { symbol: "Σ(B₂..B₅)", meaningId: "Penjumlahan seluruh pemasukan harian", excelRef: "SUM(B2:B6)" },
        { symbol: "n", meaningId: "Jumlah baris transaksi valid", excelRef: "COUNT(B2:B6)" },
      ],
      workedExampleId:
        "Dengan data 4 hari [1.200.000, 1.500.000, 900.000, 1.400.000] dan baris 6 disiapkan kosong untuk hari ke-5: Total = 5.000.000, Rata-rata = 5.000.000 / 4 = 1.250.000 (AVERAGE otomatis tidak membagi dengan baris 6 yang kosong!).",
    },
    excelMapping: {
      formulaPatternCanonical: "=SUM(B2:B6)",
      argumentBreakdown: [
        { arg: "B2:B6", roleId: "Mencakup baris buffer B6 agar input hari baru otomatis masuk rekap", example: "5 baris rentang" },
        { arg: "AVERAGE(B2:B6)", roleId: "Hanya membagi dengan jumlah sel yang berisi angka (mengabaikan sel kosong)", example: "1.250.000" },
      ],
      stepByStepExecutionId: [
        "D2 menghitung SUM(B2:B6) untuk seluruh omzet.",
        "D3 menghitung AVERAGE(B2:B6); sel kosong di B6 tidak menurunkan rata-rata.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Membiasakan menyertakan ruang buffer atau Excel Table mencegah bug klasik saat staf memasukkan transaksi baru di baris terbawah.",
      comparison: {
        badWayLabel: "Rentang sempit pas-pasan + dibagi angka tetap /4",
        badWayExample: "=SUM(B2:B5)/4",
        goodWayLabel: "SUM & AVERAGE pada rentang dengan buffer",
        goodWayExample: "=SUM(B2:B6) dan =AVERAGE(B2:B6)",
        verdictId: "Saat data ke-5 masuk di B6, Total dan Rata-rata langsung akurat tanpa mengubah rumus.",
      },
      realWorldUseCasesId: [
        "Laporan kas harian outlet F&B dan toko retail.",
        "Rekap absensi atau nilai harian yang bertambah setiap minggu.",
      ],
      commonPitfallId:
        "Menulis =SUM(B2:B6)/5 — jika hari ke-5 masih kosong, rata-rata akan terbagi 5 (salah!) bukan 4.",
    },
  },

  // ===================== TIER 2 =====================
  "t2-if-dasar-and-or": {
    conceptOverviewId:
      "Fungsi logika IF membuat Excel mampu mengambil keputusan cabang ('Jika kondisi benar lakukan A, jika salah lakukan B'). Dengan menggabungkannya bersama AND (semua syarat wajib terpenuhi) dan OR (cukup salah satu syarat terpenuhi), Anda bisa mengotomasi SOP persetujuan bisnis.",
    mathSection: {
      titleId: "Persamaan Keputusan Logika Boolean (Konjungsi)",
      equationDisplay: "Status = 'Lolos'  ⇔  (Skor ≥ 75) ∧ (Absen ≤ 2)",
      variables: [
        { symbol: "Skor", meaningId: "Nilai evaluasi kandidat", excelRef: "B2" },
        { symbol: "Absen", meaningId: "Jumlah ketidakhadiran tanpa izin", excelRef: "C2" },
        { symbol: "∧ (AND)", meaningId: "Operator logika 'DAN' — bernilai TRUE hanya jika kedua kondisi TRUE", excelRef: "AND(B2>=75, C2<=2)" },
      ],
      workedExampleId:
        "Kandidat A: Skor=82, Absen=1 → (82≥75)=TRUE ∧ (1≤2)=TRUE → TRUE → 'Lolos'. Kandidat B: Skor=90, Absen=4 → TRUE ∧ FALSE → FALSE → 'Tinjau'.",
    },
    excelMapping: {
      formulaPatternCanonical: '=IF(AND(B2>=75,C2<=2),"Lolos","Tinjau")',
      argumentBreakdown: [
        { arg: "AND(B2>=75,C2<=2)", roleId: "logical_test: menguji dua syarat sekaligus menjadi TRUE atau FALSE", example: "TRUE" },
        { arg: '"Lolos"', roleId: "value_if_true: output teks jika hasil AND adalah TRUE", example: "Lolos" },
        { arg: '"Tinjau"', roleId: "value_if_false: output teks jika salah satu syarat gagal", example: "Tinjau" },
      ],
      stepByStepExecutionId: [
        "Evaluasi B2>=75 dan C2<=2 secara terpisah.",
        "Fungsi AND menggabungkan kedua boolean: TRUE hanya jika keduanya TRUE.",
        "IF mengembalikan argumen ke-2 bila TRUE, atau argumen ke-3 bila FALSE.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Menghindari penulisan IF di dalam IF (nested IF) yang berlapis-lapis hanya untuk mengecek dua syarat bersamaan.",
      comparison: {
        badWayLabel: "Nested IF berbelit & mengulang string",
        badWayExample: '=IF(B2>=75,IF(C2<=2,"Lolos","Tinjau"),"Tinjau")',
        goodWayLabel: "IF + AND bersih",
        goodWayExample: '=IF(AND(B2>=75,C2<=2),"Lolos","Tinjau")',
        verdictId: "Hanya menulis kata 'Tinjau' satu kali, sangat mudah dibaca dan diaudit.",
      },
      realWorldUseCasesId: [
        "Kelayakan kredit/beasiswa dengan beberapa syarat minimum.",
        "Aturan diskon ongkir: belanja >= 200rb DAN member aktif.",
      ],
      commonPitfallId:
        "Lupa membungkus teks output dengan tanda kutip ganda (menulis Lolos tanpa \"...\" akan memicu error #NAME?).",
    },
  },

  "t2-grade-kelulusan-ifs": {
    conceptOverviewId:
      "Ketika ada lebih dari 2 kategori hasil (misalnya Grade A, B, C, D), Excel modern menyediakan fungsi IFS() yang mengevaluasi daftar pasangan Kondisi → Hasil secara berurutan dari atas ke bawah tanpa perlu menumpuk tanda kurung tutup '))))'.",
    mathSection: {
      titleId: "Fungsi Tangga Berpotongan (Piecewise Step Function)",
      equationDisplay: "Grade(x) = { A jika x ≥ 85;  B jika 70 ≤ x < 85;  C jika 55 ≤ x < 70;  D jika x < 55 }",
      variables: [
        { symbol: "x", meaningId: "Skor akhir kandidat", excelRef: "B2" },
        { symbol: "85, 70, 55", meaningId: "Batas ambang (threshold) bertingkat dari tertinggi ke terendah", excelRef: "Konstanta batas rubrik" },
      ],
      workedExampleId:
        "Untuk x = 78: Cek 78 ≥ 85 (FALSE) → lanjut cek 78 ≥ 70 (TRUE!) → berhenti seketika dan kembalikan 'B'.",
    },
    excelMapping: {
      formulaPatternCanonical: '=IFS(B2>=85,"A",B2>=70,"B",B2>=55,"C",TRUE,"D")',
      argumentBreakdown: [
        { arg: 'B2>=85,"A"', roleId: "Pasangan 1: diuji paling awal karena paling ketat", example: "Skor >= 85 → A" },
        { arg: 'B2>=70,"B"', roleId: "Pasangan 2: hanya dicapai jika B2 < 85", example: "Skor 70–84 → B" },
        { arg: 'TRUE,"D"', roleId: "Penangkap default (else): karena TRUE selalu benar, seluruh sisa nilai < 55 mendapat D", example: "Default → D" },
      ],
      stepByStepExecutionId: [
        "IFS menguji syarat dari kiri ke kanan (short-circuit evaluation).",
        "Pada kondisi pertama yang bernilai TRUE, IFS langsung mengembalikan hasil pasangannya.",
        "Syarat akhir TRUE bertindak sebagai 'else' agar tidak pernah muncul error #N/A.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Nested IF bertingkat (>3 level) sangat rentan salah letak tanda kurung dan sulit dibaca ulang 3 bulan kemudian.",
      comparison: {
        badWayLabel: "Nested IF bertumpuk",
        badWayExample: '=IF(B2>=85,"A",IF(B2>=70,"B",IF(B2>=55,"C","D")))',
        goodWayLabel: "IFS datar + fallback TRUE",
        goodWayExample: '=IFS(B2>=85,"A",B2>=70,"B",B2>=55,"C",TRUE,"D")',
        verdictId: "Struktur pasangan kondisi-hasil datar jauh lebih mudah dipelihara saat kategori bertambah.",
      },
      realWorldUseCasesId: [
        "Klasifikasi Aging Piutang (Lancar, Waspada, Kritis, Macet).",
        "Penentuan tier komisi sales progresif dan grading KPI karyawan.",
      ],
      commonPitfallId:
        "Membalik urutan pengujian dari kecil ke besar (mis. B2>=55 ditaruh paling depan): nilai 95 akan langsung dianggap 'C' karena 95 >= 55 bernilai TRUE!",
    },
  },

  "t2-sumifs-cabang": {
    conceptOverviewId:
      "SUMIFS menjumlahkan data hanya pada baris yang memenuhi satu ATAU banyak kriteria sekaligus (misalnya Cabang = Jakarta DAN Produk = Kopi). Ini adalah fungsi tulang punggung seluruh laporan rekap bisnis.",
    mathSection: {
      titleId: "Penjumlahan Terkondisi Himpunan (Conditional Summation)",
      equationDisplay: "Total(c, p) = Σ { Omzetᵢ | Cabangᵢ = c  ∧  Produkᵢ = p }",
      variables: [
        { symbol: "Omzetᵢ", meaningId: "Kolom angka yang akan dijumlahkan (sum_range)", excelRef: "$C$2:$C$8" },
        { symbol: "Cabangᵢ", meaningId: "Kolom kriteria pertama (criteria_range1)", excelRef: "$A$2:$A$8" },
        { symbol: "c, p", meaningId: "Nilai kriteria target di sel laporan (bukan diketik manual)", excelRef: "E2, F2" },
      ],
      workedExampleId:
        "Dari transaksi Jakarta+Kopi (150k), Bandung+Kopi (80k), Jakarta+Teh (50k), Jakarta+Kopi (200k): hanya baris 1 & 4 yang memenuhi kedua syarat → 150.000 + 200.000 = 350.000.",
    },
    excelMapping: {
      formulaPatternCanonical: "=SUMIFS($C$2:$C$8,$A$2:$A$8,E2,$B$2:$B$8,F2)",
      argumentBreakdown: [
        { arg: "$C$2:$C$8", roleId: "sum_range: SELALU ditaruh paling depan pada SUMIFS (berbeda dengan SUMIF!)", example: "Kolom Omzet" },
        { arg: "$A$2:$A$8,E2", roleId: "Pasangan kriteria 1: rentang Cabang dicocokkan dengan sel E2", example: "Jakarta" },
        { arg: "$B$2:$B$8,F2", roleId: "Pasangan kriteria 2: rentang Produk dicocokkan dengan sel F2", example: "Kopi" },
      ],
      stepByStepExecutionId: [
        "Memeriksa baris 2..8: menandai baris di mana A=E2 dan B=F2.",
        "Mengambil nilai C hanya pada baris yang lolos kedua saringan, lalu menjumlahkannya.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Menggunakan SUMIFS sejak awal (walau baru 1 syarat) menjaga urutan argumen konsisten: sum_range selalu di depan, sehingga mudah menambah syarat ke-2 dan ke-3 nanti.",
      comparison: {
        badWayLabel: "Filter manual lalu jumlah atau SUMIF terbalik",
        badWayExample: "Memakai SUMIF (sum_range di belakang) lalu bingung saat butuh 2 syarat",
        goodWayLabel: "SUMIFS dengan range terkunci $",
        goodWayExample: "=SUMIFS($C$2:$C$8,$A$2:$A$8,E2,$B$2:$B$8,F2)",
        verdictId: "Satu standar yang bersih untuk 1 hingga 127 kriteria sekaligus, dan wajib mengunci range data dengan $.",
      },
      realWorldUseCasesId: [
        "Rekap omzet per cabang × per kategori × per bulan.",
        "Menghitung total biaya per akun COA per departemen dari buku besar.",
      ],
      commonPitfallId:
        "Panjang baris sum_range berbeda dengan criteria_range (mis. C2:C8 vs A2:A7) → menghasilkan error #VALUE!.",
    },
  },

  "t2-pembersihan-teks-pelanggan": {
    conceptOverviewId:
      "Data ekspor dari WhatsApp, form web, atau sistem POS sering penuh spasi ganda di awal/akhir serta huruf besar-kecil berantakan ('  budi   SANTOSO '). Fungsi TRIM membersihkan spasi berlebih dan PROPER merapikan Kapital Awal Setiap Kata dalam satu langkah.",
    mathSection: {
      titleId: "Komposisi Transformasi String Bersih",
      equationDisplay: "NamaBersih = Proper(Trim(s))   dengan   Trim('  a   b ') = 'a b'",
      variables: [
        { symbol: "s", meaningId: "String mentah yang mengandung spasi ekstra dan kapitalisasi acak", excelRef: "A2" },
        { symbol: "Trim(s)", meaningId: "Menghapus semua spasi tepi & menyisakan maks 1 spasi antar kata", excelRef: "TRIM(A2)" },
        { symbol: "Proper(...)", meaningId: "Mengubah huruf pertama tiap kata menjadi kapital, sisanya kecil", excelRef: "PROPER(...)" },
      ],
      workedExampleId:
        "s = '  budi   SANTOSO ' (panjang 17) → TRIM(s) = 'budi SANTOSO' (panjang 12) → PROPER('budi SANTOSO') = 'Budi Santoso'.",
    },
    excelMapping: {
      formulaPatternCanonical: "=PROPER(TRIM(A2))",
      argumentBreakdown: [
        { arg: "TRIM(A2)", roleId: "Dieksekusi lebih dulu (bagian dalam) untuk membuang spasi ganda/tepi", example: "'budi SANTOSO'" },
        { arg: "PROPER(...)", roleId: "Menerima teks bersih lalu menstandarkan Title Case", example: "'Budi Santoso'" },
      ],
      stepByStepExecutionId: [
        "Fungsi dalam TRIM(A2) menormalisasi spasi menjadi tepat satu spasi antar kata.",
        "Fungsi luar PROPER(...) memformat tiap kata menjadi kapital awal.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Lookup (XLOOKUP/VLOOKUP) dan Pivot Table menganggap 'Budi' dan 'Budi ' (ada spasi di ujung) sebagai DUA entitas berbeda!",
      comparison: {
        badWayLabel: "Edit manual atau Find & Replace berulang",
        badWayExample: "Menghapus spasi satu-satu di 500 baris nama pelanggan",
        goodWayLabel: "Komposisi PROPER(TRIM(...))",
        goodWayExample: "=PROPER(TRIM(A2))",
        verdictId: "Menyelesaikan ribuan baris data kotor secara seragam dan mencegah kegagalan #N/A saat pencocokan.",
      },
      realWorldUseCasesId: [
        "Standarisasi daftar nama pelanggan/karyawan sebelum mail merge atau lookup.",
        "Menyatukan format kode kota/cabang sebelum membuat Pivot Table.",
      ],
      commonPitfallId:
        "Hanya memakai PROPER tanpa TRIM — spasi tak terlihat di ujung sel tetap tersisa dan membuat XLOOKUP gagal (#N/A).",
    },
  },

  "t2-tanggal-jatuh-tempo-eomonth": {
    conceptOverviewId:
      "Di balik layar, Excel menyimpan tanggal sebagai bilangan bulat berurutan (Serial Number) sejak 1 Januari 1900 (misalnya 15 Jan 2026 = 46037). Karena tanggal adalah angka, kita bisa menghitung selisih hari atau memakai EDATE (geser N bulan) dan EOMONTH (akhir bulan secara akurat termasuk tahun kabisat!).",
    mathSection: {
      titleId: "Aritmatika Kalender Serial Excel",
      equationDisplay: "AkhirBulan(+m) = EndOfMonth(DATE(Y, M + m, D))",
      variables: [
        { symbol: "DATE(Y,M,D)", meaningId: "Membangun serial tanggal valid bebas ambiguitas format DD/MM vs MM/DD", excelRef: "DATE(2026,1,15)" },
        { symbol: "m", meaningId: "Pergeseran jumlah bulan ke depan (+m) atau ke belakang (-m)", excelRef: "B2 (Tenor Bulan)" },
        { symbol: "EOMONTH", meaningId: "Menemukan tanggal hari terakhir pada bulan target (28/29/30/31 otomatis)", excelRef: "EOMONTH(A2, B2)" },
      ],
      workedExampleId:
        "Tanggal Faktur = 15 Jan 2026 (serial 46037), Tenor = 1 bulan → EOMONTH(46037, 1) menghasilkan 28 Feb 2026 (serial 46081) secara tepat tanpa perlu mengira apakah bulan itu 28, 30, atau 31 hari.",
    },
    excelMapping: {
      formulaPatternCanonical: "=EOMONTH(A2,B2)",
      argumentBreakdown: [
        { arg: "A2", roleId: "start_date: tanggal awal dalam format serial/DATE valid", example: "15 Jan 2026" },
        { arg: "B2", roleId: "months: jumlah bulan yang digeser (0 = akhir bulan ini, 1 = akhir bulan depan)", example: "1" },
      ],
      stepByStepExecutionId: [
        "Excel membaca serial tanggal di A2 dan menambahkan jumlah bulan B2.",
        "EOMONTH otomatis melompat ke hari terakhir kalender pada bulan tujuan (memperhitungkan kabisat Feb 29!).",
      ],
    },
    whyUseThis: {
      reasonId:
        "Menambah '30 hari' (+30) untuk jatuh tempo bulanan akan meleset pada bulan 31 hari dan Februari!",
      comparison: {
        badWayLabel: "Menambah +30 hari secara kasar",
        badWayExample: "=A2+30*B2 (tanggal jatuh tempo bergeser mundur tiap bulan)",
        goodWayLabel: "EOMONTH / EDATE berbasis kalender asli",
        goodWayExample: "=EOMONTH(A2,B2) atau =EDATE(A2,B2)",
        verdictId: "Selalu tepat jatuh pada akhir bulan atau tanggal yang sama di bulan berikutnya, termasuk Februari tahun kabisat.",
      },
      realWorldUseCasesId: [
        "Menghitung tanggal jatuh tempo invoice B2B ('akhir bulan berikutnya').",
        "Menghitung tanggal akhir masa percobaan 3 bulan karyawan (EDATE(TglMasuk, 3)).",
      ],
      commonPitfallId:
        "Mengetik tanggal sebagai teks yang tidak dikenali sistem sehingga menghasilkan #VALUE!; gunakan DATE(Tahun, Bulan, Hari) agar aman lintas bahasa OS.",
    },
  },

  "t2-xlookup-master-produk": {
    conceptOverviewId:
      "XLOOKUP adalah pengganti modern untuk VLOOKUP dan INDEX+MATCH. Anda cukup menunjuk 3 hal: apa yang dicari, di kolom mana mencarinya, dan dari kolom mana hasilnya diambil — ditambah argumen ke-4 yang langsung menangani nilai tidak ditemukan tanpa perlu dibungkus IFERROR.",
    mathSection: {
      titleId: "Pemetaan Relasional Kunci-ke-Nilai (Relational Mapping)",
      equationDisplay: "f(k) = { V[i] jika ∃i terkecil: K[i] = k;  default jika tidak ada }",
      variables: [
        { symbol: "k", meaningId: "Nilai kunci yang dicari (lookup_value)", excelRef: "A2 (SKU)" },
        { symbol: "K", meaningId: "Vektor/kolom kunci di sheet Master (lookup_array)", excelRef: "Master!$A$2:$A$5" },
        { symbol: "V", meaningId: "Vektor/kolom hasil yang ingin diambil (return_array)", excelRef: "Master!$C$2:$C$5" },
      ],
      workedExampleId:
        "k = 'SKU-02' dicari pada Master!A2:A5 → cocok pada indeks i=2 → mengembalikan Master!C3 = 185.000. Jika k = 'SKU-99' (tidak ada) → mengembalikan 'Tidak Ada' (atau 0).",
    },
    excelMapping: {
      formulaPatternCanonical: '=XLOOKUP(A2,Master!$A$2:$A$5,Master!$C$2:$C$5,"Tidak Ada")',
      argumentBreakdown: [
        { arg: "A2", roleId: "lookup_value: kode SKU pada baris transaksi", example: "SKU-02" },
        { arg: "Master!$A$2:$A$5", roleId: "lookup_array: kolom kunci pada tabel Master (wajib dikunci $)", example: "Kolom Kode" },
        { arg: "Master!$C$2:$C$5", roleId: "return_array: kolom hasil harga (bebas berada di kiri maupun kanan kolom kunci!)", example: "Kolom Harga" },
        { arg: '"Tidak Ada"', roleId: "if_not_found: nilai pengganti #N/A bawaan XLOOKUP", example: '"Tidak Ada"' },
      ],
      stepByStepExecutionId: [
        "XLOOKUP melakukan pencocokan persis (exact match) secara default — tidak seperti VLOOKUP!",
        "Mencari posisi A2 di Master!$A$2:$A$5.",
        "Mengambil nilai pada posisi baris yang sama dari Master!$C$2:$C$5, atau mengembalikan argumen ke-4 jika tidak ketemu.",
      ],
    },
    whyUseThis: {
      reasonId:
        "VLOOKUP klasik memiliki 3 cacat desain terkenal: default approximate match (diam-diam mengembalikan data salah), angka kolom statis yang rusak saat sisip kolom, dan tidak bisa mencari ke kiri.",
      comparison: {
        badWayLabel: "VLOOKUP rapuh",
        badWayExample: "=VLOOKUP(A2,Master!A2:C5,3,FALSE) — rusak jika kolom baru disisipkan di Master!",
        goodWayLabel: "XLOOKUP modern",
        goodWayExample: '=XLOOKUP(A2,Master!$A$2:$A$5,Master!$C$2:$C$5,"Tidak Ada")',
        verdictId: "Aman terhadap sisipan kolom, mendukung pencarian kiri/kanan, exact match default, dan penanganan error terpadu.",
      },
      realWorldUseCasesId: [
        "Menarik harga master produk, nama karyawan dari NIK, atau kategori akun dari nomor COA.",
        "Rekonsiliasi antar dua tabel laporan bulanan.",
      ],
      commonPitfallId:
        "Lupa mengunci $ pada lookup_array dan return_array lintas sheet (Master!$A$2:$A$5) sehingga bergeser saat ditarik ke bawah.",
    },
  },

  // ===================== TIER 3 =====================
  "t3-margin-aging-piutang": {
    conceptOverviewId:
      "Dalam analisis keuangan piutang, dua rasio berjalan beriringan: Gross Margin % mengukur profitabilitas tiap faktur, sementara Aging Classifier mengelompokkan risiko keterlambatan bayar untuk menentukan prioritas penagihan.",
    mathSection: {
      titleId: "Persamaan Gross Margin % & Klasifikasi Umur Piutang",
      equationDisplay: "Margin% = (Harga Jual − HPP) / Harga Jual   |   Aging(t) = { Kritis jika t>60; Waspada jika t>30; Lancar }",
      variables: [
        { symbol: "Harga Jual", meaningId: "Nilai pendapatan tagihan", excelRef: "B2" },
        { symbol: "HPP", meaningId: "Harga Pokok Penjualan", excelRef: "C2" },
        { symbol: "t", meaningId: "Jumlah hari terlambat pembayaran", excelRef: "E2" },
      ],
      workedExampleId:
        "Faktur 1: Harga=10jt, HPP=6jt → Margin% = (10-6)/10 = 40%. Terlambat 75 hari (>60) → Status Aging = 'Kritis'.",
    },
    excelMapping: {
      formulaPatternCanonical: '=IFS(E2>60,"Kritis",E2>30,"Waspada",TRUE,"Lancar")',
      argumentBreakdown: [
        { arg: "(B2-C2)/B2", roleId: "Gross Margin % (bukan dibagi HPP — itu Markup!)", example: "0.40 (40%)" },
        { arg: 'IFS(E2>60,"Kritis",...)', roleId: "Menguji hari keterlambatan tertinggi (>60) terlebih dahulu", example: '"Kritis"' },
      ],
      stepByStepExecutionId: [
        "Kolom D menghitung margin bersih dibagi harga jual.",
        "Kolom F menyaring umur piutang berurutan dari >60, lalu >30, lalu sisanya 'Lancar'.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Membedakan Gross Margin (pembagi Harga Jual) dari Markup (pembagi HPP) dan membuat kategori aging otomatis mencegah salah prioritas penagihan kas perusahaan.",
      comparison: {
        badWayLabel: "Menilai status aging secara manual atau salah pembagi HPP",
        badWayExample: "=(B2-C2)/C2 (ini Markup, bukan Margin!) + ketik 'Kritis' manual",
        goodWayLabel: "Margin berbasis Harga Jual + IFS terstruktur",
        goodWayExample: "=(B2-C2)/B2 dan =IFS(E2>60,\"Kritis\",E2>30,\"Waspada\",TRUE,\"Lancar\")",
        verdictId: "Laporan piutang langsung siap masuk Pivot Table atau Conditional Formatting peringatan.",
      },
      realWorldUseCasesId: [
        "Laporan Aging AR/AP tim Finance & Collection.",
        "Evaluasi margin bersih per lini produk/SKU.",
      ],
      commonPitfallId:
        "Menguji E2>30 sebelum E2>60 pada IFS — piutang 90 hari akan salah diberi label 'Waspada'!",
    },
  },

  "t3-statistik-bisnis-median-stdev": {
    conceptOverviewId:
      "Rata-rata (AVERAGE) sangat mudah tertipu oleh satu angka ekstrem (outlier), misalnya satu transaksi proyek raksasa di antara puluhan transaksi harian biasa. Analis data selalu mendampingi rata-rata dengan MEDIAN (nilai tengah), STDEV.S (seberapa menyebar/volatil data), dan LARGE (peringkat nilai tertinggi).",
    mathSection: {
      titleId: "Persamaan Median & Simpangan Baku Sampel (Sample Standard Deviation)",
      equationDisplay: "s = √[ (1 / (n − 1)) · Σ (xᵢ − x̄)² ]",
      variables: [
        { symbol: "xᵢ", meaningId: "Nilai transaksi individual", excelRef: "B2:B8" },
        { symbol: "x̄", meaningId: "Rata-rata hitung (AVERAGE)", excelRef: "AVERAGE(B2:B8)" },
        { symbol: "n − 1", meaningId: "Derajat kebebasan sampel (Bessel's correction) pada STDEV.S", excelRef: "STDEV.S(B2:B8)" },
      ],
      workedExampleId:
        "Data 7 hari [10, 12, 11, 13, 12, 14, 130]: AVERAGE = 28,86 (terdistorsi outlier 130!), sedangkan MEDIAN = 12 (menggambarkan hari normal sesungguhnya). Nilai terbesar ke-2 via LARGE(..., 2) = 14.",
    },
    excelMapping: {
      formulaPatternCanonical: "=MEDIAN(B2:B8)",
      argumentBreakdown: [
        { arg: "MEDIAN(B2:B8)", roleId: "Mengurutkan data lalu mengambil titik tengah (kebal outlier)", example: "12" },
        { arg: "STDEV.S(B2:B8)", roleId: "Mengukur seberapa jauh variasi data menyimpang dari rata-rata sampel", example: "44.62" },
        { arg: "LARGE(B2:B8, 2)", roleId: "Mengambil nilai terbesar peringkat ke-k (k=2) tanpa mengurutkan tabel", example: "14" },
      ],
      stepByStepExecutionId: [
        "MEDIAN tidak terpengaruh nilai ekstrem 130, tetap merepresentasikan penjualan harian tipikal (12).",
        "STDEV.S bernilai besar karena jarak kuadrat outlier 130 terhadap rata-rata sangat tinggi.",
        "LARGE(B2:B8, 2) langsung menemukan peringkat ke-2 tertinggi untuk benchmark target realistis.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Mengambil keputusan stok atau gaji berdasarkan AVERAGE saat ada outlier bisa membuat bisnis memesan stok berlebih atau salah mematok target.",
      comparison: {
        badWayLabel: "Hanya melihat AVERAGE saja",
        badWayExample: "Menganggap omzet normal harian adalah 28,86 juta padahal 6 dari 7 hari hanya ~12 juta",
        goodWayLabel: "Triangulasi MEDIAN + STDEV.S + LARGE",
        goodWayExample: "=MEDIAN(B2:B8), =STDEV.S(B2:B8), =LARGE(B2:B8,2)",
        verdictId: "Analis profesional selalu membaca pusat data tahan-outlier (MEDIAN) sekaligus penyebarannya (STDEV.S).",
      },
      realWorldUseCasesId: [
        "Analisis gaji karyawan, waktu pengiriman kurir (SLA), dan nilai transaksi e-commerce.",
        "Mendeteksi anomali volatilitas permintaan stok gudang.",
      ],
      commonPitfallId:
        "Bingung memilih STDEV.P (populasi penuh) vs STDEV.S (sampel data bisnis); di praktik bisnis/riset hampir selalu gunakan STDEV.S.",
    },
  },

  "t3-pareto-kontribusi-cabang": {
    conceptOverviewId:
      "Menghitung pangsa kontribusi (% of Total) adalah teknik analisis Pareto 80/20: kita membagi omzet masing-masing cabang dengan SUM seluruh cabang yang dikunci absolut ($B$6), sehingga terlihat cabang mana yang menjadi tulang punggung bisnis.",
    mathSection: {
      titleId: "Persamaan Pangsa Kontribusi (% of Grand Total)",
      equationDisplay: "Shareᵢ = Omzetᵢ / Σⱼ Omzetⱼ   dengan   Σᵢ Shareᵢ = 100%",
      variables: [
        { symbol: "Omzetᵢ", meaningId: "Omzet cabang pada baris ke-i (relatif)", excelRef: "B2..B5" },
        { symbol: "Σⱼ Omzetⱼ", meaningId: "Total omzet seluruh cabang (absolut terkunci)", excelRef: "$B$6" },
      ],
      workedExampleId:
        "Jika Total Nasional B6 = 1.000.000.000 dan Cabang Jakarta B2 = 450.000.000 → Share = 450jt / 1.000jt = 0,45 = 45%.",
    },
    excelMapping: {
      formulaPatternCanonical: "=B2/$B$6",
      argumentBreakdown: [
        { arg: "B6", roleId: "Total nasional menggunakan =SUM(B2:B5)", example: "1.000.000.000" },
        { arg: "B2/$B$6", roleId: "Membagi omzet baris i dengan sel total yang dikunci F4 ($B$6)", example: "45%" },
      ],
      stepByStepExecutionId: [
        "Hitung total nasional terlebih dulu di B6 via SUM(B2:B5).",
        "Di C2 tulis =B2/$B$6 lalu tarik hingga C5; penyebut tetap di $B$6.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Angka absolut saja menipu skala; rasio % of Total langsung menyorot kontribusi relatif tanpa perlu menghitung manual.",
      comparison: {
        badWayLabel: "Membagi dengan angka total yang diketik manual",
        badWayExample: "=B2/1000000000",
        goodWayLabel: "Membagi dengan sel SUM terkunci $",
        goodWayExample: "=B2/$B$6",
        verdictId: "Jika omzet salah satu cabang diperbarui, seluruh persentase kontribusi langsung seimbang kembali ke 100%.",
      },
      realWorldUseCasesId: [
        "Analisis Pareto produk penyumbang 80% pendapatan.",
        "Breakdown komposisi biaya (COGS %, OpEx %, Net Margin % dalam Common-Size Income Statement).",
      ],
      commonPitfallId:
        "Lupa mengunci $B$6 → baris ke-2 menghasilkan error #DIV/0! karena membagi dengan sel kosong B7.",
    },
  },

  // ===================== TIER 4 =====================
  "t4-dynamic-filter-sort": {
    conceptOverviewId:
      "Di Excel 365 modern, Anda tidak lagi menyalin rumus ke bawah baris demi baris. Satu rumus Dynamic Array seperti SORT(FILTER(...)) otomatis 'tumpah' (spill) mengisi banyak baris dan kolom sekaligus, serta langsung menyusut atau memanjang mengikuti data yang lolos filter!",
    mathSection: {
      titleId: "Operasi Aljabar Relasional: Seleksi (σ) Lalu Pengurutan (τ)",
      equationDisplay: "Output = τ_(Omzet DESC) ( σ_(Status = 'Lunas') (Tabel) )",
      variables: [
        { symbol: "σ (FILTER)", meaningId: "Operator seleksi himpunan baris yang memenuhi predikat boolean", excelRef: 'FILTER(A2:C7, C2:C7="Lunas")' },
        { symbol: "τ (SORT)", meaningId: "Operator pengurutan tabel hasil berdasarkan indeks kolom tertentu secara menurun (-1)", excelRef: "SORT(..., 2, -1)" },
      ],
      workedExampleId:
        "Dari 6 baris transaksi, 4 baris berstatus 'Lunas'. FILTER menyaring 4 baris tersebut menjadi array 4×3, lalu SORT mengurutkannya berdasarkan kolom 2 (Omzet) dari terbesar ke terkecil (-1).",
    },
    excelMapping: {
      formulaPatternCanonical: '=SORT(FILTER(A2:C7,C2:C7="Lunas","Kosong"),2,-1)',
      argumentBreakdown: [
        { arg: "A2:C7", roleId: "array: seluruh tabel sumber yang ingin diambil", example: "3 kolom data" },
        { arg: 'C2:C7="Lunas"', roleId: "include: vektor boolean TRUE/FALSE penyaring baris", example: "{TRUE;FALSE;TRUE...}" },
        { arg: "2, -1", roleId: "sort_index = kolom ke-2 (Omzet), sort_order = -1 (Descending / terbesar dulu)", example: "Urut omzet tertinggi" },
      ],
      stepByStepExecutionId: [
        "FILTER mengevaluasi C2:C7=\"Lunas\" dan mengumpulkan semua baris TRUE ke matriks sementara.",
        "SORT mengurutkan matriks sementara itu menurut kolom ke-2 secara menurun (-1).",
        "Hasil akhir otomatis 'spill' dari E2 mengisi E2:G5.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Fitur Filter klik biasa bersifat statis (harus klik Reapply setiap data berubah), sedangkan SORT(FILTER(...)) membuat laporan leaderboard real-time otomatis.",
      comparison: {
        badWayLabel: "Copy-paste manual setelah AutoFilter",
        badWayExample: "Klik Filter > pilih Lunas > Sort Z-A > Copy paste ke sheet laporan tiap hari",
        goodWayLabel: "Dynamic Array live spill",
        goodWayExample: '=SORT(FILTER(A2:C7,C2:C7="Lunas"),2,-1)',
        verdictId: "Zero manual work — saat status faktur baru berubah jadi 'Lunas', laporan langsung memperbarui daftar dan peringkatnya.",
      },
      realWorldUseCasesId: [
        "Leaderboard top performer sales atau daftar tagihan jatuh tempo yang terupdate otomatis.",
        "Dashboard interaktif tanpa Pivot Table yang tidak perlu tombol Refresh.",
      ],
      commonPitfallId:
        "Ada teks/isi apa pun di sel tujuan area spill (mis. E3 tidak kosong) → memicu error #SPILL!.",
    },
  },

  "t4-unique-spill-count": {
    conceptOverviewId:
      "Kombinasi UNIQUE dan operator spill pagar (#) adalah cara modern membuat daftar kategori bebas duplikat sekaligus menghitung jumlahnya tanpa pernah khawatir panjang daftar berubah.",
    mathSection: {
      titleId: "Kardinalitas Himpunan Unik (Distinct Set)",
      equationDisplay: "U = { x | x ∈ A₂..A₈ }   |   |U| = COUNTA(U)",
      variables: [
        { symbol: "U", meaningId: "Himpunan elemen unik tanpa duplikasi", excelRef: "UNIQUE(A2:A8)" },
        { symbol: "D2#", meaningId: "Operator '#' merujuk seluruh rentang spill dinamis yang lahir dari sel D2", excelRef: "COUNTA(D2#)" },
      ],
      workedExampleId:
        "Jika daftar [Kopi, Teh, Kopi, Matcha, Teh, Kopi, Coklat], maka U = {Kopi, Teh, Matcha, Coklat} → |U| = 4.",
    },
    excelMapping: {
      formulaPatternCanonical: "=COUNTA(D2#)",
      argumentBreakdown: [
        { arg: "UNIQUE(A2:A8)", roleId: "Menghasilkan daftar item unik secara dinamis mulai dari D2", example: "Spill D2:D5" },
        { arg: "D2#", roleId: "Spill Range Reference: selalu mengikuti ukuran penuh spill D2 walau item bertambah!", example: "D2:D5 → D2:D6 otomatis" },
      ],
      stepByStepExecutionId: [
        "D2 menjalankan UNIQUE(A2:A8) dan menumpahkan daftar unik ke bawah.",
        "F2 menjalankan COUNTA(D2#) sehingga menghitung seluruh elemen unik yang tumpah dari D2.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Remove Duplicates di menu Data merusak data asli dan tidak dinamis; UNIQUE + '#' menjaga data sumber utuh dan otomatis ikut bertambah.",
      comparison: {
        badWayLabel: "Copy kolom → Data → Remove Duplicates → hitung manual",
        badWayExample: "=COUNTA(D2:D5) (gagal menghitung item baru jika muncul di D6)",
        goodWayLabel: "UNIQUE + Operator Spill #",
        goodWayExample: "=UNIQUE(A2:A8) dan =COUNTA(D2#)",
        verdictId: "Jika kategori baru muncul di sumber data, daftar unik maupun total hitungnya ikut bertambah otomatis.",
      },
      realWorldUseCasesId: [
        "Membuat sumber Drop-down Data Validation dinamis yang otomatis terisi kategori baru.",
        "Menghitung jumlah pelanggan aktif unik atau SKU terjual dalam sebulan.",
      ],
      commonPitfallId:
        "Menulis COUNTA(D2) tanpa '#' → hanya menghitung 1 sel kepala, bukan seluruh area spill.",
    },
  },

  "t4-textsplit-ekstrak-sku": {
    conceptOverviewId:
      "Sebelum Excel 365, memotong kode terstruktur seperti 'INV-JKT-2026-0042' membutuhkan kombinasi rumit LEFT/MID/FIND/LEN yang nyaris mustahil dibaca. Kini TEXTBEFORE, TEXTAFTER, dan TEXTSPLIT memecah string berdasarkan pemisah (delimiter) dalam hitungan detik.",
    mathSection: {
      titleId: "Dekomposisi String Berdasarkan Delimiter (Tokenisasi)",
      equationDisplay: "Token(s, '-', k) = sₖ   di mana   s = s₁ ⊕ '-' ⊕ s₂ ⊕ '-' ⊕ s₃ ⊕ '-' ⊕ s₄",
      variables: [
        { symbol: "s", meaningId: "Kode invoice atau log terstruktur", excelRef: "A2" },
        { symbol: "'-'", meaningId: "Karakter pemisah (delimiter)", excelRef: '"-"' },
        { symbol: "s₁..s₄", meaningId: "Segmen hasil pemecahan (Prefix, Kota, Tahun, Nomor Urut)", excelRef: "TEXTSPLIT(A2,\"-\")" },
      ],
      workedExampleId:
        "Untuk 'INV-JKT-2026-0042': TEXTSPLIT(A2, '-') menghasilkan array 1×4: ['INV', 'JKT', '2026', '0042']. TEXTAFTER(A2, '-', -1) langsung mengambil segmen terakhir '0042'.",
    },
    excelMapping: {
      formulaPatternCanonical: '=TEXTSPLIT(A2,"-")',
      argumentBreakdown: [
        { arg: "A2", roleId: "Teks sumber yang memiliki pola pemisah konsisten", example: '"INV-JKT-2026-0042"' },
        { arg: '"-"', roleId: "col_delimiter: memisahkan potongan ke kolom-kolom sebelah kanan secara spill", example: "['INV','JKT','2026','0042']" },
      ],
      stepByStepExecutionId: [
        "TEXTSPLIT memindai string A2 mencari setiap kemunculan '-'.",
        "Memecah string menjadi 4 elemen horizontal dan menumpahkannya (spill) mulai dari sel rumus ke kanan.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Fitur Text-to-Columns statis tidak dapat memperbarui diri saat baris data baru ditempel ke sheet; TEXTSPLIT adalah versi rumus dinamisnya.",
      comparison: {
        badWayLabel: "Kombinasi MID + FIND berlapis atau Text-to-Columns statis",
        badWayExample: '=MID(A2,FIND("-",A2)+1,FIND("-",A2,FIND("-",A2)+1)-FIND("-",A2)-1)',
        goodWayLabel: "TEXTSPLIT / TEXTBEFORE / TEXTAFTER",
        goodWayExample: '=TEXTSPLIT(A2,"-")',
        verdictId: "Memangkas rumus 70 karakter yang rawan salah menjadi 1 fungsi sederhana yang mudah dibaca siapa saja.",
      },
      realWorldUseCasesId: [
        "Memisahkan kode SKU gabungan (Kategori-Warna-Ukuran) atau nomor rekening/faktur.",
        "Mengekstrak domain email pelanggan dari alamat lengkap dengan TEXTAFTER(A2, \"@\").",
      ],
      commonPitfallId:
        "Menempatkan TEXTSPLIT di sel yang kolom kanannya sudah berisi teks/angka lain → menimbulkan error #SPILL!.",
    },
  },

  "t4-let-pph-diskon": {
    conceptOverviewId:
      "Saat rumus menjadi panjang dan menggunakan sub-ekspresi yang sama berulang kali, fungsi LET memungkinkan Anda memberi nama variabel lokal (mirip bahasa pemrograman!) sehingga sub-ekspresi cukup dihitung SEKALI dan rumus menjadi sangat bersih dan cepat.",
    mathSection: {
      titleId: "Substitusi Variabel Lokal (Lambda Binding)",
      equationDisplay: "let  netto = Bruto × (1 − Diskon)  in  netto × (1 + PPN)",
      variables: [
        { symbol: "Bruto", meaningId: "Nilai transaksi awal sebelum diskon", excelRef: "B2" },
        { symbol: "Diskon", meaningId: "Persentase potongan khusus", excelRef: "C2" },
        { symbol: "netto", meaningId: "Variabel lokal sementara yang diikat oleh LET", excelRef: "netto" },
      ],
      workedExampleId:
        "Bruto = 1.000.000, Diskon = 10%, PPN ($F$1) = 11% → netto = 1.000.000 × 0,90 = 900.000 → akhir = 900.000 × 1,11 = 999.000.",
    },
    excelMapping: {
      formulaPatternCanonical: "=LET(netto,B2*(1-C2),netto*(1+$F$1))",
      argumentBreakdown: [
        { arg: "netto", roleId: "Nama variabel lokal pertama (tanpa tanda kutip)", example: "netto" },
        { arg: "B2*(1-C2)", roleId: "Nilai atau ekspresi yang disimpan ke dalam variabel netto", example: "900.000" },
        { arg: "netto*(1+$F$1)", roleId: "Argumen terakhir LET: perhitungan output akhir yang memakai variabel tadi", example: "999.000" },
      ],
      stepByStepExecutionId: [
        "LET mengevaluasi B2*(1-C2) sekali saja lalu mengikat hasilnya ke nama 'netto'.",
        "Mengevaluasi ekspresi akhir netto*(1+$F$1) menggunakan nilai tersimpan.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Pada workbook besar, mengulang lookup atau kalkulasi yang sama 3 kali dalam satu IF membuat Excel bekerja 3× lebih lambat; LET menjadikannya 1× hitung dan self-documenting.",
      comparison: {
        badWayLabel: "Mengulang rumus panjang berkali-kali",
        badWayExample: "=IF(B2*(1-C2)>500000, B2*(1-C2)*(1+$F$1), B2*(1-C2))",
        goodWayLabel: "Variabel lokal LET()",
        goodWayExample: "=LET(netto, B2*(1-C2), netto*(1+$F$1))",
        verdictId: "Lebih cepat dievaluasi engine dan mudah dipahami seperti kode TypeScript/Python.",
      },
      realWorldUseCasesId: [
        "Perhitungan pajak progresif PPh 21 bertingkat berbasis PKP.",
        "Menghindari pengulangan XLOOKUP yang sama di dalam IF.",
      ],
      commonPitfallId:
        "Menamai variabel dengan nama yang bertabrakan dengan alamat sel valid (mis. menamai variabel 'A1' atau 'C2' akan ditolak Excel!).",
    },
  },

  // ===================== TIER 5 =====================
  "t5-simulasi-kpr-pmt": {
    conceptOverviewId:
      "Fungsi finansial PMT menghitung besarnya cicilan tetap berkala (angsuran pokok + bunga efektif) untuk pinjaman anuitas seperti KPR atau kredit mesin. Prinsip penting Excel: satuan suku bunga dan tenor HARUS seragam (jika cicilan bulanan, bunga tahunan wajib dibagi 12 dan tenor tahun dikali 12!).",
    mathSection: {
      titleId: "Persamaan Anuitas Cicilan Tetap (Equal Monthly Installment)",
      equationDisplay: "PMT = P · [ r · (1 + r)ⁿ ] / [ (1 + r)ⁿ − 1 ]",
      variables: [
        { symbol: "P", meaningId: "Pokok pinjaman awal (Present Value)", excelRef: "B2 (500.000.000)" },
        { symbol: "r", meaningId: "Suku bunga per periode bulanan = Bunga Tahunan / 12", excelRef: "B3/12" },
        { symbol: "n", meaningId: "Total jumlah bulan cicilan = Tenor Tahun × 12", excelRef: "B4*12" },
      ],
      workedExampleId:
        "P = 500.000.000, bunga = 9%/tahun → r = 0,09/12 = 0,0075/bln; tenor = 10 tahun → n = 120 bln. PMT = 500jt × [0,0075(1,0075)¹²⁰] / [(1,0075)¹²⁰ − 1] ≈ Rp 6.333.788 / bulan.",
    },
    excelMapping: {
      formulaPatternCanonical: "=-PMT(B3/12,B4*12,B2)",
      argumentBreakdown: [
        { arg: "B3/12", roleId: "rate: suku bunga bulanan (Tahunan ÷ 12)", example: "0.75% per bulan" },
        { arg: "B4*12", roleId: "nper: total periode pembayaran (Tahun × 12)", example: "120 bulan" },
        { arg: "B2", roleId: "pv: pokok pinjaman; tanda minus '-' di depan -PMT membuat cicilan tampil positif", example: "500.000.000" },
      ],
      stepByStepExecutionId: [
        "Konversi bunga tahunan ke bulanan (B3/12) dan tahun ke bulan (B4*12).",
        "PMT menghitung aliran kas keluar (bernilai negatif secara konvensi cashflow); tanda '-' di depan membaliknya menjadi nominal cicilan positif.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Banyak staf menghitung cicilan memakai bunga flat sederhana (Pokok/n + Pokok×Bunga), padahal bank memakai anuitas bunga efektif (PMT) yang jauh berbeda total bunganya.",
      comparison: {
        badWayLabel: "Menghitung bunga flat manual",
        badWayExample: "=(B2/(B4*12)) + (B2*B3/12) — berbeda jauh dari tagihan bank sebenarnya!",
        goodWayLabel: "Fungsi anuitas resmi PMT()",
        goodWayExample: "=-PMT(B3/12,B4*12,B2)",
        verdictId: "Presisi 100% sesuai tabel angsuran perbankan dan leasing komersial.",
      },
      realWorldUseCasesId: [
        "Simulasi KPR properti, kredit kendaraan, atau pembiayaan mesin produksi.",
        "Membuat tabel amortisasi (bunga vs pokok tiap bulan via IPMT & PPMT).",
      ],
      commonPitfallId:
        "Memasukkan bunga tahunan B3 tanpa dibagi 12 saat tenor sudah dalam bulan — cicilan akan membengkak menjadi 12× lipat!",
    },
  },

  "t5-kelayakan-investasi-npv-irr": {
    conceptOverviewId:
      "Uang Rp 100 juta tahun depan lebih rendah nilainya daripada Rp 100 juta hari ini (Time Value of Money). Analis keuangan memakai NPV (Net Present Value) dan IRR (Internal Rate of Return) untuk memutuskan apakah proyek investasi layak dijalankan dibanding biaya modal (WACC / Discount Rate).",
    mathSection: {
      titleId: "Persamaan Net Present Value (NPV) & Internal Rate of Return (IRR)",
      equationDisplay: "NPV = CF₀ + Σₜ₌₁ᵀ CFₜ / (1 + r)ᵗ   |   IRR = r* sehingga NPV(r*) = 0",
      variables: [
        { symbol: "CF₀", meaningId: "Investasi awal di Tahun 0 (arus kas keluar bernilai negatif)", excelRef: "B2 (-100.000.000)" },
        { symbol: "CF₁..CF₃", meaningId: "Arus kas masuk bersih Tahun 1 hingga Tahun 3", excelRef: "B3:B5" },
        { symbol: "r", meaningId: "Discount rate / biaya modal tahunan", excelRef: "E1 (10%)" },
      ],
      workedExampleId:
        "r = 10%, CF₀ = -100jt, CF₁ = +30jt, CF₂ = +45jt, CF₃ = +60jt. PV arus masuk = 30/1.1 + 45/1.21 + 60/1.331 = 27.272.727 + 37.190.083 + 45.078.888 = 109.541.698 → NPV = 109.541.698 - 100.000.000 = +9.541.698 (> 0 = Layak!). IRR ≈ 14,77% (> 10% = Layak!).",
    },
    excelMapping: {
      formulaPatternCanonical: "=NPV(E1,B3:B5)+B2",
      argumentBreakdown: [
        { arg: "NPV(E1,B3:B5)", roleId: "Jebakan klasik Excel: fungsi NPV() mendiskontokan argumen mulai Tahun 1 (CF₁..CF₃), BUKAN Tahun 0!", example: "109.541.698" },
        { arg: "+B2", roleId: "Investasi awal Tahun 0 (CF₀ bernilai negatif) wajib ditambahkan DI LUAR fungsi NPV()", example: "+ (-100.000.000)" },
        { arg: "IRR(B2:B5)", roleId: "Berbeda dengan NPV, fungsi IRR() langsung menerima seluruh rentang CF₀ sampai CF₃!", example: "14.8%" },
      ],
      stepByStepExecutionId: [
        "NPV(E1, B3:B5) mendiskontokan arus kas masa depan Tahun 1..3 ke nilai hari ini.",
        "Menambahkan B2 (CF₀ negatif di Tahun 0) di luar NPV menghasilkan Net Present Value bersih (+Rp 9.541.698).",
        "IRR(B2:B5) mencari tingkat pengembalian internal (~14,8%) dari seluruh arus kas B2:B5.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Salah menaruh Tahun 0 ke dalam fungsi NPV() adalah kesalahan paling terkenal dalam tes Financial Modeling profesional karena seluruh nilai proyek ikut terdiskon 1 tahun.",
      comparison: {
        badWayLabel: "Memasukkan CF₀ ke dalam fungsi NPV()",
        badWayExample: "=NPV(E1,B2:B5) — mendiskontokan uang yang keluar HARI INI (salah!)",
        goodWayLabel: "CF₁..CFₙ di dalam NPV + CF₀ di luar",
        goodWayExample: "=NPV(E1,B3:B5)+B2 dan =IRR(B2:B5)",
        verdictId: "Standar mutlak studi kelayakan investasi proyek, ekspansi cabang, dan valuasi DCF.",
      },
      realWorldUseCasesId: [
        "Evaluasi capex pembelian mesin pabrik atau pembukaan cabang toko baru.",
        "Membandingkan 2 proposal proyek dengan umur arus kas yang berbeda.",
      ],
      commonPitfallId:
        "Memasukkan sel B2 (Tahun 0) ke dalam rentang NPV(E1, B2:B5) — ini memotong nilai investasi awal dengan (1+r) dan membuat NPV meleset jutaan rupiah!",
    },
  },

  // ===================== BROKEN SHEET CLINIC =====================
  "clinic-spasi-na": {
    conceptOverviewId:
      "Error #N/A saat lookup padahal teks terlihat identik hampir selalu disebabkan oleh karakter tak terlihat (leading/trailing space). Dalam forensik data, kita menyandingkan fungsi panjang teks (LEN) atau membungkus kunci pencarian dengan TRIM() langsung di dalam lookup.",
    mathSection: {
      titleId: "Invarian Kesetaraan String (Exact String Identity)",
      equationDisplay: "'SKU-001 ' ≠ 'SKU-001'   karena   len('SKU-001 ') = 8 ≠ 7",
      variables: [
        { symbol: "s", meaningId: "Kode SKU kotor di tabel transaksi yang mengandung spasi ujung", excelRef: "A2 ('SKU-001 ')" },
        { symbol: "TRIM(s)", meaningId: "Proyeksi string bersih berpanjang 7 karakter", excelRef: "TRIM(A2)" },
      ],
      workedExampleId:
        "Master menyimpan 'SKU-001' (7 karakter), sedangkan transaksi memiliki 'SKU-001 ' (8 karakter). Pencocokan langsung menghasilkan #N/A; membungkus TRIM(A2) mengembalikan kesamaan persis → Rp 50.000.",
    },
    excelMapping: {
      formulaPatternCanonical: '=XLOOKUP(TRIM(A2),Master!$A$2:$A$4,Master!$B$2:$B$4,"Tidak Ada")',
      argumentBreakdown: [
        { arg: "TRIM(A2)", roleId: "Membersihkan spasi sebelum kode dikirim sebagai lookup_value", example: '"SKU-001"' },
        { arg: "Master!$A$2:$A$4", roleId: "Kolom kunci master yang bersih", example: "Range SKU" },
      ],
      stepByStepExecutionId: [
        "TRIM(A2) menghapus spasi ujung dari 'SKU-001 ' menjadi 'SKU-001'.",
        "XLOOKUP menemukan kecocokan persis di Master dan mengembalikan harga tanpa #N/A.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Di file kantor, Anda tidak selalu boleh mengubah data mentah di kolom A; membungkus TRIM(A2) di dalam rumus memperbaiki lookup secara non-destruktif.",
      comparison: {
        badWayLabel: "Menyerah dengan IFERROR(..., 0)",
        badWayExample: '=IFERROR(XLOOKUP(A2,...), 0) — menyembunyikan data yang sebenarnya ADA!',
        goodWayLabel: "Perbaiki akar masalah dengan TRIM()",
        goodWayExample: '=XLOOKUP(TRIM(A2),Master!$A$2:$A$4,Master!$B$2:$B$4,"Tidak Ada")',
        verdictId: "IFERROR hanya membungkam gejala error, sedangkan TRIM menyembuhkan penyebab #N/A-nya.",
      },
      realWorldUseCasesId: [
        "Audit rekonsiliasi data yang diekspor dari dua software ERP/POS berbeda.",
      ],
      commonPitfallId:
        "Langsung membungkus rumus bermasalah dengan IFERROR sehingga omzet bernilai 0 tanpa ketahuan ada transaksi yang gagal dicocokkan.",
    },
  },

  "clinic-vlookup-approx": {
    conceptOverviewId:
      "Jebakan silent bug paling berbahaya di Excel: VLOOKUP(A2, table, 2) tanpa argumen ke-4 (FALSE/0) otomatis memakai Approximate Match (TRUE). Jika kode tidak ada atau tabel tidak urut, Excel diam-diam mengembalikan baris lain tanpa memunculkan pesan error!",
    mathSection: {
      titleId: "Perbedaan Exact Match (=) vs Approximate Match (≤)",
      equationDisplay: "Exact: k = K[i]   vs   Approx: max { i | K[i] ≤ k }",
      variables: [
        { symbol: "k", meaningId: "Kode barang yang dicari (mis. KODE-999 yang tidak ada)", excelRef: "A2" },
        { symbol: "K[i]", meaningId: "Daftar kode di tabel referensi", excelRef: "Master!$A$2:$A$4" },
      ],
      workedExampleId:
        "Jika Master berisi [KODE-100, KODE-200, KODE-300] dan Anda mencari 'KODE-999' tanpa argumen FALSE, Approximate Match diam-diam mengambil KODE-300 ('KODE-300 <= KODE-999') — fatal!",
    },
    excelMapping: {
      formulaPatternCanonical: '=XLOOKUP(A2,Master!$A$2:$A$4,Master!$B$2:$B$4,"Tidak Ditemukan")',
      argumentBreakdown: [
        { arg: "XLOOKUP / FALSE", roleId: "Memaksa pencocokan persis (Exact Match) sehingga kode palsu terdeteksi", example: '"Tidak Ditemukan"' },
      ],
      stepByStepExecutionId: [
        "Mengganti VLOOKUP(..., TRUE/omitted) dengan XLOOKUP (yang default exact match) + argumen not-found.",
        "Kode valid mengembalikan harga persis; kode KODE-999 mengembalikan 'Tidak Ditemukan', bukan harga barang lain.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Silent bug (tanpa pesan error) jauh lebih berbahaya daripada #N/A karena angka salah bisa lolos langsung ke laporan direksi atau faktur pelanggan.",
      comparison: {
        badWayLabel: "VLOOKUP 3 argumen (approx match diam-diam)",
        badWayExample: "=VLOOKUP(A2,Master!$A$2:$B$4,2)",
        goodWayLabel: "XLOOKUP exact match + handler not found",
        goodWayExample: '=XLOOKUP(A2,Master!$A$2:$A$4,Master!$B$2:$B$4,"Tidak Ditemukan")',
        verdictId: "Menutup celah silent corruption dan langsung memperingatkan saat ada SKU tak dikenal.",
      },
      realWorldUseCasesId: [
        "Audit template laporan lama warisan rekan kerja sebelum dipakai bulanan.",
      ],
      commonPitfallId:
        "Mengira rumus sudah benar hanya karena tidak muncul tulisan merah/error di layar.",
    },
  },

  "clinic-div0-margin": {
    conceptOverviewId:
      "Dalam pembagian matematika, pembagi bernilai nol tak terdefinisi (∞) sehingga Excel memunculkan #DIV/0!. Kasus ini sangat sering terjadi pada produk baru/bonus yang harga jualnya Rp 0 atau penjualan bulan awal bernilai 0.",
    mathSection: {
      titleId: "Penjaga Domain Pembagian (Zero-Denominator Guard)",
      equationDisplay: "Margin(P, C) = { (P − C) / P  jika P ≠ 0;   0  jika P = 0 }",
      variables: [
        { symbol: "P", meaningId: "Harga Jual / Omzet (penyebut)", excelRef: "B2" },
        { symbol: "C", meaningId: "HPP / Biaya (pembilang pengurang)", excelRef: "C2" },
      ],
      workedExampleId:
        "Jika P = 0 dan C = 15.000, maka (0 - 15.000)/0 memicu #DIV/0!. Dengan penjaga IF(B2=0, 0, ...) atau IFERROR(..., 0), sel mengembalikan 0% dengan aman.",
    },
    excelMapping: {
      formulaPatternCanonical: "=IF(B2=0,0,(B2-C2)/B2)",
      argumentBreakdown: [
        { arg: "B2=0", roleId: "Mengecek kondisi pembagi nol secara eksplisit sebelum membagi", example: "FALSE" },
        { arg: "0", roleId: "Nilai aman saat penjualan nol", example: "0%" },
        { arg: "(B2-C2)/B2", roleId: "Kalkulasi margin normal saat B2 > 0", example: "33.3%" },
      ],
      stepByStepExecutionId: [
        "Mengecek apakah B2 = 0 terlebih dulu.",
        "Jika ya, langsung kembalikan 0 tanpa mengeksekusi pembagian; jika tidak, hitung (B2-C2)/B2.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Satu saja sel berisi #DIV/0! di dalam kolom akan meracuni SUM(), AVERAGE(), dan chart laporan sehingga ikut error semua.",
      comparison: {
        badWayLabel: "Membagi mentah tanpa guard",
        badWayExample: "=(B2-C2)/B2 (satu barang promo Rp 0 merusak seluruh AVERAGE margin!)",
        goodWayLabel: "Penjaga eksplisit IF(B2=0, 0, ...)",
        goodWayExample: "=IF(B2=0,0,(B2-C2)/B2)",
        verdictId: "Lebih presisi daripada IFERROR karena hanya menangani pembagi nol tanpa menyembunyikan bug #NAME? jika salah ketik.",
      },
      realWorldUseCasesId: [
        "Perhitungan YoY Growth pada produk baru yang penjualan tahun lalunya masih 0.",
        "Rasio konversi funnel saat jumlah klik masih 0.",
      ],
      commonPitfallId:
        "Memakai IFERROR membabi-buta untuk menutupi kesalahan ejaan rumus lain.",
    },
  },

  "clinic-spill-blocked": {
    conceptOverviewId:
      "Dynamic Array membutuhkan 'ruang kosong' ke bawah dan/atau ke kanan sebesar ukuran matriks hasilnya. Jika ada satu sel saja di jalur itu yang berisi catatan, spasi kosong (' '), atau rumus lain, Excel menolak menimpa sel tersebut dan menampilkan #SPILL!.",
    mathSection: {
      titleId: "Syarat Disjoint Wilayah Spill (Non-Overlapping Matrix Footprint)",
      equationDisplay: "∀(r, c) ∈ Footprint(Formula) \\ {(r₀, c₀)}:  Cell[r, c] = ∅",
      variables: [
        { symbol: "Footprint", meaningId: "Rentang baris×kolom yang dibutuhkan oleh hasil FILTER/UNIQUE", excelRef: "E2:E6" },
        { symbol: "∅", meaningId: "Sel harus benar-benar kosong (tanpa teks catatan maupun spasi)", excelRef: "Sel penghalang di E4" },
      ],
      workedExampleId:
        "Jika UNIQUE(A2:A6) menghasilkan 4 item unik mulai E2 (butuh E2:E5), tetapi di sel E4 tertulis catatan 'hapus aku', maka E2 menampilkan #SPILL! sampai E4 dikosongkan.",
    },
    excelMapping: {
      formulaPatternCanonical: "=UNIQUE(A2:A6)",
      argumentBreakdown: [
        { arg: "Kosongkan penghalang", roleId: "Pilih sel penghalang di area putus-putus spill lalu tekan Delete", example: "Hapus teks di E4" },
        { arg: "UNIQUE(A2:A6)", roleId: "Begitu jalur E2:E5 bersih, array otomatis mengisi E2:E5 seketika", example: "4 kategori unik" },
      ],
      stepByStepExecutionId: [
        "Inspeksi sel di bawah E2 pada kolom E untuk menemukan teks penghalang.",
        "Hapus isi sel penghalang sehingga wilayah spill bersih (∅).",
        "Excel otomatis me-render ulang daftar unik tanpa error.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Excel sengaja tidak menimpa data pengguna secara diam-diam demi keselamatan workbook; memahami batas spill membuat Anda cepat mendiagnosis #SPILL!.",
      comparison: {
        badWayLabel: "Menyisipkan Dynamic Array di dalam Excel Table atau di atas catatan",
        badWayExample: "Membiarkan catatan sementara di tengah kolom output Dynamic Array",
        goodWayLabel: "Menyediakan kolom output steril untuk Dynamic Array",
        goodWayExample: "Pastikan jalur bawah/kanan kosong sebelum menulis FILTER/UNIQUE/SORT",
        verdictId: "Menjaga seluruh area dashboard spill tetap mengalir bebas tanpa blokade.",
      },
      realWorldUseCasesId: [
        "Debugging laporan otomatis Excel 365 yang tiba-tiba #SPILL! setelah ada orang mengetik catatan di sel samping.",
      ],
      commonPitfallId:
        "Menekan tombol Spasi lalu Enter untuk 'mengosongkan' sel penghalang — sel berisi spasi tetap dianggap terisi! Gunakan tombol Delete.",
    },
  },

  // ===================== CAPSTONE .XLSX =====================
  "t5-capstone-laba-rugi": {
    conceptOverviewId:
      "Capstone Modeling Laba Rugi (P&L) menggabungkan pemisahan Input-Kalkulasi-Output: seluruh angka asumsi bisnis (HPP %, Biaya Tetap) diletakkan di area asumsi atas, sedangkan laporan Laba Kotor hingga Laba Bersih dibangun memakai rumus dinamis terhubung yang bisa diekspor ke .xlsx nyata.",
    mathSection: {
      titleId: "Persamaan Struktur Laporan Laba Rugi (Income Statement)",
      equationDisplay: "HPP = Omzet × r_HPP   |   Laba Kotor = Omzet − HPP   |   Laba Bersih = Laba Kotor − OpEx",
      variables: [
        { symbol: "Omzet", meaningId: "Pendapatan kotor bulanan", excelRef: "B2" },
        { symbol: "r_HPP", meaningId: "Rasio persentase Harga Pokok Penjualan", excelRef: "$F$3" },
        { symbol: "OpEx", meaningId: "Beban operasional tetap bulanan", excelRef: "B5" },
      ],
      workedExampleId:
        "Omzet = 100jt, r_HPP = 40%, OpEx = 25jt → HPP = 40jt → Laba Kotor = 60jt → Laba Bersih = 60jt - 25jt = 35jt (Margin bersih 35%).",
    },
    excelMapping: {
      formulaPatternCanonical: "=B2*$F$3",
      argumentBreakdown: [
        { arg: "B2*$F$3", roleId: "Menghitung HPP dari Omzet × Rasio asumsi terkunci", example: "40.000.000" },
        { arg: "B2-B3", roleId: "Laba Kotor = Omzet dikurangi HPP", example: "60.000.000" },
        { arg: "B4-B5", roleId: "Laba Bersih = Laba Kotor dikurangi Beban Operasional", example: "35.000.000" },
      ],
      stepByStepExecutionId: [
        "Hitung HPP di B3 dengan merujuk rasio asumsi absolut $F$3.",
        "Hitung Laba Kotor di B4 (Omzet - HPP) lalu Laba Bersih di B6 (Laba Kotor - OpEx).",
        "Verifikasi ketahanan model dan ekspor hasil ke file .xlsx.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Model P&L yang terhubung dari asumsi memungkinkan pemilik usaha atau CFO menguji perubahan rasio HPP dalam 1 detik tanpa membongkar seluruh laporan.",
      comparison: {
        badWayLabel: "Mengetik angka HPP atau Laba secara statis",
        badWayExample: "Memisahkan sheet asumsi tapi menyalin angka hasilnya secara manual",
        goodWayLabel: "Single-source linked financial model",
        goodWayExample: "Seluruh baris kalkulasi mengalir berantai dari sel input $F$3",
        verdictId: "Siap untuk analisis sensitivitas, audit investor, dan ekspor portofolio.",
      },
      realWorldUseCasesId: [
        "Laporan bulanan manajemen & proyeksi keuangan bisnis 1–3 tahun.",
      ],
      commonPitfallId:
        "Menghitung Laba Bersih langsung dari Omzet tanpa melewati baris Laba Kotor — memutus jejak audit laporan.",
    },
  },

  "t5-capstone-rekonsiliasi-bank": {
    conceptOverviewId:
      "Rekonsiliasi bank adalah tugas rutin Finance/Accounting: mencocokkan ratusan transaksi keluar/masuk di pencatatan internal dengan mutasi rekening koran bank. XLOOKUP modern menemukan kecocokan sekaligus memberi status 'Cocok' atau 'Belum Masuk Mutasi' secara instan.",
    mathSection: {
      titleId: "Himpunan Selisih Rekonsiliasi (Set Difference & Join)",
      equationDisplay: "Status(id) = { Mutasi[id] jika id ∈ Bank;  'Belum Masuk' jika id ∉ Bank }",
      variables: [
        { symbol: "id", meaningId: "Nomor referensi transaksi internal", excelRef: "A2" },
        { symbol: "Bank", meaningId: "Daftar nomor referensi di sheet MutasiBank", excelRef: "MutasiBank!$A$2:$A$5" },
      ],
      workedExampleId:
        "Transaksi TRX-01 ditemukan di MutasiBank → mengembalikan nominal bank (1.500.000). Transaksi TRX-04 belum tercatat di bank → mengembalikan 'Belum Masuk'.",
    },
    excelMapping: {
      formulaPatternCanonical: '=XLOOKUP(A2,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,"Belum Masuk")',
      argumentBreakdown: [
        { arg: "A2", roleId: "Nomor referensi di sheet BukuKas", example: "TRX-01" },
        { arg: "MutasiBank!$A$2:$A$5", roleId: "Kolom referensi di sheet MutasiBank (terkunci $)", example: "Bank ID" },
        { arg: '"Belum Masuk"', roleId: "Penanda otomatis untuk item outstanding / belum cair", example: '"Belum Masuk"' },
      ],
      stepByStepExecutionId: [
        "XLOOKUP mencocokkan ID transaksi di BukuKas dengan MutasiBank.",
        "Kolom Selisih mengecek apakah nominal buku = nominal bank, sehingga selisih 1 rupiah pun langsung tertangkap.",
      ],
    },
    whyUseThis: {
      reasonId:
        "Mencocokkan mutasi bank secara manual dengan mata dan stabilo memakan waktu berjam-jam dan rawan human error.",
      comparison: {
        badWayLabel: "Ctrl+F satu per satu antar dua file",
        badWayExample: "Mencari kode transaksi secara manual di 500 baris rekening koran",
        goodWayLabel: "XLOOKUP Rekonsiliasi Otomatis + Cek Selisih",
        goodWayExample: '=XLOOKUP(A2,MutasiBank!$A$2:$A$5,MutasiBank!$B$2:$B$5,"Belum Masuk")',
        verdictId: "Memotong waktu tutup buku bulanan dari 3 jam menjadi 3 menit.",
      },
      realWorldUseCasesId: [
        "Rekonsiliasi pembayaran marketplace (Shopee/Tokopedia) vs mutasi bank.",
        "Tutup buku bulanan tim Accounting.",
      ],
      commonPitfallId:
        "Hanya mengecek apakah ID ditemukan, lupa menghitung kolom Selisih Nominal (=NominalBuku - NominalBank) untuk menangkap potongan biaya admin!",
    },
  },
};
