"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, RotateCcw, XCircle } from "lucide-react";
import { getMissionHref, getStarterMissionForTier } from "@/data/curriculum";
import { PLACEMENT_QUESTIONS } from "@/data/bootcamp-labs";
import { SkillRadarChart } from "@/components/charts/SkillRadarChart";
import type { SkillAxis, SkillTierLevel } from "@/lib/engine/types";
import { useBarcellStore } from "@/lib/storage/store";
import { playTactileSound } from "@/lib/audio";
import { cn } from "@/lib/utils";

export default function PlacementPage() {
  const { preferences, learnerProfile, recordPlacementBonus, updateLearnerProfile } = useBarcellStore();
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Array<{ qId: string; correct: boolean; tier: number; axis: SkillAxis }>>([]);
  const [finished, setFinished] = useState(false);

  const q = PLACEMENT_QUESTIONS[idx];

  const handleSelect = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    const correct = optIdx === q.correctIndex;
    playTactileSound(correct ? "step_pass" : "error", preferences.audioEnabled);
    setAnswers((prev) => [...prev, { qId: q.id, correct, tier: q.tier, axis: q.axis }]);
  };

  const handleNext = () => {
    if (idx < PLACEMENT_QUESTIONS.length - 1) {
      setIdx((i) => i + 1);
      setSelected(null);
    } else {
      // Calculate initial radar bonus
      const scores: Record<SkillAxis, number> = {
        formulas: 20,
        data_cleaning: 20,
        pivot_analytics: 20,
        visualization: 20,
        speed_shortcuts: 20,
        automation: 20,
      };
      for (const a of answers) {
        if (a.correct) scores[a.axis] = Math.min(90, (scores[a.axis] ?? 20) + 35);
      }
      recordPlacementBonus(scores);
      const finalCorrect = answers.filter((a) => a.correct).length;
      const computedTier: SkillTierLevel =
        finalCorrect >= 8
          ? 5
          : finalCorrect >= 7
            ? 4
            : finalCorrect >= 5
              ? 3
              : finalCorrect >= 3
                ? 2
                : finalCorrect >= 2
                  ? 1
                  : 0;
      updateLearnerProfile({
        onboardingCompleted: true,
        selectedTier: computedTier,
      });
      setFinished(true);
    }
  };

  const correctCount = answers.filter((a) => a.correct).length;
  const recommendedTier: SkillTierLevel =
    correctCount >= 8
      ? 5
      : correctCount >= 7
        ? 4
        : correctCount >= 5
          ? 3
          : correctCount >= 3
            ? 2
            : correctCount >= 2
              ? 1
              : 0;

  const recommendedHref = getMissionHref(
    getStarterMissionForTier(recommendedTier),
    learnerProfile.preferredMode
  );

  const radarPreview: Record<SkillAxis, number> = {
    formulas: 20,
    data_cleaning: 20,
    pivot_analytics: 20,
    visualization: 20,
    speed_shortcuts: 20,
    automation: 20,
  };
  answers.forEach((a) => {
    if (a.correct) radarPreview[a.axis] = Math.min(90, radarPreview[a.axis] + 35);
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-[var(--color-primary)]" />
          <h1 className="text-2xl font-bold text-[var(--color-foreground)]">
            Diagnostic Placement Test
          </h1>
        </div>
        {!finished && (
          <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-3 py-1 text-xs font-bold text-[var(--color-foreground)]">
            Soal {idx + 1} / {PLACEMENT_QUESTIONS.length} · Tier {q.tier}
          </span>
        )}
      </div>

      {!finished ? (
        <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 shadow-sm">
          {/* Progress Bar */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-muted)]">
            <div
              className="h-full rounded-full bg-[var(--color-primary)] transition-all"
              style={{ width: `${((idx + 1) / PLACEMENT_QUESTIONS.length) * 100}%` }}
            />
          </div>

          <h2 className="mt-5 text-lg leading-snug font-bold text-[var(--color-foreground)]">
            {q.promptId}
          </h2>

          <div className="mt-5 space-y-2.5">
            {q.options.map((opt, oi) => {
              const isSelected = selected === oi;
              const isCorrect = oi === q.correctIndex;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSelect(oi)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors",
                    selected === null
                      ? "border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-primary)]"
                      : isCorrect
                        ? "border-[var(--color-success)] bg-[var(--color-success)]/12 text-[var(--color-foreground)]"
                        : isSelected
                          ? "border-[var(--color-destructive)] bg-[var(--color-destructive)]/12 text-[var(--color-foreground)]"
                          : "border-[var(--color-border)] opacity-60"
                  )}
                >
                  <span>{opt}</span>
                  {selected !== null && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-success)]" />
                  )}
                  {selected !== null && isSelected && !isCorrect && (
                    <XCircle className="h-4 w-4 shrink-0 text-[var(--color-destructive)]" />
                  )}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/8 p-4">
              <p className="text-xs leading-relaxed text-[var(--color-foreground)]">
                <strong>Penjelasan:</strong> {q.explanationId}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
              >
                <span>{idx === PLACEMENT_QUESTIONS.length - 1 ? "Lihat Rekomendasi" : "Lanjut"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 shadow-sm">
          <div className="grid items-center gap-6 md:grid-cols-2">
            <div>
              <span className="rounded-full bg-[var(--color-primary)]/12 px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
                Skor Diagnostik: {correctCount}/{PLACEMENT_QUESTIONS.length}
              </span>
              <h2 className="mt-3 text-2xl font-bold text-[var(--color-foreground)]">
                Rekomendasi Mulai: Tier {recommendedTier}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
                Skill Radar awal Anda sudah disimpan ke profil Barcell. Semua Tier tetap 100% terbuka — Anda bebas mengikuti rekomendasi atau mulai dari Tier 1.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href={recommendedHref}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
                >
                  <span>Mulai dari Tier {recommendedTier}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/learn/1/t1-subtotal-ppn"
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2.5 text-sm font-semibold text-[var(--color-foreground)]"
                >
                  <span>Mulai dari Tier 1 saja</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setIdx(0);
                    setSelected(null);
                    setAnswers([]);
                    setFinished(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-xs font-semibold text-[var(--color-muted-foreground)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Ulangi</span>
                </button>
              </div>
            </div>

            <SkillRadarChart scores={radarPreview} />
          </div>
        </div>
      )}
    </div>
  );
}
