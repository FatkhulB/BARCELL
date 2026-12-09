"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, RotateCcw, XCircle, Zap } from "lucide-react";
import { DAILY_DRILL_CARDS } from "@/data/bootcamp-labs";
import { isItemDue } from "@/lib/engine/fsrs-lite";
import { playTactileSound } from "@/lib/audio";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export default function DrillPage() {
  const { preferences, drillItems, recordDrillAnswer } = useBarcellStore();

  const orderedDeck = useMemo(() => {
    const due = DAILY_DRILL_CARDS.filter((c) => {
      const it = drillItems[c.conceptKey];
      return !it || isItemDue(it);
    });
    const rest = DAILY_DRILL_CARDS.filter((c) => !due.includes(c));
    return [...due, ...rest].slice(0, 6);
  }, [drillItems]);

  const [cardIdx, setCardIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const cardShownAtRef = useRef<number>(Date.now());

  const card = orderedDeck[cardIdx];

  const handleChoose = (optIdx: number) => {
    if (selected !== null || !card) return;
    setSelected(optIdx);
    const elapsedSec = (Date.now() - cardShownAtRef.current) / 1000;
    const isCorrect = optIdx === card.correctIndex;

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      recordDrillAnswer(card.conceptKey, elapsedSec < 20 ? "fast_correct" : "slow_correct");
      playTactileSound("step_pass", preferences.audioEnabled);
    } else {
      recordDrillAnswer(card.conceptKey, "incorrect");
      playTactileSound("error", preferences.audioEnabled);
    }
  };

  const handleNext = () => {
    if (cardIdx + 1 < orderedDeck.length) {
      setCardIdx((i) => i + 1);
      setSelected(null);
      cardShownAtRef.current = Date.now();
    } else {
      setDone(true);
      playTactileSound("star_win", preferences.audioEnabled);
    }
  };

  const fsrsMeta = card ? drillItems[card.conceptKey] : undefined;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold tracking-wider text-[var(--color-accent)] uppercase">
            FSRS-Lite Spaced Repetition
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[var(--color-foreground)]">
            <Zap className="h-6 w-6 text-[var(--color-accent)]" />
            <span>2-Minute Daily Drill</span>
          </h1>
        </div>
        {!done && card && (
          <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-3 py-1 text-xs font-bold">
            Kartu {cardIdx + 1} / {orderedDeck.length} · Tier {card.tier}
          </span>
        )}
      </div>

      {!done && card ? (
        <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[var(--color-muted-foreground)]">
            <span className="tabular-cell font-semibold uppercase">{card.conceptKey}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Jawab &lt; 20 detik → interval × 2.5
            </span>
          </div>

          <h2 className="mt-4 text-lg leading-snug font-bold text-[var(--color-foreground)]">
            {card.promptId}
          </h2>

          <div className="mt-5 space-y-2.5">
            {card.options.map((opt, oi) => {
              const isSelected = selected === oi;
              const isCorrect = oi === card.correctIndex;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleChoose(oi)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors",
                    selected === null
                      ? "border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-primary)]"
                      : isCorrect
                        ? "border-[var(--color-success)] bg-[var(--color-success)]/12"
                        : isSelected
                          ? "border-[var(--color-destructive)] bg-[var(--color-destructive)]/12"
                          : "border-[var(--color-border)] opacity-55"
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
              <div className="space-y-1 text-xs">
                <p className="text-[var(--color-foreground)]">
                  <strong>Catatan FSRS:</strong> {card.explanationId}
                </p>
                {fsrsMeta && (
                  <p className="tabular-cell font-semibold text-[var(--color-primary)]">
                    Jadwal ulang berikutnya: {fsrsMeta.intervalDays} hari lagi (stabilitas {fsrsMeta.stability})
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
              >
                <span>{cardIdx + 1 === orderedDeck.length ? "Selesaikan Drill" : "Kartu Berikutnya"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--color-success)]" />
          <h2 className="mt-3 text-2xl font-bold text-[var(--color-foreground)]">
            Daily Drill Tuntas!
          </h2>
          <p className="tabular-cell mt-2 text-sm text-[var(--color-muted-foreground)]">
            Skor: <strong>{correctCount}/{orderedDeck.length}</strong> · Jadwal FSRS-lite Anda otomatis diperbarui.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
            >
              <span>Kembali ke Hub</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                setCardIdx(0);
                setSelected(null);
                setCorrectCount(0);
                setDone(false);
                cardShownAtRef.current = Date.now();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Ulangi Sesi</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
