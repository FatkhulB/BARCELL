import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  Database,
  FileSpreadsheet,
  FlaskConical,
  Keyboard,
  Microscope,
  ShieldCheck,
  Stethoscope,
  TableProperties,
  Zap,
} from "lucide-react";
import { HeroMiniChallenge } from "@/components/home/HeroMiniChallenge";

const BOOTCAMP_MODES = [
  {
    href: "/learn/1/t1-subtotal-ppn",
    title: "Pedagogical Spreadsheet Studio",
    desc: "Grid Excel interaktif dengan HyperFormula + Excel 365 Dynamic Arrays, Formula X-Ray, SVG Data-Flow Connectors, dan AST Grader 5 Dimensi.",
    icon: FileSpreadsheet,
    badge: "Tier 1 – 5",
  },
  {
    href: "/dojo",
    title: "Shortcut Dojo (No-Mouse Arcade)",
    desc: "Bangun refleks keyboard sejati (F2, F4, Alt+=, Ctrl+Shift+L, Ctrl+D) dengan Live Visual Keyboard, combo streak, dan Personal Best speedrun.",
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
    desc: "Pipeline pembersihan data POS mentah (Promote Headers, Fill Down, Unpivot), time-travel Applied Steps, M-Code, & Month-2 Refresh Simulation.",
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
    desc: "Kamus 65+ fungsi Excel dari SUM hingga LAMBDA — lengkap dengan toggle pemisah ID (;)/EN (,) dan grid live yang bisa langsung diedit.",
    icon: BookOpen,
    badge: "Live Sandbox",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
      {/* Dynamic Asymmetric Hero Section */}
      <section className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="bento-enter lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-primary)]/35 bg-[var(--color-primary)]/10 px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
            <Microscope className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Personal Interactive Excel Bootcamp · 100% Terbuka</span>
          </div>

          <h1 className="mt-4 text-3xl leading-tight font-bold tracking-tight text-[var(--color-foreground)] sm:text-4xl lg:text-5xl">
            Kuasai Excel dari Nol hingga{" "}
            <span className="text-[var(--color-primary)]">Level Pro</span> — Langsung di Grid Sungguhan.
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[var(--color-muted-foreground)]">
            <strong>Barcell</strong> adalah laboratorium bootcamp pribadi tanpa monotoni dan tanpa paywall. Latih rumus Excel 365, refleks keyboard tanpa mouse, forensik debugging, Pivot Table, Power Query ETL, Financial Modeling, hingga Office Scripts &amp; Guided VBA — tersimpan otomatis di lokal dan siap sinkron ke Supabase pribadi.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-[var(--color-on-primary)] shadow-sm transition-opacity hover:opacity-95"
            >
              <span>Buka Bootcamp Hub</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <Link
              href="/placement"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 py-3 text-sm font-bold text-[var(--color-on-accent)] shadow-sm transition-opacity hover:opacity-95"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Tes Placement 3 Menit</span>
            </Link>

            <Link
              href="/tracks"
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] px-4 py-3 text-sm font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
            >
              <FlaskConical className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Lihat Kurikulum Tier 1–5</span>
            </Link>
          </div>

          {/* Personal Bootcamp Trust Strip */}
          <div className="mt-7 grid grid-cols-3 gap-3 border-t border-[var(--color-border)] pt-5">
            <div>
              <div className="tabular-cell text-xl font-bold text-[var(--color-foreground)]">5 Tier</div>
              <div className="text-xs text-[var(--color-muted-foreground)]">Foundations → Automation</div>
            </div>
            <div>
              <div className="tabular-cell text-xl font-bold text-[var(--color-foreground)]">ID ; / EN ,</div>
              <div className="text-xs text-[var(--color-muted-foreground)]">Toggle Regional Instan</div>
            </div>
            <div>
              <div className="tabular-cell text-xl font-bold text-[var(--color-foreground)]">Local + Cloud</div>
              <div className="text-xs text-[var(--color-muted-foreground)]">IndexedDB &amp; Supabase</div>
            </div>
          </div>
        </div>

        {/* Live Interactive 0-Second Mini-Challenge */}
        <div className="bento-enter lg:col-span-6">
          <HeroMiniChallenge />
        </div>
      </section>

      {/* Zero-Monotony 8 Bootcamp Labs Grid */}
      <section className="mt-14">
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
            <ShieldCheck className="h-4 w-4 text-[var(--color-primary)]" />
            <span>Personal Readiness Mock Exam</span>
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BOOTCAMP_MODES.map((mode) => {
            const Icon = mode.icon;
            return (
              <Link
                key={mode.href}
                href={mode.href}
                className="group flex flex-col justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 transition-colors hover:border-[var(--color-primary)]"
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
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
