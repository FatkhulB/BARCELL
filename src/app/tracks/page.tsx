"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Download,
  Layers,
  Sparkles,
  Star,
  Stethoscope,
} from "lucide-react";
import { ScrollReveal, SpotlightCard } from "@/components/motion/MotionPrimitives";
import { BOOTCAMP_TIERS, CAREER_LABS, MISSIONS, getMissionHref } from "@/data/curriculum";
import { getBranchesForMission } from "@/data/mission-branches";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export default function TracksPage() {
  const { progress, learnerProfile, setTierPickerOpen } = useBarcellStore();
  const [modeFilter, setModeFilter] = useState<"all" | "guided" | "clinic" | "capstone">("all");

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
            Kurikulum Bootcamp Pribadi · 100% Terbuka
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[var(--color-foreground)]">
            Roadmap Tier 0 (Nol) → Tier 5 (Pro) &amp; Career Labs
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted-foreground)]">
            Setiap dari 29 subbab kini dilengkapi <strong>3 cabang soal bertingkat</strong> (Dasar → Variasi → Kompleks) plus latihan dinamis angka baru (total <strong>87+ kasus terverifikasi</strong>) dengan Mode Tutorial &amp; Mode Challenge.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="tabular-cell inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)]/12 px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Rekomendasi Aktif: Tier {learnerProfile.selectedTier} ·{" "}
                {learnerProfile.preferredMode === "challenge" ? "Mode Challenge" : "Mode Tutorial"}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setTierPickerOpen(true)}
              className="rounded-full border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-1 text-xs font-bold text-[var(--color-foreground)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
            >
              Ganti Level Tier Bersama Bari
            </button>
          </div>
        </div>

        {/* Animated Filter Pills */}
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-1">
          {(
            [
              { key: "all", label: "Semua Misi" },
              { key: "guided", label: "Guided Studio" },
              { key: "clinic", label: "Broken Clinic" },
              { key: "capstone", label: "Capstone .xlsx" },
            ] as const
          ).map((f) => {
            const active = modeFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setModeFilter(f.key)}
                className={cn(
                  "relative rounded-lg px-3 py-1.5 text-xs font-bold transition-colors",
                  active
                    ? "text-[var(--color-on-primary)]"
                    : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="tracks-mode-pill"
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    className="absolute inset-0 rounded-lg bg-[var(--color-primary)]"
                  />
                )}
                <span className="relative z-10">{f.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 Tiers List */}
      <div className="mt-8 space-y-8">
        {BOOTCAMP_TIERS.map((tier) => {
          const tierMissions = MISSIONS.filter(
            (m) => m.tier === tier.tier && (modeFilter === "all" || m.mode === modeFilter)
          );
          if (tierMissions.length === 0) return null;

          const allTierMissions = MISSIONS.filter((m) => m.tier === tier.tier);
          const allTierBranches = allTierMissions.flatMap((m) => getBranchesForMission(m.id));
          const earnedStars = allTierBranches.reduce(
            (acc, br) => acc + (progress[br.mission.id]?.bestStars ?? 0),
            0
          );
          const maxStars = allTierBranches.length * 3;
          const completedCases = allTierBranches.filter(
            (br) => (progress[br.mission.id]?.bestStars ?? 0) >= 1
          ).length;
          const isSelectedTier = learnerProfile.selectedTier === tier.tier;

          return (
            <ScrollReveal key={tier.tier}>
            <section
              className={cn(
                "rounded-2xl border bg-[var(--color-card)] p-5 sm:p-6",
                isSelectedTier
                  ? "border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/20"
                  : "border-[var(--color-border)]"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-[var(--color-foreground)]">
                      {tier.titleId}
                    </h2>
                    {isSelectedTier && (
                      <span className="rounded-full bg-[var(--color-primary)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--color-on-primary)] uppercase">
                        Tier Aktif Kamu
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
                    {tier.taglineId}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {tier.focusSkills.map((sk) => (
                      <span
                        key={sk}
                        className="tabular-cell rounded-md bg-[var(--color-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-foreground)]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="text-right">
                  <div className="tabular-cell text-sm font-bold text-[var(--color-primary)]">
                    {completedCases}/{allTierBranches.length} Kasus · {earnedStars}/{maxStars} ★
                  </div>
                  <div className="mt-1.5 h-2 w-44 overflow-hidden rounded-full bg-[var(--color-muted)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-primary)]"
                      style={{
                        width: `${Math.round((earnedStars / Math.max(1, maxStars)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {tierMissions.map((m) => {
                  const branches = getBranchesForMission(m.id);
                  const branchStars = branches.map((br) => progress[br.mission.id]?.bestStars ?? 0);
                  const bestSubStars = Math.max(0, ...branchStars);
                  const solvedBranches = branchStars.filter((s) => s >= 1).length;
                  const nextUnsolvedBranch =
                    solvedBranches > 0
                      ? branches.find((br) => (progress[br.mission.id]?.bestStars ?? 0) === 0)?.branchIndex
                      : undefined;
                  const href = getMissionHref(m, learnerProfile.preferredMode, nextUnsolvedBranch);
                  return (
                    <SpotlightCard
                      key={m.id}
                      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-primary)]"
                    >
                    <Link
                      href={href}
                      className="group flex h-full flex-col justify-between p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="tabular-cell rounded bg-[var(--color-muted)] px-2 py-0.5 text-[11px] font-bold text-[var(--color-foreground)]">
                              {m.moduleCode}
                            </span>
                            <span className="tabular-cell inline-flex items-center gap-1 rounded bg-[var(--color-primary)]/10 px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
                              <Layers className="h-2.5 w-2.5" aria-hidden="true" />
                              {solvedBranches}/{branches.length} Kasus
                            </span>
                          </div>
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={cn(
                                  "h-3.5 w-3.5",
                                  s <= bestSubStars
                                    ? "fill-[var(--color-accent)] text-[var(--color-accent)]"
                                    : "text-[var(--color-muted-foreground)]/30"
                                )}
                              />
                            ))}
                          </div>
                        </div>

                        <h3 className="mt-2.5 text-sm font-bold text-[var(--color-foreground)] group-hover:text-[var(--color-primary)]">
                          {m.titleId}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                          {m.subtitleId}
                        </p>
                        <code className="tabular-cell mt-2 block truncate rounded bg-[var(--color-muted)]/70 px-2 py-1 text-[10px] font-semibold text-[var(--color-primary)]">
                          {m.deepLesson.mathSection.equationDisplay}
                        </code>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)]/70 pt-2.5 text-xs">
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--color-muted-foreground)]">
                          {m.mode === "clinic" ? (
                            <>
                              <Stethoscope className="h-3.5 w-3.5 text-[var(--color-destructive)]" />
                              Clinic
                            </>
                          ) : m.mode === "capstone" ? (
                            <>
                              <Download className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                              Capstone .xlsx
                            </>
                          ) : m.isBoss ? (
                            <>
                              <Sparkles className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                              Boss 2× XP
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                              ~{m.estimatedMinutes} mnt
                            </>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--color-primary)]">
                          {solvedBranches > 0 ? "Lanjut Cabang" : "Mulai"}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </Link>
                    </SpotlightCard>
                  );
                })}
              </div>
            </section>
            </ScrollReveal>
          );
        })}
      </div>

      {/* 4 Career Specialization Labs */}
      <section className="mt-12">
        <div className="flex items-center gap-2">
          <Briefcase className="h-5 w-5 text-[var(--color-primary)]" />
          <h2 className="text-xl font-bold text-[var(--color-foreground)]">
            4 Career Specialization Labs (Terbuka Penuh)
          </h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAREER_LABS.map((lab) => {
            const done = lab.missionSlugs.filter((s) => (progress[s]?.bestStars ?? 0) >= 1).length;
            return (
              <div
                key={lab.slug}
                className="flex flex-col justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5"
              >
                <div>
                  <span className="rounded-full bg-[var(--color-primary)]/12 px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-primary)]">
                    {lab.targetRole}
                  </span>
                  <h3 className="mt-3 text-base font-bold text-[var(--color-foreground)]">
                    {lab.titleId}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                    {lab.subtitleId}
                  </p>
                </div>

                <div className="mt-4">
                  <div className="tabular-cell flex justify-between text-xs font-semibold text-[var(--color-muted-foreground)]">
                    <span>Progres Lab</span>
                    <span>
                      {done}/{lab.missionSlugs.length} Misi
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-muted)]">
                    <div
                      className="h-full rounded-full bg-[var(--color-accent)]"
                      style={{
                        width: `${Math.round((done / Math.max(1, lab.missionSlugs.length)) * 100)}%`,
                      }}
                    />
                  </div>
                  <Link
                    href={lab.labHref}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[var(--color-primary)] hover:underline"
                  >
                    <span>Buka PowerLab Terkait</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
