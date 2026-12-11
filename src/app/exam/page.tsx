"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Flag,
  Lock,
  Play,
  RefreshCw,
  ShieldCheck,
  Star,
} from "lucide-react";
import { getMissionBySlug } from "@/data/curriculum";
import { cloneWorkbook, gradeMissionSubmission } from "@/lib/engine/grader";
import { mutateExamWorkbook } from "@/lib/engine/seeded-mutation";
import { evaluateWorkbook } from "@/lib/engine/workbook-engine";
import type { GradeResult, MissionDefinition, WorkbookSnapshot } from "@/lib/engine/types";
import { SpreadsheetStudio } from "@/components/studio/SpreadsheetStudio";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

const EXAM_BASE_SLUGS = ["t1-komisi-absolut-f4", "t2-sumifs-cabang", "t5-simulasi-kpr-pmt"];

function buildSeededExamMissions(seed: string): MissionDefinition[] {
  const tasks: MissionDefinition[] = [];
  EXAM_BASE_SLUGS.forEach((slug, idx) => {
    const base = getMissionBySlug(slug);
    if (!base) return;

    const mutated = mutateExamWorkbook(
      base.initialWorkbook,
      `${seed}-task-${idx}`,
      new Set(base.gradingRules.targetCells)
    );

    // Recompute expectedValues dynamically from mutated inputs using reference formulas!
    const refWb = cloneWorkbook(mutated.workbook);
    const sheetName = base.gradingRules.sheet ?? refWb.activeSheet;
    const sheet = refWb.sheets.find((s) => s.name === sheetName);
    if (sheet) {
      for (const [addr, formula] of Object.entries(
        base.gradingRules.expectedFormulasCanonical
      )) {
        sheet.cells[addr] = { ...(sheet.cells[addr] ?? {}), raw: formula };
      }
    }
    const evalRef = evaluateWorkbook(refWb, ",");
    const newExpected: Record<string, string | number | boolean | null> = {};
    for (const tc of base.gradingRules.targetCells) {
      newExpected[tc] = evalRef.sheets[sheetName]?.cells[tc]?.value ?? null;
    }

    tasks.push({
      ...base,
      id: `exam-${base.id}-${seed}`,
      initialWorkbook: mutated.workbook,
      gradingRules: {
        ...base.gradingRules,
        expectedValues: newExpected,
        hiddenTestSeeds: [],
        astChecks: {
          ...base.gradingRules.astChecks,
          forbiddenNumericLiterals: [],
        },
      },
    });
  });
  return tasks;
}

export default function PersonalMockExamPage() {
  const { skillRadar, recordMockExamResult } = useBarcellStore();
  const [seed, setSeed] = useState("BARCELL-2026-A1");
  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [taskIdx, setTaskIdx] = useState(0);
  const [results, setResults] = useState<Record<number, GradeResult>>({});
  const [examDrafts, setExamDrafts] = useState<Record<number, WorkbookSnapshot>>({});
  const [remainingSec, setRemainingSec] = useState(20 * 60);
  const recordedExamRef = useRef<string | null>(null);

  const examTasks = useMemo(() => buildSeededExamMissions(seed), [seed]);
  const allGraded =
    submitted || (Object.keys(results).length === examTasks.length && examTasks.length > 0);

  const finalizeExam = useCallback(() => {
    setResults((prev) => {
      const next: Record<number, GradeResult> = { ...prev };
      examTasks.forEach((task, i) => {
        if (!next[i]) {
          const draft = examDrafts[i] ?? task.initialWorkbook;
          next[i] = gradeMissionSubmission(task, draft, { hintsStageUsed: 0 });
        }
      });
      return next;
    });
    setSubmitted(true);
  }, [examDrafts, examTasks]);

  useEffect(() => {
    if (!started || allGraded) return;
    const id = setInterval(() => {
      setRemainingSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [allGraded, started]);

  // Auto-submit exam cleanly when countdown reaches 00:00
  useEffect(() => {
    if (started && !allGraded && remainingSec === 0) {
      finalizeExam();
    }
  }, [allGraded, finalizeExam, remainingSec, started]);

  const regenerateSeed = () => {
    const token = Math.random().toString(36).slice(2, 7).toUpperCase();
    recordedExamRef.current = null;
    setSeed(`BARCELL-${token}`);
    setResults({});
    setExamDrafts({});
    setSubmitted(false);
    setTaskIdx(0);
    setRemainingSec(20 * 60);
    setStarted(false);
  };

  const totalStars = Object.values(results).reduce((acc, r) => acc + r.stars, 0);
  const maxStars = examTasks.length * 3;
  const scorePct = Math.round((totalStars / Math.max(1, maxStars)) * 100);

  useEffect(() => {
    if (!started || !allGraded || examTasks.length === 0) return;
    if (recordedExamRef.current === seed) return;
    recordedExamRef.current = seed;
    const starsBreakdown: Record<string, number> = {};
    examTasks.forEach((t, i) => {
      starsBreakdown[t.slug] = results[i]?.stars ?? 0;
    });
    recordMockExamResult({
      localExamId: `exam-${seed}-${Date.now()}`,
      seed,
      scorePct,
      starsBreakdown,
      radarSnapshot: skillRadar,
      completedAt: new Date().toISOString(),
    });
  }, [allGraded, examTasks, recordMockExamResult, results, scorePct, seed, skillRadar, started]);
  const mm = String(Math.floor(remainingSec / 60)).padStart(2, "0");
  const ss = String(remainingSec % 60).padStart(2, "0");

  if (!started) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 sm:p-8 shadow-sm">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)]/12 px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
            <ShieldCheck className="h-4 w-4" />
            <span>Personal Bootcamp Readiness Check · Seeded Anti-Memorization</span>
          </div>

          <h1 className="mt-4 text-2xl font-bold text-[var(--color-foreground)] sm:text-3xl">
            Personal Readiness Mock Exam
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
            Uji kesiapan teknis Excel Anda secara objektif! Setiap sesi memutasi seluruh angka dataset secara deterministik menggunakan seed unik (<code className="tabular-cell font-bold text-[var(--color-foreground)]">{seed}</code>), menonaktifkan <strong>Barcell Sensei</strong>, dan menilai 3 tugas praktik lintas Tier 1, Tier 2, dan Tier 5 dengan Layer-1 AST Grader.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-xs">
              <div className="font-bold text-[var(--color-foreground)]">3 Tugas Praktik</div>
              <div className="mt-1 text-[var(--color-muted-foreground)]">F4 Lock, SUMIFS, &amp; PMT KPR</div>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-xs">
              <div className="flex items-center gap-1 font-bold text-[var(--color-foreground)]">
                <Lock className="h-3.5 w-3.5 text-[var(--color-accent)]" />
                Sensei Terkunci
              </div>
              <div className="mt-1 text-[var(--color-muted-foreground)]">Murni kemampuan mandiri</div>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-xs">
              <div className="font-bold text-[var(--color-foreground)]">Target Lulus ≥ 70%</div>
              <div className="mt-1 text-[var(--color-muted-foreground)]">Waktu 20 menit</div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-[var(--color-on-primary)]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Mulai Mock Exam Sekarang</span>
            </button>
            <button
              type="button"
              onClick={regenerateSeed}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-3 text-xs font-bold text-[var(--color-foreground)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Acak Seed Dataset Baru</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (allGraded) {
    const passed = scorePct >= 70;
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-8 text-center shadow-sm">
          <CheckCircle2
            className={cn(
              "mx-auto h-12 w-12",
              passed ? "text-[var(--color-success)]" : "text-[var(--color-warning)]"
            )}
          />
          <div className="tabular-cell mt-3 text-xs font-bold text-[var(--color-muted-foreground)]">
            SEED: {seed}
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[var(--color-foreground)]">
            {passed
              ? "Lulus Personal Readiness Exam!"
              : "Hampir Siap — Ulangi Area yang Lemah"}
          </h1>
          <div className="tabular-cell mt-3 text-4xl font-bold text-[var(--color-primary)]">
            {scorePct}% ({totalStars}/{maxStars} ★)
          </div>

          <div className="mt-6 space-y-2 text-left">
            {examTasks.map((t, i) => {
              const r = results[i];
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-3 text-xs"
                >
                  <span className="font-bold text-[var(--color-foreground)]">
                    Tugas {i + 1}: {t.titleId}
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={cn(
                          "h-4 w-4",
                          s <= (r?.stars ?? 0)
                            ? "fill-[var(--color-accent)] text-[var(--color-accent)]"
                            : "text-[var(--color-muted-foreground)]/30"
                        )}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={regenerateSeed}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-[var(--color-on-primary)]"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Coba Seed Baru</span>
            </button>
            <Link
              href="/dashboard"
              className="rounded-lg border border-[var(--color-border)] px-4 py-2.5 text-sm font-semibold"
            >
              Kembali ke Hub
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden">
      {/* Compact Exam Top Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-card)] px-4 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent)]/15 px-2.5 py-0.5 font-bold text-[var(--color-accent)]">
            <Lock className="h-3 w-3" />
            MOCK EXAM · SEED {seed}
          </span>
          <div className="flex gap-1">
            {examTasks.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setTaskIdx(i)}
                className={cn(
                  "tabular-cell rounded-md border px-2.5 py-1 font-bold",
                  i === taskIdx
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : results[i]
                      ? "border-[var(--color-success)] bg-[var(--color-success)]/12 text-[var(--color-success)]"
                      : "border-[var(--color-border)] bg-[var(--color-background)]"
                )}
              >
                Tugas {i + 1} {results[i] ? `(${results[i].stars}★)` : ""}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="tabular-cell inline-flex items-center gap-1.5 font-bold text-[var(--color-foreground)]">
            <Clock className="h-3.5 w-3.5 text-[var(--color-accent)]" />
            <span>
              {mm}:{ss}
            </span>
          </div>
          <button
            type="button"
            onClick={finalizeExam}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-2.5 py-1 font-bold text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)]"
          >
            <Flag className="h-3 w-3" />
            <span>Kumpulkan Ujian</span>
          </button>
        </div>
      </div>

      {examTasks[taskIdx] && (
        <SpreadsheetStudio
          key={examTasks[taskIdx].id}
          mission={examTasks[taskIdx]}
          initialSnapshot={examDrafts[taskIdx]}
          viewportHeightClass="min-h-0 flex-1"
          onWorkbookChange={(wb) =>
            setExamDrafts((prev) => ({ ...prev, [taskIdx]: wb }))
          }
          isMockExam
          onExamGraded={(res) => {
            setResults((prev) => ({ ...prev, [taskIdx]: res }));
            if (taskIdx + 1 < examTasks.length) {
              setTaskIdx((i) => i + 1);
            }
          }}
        />
      )}
    </div>
  );
}
