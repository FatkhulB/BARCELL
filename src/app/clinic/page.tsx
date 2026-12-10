"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Layers, Star, Stethoscope } from "lucide-react";
import { getMissionHref, getMissionsByMode } from "@/data/curriculum";
import { getBranchesForMission } from "@/data/mission-branches";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export default function ClinicIndexPage() {
  const { progress, learnerProfile } = useBarcellStore();
  const cases = getMissionsByMode("clinic");

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <p className="text-xs font-bold tracking-wider text-[var(--color-destructive)] uppercase">
        Forensic Spreadsheet Debugging Hospital
      </p>
      <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold text-[var(--color-foreground)]">
        <Stethoscope className="h-7 w-7 text-[var(--color-destructive)]" />
        <span>Broken Sheet Clinic</span>
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted-foreground)]">
        Keterampilan yang paling membedakan pengguna Excel biasa dan profesional adalah kemampuan mendiagnosis workbook kantor yang rusak — mulai dari <code className="tabular-cell font-bold">#N/A</code>, <code className="tabular-cell font-bold">#DIV/0!</code>, <code className="tabular-cell font-bold">#SPILL!</code>, hingga <strong>silent bugs</strong> yang tidak memunculkan error tapi angkanya diam-diam salah.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {cases.map((c) => {
          const branches = getBranchesForMission(c.id);
          const branchStars = branches.map((br) => progress[br.mission.id]?.bestStars ?? 0);
          const stars = Math.max(0, ...branchStars);
          const solvedBranches = branchStars.filter((s) => s >= 1).length;
          const nextUnsolvedBranch =
            solvedBranches > 0
              ? branches.find((br) => (progress[br.mission.id]?.bestStars ?? 0) === 0)?.branchIndex
              : undefined;
          const href = getMissionHref(c, learnerProfile.preferredMode, nextUnsolvedBranch);
          return (
            <Link
              key={c.id}
              href={href}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 transition-colors hover:border-[var(--color-destructive)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-destructive)]/12 px-2.5 py-0.5 text-xs font-bold text-[var(--color-destructive)]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Tier {c.tier} · {c.moduleCode}
                    </span>
                    <span className="tabular-cell inline-flex items-center gap-1 rounded-full bg-[var(--color-primary)]/10 px-2 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                      <Layers className="h-2.5 w-2.5" aria-hidden="true" />
                      {solvedBranches}/{branches.length} Kasus
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={cn(
                          "h-4 w-4",
                          s <= stars
                            ? "fill-[var(--color-accent)] text-[var(--color-accent)]"
                            : "text-[var(--color-muted-foreground)]/30"
                        )}
                      />
                    ))}
                  </div>
                </div>

                <h2 className="mt-3 text-base font-bold text-[var(--color-foreground)] group-hover:text-[var(--color-primary)]">
                  {c.titleId}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                  {c.subtitleId}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {c.tags.map((t) => (
                    <span
                      key={t}
                      className="tabular-cell rounded bg-[var(--color-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-foreground)]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-primary)]">
                <span>Bedah Workbook Ini</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
