"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Microscope, X } from "lucide-react";
import type { XRayStepNode } from "@/lib/engine/types";
import { cn } from "@/lib/utils";

interface FormulaXRayDrawerProps {
  open: boolean;
  cellAddr: string;
  localizedFormula: string;
  steps: XRayStepNode[];
  onClose: () => void;
}

export function FormulaXRayDrawer({
  open,
  cellAddr,
  localizedFormula,
  steps,
  onClose,
}: FormulaXRayDrawerProps) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setStepIdx(0);
  }, [cellAddr, localizedFormula]);

  if (!open) return null;

  const activeStep = steps[Math.min(stepIdx, Math.max(0, steps.length - 1))];

  return (
    <section
      aria-label="Formula X-Ray AST Step-by-Step Evaluator"
      className="min-w-0 overflow-hidden border-t-2 border-[var(--color-primary)] bg-[var(--color-card)] px-3 py-2.5 shadow-inner"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Microscope className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          <h3 className="text-xs font-bold tracking-wide text-[var(--color-foreground)] uppercase">
            Formula X-Ray — Sel <span className="tabular-cell text-[var(--color-primary)]">{cellAddr}</span>
          </h3>
          {steps.length > 0 && (
            <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-muted-foreground)]">
              Langkah {stepIdx + 1} / {steps.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {steps.length > 1 && (
            <>
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--color-border)] px-2 text-xs font-medium disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={stepIdx >= steps.length - 1}
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                className="inline-flex h-7 items-center gap-1 rounded-md bg-[var(--color-primary)] px-2 text-xs font-semibold text-[var(--color-on-primary)] disabled:opacity-40"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Formula X-Ray"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {steps.length === 0 ? (
        <p className="mt-2 text-xs text-[var(--color-muted-foreground)]">
          Pilih sel yang berisi rumus diawali <code className="tabular-cell font-semibold">=</code> untuk membedah evaluasi AST langkah demi langkah.
        </p>
      ) : (
        <div className="mt-2.5 grid min-w-0 gap-2.5 md:grid-cols-12">
          {/* Active Sub-Expression & Result */}
          <div className="min-w-0 overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] p-2.5 md:col-span-7">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-[var(--color-muted-foreground)]">Sub-ekspresi:</span>
              <code className="tabular-cell max-w-full break-all rounded bg-[var(--color-primary)]/15 px-1.5 py-0.5 font-semibold text-[var(--color-primary)]">
                {activeStep.expression}
              </code>
              <span className="text-[var(--color-muted-foreground)]">→</span>
              {activeStep.evaluatedValue.kind === "scalar" && (
                <code className="tabular-cell rounded bg-[var(--color-success)]/15 px-1.5 py-0.5 font-bold text-[var(--color-success)]">
                  {String(activeStep.evaluatedValue.value ?? "(kosong)")}
                </code>
              )}
              {activeStep.evaluatedValue.kind === "error" && (
                <code className="tabular-cell rounded bg-[var(--color-destructive)]/15 px-1.5 py-0.5 font-bold text-[var(--color-destructive)]">
                  {activeStep.evaluatedValue.code}
                </code>
              )}
              {activeStep.evaluatedValue.kind === "array" && (
                <span className="tabular-cell rounded bg-[var(--color-muted)] px-1.5 py-0.5 font-semibold">
                  Array {activeStep.evaluatedValue.rows}×{activeStep.evaluatedValue.cols}
                </span>
              )}
            </div>

            <p className="mt-1.5 text-xs text-[var(--color-foreground)]">
              {activeStep.explanationId}
            </p>

            {/* 5x5 Array Preview if array node */}
            {activeStep.evaluatedValue.kind === "array" && (
              <div className="mt-2 overflow-x-auto">
                <table className="tabular-cell border-collapse text-[11px]">
                  <tbody>
                    {activeStep.evaluatedValue.preview5x5.map((row, ri) => (
                      <tr key={ri}>
                        {row.map((cell, ci) => (
                          <td
                            key={ci}
                            className="border border-[var(--color-gridline)] bg-[var(--color-sheet-surface)] px-2 py-0.5"
                          >
                            {String(cell ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Stepper Timeline Pills */}
          <div className="flex max-h-28 min-w-0 flex-col gap-1 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] p-2 md:col-span-5">
            {steps.map((st, idx) => (
              <button
                key={st.nodeId}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded px-2 py-1 text-left text-[11px] transition-colors",
                  idx === stepIdx
                    ? "bg-[var(--color-primary)] font-semibold text-[var(--color-on-primary)]"
                    : "hover:bg-[var(--color-muted)] text-[var(--color-foreground)]"
                )}
              >
                <span className="tabular-cell truncate">
                  {idx + 1}. {st.expression}
                </span>
                <span className="tabular-cell shrink-0 opacity-85">
                  {st.evaluatedValue.kind === "scalar"
                    ? String(st.evaluatedValue.value ?? "∅")
                    : st.evaluatedValue.kind === "error"
                      ? st.evaluatedValue.code
                      : `${st.evaluatedValue.rows}×${st.evaluatedValue.cols}`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
