"use client";

import React from "react";
import { CornerDownLeft, Delete, Keyboard, Lock } from "lucide-react";
import type { ArgSeparator } from "@/lib/engine/types";

interface MobileSmartFormulaDeckProps {
  argSeparator: ArgSeparator;
  suggestedFunctions: string[];
  osKeyboardOpen: boolean;
  onInsertToken: (token: string) => void;
  onBackspace: () => void;
  onCycleF4: () => void;
  onCommit: () => void;
  onToggleOsKeyboard: () => void;
}

/**
 * Tactile Mobile Smart Formula Deck (<768px, PRD.md §8.7).
 * All interactive keys >= 44x44px (min-h-11) with 8px gap and safe-area-inset-bottom.
 */
export function MobileSmartFormulaDeck({
  argSeparator,
  suggestedFunctions,
  osKeyboardOpen,
  onInsertToken,
  onBackspace,
  onCycleF4,
  onCommit,
  onToggleOsKeyboard,
}: MobileSmartFormulaDeckProps) {
  const chips = [
    "=",
    ...suggestedFunctions.map((f) => `${f}(`),
    "SUM(",
    "IF(",
    "XLOOKUP(",
    "TRIM(",
  ].filter((v, idx, arr) => arr.indexOf(v) === idx);

  const numKeys = [
    ["7", "8", "9", "+", "*"],
    ["4", "5", "6", "-", "/"],
    ["1", "2", "3", "=", "BACKSPACE"],
  ];

  return (
    <div
      aria-label="Mobile Smart Formula Deck"
      className="border-t border-[var(--color-border)] bg-[var(--color-card)] px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden"
    >
      {/* Row 0: Contextual Function Token Chips */}
      <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
        {chips.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => onInsertToken(chip)}
            className="tabular-cell min-h-11 shrink-0 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-3 text-xs font-bold text-[var(--color-primary)] active:bg-[var(--color-primary)] active:text-[var(--color-on-primary)]"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Row 1: $ F4 Cycler + Active Regional Separator + Syntax Keys */}
      <div className="mb-2 grid grid-cols-5 gap-2">
        <button
          type="button"
          onClick={onCycleF4}
          aria-label="Kunci absolut F4"
          className="tabular-cell flex min-h-11 items-center justify-center gap-1 rounded-lg bg-[var(--color-accent)] text-sm font-bold text-[var(--color-on-accent)]"
        >
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>$</span>
        </button>
        <button
          type="button"
          onClick={() => onInsertToken(argSeparator)}
          aria-label={`Pemisah argumen regional ${argSeparator}`}
          className="tabular-cell min-h-11 rounded-lg border border-[var(--color-input-border)] bg-[var(--color-muted)] text-base font-bold text-[var(--color-foreground)]"
        >
          {argSeparator}
        </button>
        {["(", ")", ":"].map((sym) => (
          <button
            key={sym}
            type="button"
            onClick={() => onInsertToken(sym)}
            className="tabular-cell min-h-11 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] text-base font-bold text-[var(--color-foreground)]"
          >
            {sym}
          </button>
        ))}
      </div>

      {/* Rows 2-4: Numeric & Operator Keypad */}
      <div className="grid grid-cols-5 gap-2">
        {numKeys.flat().map((k) =>
          k === "BACKSPACE" ? (
            <button
              key={k}
              type="button"
              onClick={onBackspace}
              aria-label="Hapus karakter"
              className="flex min-h-11 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-destructive)]"
            >
              <Delete className="h-4 w-4" />
            </button>
          ) : (
            <button
              key={k}
              type="button"
              onClick={() => onInsertToken(k)}
              className="tabular-cell min-h-11 rounded-lg border border-[var(--color-border)] bg-[var(--color-sheet-surface)] text-base font-semibold text-[var(--color-foreground)] active:bg-[var(--color-muted)]"
            >
              {k}
            </button>
          )
        )}

        {/* Bottom Row: 0, decimal, ABC OS toggle, Enter Commit */}
        <button
          type="button"
          onClick={() => onInsertToken("0")}
          className="tabular-cell min-h-11 rounded-lg border border-[var(--color-border)] bg-[var(--color-sheet-surface)] text-base font-semibold text-[var(--color-foreground)]"
        >
          0
        </button>
        <button
          type="button"
          onClick={() => onInsertToken(argSeparator === ";" ? "," : ".")}
          className="tabular-cell min-h-11 rounded-lg border border-[var(--color-border)] bg-[var(--color-sheet-surface)] text-base font-semibold text-[var(--color-foreground)]"
        >
          {argSeparator === ";" ? "," : "."}
        </button>
        <button
          type="button"
          onClick={onToggleOsKeyboard}
          className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-muted)] text-xs font-bold text-[var(--color-foreground)]"
        >
          <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{osKeyboardOpen ? "Deck" : "ABC"}</span>
        </button>
        <button
          type="button"
          onClick={onCommit}
          className="col-span-2 flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[var(--color-primary)] text-sm font-bold text-[var(--color-on-primary)]"
        >
          <CornerDownLeft className="h-4 w-4" aria-hidden="true" />
          <span>Enter</span>
        </button>
      </div>
    </div>
  );
}
