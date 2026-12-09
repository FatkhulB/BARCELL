"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { colIndexToLabel, formatCellAddress } from "@/lib/engine/cell-coords";
import { canonicalToLocalized, formatSyntaxSignature, localizeToCanonical } from "@/lib/engine/regional-lexer";
import { evaluateWorkbook } from "@/lib/engine/workbook-engine";
import { cloneWorkbook } from "@/lib/engine/grader";
import type { PlaybookFunction } from "@/data/playbook";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export function PlaybookLiveSandbox({ fn }: { fn: PlaybookFunction }) {
  const { preferences, updatePreferences } = useBarcellStore();
  const sep = preferences.argSeparator;

  const [formulaText, setFormulaText] = useState(() =>
    canonicalToLocalized(fn.exampleFormulaCanonical, sep)
  );

  // Sync display whenever regional separator flips
  const [lastSep, setLastSep] = useState(sep);
  if (lastSep !== sep) {
    setLastSep(sep);
    const asCanonical = localizeToCanonical(formulaText, lastSep);
    setFormulaText(canonicalToLocalized(asCanonical, sep));
  }

  const workbook = useMemo(() => {
    const copy = cloneWorkbook(fn.sampleWorkbook);
    const s = copy.sheets[0];
    if (s) {
      s.cells[fn.exampleTargetCell] = {
        ...(s.cells[fn.exampleTargetCell] ?? {}),
        raw: localizeToCanonical(formulaText.trim(), sep),
      };
    }
    return copy;
  }, [fn, formulaText, sep]);

  const evaluated = useMemo(() => evaluateWorkbook(workbook, sep), [workbook, sep]);
  const sheet = evaluated.sheets[fn.sampleWorkbook.activeSheet];

  return (
    <div className="space-y-4">
      {/* Syntax Card with Live Regional Toggle */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
            Sintaks Resmi ({sep === ";" ? "Locale ID ';'" : "Locale EN ','"})
          </span>
          <div className="inline-flex overflow-hidden rounded-md border border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => updatePreferences({ argSeparator: ";" })}
              className={cn(
                "tabular-cell px-2.5 py-1 text-xs font-bold",
                sep === ";"
                  ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "text-[var(--color-muted-foreground)]"
              )}
            >
              ID (;)
            </button>
            <button
              type="button"
              onClick={() => updatePreferences({ argSeparator: "," })}
              className={cn(
                "tabular-cell px-2.5 py-1 text-xs font-bold",
                sep === ","
                  ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "text-[var(--color-muted-foreground)]"
              )}
            >
              EN (,)
            </button>
          </div>
        </div>
        <code className="tabular-cell mt-2 block rounded-lg bg-[var(--color-background)] p-3 text-sm font-bold text-[var(--color-primary)]">
          ={formatSyntaxSignature(fn.syntaxCanonical, sep)}
        </code>
      </div>

      {/* Live Editable Grid Sandbox */}
      <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-3 py-2">
          <div className="flex flex-1 items-center gap-2">
            <span className="tabular-cell rounded border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2 py-1 text-xs font-bold text-[var(--color-primary)]">
              {fn.exampleTargetCell}
            </span>
            <input
              type="text"
              aria-label={`Edit rumus live untuk ${fn.name}`}
              value={formulaText}
              onChange={(e) => setFormulaText(e.target.value)}
              className="tabular-cell h-8 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2.5 text-xs font-semibold text-[var(--color-foreground)]"
            />
          </div>
          <button
            type="button"
            onClick={() => setFormulaText(canonicalToLocalized(fn.exampleFormulaCanonical, sep))}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <div className="overflow-x-auto bg-[var(--color-sheet-surface)] p-3">
          <table className="tabular-cell w-full border-collapse text-xs">
            <thead>
              <tr>
                <th className="w-8 border border-[var(--color-gridline)] bg-[var(--color-header-surface)] py-1 text-center text-[11px] text-[var(--color-muted-foreground)]">
                  #
                </th>
                {Array.from({ length: sheet.cols }, (_, c) => (
                  <th
                    key={c}
                    className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-2 py-1 text-center text-[11px] text-[var(--color-muted-foreground)]"
                  >
                    {colIndexToLabel(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: sheet.rows }, (_, r) => (
                <tr key={r}>
                  <th className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] py-1.5 text-center text-[11px] text-[var(--color-muted-foreground)]">
                    {r + 1}
                  </th>
                  {Array.from({ length: sheet.cols }, (_, c) => {
                    const addr = formatCellAddress(c, r);
                    const cell = sheet.cells[addr];
                    const isTarget = addr === fn.exampleTargetCell;
                    return (
                      <td
                        key={addr}
                        className={cn(
                          "border border-[var(--color-gridline)] px-2 py-1.5",
                          cell?.header && "bg-[var(--color-header-surface)] font-semibold",
                          isTarget &&
                            "bg-[var(--color-selection-fill)] font-bold ring-2 ring-inset ring-[var(--color-selection-ring)]",
                          cell?.spilledFrom && "bg-[var(--color-ref-3)]/10",
                          cell?.isError && "text-[var(--color-destructive)] font-bold"
                        )}
                      >
                        {cell?.displayValue ?? ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
