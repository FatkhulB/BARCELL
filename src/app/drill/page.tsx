"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock, RotateCcw, XCircle, Zap } from "lucide-react";
import { DAILY_DRILL_CARDS, type DailyDrillCard } from "@/data/bootcamp-labs";
import { BariCompanionBanner, type BariMood } from "@/components/mascot/BariMascot";
import { CelebrationBurst } from "@/components/motion/MotionPrimitives";
import { isItemDue, type FsrsItem } from "@/lib/engine/fsrs-lite";
import { playTactileSound } from "@/lib/audio";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

function buildSessionDeck(drillItems: Record<string, FsrsItem>): DailyDrillCard[] {
  const due = DAILY_DRILL_CARDS.filter((c) => {
    const it = drillItems[c.conceptKey];
    return !it || isItemDue(it);
  });
  const rest = DAILY_DRILL_CARDS.filter((c) => !due.includes(c));
  return [...due, ...rest].slice(0, 6);
}

export default function DrillPage() {
  const { hydrated, preferences, drillItems, recordDrillAnswer } = useBarcellStore();

  // Freeze session deck on mount/hydration & explicit restart so answering a card
  // never re-orders or drops the current card out from under the learner!
  const [sessionDeck, setSessionDeck] = useState<DailyDrillCard[]>(() =>
    DAILY_DRILL_CARDS.slice(0, 6)
  );
  const deckInitializedRef = useRef(false);

  useEffect(() => {
    if (!hydrated || deckInitializedRef.current) return;
    deckInitializedRef.current = true;
    setSessionDeck(buildSessionDeck(drillItems));
  }, [drillItems, hydrated]);

  const [cardIdx, setCardIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const cardShownAtRef = useRef<number>(Date.now());

  const card = sessionDeck[cardIdx];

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
    if (cardIdx + 1 < sessionDeck.length) {
      setCardIdx((i) => i + 1);
      setSelected(null);
      cardShownAtRef.current = Date.now();
    } else {
      setDone(true);
      playTactileSound("star_win", preferences.audioEnabled);
    }
  };

  const restartSession = () => {
    setSessionDeck(buildSessionDeck(drillItems));
    setCardIdx(0);
    setSelected(null);
    setCorrectCount(0);
    setDone(false);
    cardShownAtRef.current = Date.now();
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
            Kartu {cardIdx + 1} / {sessionDeck.length} · Tier {card.tier}
          </span>
        )}
      </div>

      {/* Reactive Bari Memory Coach */}
      <div className="relative mt-4">
        <CelebrationBurst active={done && correctCount >= sessionDeck.length - 1} />
        <BariCompanionBanner
          compact
          mood={
            (done
              ? correctCount >= sessionDeck.length - 1
                ? "celebrating"
                : "cheering"
              : selected !== null
                ? selected === card?.correctIndex
                  ? "cheering"
                  : "encouraging"
                : "thinking") as BariMood
          }
          title="Bari · Memory Drill"
          message={
            done
              ? `Mantap! ${correctCount}/${sessionDeck.length} benar. FSRS-lite menjadwalkan ulang tiap konsep secara optimal.`
              : selected !== null
                ? selected === card?.correctIndex
                  ? "Tepat sekali! Jawaban cepat mendorong interval pengulangan jadi lebih panjang."
                  : "Tidak apa-apa! Salah di Daily Drill langsung mereset interval ke 1 hari agar cepat melekat."
                : "Jawab dalam < 20 detik supaya stabilitas memori (FSRS) melonjak × 2.5!"
          }
        />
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
                <span>{cardIdx + 1 === sessionDeck.length ? "Selesaikan Drill" : "Kartu Berikutnya"}</span>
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
            Skor: <strong>{correctCount}/{sessionDeck.length}</strong> · Jadwal FSRS-lite Anda otomatis diperbarui.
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
              onClick={restartSession}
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
