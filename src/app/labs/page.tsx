"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  FileSpreadsheet,
  FlaskConical,
  TableProperties,
} from "lucide-react";
import { getMissionsByMode } from "@/data/curriculum";
import { useBarcellStore } from "@/lib/storage/store";

const LABS = [
  {
    id: "pivot",
    href: "/labs/pivot",
    title: "Pivot Table Studio + Slicers",
    tier: "Tier 3",
    desc: "Susun Rows, Columns, Values (Sum/Avg/Count/Distinct), Show Values As (% of Grand Total, Running Total), filter Slicer interaktif, dan Live Chart.",
    icon: TableProperties,
    badge: "3 Misi Pivot",
  },
  {
    id: "power-query",
    href: "/labs/power-query",
    title: "Visual Power Query (ETL) Lab",
    tier: "Tier 4",
    desc: "Bangun pipeline Applied Steps pada ekspor POS kotor, time-travel preview per langkah, baca kode M otomatis, dan uji ketahanan dengan Refresh Bulan ke-2.",
    icon: Database,
    badge: "ETL + M-Code",
  },
  {
    id: "automation",
    href: "/labs/automation",
    title: "Automation & What-If Sandbox",
    tier: "Tier 5",
    desc: "Tiga mesin profesional dalam satu lab: Office Scripts (TypeScript) Sandbox, Guided VBA Step-by-Step Execution Trace, serta Goal Seek & 2D Sensitivity Heatmap.",
    icon: Cpu,
    badge: "TS + VBA + Goal Seek",
  },
  {
    id: "capstone",
    href: "/capstone",
    title: "Capstone .xlsx Builder & Importer",
    tier: "Tier 5",
    desc: "Kerjakan model proyeksi keuangan 3 tahun atau rekonsiliasi bank lalu ekspor .xlsx sungguhan via ExcelJS — atau unggah file .xlsx Anda sendiri untuk diaudit.",
    icon: FileSpreadsheet,
    badge: "ExcelJS .xlsx",
  },
];

export default function LabsIndexPage() {
  const { completedLabs, progress } = useBarcellStore();
  const capstoneDone = getMissionsByMode("capstone").some(
    (m) => (progress[m.id]?.bestStars ?? 0) >= 1
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
        PowerTools Bootcamp Simulators
      </p>
      <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold text-[var(--color-foreground)]">
        <FlaskConical className="h-7 w-7 text-[var(--color-primary)]" />
        <span>Laboratorium Teknis Profesional</span>
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted-foreground)]">
        Naik melampaui sekadar rumus dasar — kuasai ekosistem lengkap analis &amp; financial modeler modern langsung di browser Anda.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {LABS.map((lab) => {
          const Icon = lab.icon;
          const isDone =
            lab.id === "capstone"
              ? capstoneDone || completedLabs.some((id) => id.startsWith(lab.id))
              : completedLabs.some((id) => id.startsWith(lab.id));
          return (
            <Link
              key={lab.href}
              href={lab.href}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 transition-colors hover:border-[var(--color-primary)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isDone && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-success)]">
                        <CheckCircle2 className="h-3 w-3" />
                        Selesai
                      </span>
                    )}
                    <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-muted-foreground)]">
                      {lab.tier} · {lab.badge}
                    </span>
                  </div>
                </div>

                <h2 className="mt-4 text-lg font-bold text-[var(--color-foreground)] group-hover:text-[var(--color-primary)]">
                  {lab.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
                  {lab.desc}
                </p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-primary)]">
                <span>Masuk Laboratorium</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
