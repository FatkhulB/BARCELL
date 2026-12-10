"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Compass,
  Cpu,
  Database,
  FileSpreadsheet,
  FlaskConical,
  Keyboard,
  Lightbulb,
  Microscope,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  TableProperties,
  Zap,
} from "lucide-react";
import { BariCompanionBanner, type BariMood } from "@/components/mascot/BariMascot";
import {
  AnimatedCounter,
  CelebrationBurst,
  ParallaxBackdrop,
  ScrollJourneyTimeline,
  ScrollReveal,
  SpotlightCard,
  type JourneyNodeItem,
} from "@/components/motion/MotionPrimitives";
import { getMissionHref, getStarterMissionForTier } from "@/data/curriculum";
import { ALL_CURATED_CASE_IDS } from "@/data/mission-branches";
import { canonicalToLocalized } from "@/lib/engine/regional-lexer";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";
import { HeroMiniChallenge } from "./HeroMiniChallenge";

const BOOTCAMP_MODES = [
  {
    href: "/learn/0/t0-anatomi-sel-aritmatika",
    title: "Pedagogical Spreadsheet Studio",
    desc: "Grid Excel interaktif dengan HyperFormula + Excel 365 Dynamic Arrays, Formula X-Ray, Bedah Matematika, dan AST Grader 5 Dimensi.",
    icon: FileSpreadsheet,
    badge: "Tier 0 – 5",
  },
  {
    href: "/dojo",
    title: "Shortcut Dojo (No-Mouse Arcade)",
    desc: "Bangun refleks keyboard sejati (F2, F4, Alt+=, Ctrl+Shift+L, Ctrl+D) dengan Live Visual Keyboard, combo streak, dan Personal Best.",
    icon: Keyboard,
    badge: "Win & Mac",
  },
  {
    href: "/clinic",
    title: "Broken Sheet Clinic (Forensik)",
    desc: "Bedah workbook kantor yang rusak (#N/A spasi tersembunyi, silent bug VLOOKUP approximate match, #DIV/0!, #SPILL!) sampai tuntas.",
    icon: Stethoscope,
    badge: "Debugging",
  },
  {
    href: "/labs/pivot",
    title: "Pivot Table Studio + Slicers",
    desc: "Susun Rows, Columns, Values (% of Grand Total, Running Total), filter Slicer interaktif, dan amati Live Chart berubah seketika.",
    icon: TableProperties,
    badge: "Analytics",
  },
  {
    href: "/labs/power-query",
    title: "Visual Power Query ETL Lab",
    desc: "Pipeline pembersihan data POS mentah (Promote Headers, Fill Down, Unpivot), time-travel Applied Steps, M-Code, & Month-2 Refresh.",
    icon: Database,
    badge: "ETL & M-Code",
  },
  {
    href: "/labs/automation",
    title: "Automation & What-If Sandbox",
    desc: "Jalankan Office Scripts (TypeScript), step-debug Guided VBA dengan Locals watch, dan pecahkan titik impas dengan Goal Seek + 2D Heatmap.",
    icon: Cpu,
    badge: "Tier 5 Pro",
  },
  {
    href: "/drill",
    title: "2-Minute Daily Drill (FSRS-Lite)",
    desc: "Spaced repetition pintar yang menjadwalkan ulang konsep sebelum terlupa agar muscle memory Excel tetap tajam setiap hari.",
    icon: Zap,
    badge: "Retensi",
  },
  {
    href: "/playbook",
    title: "Interactive Formula Playbook",
    desc: "Kamus 65+ fungsi Excel lengkap dengan persamaan matematika, alasan memakai, toggle ID (;)/EN (,), dan grid live yang bisa diedit.",
    icon: BookOpen,
    badge: "Live Sandbox",
  },
];

const MATH_EXCEL_MORPHS = [
  {
    id: "pemdas",
    label: "Aritmatika & PEMDAS",
    math: "Total = (Harga − Diskon) × Qty",
    excelCanonical: "=(B2-C2)*D2",
    why: "Kurung eksplisit memaksa Excel menghitung harga bersih dulu sebelum dikali Qty — tanpa kurung hasilnya kacau karena perkalian dievaluasi lebih awal.",
  },
  {
    id: "mixed",
    label: "Matriks Mixed Ref",
    math: "H[i, j] = Pᵢ × (1 − dⱼ)",
    excelCanonical: "=$A2*(1-B$1)",
    why: "Menahan kolom $A dan baris $1 sekaligus memungkinkan satu rumus saja mengisi seluruh matriks diskon 2D dalam sekali autofill.",
  },
  {
    id: "xlookup",
    label: "Relasi XLOOKUP",
    math: "f(k) = V[ min{ i | K[i] = k } ]",
    excelCanonical: '=XLOOKUP(A2,Master!$A$2:$A$50,Master!$C$2:$C$50,"Tidak Ada")',
    why: "Menggantikan VLOOKUP yang rapuh saat sisipan kolom dan rawan silent bug approximate match. XLOOKUP default exact match dan punya fallback error.",
  },
  {
    id: "stdev",
    label: "Statistik Anti-Outlier",
    math: "s = √[ Σ(xᵢ − x̄)² / (n − 1) ]",
    excelCanonical: "=STDEV.S(B2:B31)",
    why: "Satu pesanan proyek raksasa menipu AVERAGE; memadukan MEDIAN (titik tengah) + STDEV.S (volatilitas) mengungkap kondisi bisnis sesungguhnya.",
  },
  {
    id: "npv",
    label: "Time Value (NPV/IRR)",
    math: "NPV = CF₀ + Σₜ₌₁ᵀ CFₜ / (1 + r)ᵗ",
    excelCanonical: "=NPV(E1,B3:B5)+B2",
    why: "Fungsi NPV() di Excel memulai diskonto dari periode 1! Memisahkan investasi Tahun 0 (+B2) di luar fungsi mencegah kesalahan valuasi proyek.",
  },
];

const JOURNEY_ITEMS: JourneyNodeItem[] = [
  {
    tier: 0,
    title: "Tier 0 — Excel Dari Nol Mutlak (Zero Basics)",
    badge: "Absolute Beginner",
    mathFormula: "Total = (Harga − Diskon) × Qty",
    excelFormula: "=(B2-C2)*D2  |  =SUM(B2:B8)",
    desc: "Anatomi sel & kolom, tanda '=' sebagai kalkulator, prioritas tanda kurung PEMDAS, autofill relatif, dan fungsi SUM/AVERAGE/MIN/MAX.",
    href: "/learn/0/t0-anatomi-sel-aritmatika",
  },
  {
    tier: 1,
    title: "Tier 1 — Foundations & Penguncian Referensi (F4)",
    badge: "Muscle Memory",
    mathFormula: "H[i, j] = Pᵢ × (1 − dⱼ)",
    excelFormula: "=B2*C2*(1+$F$1)  |  =$A2*(1-B$1)",
    desc: "Menguasai 4 siklus F4 (absolut penuh & campuran), anti-hardcode asumsi pajak/komisi, dan laporan kas harian.",
    href: "/learn/1/t1-subtotal-ppn",
  },
  {
    tier: 2,
    title: "Tier 2 — Logika, Teks Forensik, Tanggal Serial & XLOOKUP",
    badge: "Office Core",
    mathFormula: "Status = 'Lolos' ⇔ (Skor ≥ 75) ∧ (Absen ≤ 2)",
    excelFormula: '=IF(AND(B2>=75,C2<=2),"Lolos","Tinjau")  |  =EOMONTH(A2,B2)',
    desc: "IF/AND/IFS datar, SUMIFS multi-kriteria, TRIM/PROPER pembersihan spasi, aritmatika kalender EOMONTH, dan XLOOKUP lintas sheet.",
    href: "/learn/2/t2-if-dasar-and-or",
  },
  {
    tier: 3,
    title: "Tier 3 — Analytics, Statistik Bisnis & Pivot Studio",
    badge: "Data Analyst",
    mathFormula: "Shareᵢ = Omzetᵢ / Σⱼ Omzetⱼ  |  s = √[Σ(xᵢ−x̄)²/(n−1)]",
    excelFormula: "=MEDIAN(B2:B8)  |  =STDEV.S(B2:B8)  |  =B2/$B$6",
    desc: "Gross margin vs markup, aging piutang, Pareto kontribusi cabang, statistik anti-outlier, serta Pivot Table + Slicers.",
    href: "/learn/3/t3-margin-aging-piutang",
  },
  {
    tier: 4,
    title: "Tier 4 — Modern Excel 365 Dynamic Arrays & Power Query ETL",
    badge: "Modern 365",
    mathFormula: "Out = τ_(Omzet DESC)( σ_(Status='Lunas')(T) )",
    excelFormula: '=SORT(FILTER(A2:C7,C2:C7="Lunas"),2,-1)  |  =TEXTSPLIT(A2,"-")',
    desc: "Dynamic spill (#), FILTER/SORT/UNIQUE/TEXTSPLIT, variabel lokal LET/LAMBDA, dan pipeline Power Query + M-Code.",
    href: "/learn/4/t4-dynamic-filter-sort",
  },
  {
    tier: 5,
    title: "Tier 5 — Financial Modeling, NPV/IRR, What-If & Automation",
    badge: "Pro & Automation",
    mathFormula: "NPV = CF₀ + Σ CFₜ/(1+r)ᵗ  |  PMT = P·r(1+r)ⁿ/((1+r)ⁿ−1)",
    excelFormula: "=NPV(E1,B3:B5)+B2  |  =-PMT(B3/12,B4*12,B2)",
    desc: "Anuitas KPR PMT, kelayakan proyek NPV & IRR, Goal Seek & sensitivitas 2D, Office Scripts (TS), Guided VBA trace, & ekspor .xlsx.",
    href: "/learn/5/t5-simulasi-kpr-pmt",
  },
];

export function HomeExperience() {
  const { preferences, learnerProfile, setTierPickerOpen } = useBarcellStore();
  const sep = preferences.argSeparator;
  const starterForSelectedTier = getStarterMissionForTier(learnerProfile.selectedTier);
  const starterHref = getMissionHref(starterForSelectedTier, learnerProfile.preferredMode);
  const tierLabelShort =
    learnerProfile.selectedTier === 0
      ? "Tier 0 (Pemula Nol)"
      : learnerProfile.selectedTier === 5
        ? "Tier 5 (Professional)"
        : `Tier ${learnerProfile.selectedTier}`;
  const [heroChallenge, setHeroChallenge] = useState<{ solved: boolean; typing: boolean }>({
    solved: false,
    typing: false,
  });
  const [morphId, setMorphId] = useState(MATH_EXCEL_MORPHS[0].id);
  const activeMorph = MATH_EXCEL_MORPHS.find((m) => m.id === morphId) ?? MATH_EXCEL_MORPHS[0];

  const heroBariMood: BariMood = heroChallenge.solved
    ? "celebrating"
    : heroChallenge.typing
      ? "thinking"
      : "waving";

  const heroBariMsg = heroChallenge.solved
    ? "Mantap! Lihat garis alur B2→D2 & C2→D2 menyala dan Grand Total D5 ikut berubah otomatis. Yuk lanjut ke Tier 0 atau Placement!"
    : heroChallenge.typing
      ? "Bagus! Pastikan diawali '=' dan gunakan alamat sel B2*C2 supaya D5 ikut menghitung Grand Total..."
      : "Halo Fatkhul! Saya Bari. Coba ketik =B2*C2 di kotak D2 sebelah kanan — langsung lihat keajaiban SVG Data-Flow Connector!";

  return (
    <div className="relative overflow-x-clip">
      <ParallaxBackdrop />

      <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {/* Dynamic Asymmetric Hero Section */}
        <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-primary)]/35 bg-[var(--color-primary)]/10 px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
              <Microscope className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Barcell Personal Excel Bootcamp · Tier 0 (Nol) → Tier 5 (Pro)</span>
            </div>

            <h1 className="mt-4 text-3xl leading-tight font-bold tracking-tight text-[var(--color-foreground)] sm:text-4xl lg:text-5xl">
              Kuasai Excel dari{" "}
              <span className="text-[var(--color-primary)]">Nol Mutlak</span> hingga{" "}
              <span className="text-[var(--color-accent)]">Level Pro</span> — Paham Matematika &amp; Logikanya.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-[var(--color-muted-foreground)]">
              <strong>Barcell</strong> dibangun khusus untuk latihan pribadi non-komersial layaknya bootcamp teknis interaktif: lengkap dengan <strong>Persamaan Matematika</strong>, <strong>Bedah Alasan Memakai Fungsi</strong>, <strong>Formula X-Ray</strong>, 8 lab anti-monotoni, serta sinkronisasi cloud Supabase pribadi.
            </p>

            {/* Reactive Duolingo-style Mascot Companion */}
            <BariCompanionBanner
              mood={heroBariMood}
              title="Bari · Excel Bootcamp Buddy"
              message={heroBariMsg}
              className="mt-5"
            />

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href={starterHref}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-[var(--color-on-primary)] shadow-sm transition-opacity hover:opacity-95"
              >
                <span>
                  Mulai {tierLabelShort} (
                  {learnerProfile.preferredMode === "challenge" ? "Challenge" : "Tutorial"})
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={() => setTierPickerOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 py-3 text-sm font-bold text-[var(--color-on-accent)] shadow-sm transition-opacity hover:opacity-95"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Pilih Level Tier Excel</span>
              </button>

              <Link
                href="/placement"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 text-sm font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
              >
                <Compass className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Tes Placement</span>
              </Link>

              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 text-sm font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
              >
                <FlaskConical className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Bootcamp Hub</span>
              </Link>
            </div>

            {/* Animated Counters Strip */}
            <div className="mt-7 grid grid-cols-3 gap-3 border-t border-[var(--color-border)] pt-5">
              <div>
                <div className="text-xl font-bold text-[var(--color-foreground)]">
                  <AnimatedCounter value={ALL_CURATED_CASE_IDS.length} suffix=" Kasus" />
                </div>
                <div className="text-xs text-[var(--color-muted-foreground)]">29 Subbab × 3 Cabang</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[var(--color-foreground)]">
                  <AnimatedCounter value={67} suffix=" Fungsi" />
                </div>
                <div className="text-xs text-[var(--color-muted-foreground)]">Playbook Live + Teori</div>
              </div>
              <div>
                <div className="text-xl font-bold text-[var(--color-foreground)]">
                  <AnimatedCounter value={8} suffix=" Labs" />
                </div>
                <div className="text-xs text-[var(--color-muted-foreground)]">Studio, Dojo, ETL, VBA</div>
              </div>
            </div>
          </div>

          {/* Live Interactive 0-Second Mini-Challenge */}
          <div className="relative lg:col-span-6">
            <CelebrationBurst active={heroChallenge.solved} />
            <HeroMiniChallenge onSolvedChange={setHeroChallenge} />
          </div>
        </section>

        {/* Interactive Math <-> Excel Live Formula Morph Explorer */}
        <ScrollReveal className="mt-14">
          <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
                  <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pahami Akarnya, Bukan Sekadar Menghafal</span>
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-[var(--color-foreground)] sm:text-2xl">
                  Persamaan Matematika ↔ Rumus Excel &amp; Alasan Pakai
                </h2>
              </div>

              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Pilih topik rumus">
                {MATH_EXCEL_MORPHS.map((m) => {
                  const active = m.id === activeMorph.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMorphId(m.id)}
                      className={cn(
                        "relative rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                        active
                          ? "text-[var(--color-on-primary)]"
                          : "border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="landing-morph-pill"
                          transition={{ type: "spring", stiffness: 360, damping: 28 }}
                          className="absolute inset-0 rounded-lg bg-[var(--color-primary)]"
                        />
                      )}
                      <span className="relative z-10">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <motion.div
              key={activeMorph.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22 }}
              className="mt-5 grid gap-4 lg:grid-cols-12"
            >
              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 lg:col-span-4">
                <span className="text-[10px] font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
                  1. Rumus Matematika
                </span>
                <code className="tabular-cell mt-2 block text-sm font-bold text-[var(--color-foreground)] sm:text-base">
                  {activeMorph.math}
                </code>
              </div>

              <div className="rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/8 p-4 lg:col-span-4">
                <span className="text-[10px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
                  2. Terjemahan Excel ({sep === ";" ? "Locale ;" : "Locale ,"})
                </span>
                <code className="tabular-cell mt-2 block text-sm font-bold text-[var(--color-primary)] sm:text-base">
                  {canonicalToLocalized(activeMorph.excelCanonical, sep)}
                </code>
              </div>

              <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 lg:col-span-4">
                <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-[var(--color-accent)] uppercase">
                  <Lightbulb className="h-3 w-3" aria-hidden="true" />
                  <span>3. Kenapa Pakai Ini?</span>
                </span>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-foreground)] sm:text-sm">
                  {activeMorph.why}
                </p>
              </div>
            </motion.div>
          </section>
        </ScrollReveal>

        {/* Scroll-Driven Tier 0 -> Tier 5 Journey Timeline */}
        <section className="mt-16">
          <ScrollReveal>
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
                  Scroll-Driven Curriculum Path · Pemula Nol → Professional
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-foreground)] sm:text-3xl">
                  Peta Perjalanan Bootcamp Barcell (Tier 0 – Tier 5)
                </h2>
              </div>
              <Link
                href="/tracks"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-2 text-xs font-bold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
              >
                <span>Lihat Seluruh 87 Kasus (29 Subbab)</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>

          <ScrollJourneyTimeline
            items={JOURNEY_ITEMS.map((it) => ({
              ...it,
              href: `${it.href}?mode=${learnerProfile.preferredMode}`,
              excelFormula: canonicalToLocalized(it.excelFormula, sep),
            }))}
          />
        </section>

        {/* Zero-Monotony 8 Bootcamp Labs Grid */}
        <section className="mt-16">
          <ScrollReveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
                  Anti-Monotoni · Kedalaman Teknis Bootcamp
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--color-foreground)]">
                  8 Laboratorium Interaktif dalam Satu Workspace
                </h2>
              </div>
              <Link
                href="/exam"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-2 text-xs font-bold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
              >
                <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Personal Readiness Mock Exam</span>
              </Link>
            </div>
          </ScrollReveal>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BOOTCAMP_MODES.map((mode, idx) => {
              const Icon = mode.icon;
              return (
                <ScrollReveal key={mode.href} delay={Math.min(idx * 0.04, 0.25)}>
                  <SpotlightCard className="h-full rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] hover:border-[var(--color-primary)]">
                    <Link
                      href={mode.href}
                      className="group flex h-full flex-col justify-between p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-muted-foreground)]">
                            {mode.badge}
                          </span>
                        </div>
                        <h3 className="mt-4 text-base font-bold text-[var(--color-foreground)] group-hover:text-[var(--color-primary)]">
                          {mode.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                          {mode.desc}
                        </p>
                      </div>

                      <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[var(--color-primary)]">
                        <span>Buka Lab</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </div>
                    </Link>
                  </SpotlightCard>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
