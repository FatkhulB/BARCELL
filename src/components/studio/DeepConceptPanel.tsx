"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  CheckCircle2,
  GraduationCap,
  Lightbulb,
  Lock,
  Maximize2,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";
import { canonicalToLocalized, localizeEmbeddedFormulas } from "@/lib/engine/regional-lexer";
import { maskFormulaSpoilersForChallenge } from "@/lib/engine/tutorial-engine";
import type { ArgSeparator, DeepLessonSpec } from "@/lib/engine/types";
import { cn } from "@/lib/utils";

function isFormulaLikeExcelRef(refText: string): boolean {
  const trimmed = refText.trim();
  if (!trimmed) return false;
  // Function syntax like `FILTER(A2:C7, C2:C7="Lunas")`, `EOMONTH(A2, B2)`, `COUNTA(D2#)`, `PROPER(...)`
  if (/[A-Za-z][A-Za-z0-9_.]*\s*\(/.test(trimmed)) return true;
  // Explicit formula starting with '='
  if (trimmed.startsWith("=")) return true;
  return false;
}

function ConceptSections({
  lesson,
  sep,
  expanded = false,
  spoilerShield = false,
  onSwitchToTutorial,
}: {
  lesson: DeepLessonSpec;
  sep: ArgSeparator;
  expanded?: boolean;
  spoilerShield?: boolean;
  onSwitchToTutorial?: () => void;
}) {
  const localizedPattern = canonicalToLocalized(lesson.excelMapping.formulaPatternCanonical, sep);
  const safeProse = (text: string) =>
    spoilerShield ? maskFormulaSpoilersForChallenge(text) : text;

  return (
    <div className={cn("space-y-4", expanded && "grid gap-5 space-y-0 lg:grid-cols-2")}>
      {/* 1. Konsep Inti */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5">
        <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span>1. Konsep Inti</span>
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-[var(--color-foreground)] sm:text-sm">
          {safeProse(lesson.conceptOverviewId)}
        </p>
      </section>

      {/* 2. Persamaan Matematika & Contoh Angka */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5">
        <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
          <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
          <span>2. {lesson.mathSection.titleId}</span>
        </h3>

        <div className="mt-2.5 rounded-lg border border-[var(--color-primary)]/30 bg-[var(--color-card)] px-3 py-2.5">
          <span className="block text-[10px] font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
            Persamaan Matematis
          </span>
          <code className="tabular-cell mt-1 block text-xs font-bold text-[var(--color-foreground)] sm:text-sm">
            {lesson.mathSection.equationDisplay}
          </code>
        </div>

        <div className="mt-2.5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[10px] text-[var(--color-muted-foreground)] uppercase">
                <th className="py-1.5 pr-2 font-semibold">Simbol</th>
                <th className="py-1.5 pr-2 font-semibold">Arti Konsep</th>
                <th className="py-1.5 font-semibold">Sel Excel</th>
              </tr>
            </thead>
            <tbody>
              {lesson.mathSection.variables.map((v) => (
                <tr key={v.symbol} className="border-b border-[var(--color-border)]/50 last:border-0">
                  <td className="tabular-cell py-1.5 pr-2 font-bold text-[var(--color-primary)]">
                    {v.symbol}
                  </td>
                  <td className="py-1.5 pr-2 text-[var(--color-muted-foreground)]">
                    {safeProse(v.meaningId)}
                  </td>
                  <td className="tabular-cell py-1.5 font-semibold text-[var(--color-foreground)]">
                    {spoilerShield && isFormulaLikeExcelRef(v.excelRef) ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--color-accent)]/12 px-1.5 py-0.5 font-sans text-[10px] font-bold text-[var(--color-accent)]">
                        <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        <span>Dikunci (Challenge)</span>
                      </span>
                    ) : (
                      localizeEmbeddedFormulas(v.excelRef, sep)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-2.5 rounded-lg bg-[var(--color-muted)]/60 p-2.5 text-xs leading-relaxed text-[var(--color-foreground)]">
          <strong className="font-bold text-[var(--color-primary)]">Contoh Hitungan: </strong>
          {safeProse(lesson.mathSection.workedExampleId)}
        </div>
      </section>

      {/* 3. Bedah Sintaks & Evaluasi Excel */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5">
        <h3 className="flex items-center justify-between gap-2 text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
          <span>3. Bedah Rumus Excel (Locale {sep === ";" ? "Indonesia ;" : "Global ,"})</span>
          {spoilerShield && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent)]/15 px-2 py-0.5 text-[10px] font-bold tracking-normal text-[var(--color-accent)] normal-case">
              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Terkunci</span>
            </span>
          )}
        </h3>

        {spoilerShield ? (
          <div className="mt-2.5 rounded-xl border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 p-3 text-xs">
            <div className="flex items-start gap-2">
              <ShieldAlert
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-accent)]"
                aria-hidden="true"
              />
              <div className="space-y-2">
                <p className="font-bold text-[var(--color-foreground)]">
                  Perisai Anti-Spoiler Mode Challenge Aktif
                </p>
                <p className="leading-relaxed text-[var(--color-muted-foreground)]">
                  Sintaks rumus Excel persis, bedah argumen, dan urutan evaluasi dikunci selama Mode
                  Challenge agar kamu bisa menguji pemahamanmu secara mandiri. Bagian ini otomatis
                  terbuka begitu kamu lulus misi ini.
                </p>
                {onSwitchToTutorial && (
                  <button
                    type="button"
                    onClick={onSwitchToTutorial}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3 py-1.5 text-xs font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-95"
                  >
                    <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pindah ke Mode Tutorial (Buka Sintaks &amp; Shadow Font)</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="mt-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2">
              <code className="tabular-cell text-xs font-bold text-[var(--color-primary)] sm:text-sm">
                {localizedPattern}
              </code>
            </div>

            <div className="mt-2.5 space-y-1.5">
              {lesson.excelMapping.argumentBreakdown.map((item) => (
                <div
                  key={item.arg}
                  className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <code className="tabular-cell font-bold text-[var(--color-primary)]">
                      {canonicalToLocalized(item.arg, sep)}
                    </code>
                    <span className="tabular-cell text-[10px] font-semibold text-[var(--color-muted-foreground)]">
                      Mis: {canonicalToLocalized(item.example, sep)}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed text-[var(--color-foreground)]">
                    {item.roleId}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3">
              <span className="text-[11px] font-bold text-[var(--color-muted-foreground)] uppercase">
                Urutan Kerja Excel
              </span>
              <ol className="mt-1.5 space-y-1 text-xs text-[var(--color-foreground)]">
                {lesson.excelMapping.stepByStepExecutionId.map((stepText, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="tabular-cell mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)]/15 text-[10px] font-bold text-[var(--color-primary)]">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{stepText}</span>
                  </li>
                ))}
              </ol>
            </div>
          </>
        )}
      </section>

      {/* 4. Kenapa Pakai Ini? (Pro vs Rapuh) */}
      <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3.5">
        <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-accent)] uppercase">
          <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
          <span>4. Kenapa Pakai Ini, Bukan Cara Lain?</span>
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-[var(--color-foreground)]">
          {safeProse(lesson.whyUseThis.reasonId)}
        </p>

        {spoilerShield ? (
          <div className="mt-2.5 rounded-lg border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 p-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[var(--color-accent)]">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Contoh Rumus Pro Dikunci (Mode Challenge)</span>
            </div>
            <p className="mt-1 leading-relaxed text-[var(--color-muted-foreground)]">
              Perbandingan sintaks cara rapuh vs cara Pro otomatis terbuka setelah misi lulus, atau
              aktifkan Mode Tutorial untuk melihat pola rumus lengkapnya.
            </p>
            {onSwitchToTutorial && (
              <button
                type="button"
                onClick={onSwitchToTutorial}
                className="mt-2 inline-flex items-center gap-1 rounded-md border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-2.5 py-1 text-[11px] font-bold text-[var(--color-primary)] hover:bg-[var(--color-primary)]/15"
              >
                <GraduationCap className="h-3 w-3" aria-hidden="true" />
                <span>Pindah ke Mode Tutorial</span>
              </button>
            )}
          </div>
        ) : (
          <div className="mt-2.5 grid gap-2">
            <div className="rounded-lg border border-[var(--color-destructive)]/35 bg-[var(--color-destructive)]/8 p-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[var(--color-destructive)]">
                <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{lesson.whyUseThis.comparison.badWayLabel}</span>
              </div>
              <code className="tabular-cell mt-1 block text-[11px] text-[var(--color-foreground)]">
                {canonicalToLocalized(lesson.whyUseThis.comparison.badWayExample, sep)}
              </code>
            </div>

            <div className="rounded-lg border border-[var(--color-success)]/40 bg-[var(--color-success)]/8 p-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[var(--color-success)]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{lesson.whyUseThis.comparison.goodWayLabel}</span>
              </div>
              <code className="tabular-cell mt-1 block text-[11px] font-semibold text-[var(--color-foreground)]">
                {canonicalToLocalized(lesson.whyUseThis.comparison.goodWayExample, sep)}
              </code>
            </div>
          </div>
        )}

        <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--color-foreground)]">
          <strong className="text-[var(--color-primary)]">Kesimpulan: </strong>
          {safeProse(lesson.whyUseThis.comparison.verdictId)}
        </p>

        <div className="mt-2.5">
          <span className="text-[10px] font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
            Dipakai di Dunia Kerja Untuk:
          </span>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[var(--color-muted-foreground)]">
            {lesson.whyUseThis.realWorldUseCasesId.map((uc) => (
              <li key={uc}>{safeProse(uc)}</li>
            ))}
          </ul>
        </div>

        <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-2.5 text-xs text-[var(--color-foreground)]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]" aria-hidden="true" />
          <span>
            <strong>Jebakan Pemula: </strong>
            {safeProse(lesson.whyUseThis.commonPitfallId)}
          </span>
        </div>
      </section>
    </div>
  );
}

export function DeepConceptPanel({
  missionTitle,
  lesson,
  sep,
  spoilerShield = false,
  onSwitchToTutorial,
  onStartPractice,
}: {
  missionTitle: string;
  lesson: DeepLessonSpec;
  sep: ArgSeparator;
  spoilerShield?: boolean;
  onSwitchToTutorial?: () => void;
  onStartPractice?: () => void;
}) {
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[var(--color-muted-foreground)] uppercase">
          {spoilerShield
            ? "Konsep & Matematika (Sintaks Terkunci)"
            : "Matematika · Sintaks · Rasional"}
        </span>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2 py-1 text-[11px] font-semibold text-[var(--color-primary)] hover:border-[var(--color-primary)]"
        >
          <Maximize2 className="h-3 w-3" aria-hidden="true" />
          <span>Layar Penuh</span>
        </button>
      </div>

      {spoilerShield && (
        <div
          role="note"
          className="flex items-start gap-2 rounded-xl border border-[var(--color-accent)]/35 bg-[var(--color-accent)]/10 px-3 py-2 text-xs"
        >
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
          <div className="min-w-0 flex-1 text-[var(--color-foreground)]">
            <span className="font-bold">Mode Challenge Aktif:</span> Konsep Inti &amp; Persamaan
            Matematika tetap terbuka; sintaks rumus Excel (Bagian 3 &amp; Cara Pro) dikunci hingga
            misi lulus.
          </div>
        </div>
      )}

      <ConceptSections
        lesson={lesson}
        sep={sep}
        spoilerShield={spoilerShield}
        onSwitchToTutorial={onSwitchToTutorial}
      />

      {onStartPractice && (
        <button
          type="button"
          onClick={onStartPractice}
          className="w-full rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-xs font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-95"
        >
          Paham! Pindah ke Tab Latihan &amp; Kerjakan di Grid
        </button>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Bedah Materi: ${missionTitle}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
              <div>
                <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
                  Bedah Materi &amp; Persamaan Matematis
                </p>
                <h2 className="mt-1 text-xl font-bold text-[var(--color-foreground)]">
                  {missionTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup materi layar penuh"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-foreground)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5">
              <ConceptSections
                lesson={lesson}
                sep={sep}
                expanded
                spoilerShield={spoilerShield}
                onSwitchToTutorial={onSwitchToTutorial}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
