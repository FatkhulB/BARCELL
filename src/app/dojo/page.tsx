"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Flame,
  Keyboard,
  Play,
  RotateCcw,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import { DOJO_ARENAS, type DojoPrompt } from "@/data/bootcamp-labs";
import { BariCompanionBanner, type BariMood } from "@/components/mascot/BariMascot";
import { CelebrationBurst } from "@/components/motion/MotionPrimitives";
import { playTactileSound } from "@/lib/audio";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

const VISUAL_KEYBOARD_ROWS = [
  ["F2", "F4", "Esc", "=", ";"],
  ["Ctrl", "Cmd", "Alt", "Shift", "Space"],
  ["D", "L", "R", "X", "Z"],
  ["←", "↑", "↓", "→"],
];

function normalizeKeyEvent(e: KeyboardEvent): string[] {
  const keys: string[] = [];
  if (e.ctrlKey) keys.push("Control");
  if (e.metaKey) keys.push("Meta");
  if (e.altKey) keys.push("Alt");
  if (e.shiftKey) keys.push("Shift");

  if (!["Control", "Meta", "Alt", "Shift"].includes(e.key)) {
    // Map physical e.code for keys whose e.key mutates under Option/Alt or Shift on macOS/Windows
    // (e.g. macOS Option+= emits '≠', Shift+; emits ':')
    let k: string;
    if (e.code === "Equal") k = "=";
    else if (e.code === "Semicolon") k = ";";
    else if (e.code === "Space") k = " ";
    else if (/^Key([A-Z])$/.test(e.code)) k = e.code.slice(3);
    else k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    keys.push(k);
  }
  return keys;
}

function mapCanonicalKeyToVisualLabel(key: string): string {
  if (key === "Control") return "Ctrl";
  if (key === "Meta") return "Cmd";
  if (key === "ArrowDown") return "↓";
  if (key === "ArrowRight") return "→";
  if (key === "ArrowUp") return "↑";
  if (key === "ArrowLeft") return "←";
  if (key === " ") return "Space";
  if (key === "Escape") return "Esc";
  return key;
}

function comboMatches(pressed: string[], expected: string[]): boolean {
  if (pressed.length !== expected.length) return false;
  const pSet = new Set(pressed.map((k) => k.toLowerCase()));
  return expected.every((k) => pSet.has(k.toLowerCase()));
}

export default function DojoPage() {
  const { preferences, updatePreferences, dojoRecords, recordDojoRun } = useBarcellStore();
  const [arenaSlug, setArenaSlug] = useState(DOJO_ARENAS[0].slug);
  const arena = DOJO_ARENAS.find((a) => a.slug === arenaSlug) ?? DOJO_ARENAS[0];

  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [promptIdx, setPromptIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [feedback, setFeedback] = useState<{ kind: "hit" | "miss"; text: string } | null>(null);
  const [lastPressedKeys, setLastPressedKeys] = useState<string[]>([]);

  const startRef = useRef<number>(0);
  const currentPrompt: DojoPrompt | undefined = arena.prompts[promptIdx];

  const finishRun = useCallback(
    (finalScore: number, finalMaxCombo: number, finalHits: number, finalMisses: number) => {
      const totalElapsed = Date.now() - startRef.current;
      setElapsedMs(totalElapsed);
      setRunning(false);
      setFinished(true);
      const totalTries = Math.max(1, finalHits + finalMisses);
      const acc = Math.round((finalHits / totalTries) * 100);
      recordDojoRun({
        arenaSlug: arena.slug,
        bestScore: finalScore,
        bestCombo: finalMaxCombo,
        bestTimeMs: totalElapsed,
        accuracyPct: acc,
      });
      playTactileSound("star_win", preferences.audioEnabled);
    },
    [arena.slug, preferences.audioEnabled, recordDojoRun]
  );

  const startArena = () => {
    setRunning(true);
    setFinished(false);
    setPromptIdx(0);
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setHits(0);
    setMisses(0);
    setElapsedMs(0);
    setFeedback(null);
    startRef.current = Date.now();
  };

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      setElapsedMs(elapsed);
      if (elapsed >= arena.timeLimitSec * 1000) {
        finishRun(score, maxCombo, hits, misses);
      }
    }, 100);
    return () => clearInterval(id);
  }, [arena.timeLimitSec, finishRun, hits, maxCombo, misses, running, score]);

  const evaluateComboInput = useCallback(
    (pressed: string[]) => {
      if (!running || !currentPrompt) return;
      setLastPressedKeys(pressed);

      const expected =
        preferences.osKeymap === "mac" ? currentPrompt.macCombo : currentPrompt.winCombo;
      const altExpected =
        preferences.osKeymap === "mac" ? currentPrompt.winCombo : currentPrompt.macCombo;

      // Accept active OS keymap (or Win/Mac fallback for Ergonomics)
      const matched = comboMatches(pressed, expected) || comboMatches(pressed, altExpected);
      if (matched) {
        const nextCombo = combo + 1;
        const nextMax = Math.max(maxCombo, nextCombo);
        const gained = 100 + nextCombo * 25;
        const nextScore = score + gained;
        const nextHits = hits + 1;
        setCombo(nextCombo);
        setMaxCombo(nextMax);
        setScore(nextScore);
        setHits(nextHits);
        setFeedback({ kind: "hit", text: `Tepat! +${gained} pts (Combo ×${nextCombo})` });
        playTactileSound("dojo_hit", preferences.audioEnabled);

        if (promptIdx + 1 >= arena.prompts.length) {
          finishRun(nextScore, nextMax, nextHits, misses);
        } else {
          setPromptIdx((i) => i + 1);
        }
      } else {
        setCombo(0);
        setMisses((m) => m + 1);
        setFeedback({
          kind: "miss",
          text: `Bukan itu — target: ${
            preferences.osKeymap === "mac" ? currentPrompt.displayMac : currentPrompt.displayWin
          }`,
        });
        playTactileSound("error", preferences.audioEnabled);
      }
    },
    [
      arena.prompts.length,
      combo,
      currentPrompt,
      finishRun,
      hits,
      maxCombo,
      misses,
      preferences.audioEnabled,
      preferences.osKeymap,
      promptIdx,
      running,
      score,
    ]
  );

  useEffect(() => {
    if (!running) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (["Control", "Meta", "Alt", "Shift"].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      const pressed = normalizeKeyEvent(e);
      evaluateComboInput(pressed);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [evaluateComboInput, running]);

  const savedRec = dojoRecords[arena.slug];
  const remainingSec = Math.max(0, arena.timeLimitSec - Math.floor(elapsedMs / 1000));

  const expectedKeyLabels = new Set(
    (
      (preferences.osKeymap === "mac" ? currentPrompt?.macCombo : currentPrompt?.winCombo) ?? []
    ).map(mapCanonicalKeyToVisualLabel)
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-[var(--color-accent)] uppercase">
            No-Mouse Keyboard Arcade · Muscle Memory
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[var(--color-foreground)] sm:text-3xl">
            <Keyboard className="h-7 w-7 text-[var(--color-accent)]" />
            <span>Shortcut Dojo</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted-foreground)]">
            Tekan kombinasi tombol sungguhan di keyboard Anda. Hanya shortcut aman-browser yang diuji dengan paritas Windows ↔ macOS.
          </p>
        </div>

        {/* OS Keymap Switcher */}
        <div className="inline-flex overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-card)]">
          <button
            type="button"
            onClick={() => updatePreferences({ osKeymap: "win" })}
            className={cn(
              "px-3 py-1.5 text-xs font-bold",
              preferences.osKeymap === "win"
                ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                : "text-[var(--color-muted-foreground)]"
            )}
          >
            Windows (Ctrl)
          </button>
          <button
            type="button"
            onClick={() => updatePreferences({ osKeymap: "mac" })}
            className={cn(
              "px-3 py-1.5 text-xs font-bold",
              preferences.osKeymap === "mac"
                ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                : "text-[var(--color-muted-foreground)]"
            )}
          >
            macOS (Cmd)
          </button>
        </div>
      </div>

      {/* Desktop Recommended Banner on Small Screens */}
      <div className="mt-4 rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 px-3.5 py-2 text-xs text-[var(--color-foreground)] md:hidden">
        <strong>Best Completed on Desktop Keyboard:</strong> Anda tetap dapat berlatih dengan tombol simulasi di bawah.
      </div>

      {/* Reactive Bari Dojo Coach */}
      <div className="relative mt-4">
        <CelebrationBurst active={finished && hits > 0 && misses === 0} />
        <BariCompanionBanner
          compact
          mood={
            (finished
              ? misses === 0
                ? "celebrating"
                : "cheering"
              : combo >= 3
                ? "streak_fire"
                : feedback?.kind === "miss"
                  ? "encouraging"
                  : feedback?.kind === "hit"
                    ? "cheering"
                    : running
                      ? "thinking"
                      : "waving") as BariMood
          }
          title="Bari · Sensei Dojo"
          message={
            finished
              ? `Sesi selesai! Skor ${score} pts · Max Combo ×${maxCombo}. Coba pecahkan rekor lagi!`
              : combo >= 3
                ? `COMBO ×${combo} MEMBARA! Pertahankan refleks tanpa mouse!`
                : feedback?.text ??
                  "Tekan Mulai Speedrun, lalu gunakan tombol fisik keyboard Anda — mouse dinonaktifkan dari grid!"
          }
        />
      </div>

      {/* Arena Selector Cards */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {DOJO_ARENAS.map((a) => {
          const rec = dojoRecords[a.slug];
          const active = a.slug === arena.slug;
          return (
            <button
              key={a.slug}
              type="button"
              onClick={() => {
                setArenaSlug(a.slug);
                setRunning(false);
                setFinished(false);
              }}
              className={cn(
                "rounded-xl border p-4 text-left transition-colors",
                active
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/8"
                  : "border-[var(--color-border)] bg-[var(--color-card)] hover:border-[var(--color-primary)]"
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[var(--color-foreground)]">{a.titleId}</span>
                <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-2 py-0.5 text-[11px] font-semibold">
                  {a.difficulty} · {a.prompts.length} soal
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">{a.subtitleId}</p>
              {rec && (
                <div className="tabular-cell mt-2 flex items-center gap-3 text-[11px] font-bold text-[var(--color-accent)]">
                  <span>Rekor: {rec.bestScore} pts</span>
                  <span>Combo ×{rec.bestCombo}</span>
                  <span>Akurasi {rec.accuracyPct}%</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Dojo Stage */}
      <section className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 shadow-sm">
        {/* Live HUD Strip */}
        <div className="grid grid-cols-2 gap-3 border-b border-[var(--color-border)] pb-4 sm:grid-cols-4">
          <div className="rounded-lg bg-[var(--color-background)] p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--color-muted-foreground)]">
              <Trophy className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>Skor</span>
            </div>
            <div className="tabular-cell mt-1 text-xl font-bold text-[var(--color-foreground)]">
              {score}
            </div>
          </div>

          <div className="rounded-lg bg-[var(--color-background)] p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--color-muted-foreground)]">
              <Flame className="h-3.5 w-3.5 text-[var(--color-accent)]" />
              <span>Combo</span>
            </div>
            <div className="tabular-cell mt-1 text-xl font-bold text-[var(--color-accent)]">
              ×{combo}
            </div>
          </div>

          <div className="rounded-lg bg-[var(--color-background)] p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--color-muted-foreground)]">
              <Timer className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>Sisa Waktu</span>
            </div>
            <div className="tabular-cell mt-1 text-xl font-bold text-[var(--color-foreground)]">
              {remainingSec}d
            </div>
          </div>

          <div className="rounded-lg bg-[var(--color-background)] p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--color-muted-foreground)]">
              <Zap className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>Progres</span>
            </div>
            <div className="tabular-cell mt-1 text-xl font-bold text-[var(--color-foreground)]">
              {running ? `${promptIdx + 1}/${arena.prompts.length}` : finished ? "Selesai" : "Siap"}
            </div>
          </div>
        </div>

        {/* Active Prompt or Start / Finish Screen */}
        {!running && !finished && (
          <div className="py-10 text-center">
            <h2 className="text-xl font-bold text-[var(--color-foreground)]">{arena.titleId}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--color-muted-foreground)]">
              Lepaskan mouse Anda begitu ronde dimulai! Tekan shortcut Excel yang diminta secepat dan seakurat mungkin untuk membangun combo multiplier.
            </p>
            <button
              type="button"
              onClick={startArena}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] px-6 py-3 text-sm font-bold text-[var(--color-on-accent)] shadow-sm hover:opacity-95"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Mulai Ronde No-Mouse</span>
            </button>
          </div>
        )}

        {running && currentPrompt && (
          <div className="py-6">
            <div className="text-center">
              <span className="rounded-full bg-[var(--color-primary)]/12 px-3 py-1 text-xs font-bold text-[var(--color-primary)] uppercase">
                {currentPrompt.category}
              </span>
              <h2 className="mt-3 text-xl font-bold text-[var(--color-foreground)] sm:text-2xl">
                {currentPrompt.instructionId}
              </h2>
              <p className="mt-1.5 text-xs text-[var(--color-muted-foreground)]">
                {currentPrompt.contextHint}
              </p>

              {/* Accessible Live Feedback */}
              <div
                aria-live="polite"
                className={cn(
                  "mt-4 inline-flex min-h-8 items-center rounded-full px-4 py-1 text-xs font-bold",
                  feedback?.kind === "hit"
                    ? "bg-[var(--color-success)]/15 text-[var(--color-success)]"
                    : feedback?.kind === "miss"
                      ? "bg-[var(--color-destructive)]/15 text-[var(--color-destructive)]"
                      : "bg-[var(--color-muted)] text-[var(--color-muted-foreground)]"
                )}
              >
                {feedback?.text ?? "Menunggu kombinasi keyboard Anda..."}
              </div>
            </div>

            {/* Interactive Visual Keyboard Guide */}
            <div className="mx-auto mt-6 max-w-lg rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-4">
              <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--color-muted-foreground)]">
                <span>Live Visual Keyboard</span>
                {feedback?.kind === "miss" && (
                  <span className="font-bold text-[var(--color-accent)]">
                    Tombol disorot oranye = target!
                  </span>
                )}
              </div>
              <div className="space-y-2">
                {VISUAL_KEYBOARD_ROWS.map((row, ri) => (
                  <div key={ri} className="flex justify-center gap-1.5">
                    {row.map((keyLabel) => {
                      const isTarget = feedback?.kind === "miss" && expectedKeyLabels.has(keyLabel);
                      const wasPressed = lastPressedKeys.some(
                        (k) =>
                          mapCanonicalKeyToVisualLabel(k).toLowerCase() === keyLabel.toLowerCase()
                      );
                      return (
                        <div
                          key={keyLabel}
                          className={cn(
                            "tabular-cell flex h-10 min-w-12 items-center justify-center rounded-lg border px-2.5 text-xs font-bold transition-colors",
                            isTarget
                              ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-on-accent)]"
                              : wasPressed
                                ? "border-[var(--color-primary)] bg-[var(--color-primary)]/20 text-[var(--color-primary)]"
                                : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)]"
                          )}
                        >
                          {keyLabel}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Touch / Fallback Trigger */}
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    evaluateComboInput(
                      preferences.osKeymap === "mac"
                        ? currentPrompt.macCombo
                        : currentPrompt.winCombo
                    )
                  }
                  className="tabular-cell rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-1.5 text-xs font-semibold text-[var(--color-muted-foreground)] hover:border-[var(--color-primary)] hover:text-[var(--color-foreground)]"
                >
                  Simulasi Klik ({preferences.osKeymap === "mac" ? currentPrompt.displayMac : currentPrompt.displayWin})
                </button>
              </div>
            </div>
          </div>
        )}

        {finished && (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[var(--color-success)]" />
            <h2 className="mt-3 text-2xl font-bold text-[var(--color-foreground)]">
              Ronde Dojo Selesai!
            </h2>
            <div className="tabular-cell mt-3 flex flex-wrap justify-center gap-3 text-sm font-bold">
              <span className="rounded-full bg-[var(--color-primary)]/12 px-3 py-1 text-[var(--color-primary)]">
                Skor: {score}
              </span>
              <span className="rounded-full bg-[var(--color-accent)]/15 px-3 py-1 text-[var(--color-accent)]">
                Max Combo: ×{maxCombo}
              </span>
              <span className="rounded-full bg-[var(--color-muted)] px-3 py-1 text-[var(--color-foreground)]">
                Waktu: {(elapsedMs / 1000).toFixed(1)}d
              </span>
              <span className="rounded-full bg-[var(--color-muted)] px-3 py-1 text-[var(--color-foreground)]">
                Akurasi: {Math.round((hits / Math.max(1, hits + misses)) * 100)}%
              </span>
            </div>
            {savedRec && (
              <p className="mt-2 text-xs text-[var(--color-muted-foreground)]">
                Personal Best arena ini tersimpan di Local Sandbox: {savedRec.bestScore} pts.
              </p>
            )}
            <button
              type="button"
              onClick={startArena}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Main Lagi &amp; Pecahkan Rekor</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
