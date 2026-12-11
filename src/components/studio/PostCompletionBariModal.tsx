"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Cloud,
  Flame,
  GraduationCap,
  Layers,
  RefreshCw,
  Sparkles,
  Star,
} from "lucide-react";
import { BariMascot } from "@/components/mascot/BariMascot";
import { CelebrationBurst } from "@/components/motion/MotionPrimitives";
import { useBarcellStore } from "@/lib/storage/store";
import type {
  GradeResult,
  MissionBranchVariant,
  MissionDefinition,
  StudioLearningMode,
} from "@/lib/engine/types";
import type { LocalMissionProgress } from "@/lib/sync/merge-logic";
import { cn } from "@/lib/utils";

interface PostCompletionBariModalProps {
  open: boolean;
  gradeResult: GradeResult | null;
  baseMission: MissionDefinition;
  activeBranch: MissionBranchVariant;
  curatedBranches: MissionBranchVariant[];
  nextBranchPreview: {
    label: string;
    title: string;
    complexityNoteId: string;
    isDynamic: boolean;
  };
  progress: Record<string, LocalMissionProgress>;
  studioMode: StudioLearningMode;
  challengeSeconds?: number;
  nextMissionHref?: string;
  nextMissionTitle?: string;
  displayName: string;
  onClose: () => void;
  onContinueSameTopic: (mode: StudioLearningMode) => void;
  onRetryInChallenge: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function PostCompletionBariModal({
  open,
  gradeResult,
  baseMission,
  activeBranch,
  curatedBranches,
  nextBranchPreview,
  progress,
  studioMode,
  challengeSeconds = 0,
  nextMissionHref,
  nextMissionTitle,
  displayName,
  onClose,
  onContinueSameTopic,
  onRetryInChallenge,
}: PostCompletionBariModalProps) {
  const { cloudUserId, setAccountModalOpen } = useBarcellStore();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  const isStudioRoute = Boolean(
    nextMissionHref &&
      (nextMissionHref.startsWith("/learn/") ||
        nextMissionHref.startsWith("/clinic/") ||
        nextMissionHref.startsWith("/capstone/"))
  );
  const nextHrefWithMode = nextMissionHref
    ? !isStudioRoute || nextMissionHref.includes("?")
      ? nextMissionHref
      : `${nextMissionHref}?mode=${studioMode}`
    : undefined;

  const xpEarned = gradeResult ? gradeResult.stars * 10 * (baseMission.isBoss ? 2 : 1) : 0;

  return (
    <AnimatePresence>
      {open && gradeResult && (
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Keputusan Lanjut Materi Bersama Bari"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-xs sm:p-5"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border-2 border-[var(--color-primary)]/60 bg-[var(--color-card)] p-5 shadow-2xl sm:p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <CelebrationBurst active={gradeResult.stars === 3} />

          {/* Top Mascot + Stars Header */}
          <div className="flex flex-col items-center text-center">
            <BariMascot
              mood={
                gradeResult.stars === 3
                  ? "celebrating"
                  : gradeResult.stars >= 1
                    ? "cheering"
                    : "encouraging"
              }
              size="lg"
            />

            <div className="mt-2 flex items-center justify-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={cn(
                    "h-8 w-8 transition-transform",
                    s <= gradeResult.stars
                      ? "fill-[var(--color-accent)] text-[var(--color-accent)]"
                      : "text-[var(--color-muted-foreground)]/30"
                  )}
                />
              ))}
            </div>

            <h2 className="mt-2 text-xl font-bold tracking-tight text-[var(--color-foreground)]">
              {gradeResult.stars === 3
                ? "Mastery Pro ★3 Diraih!"
                : gradeResult.stars === 2
                  ? "Rumus Dinamis ★2!"
                  : "Output Akurat ★1!"}
            </h2>

            {/* Metrics Pills */}
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <span className="tabular-cell rounded-full bg-[var(--color-primary)]/12 px-3 py-0.5 text-xs font-bold text-[var(--color-primary)]">
                +{xpEarned} XP
              </span>
              <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-3 py-0.5 text-xs font-semibold text-[var(--color-foreground)]">
                Efisiensi {gradeResult.efficiencyScore}/100
              </span>
              <span className="tabular-cell rounded-full bg-[var(--color-accent)]/12 px-3 py-0.5 text-xs font-bold text-[var(--color-accent)]">
                {studioMode === "challenge"
                  ? `Challenge · ${formatDuration(challengeSeconds)}`
                  : "Mode Tutorial"}
              </span>
            </div>
          </div>

          {/* Bari Speech Bubble Question */}
          <div className="mt-4 rounded-xl border border-[var(--color-primary)]/35 bg-[var(--color-primary)]/8 p-3.5 text-xs leading-relaxed text-[var(--color-foreground)] sm:text-sm">
            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bari Bertanya Kepadamu:</span>
            </div>
            <p className="mt-1">
              Keren, <strong>{displayName}</strong>! Kamu baru menuntaskan{" "}
              <strong>
                Kasus #{activeBranch.branchIndex} ({activeBranch.difficultyLabel})
              </strong>{" "}
              untuk subbab <strong>{baseMission.titleId}</strong>.{" "}
              <strong>
                Apakah kamu masih mau belajar &amp; memperdalam materi ini dengan soal lebih kompleks, atau mau lanjut ke materi berikutnya?
              </strong>
            </p>

            {/* Sub-chapter Branch Mastery Dots */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--color-primary)]/20 pt-2">
              <span className="text-[10px] font-bold text-[var(--color-muted-foreground)] uppercase">
                Progres Subbab:
              </span>
              {curatedBranches.map((br) => {
                const st = progress[br.mission.id]?.bestStars ?? 0;
                const isCurrent = br.branchId === activeBranch.branchId;
                return (
                  <span
                    key={br.branchId}
                    className={cn(
                      "tabular-cell inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold",
                      st > 0
                        ? "border-[var(--color-success)]/45 bg-[var(--color-success)]/12 text-[var(--color-success)]"
                        : isCurrent
                          ? "border-[var(--color-primary)] bg-[var(--color-primary)]/12 text-[var(--color-primary)]"
                          : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)]"
                    )}
                  >
                    <span>
                      K{br.branchIndex} ({br.branchIndex === 1 ? "Dasar" : br.branchIndex === 2 ? "Variasi" : "Kompleks"})
                    </span>
                    {st > 0 && <span>★{st}</span>}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Two Core Decision Cards */}
          <div className="mt-4 grid gap-3">
            {/* CHOICE 1: Stay & Practice More Complex Case on Same Topic */}
            <div className="rounded-xl border-2 border-[var(--color-primary)] bg-[var(--color-background)] p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/15 text-[var(--color-primary)]">
                    <Layers className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
                      Opsi 1 · Masih Mau Belajar Materi Ini
                    </span>
                    <h3 className="text-sm font-bold text-[var(--color-foreground)]">
                      {nextBranchPreview.label}: {nextBranchPreview.title}
                    </h3>
                  </div>
                </div>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                {nextBranchPreview.complexityNoteId}
              </p>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onContinueSameTopic("tutorial")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-2 text-xs font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-95"
                >
                  <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Latihan Lagi (Mode Tutorial)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onContinueSameTopic("challenge")}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3 py-2 text-xs font-bold text-[var(--color-on-accent)] transition-opacity hover:opacity-95"
                >
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Latihan Lagi (Mode Challenge)</span>
                </button>
              </div>
            </div>

            {/* CHOICE 2: Advance to Next Distinct Sub-Chapter */}
            {nextHrefWithMode && (
              <Link
                href={nextHrefWithMode}
                className="group flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4 transition-colors hover:border-[var(--color-primary)]"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
                    Opsi 2 · Lanjut ke Materi Berikutnya
                  </span>
                  <div className="mt-0.5 text-sm font-bold text-[var(--color-foreground)] group-hover:text-[var(--color-primary)]">
                    {nextMissionTitle ?? "Materi Berikutnya"}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
                    Pindah ke topik subbab baru yang berbeda dari materi ini.
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--color-muted)] px-3 py-2 text-xs font-bold text-[var(--color-foreground)] group-hover:bg-[var(--color-primary)] group-hover:text-[var(--color-on-primary)]">
                  <span>Next Materi</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            )}
          </div>

          {/* Optional Guest Save Prompt */}
          {!cloudUserId && gradeResult.stars >= 1 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/8 px-3 py-2 text-xs">
              <span className="text-[var(--color-muted-foreground)]">
                Progres ini tersimpan di browser. Simpan ke cloud agar aman &amp; masuk Leaderboard?
              </span>
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--color-primary)] px-2.5 py-1 font-bold text-[var(--color-on-primary)]"
              >
                <Cloud className="h-3 w-3" aria-hidden="true" />
                <span>Daftar / Masuk</span>
              </button>
            </div>
          )}

          {/* Secondary Utility Actions */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3">
            {studioMode === "tutorial" ? (
              <button
                type="button"
                onClick={onRetryInChallenge}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-accent)] hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Uji Kasus Ini Lagi di Mode Challenge (Tanpa Bantuan)</span>
              </button>
            ) : (
              <span className="text-[11px] font-medium text-[var(--color-muted-foreground)]">
                Lulus mandiri di Mode Challenge!
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-1.5 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
            >
              Tinjau Grid
            </button>
          </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  );
}
