import type { PlaybookCategory, PlaybookFunction } from "./playbook";

export interface PlaybookDeepTheory {
  mathEquation: string;
  mathExplanationId: string;
  whyUseThisId: string;
  alternativeVsId: string;
}

const SPECIFIC_THEORY: Record<string, PlaybookDeepTheory> = {
  SUM: {
    mathEquation: "S = Σᵢ₌₁ⁿ xᵢ",
    mathExplanationId: "Menjumlahkan seluruh elemen numerik xᵢ di dalam himpunan sel tanpa terpengaruh sel kosong atau teks.",
    whyUseThisId: "Menggantikan operator '+' manual yang rapuh ketika baris baru disisipkan di tengah atau akhir tabel.",
    alternativeVsId: "Dibanding =A1+A2+A3: SUM otomatis melompati teks (tidak error #VALUE!) dan menyesuaikan batas rentang saat insert row.",
  },
  AVERAGE: {
    mathEquation: "x̄ = (1 / n) · Σᵢ₌₁ⁿ xᵢ",
    mathExplanationId: "Membagi total jumlah angka dengan cacah sel yang terisi angka (n). Sel kosong tidak ikut dihitung sebagai pembagi!",
    whyUseThisId: "Menghitung rata-rata dinamis tanpa perlu membagi manual dengan angka tetap.",
    alternativeVsId: "Jika data memiliki outlier ekstrem (misal 1 transaksi raksasa), dampingi dengan MEDIAN agar tidak terkecoh.",
  },
  MEDIAN: {
    mathEquation: "Median = x_((n+1)/2)   atau   (x_(n/2) + x_(n/2 + 1)) / 2",
    mathExplanationId: "Mengurutkan seluruh angka dari terkecil ke terbesar lalu mengambil tepat nilai tengahnya.",
    whyUseThisId: "Menghilangkan distorsi akibat outlier ekstrem dalam analisis gaji, harga properti, atau waktu kirim.",
    alternativeVsId: "AVERAGE tertarik ke arah outlier; MEDIAN tetap stabil mewakili mayoritas populasi.",
  },
  "STDEV.S": {
    mathEquation: "s = √[ (1 / (n − 1)) · Σ(xᵢ − x̄)² ]",
    mathExplanationId: "Mengukur seberapa jauh penyebaran/volatilitas nilai sampel terhadap rata-ratanya memakai koreksi Bessel (n−1).",
    whyUseThisId: "Mengetahui konsistensi performa cabang/mesin: dua cabang bisa punya rata-rata sama tetapi volatilitas sangat berbeda.",
    alternativeVsId: "STDEV.S untuk sampel data bisnis sehari-hari; STDEV.P hanya jika Anda memegang 100% seluruh populasi.",
  },
  IF: {
    mathEquation: "f(P) = { A jika P = TRUE;  B jika P = FALSE }",
    mathExplanationId: "Percabangan biner deterministik berdasarkan evaluasi proposisi logika P.",
    whyUseThisId: "Mengotomasi aturan bisnis dua cabang (Lolos/Remedial, Bonus/Tidak) secara real-time.",
    alternativeVsId: "Untuk > 2 kondisi, pilih IFS atau XLOOKUP range daripada menumpuk IF di dalam IF.",
  },
  IFS: {
    mathEquation: "f(x) = vₖ  untuk k terkecil dengan Kondisiₖ(x) = TRUE",
    mathExplanationId: "Evaluasi berurutan (short-circuit) dari kiri ke kanan tanpa perlu menutup banyak tanda kurung.",
    whyUseThisId: "Membuat rumus klasifikasi bertingkat (Grade A/B/C/D, Aging Piutang) tetap datar dan mudah diaudit.",
    alternativeVsId: "Jauh lebih bersih dibanding nested IF(...) yang rawan kurung salah tempat.",
  },
  SUMIFS: {
    mathEquation: "Total = Σ { yᵢ | ∀k: Cₖ[i] memenuhi Kriteriaₖ }",
    mathExplanationId: "Menjumlahkan vektor nilai y hanya pada indeks baris yang lolos konjungsi (AND) seluruh kriteria.",
    whyUseThisId: "Tulang punggung laporan rekap multi-dimensi (Cabang + Bulan + Kategori) tanpa mengubah tabel mentah.",
    alternativeVsId: "Selalu utamakan SUMIFS daripada SUMIF karena letak sum_range selalu di argumen pertama, siap ditambah syarat ke-2..N.",
  },
  XLOOKUP: {
    mathEquation: "f(k) = V[ min{ i | K[i] = k } ]  atau  default jika tidak ada",
    mathExplanationId: "Memetakan kunci pencarian k pada vektor K ke posisi baris yang identik pada vektor hasil V.",
    whyUseThisId: "Menutup semua kelemahan VLOOKUP: default exact match, tahan sisipan kolom, bisa mencari ke kiri, dan punya handler not-found.",
    alternativeVsId: "Menggantikan VLOOKUP, HLOOKUP, dan INDEX+MATCH pada Excel 365.",
  },
  VLOOKUP: {
    mathEquation: "f(k) = T[ i, col_idx ]  dengan i baris kecocokan pada kolom 1",
    mathExplanationId: "Mencari kunci di kolom paling kiri sebuah blok tabel lalu melompat ke kanan sejauh col_idx.",
    whyUseThisId: "Masih penting dipahami untuk membaca dan mengaudit file Excel legacy di kantor.",
    alternativeVsId: "Di workbook baru, pilih XLOOKUP atau INDEX+MATCH agar sisipan kolom tidak merusak laporan.",
  },
  FILTER: {
    mathEquation: "Out = [ row ∈ Array | Include[row] = TRUE ]",
    mathExplanationId: "Menyaring sub-matriks baris secara vektorisasi dan menumpahkannya (spill) ke sel sekitar.",
    whyUseThisId: "Membuat daftar transaksi dinamis yang langsung ikut bertambah atau menyusut tanpa tombol Refresh.",
    alternativeVsId: "AutoFilter menu Data bersifat statis; FILTER bekerja live lewat rumus.",
  },
  UNIQUE: {
    mathEquation: "U = { x | x ∈ Range } (kardinalitas tanpa duplikasi)",
    mathExplanationId: "Mengambil daftar elemen berbeda dalam urutan kemunculan pertama secara dinamis.",
    whyUseThisId: "Menghasilkan daftar cabang/SKU bersih tanpa memodifikasi atau merusak data mentah.",
    alternativeVsId: "Remove Duplicates di ribbon menghancurkan data asli; UNIQUE non-destruktif dan live.",
  },
  SORT: {
    mathEquation: "T' = permutasi T sehingga T'[i, k] ≤ T'[i+1, k] (atau ≥ jika -1)",
    mathExplanationId: "Mengurutkan matriks hasil tanpa mengacak urutan baris pada tabel sumber asli.",
    whyUseThisId: "Dipadukan dengan FILTER untuk membangun Top-N leaderboard real-time.",
    alternativeVsId: "Menjaga data input mentah tetap aman di urutan kronologis aslinya.",
  },
  TEXTSPLIT: {
    mathEquation: "Split(s, d) = [s₁, s₂, ..., sₘ]  di mana  s = s₁ ⊕ d ⊕ s₂ ... ⊕ sₘ",
    mathExplanationId: "Memecah string berdasarkan karakter delimiter d menjadi array sel horizontal/vertikal.",
    whyUseThisId: "Menggantikan rumus rumit LEFT/MID/FIND saat mengekstrak segmen kode invoice atau SKU.",
    alternativeVsId: "Text-to-Columns di menu Data bersifat sekali jalan (statis), sedangkan TEXTSPLIT dinamis.",
  },
  LET: {
    mathEquation: "let v₁ = e₁, ..., vₖ = eₖ in body(v₁..vₖ)",
    mathExplanationId: "Mengikat hasil sub-ekspresi ke nama variabel lokal agar cukup dihitung satu kali.",
    whyUseThisId: "Meningkatkan kecepatan kalkulasi workbook besar dan membuat rumus kompleks terbaca seperti kode program.",
    alternativeVsId: "Menghilangkan duplikasi rumus panjang yang sebelumnya diulang-ulang di dalam IF.",
  },
  PMT: {
    mathEquation: "PMT = P · [r(1 + r)ⁿ] / [(1 + r)ⁿ − 1]",
    mathExplanationId: "Menghitung cicilan anuitas tetap per periode dari pokok pinjaman P, bunga per periode r, dan jumlah periode n.",
    whyUseThisId: "Menghasilkan angsuran bunga efektif perbankan yang akurat (bukan bunga flat kasar).",
    alternativeVsId: "Pastikan rate tahunan dibagi 12 dan tenor tahun dikali 12 untuk cicilan bulanan.",
  },
  NPV: {
    mathEquation: "NPV = CF₀ + Σₜ₌₁ᵀ CFₜ / (1 + r)ᵗ",
    mathExplanationId: "Mendiskontokan arus kas masa depan ke nilai sekarang. Ingat: fungsi Excel NPV() mulai dari t=1 sehingga CF₀ wajib ditambah di luar!",
    whyUseThisId: "Menentukan kelayakan proyek investasi secara objektif berdasarkan Time Value of Money.",
    alternativeVsId: "Jika tanggal arus kas tidak berjarak tepat 1 tahun, gunakan XNPV.",
  },
  IRR: {
    mathEquation: "r* sehingga  Σₜ₌₀ᵀ CFₜ / (1 + r*)ᵗ = 0",
    mathExplanationId: "Mencari tingkat imbal hasil internal (discount rate) yang membuat Net Present Value tepat sama dengan nol.",
    whyUseThisId: "Membandingkan efisiensi persentase imbal hasil antar beberapa proyek sekaligus terhadap WACC.",
    alternativeVsId: "Berbeda dengan NPV, fungsi IRR() menerima rentang penuh mulai Tahun 0 (CF₀).",
  },
  EOMONTH: {
    mathEquation: "EOM(d, m) = hari kalender terakhir pada bulan (month(d) + m)",
    mathExplanationId: "Menggeser tanggal serial d sebanyak m bulan lalu mengunci tanggal ke hari akhir bulan tersebut (28/29/30/31).",
    whyUseThisId: "Menentukan jatuh tempo tagihan akhir bulan secara presisi termasuk tahun kabisat.",
    alternativeVsId: "Menambah +30 hari manual akan bergeser keliru di bulan 31 hari & Februari.",
  },
};

const CATEGORY_FALLBACK: Record<PlaybookCategory, (fn: PlaybookFunction) => PlaybookDeepTheory> = {
  "Math & Aggregation": (fn) => ({
    mathEquation: `f(X) = Aggregat_${fn.name}(x₁, x₂, ..., xₙ)`,
    mathExplanationId: `Memproses rentang numerik atau pembulatan pada himpunan nilai X sesuai definisi matematis ${fn.name}.`,
    whyUseThisId: "Menggantikan penghitungan aritmatika manual sel-per-sel sehingga laporan tetap akurat ketika data bertambah.",
    alternativeVsId: "Gunakan rentang sel (A1:A10) atau referensi bersyarat (*IFS) alih-alih operator '+' berantai.",
  }),
  Logical: (fn) => ({
    mathEquation: `${fn.name}: Booleanⁿ → Nilai / Boolean`,
    mathExplanationId: "Mengevaluasi satu atau beberapa predikat perbandingan (=, >, <, <>) menjadi logika benar/salah sebelum memilih cabang hasil.",
    whyUseThisId: "Memungkinkan aturan keputusan bisnis berjalan otomatis tanpa pemeriksaan manual per baris.",
    alternativeVsId: "Jaga kedalaman percabangan tetap datar (IFS/AND/OR) agar mudah diaudit.",
  }),
  "Lookup & Reference": (fn) => ({
    mathEquation: `${fn.name}(kunci, himpunan) → nilai / posisi terkait`,
    mathExplanationId: "Menghubungkan dua tabel secara relasional berdasarkan kunci unik (seperti FOREIGN KEY pada database).",
    whyUseThisId: "Menghapus kebutuhan menyalin data antar-sheet secara manual dan menjaga single source of truth di tabel Master.",
    alternativeVsId: "Prioritaskan XLOOKUP atau INDEX+MATCH pada model baru agar aman dari sisipan kolom.",
  }),
  "Text Cleaning": (fn) => ({
    mathEquation: `${fn.name}: String → String / Indeks / Panjang`,
    mathExplanationId: "Mentransformasi atau memotong karakter string mentah secara deterministik agar konsisten untuk pencocokan & pelaporan.",
    whyUseThisId: "Data ekspor ERP/POS/WA sering kotor oleh spasi ekstra dan kapitalisasi acak yang memicu #N/A pada lookup.",
    alternativeVsId: "Lebih aman memakai rumus non-destruktif dibanding mengubah data sumber via Find & Replace berulang.",
  }),
  "Date & Time": (fn) => ({
    mathEquation: `${fn.name}(serial_tanggal) → serial_baru / komponen kalender`,
    mathExplanationId: "Memanfaatkan sistem angka serial kalender Excel (1 = 1 Jan 1900) untuk aritmatika tanggal yang bebas salah hitung kabisat.",
    whyUseThisId: "Mencegah kesalahan +30 hari kasar pada jadwal jatuh tempo, masa kerja, atau tenggat SLA.",
    alternativeVsId: "Selalu bangun tanggal dengan DATE(Y,M,D) agar tidak bentrok format DD/MM vs MM/DD.",
  }),
  "Dynamic Arrays 365": (fn) => ({
    mathEquation: `${fn.name}(Matriks) ⇒ Spill_Array[r × c]`,
    mathExplanationId: "Menghasilkan matriks output berdimensi dinamis dari satu sel rumus (spill footprint) tanpa perlu drag Fill Handle.",
    whyUseThisId: "Membuat dashboard, daftar unik, dan pemecahan teks beradaptasi otomatis terhadap pertumbuhan baris data.",
    alternativeVsId: "Menggantikan ratusan rumus helper atau langkah manual AutoFilter/Remove Duplicates.",
  }),
  Financial: (fn) => ({
    mathEquation: `${fn.name}(rate, nper / cashflows) → Nilai Waktu Uang`,
    mathExplanationId: "Menghitung aliran kas terdiskonto (Time Value of Money) atau cicilan anuitas dengan menyamakan satuan periode bunga & tenor.",
    whyUseThisId: "Menjamin perhitungan kredit, bunga efektif, dan kelayakan investasi sesuai standar perbankan & DCF.",
    alternativeVsId: "Jangan memakai perkiraan bunga flat manual untuk keputusan pembiayaan atau capex.",
  }),
  Statistical: (fn) => ({
    mathEquation: `${fn.name}(x₁..xₙ) → Peringkat / Sebaran / Posisi`,
    mathExplanationId: "Meringkas distribusi, peringkat ke-k, atau variasi statistik dari himpunan sampel data.",
    whyUseThisId: "Membantu analis membaca kondisi mayoritas data (median/kuartil) sekaligus mengidentifikasi outlier & volatilitas.",
    alternativeVsId: "Selalu baca pusat distribusi bersama ukuran sebarannya, bukan rata-rata tunggal.",
  }),
  "Error & Audit": (fn) => ({
    mathEquation: `${fn.name}(ekspresi) → Status Validasi / Nilai Aman`,
    mathExplanationId: "Menginspeksi tipe data, error evaluator, atau membungkus ekspresi berisiko agar tidak merusak agregasi hilir.",
    whyUseThisId: "Mencegah satu sel error (#DIV/0!, #N/A) meracuni SUM/AVERAGE atau chart dashboard manajemen.",
    alternativeVsId: "Gunakan penjaga spesifik (IFNA, IF(pembagi=0,...)) sebelum membungkus semuanya dengan IFERROR.",
  }),
};

export function getPlaybookDeepTheory(fn: PlaybookFunction): PlaybookDeepTheory {
  return SPECIFIC_THEORY[fn.name.toUpperCase()] ?? CATEGORY_FALLBACK[fn.category](fn);
}
