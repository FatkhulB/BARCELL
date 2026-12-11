"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, CornerDownLeft, Delete, Keyboard, Lock } from "lucide-react";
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
 * Tactile Mobile Smart Formula Deck (<768px).
 * Renders a slim single-row Formula Bar extension by default so the Spreadsheet Grid keeps maximal vertical height,
 * with a 1-tap toggle to expand the full 44px numeric/operator keypad.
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
  const [keypadOpen, setKeypadOpen] = useState(false);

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
      className="shrink-0 border-t border-[var(--color-border)] bg-[var(--color-card)] px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden"
    >
      {/* Compact Primary Strip: Function Chips + Instant F4 / Sep / Keypad Toggle / Enter */}
      <div className="flex items-center gap-1.5">
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-0.5">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => onInsertToken(chip)}
              className="tabular-cell min-h-10 shrink-0 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-2.5 text-xs font-bold text-[var(--color-primary)] active:bg-[var(--color-primary)] active:text-[var(--color-on-primary)]"
            >
              {chip}
            </button>
          ))}
        </div>

        {!keypadOpen && (
          <>
            <button
              type="button"
              onClick={onCycleF4}
              aria-label="Kunci absolut F4"
              className="tabular-cell flex h-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent)] px-2 text-xs font-bold text-[var(--color-on-accent)]"
            >
              <Lock className="mr-0.5 h-3 w-3" aria-hidden="true" />$
            </button>

            <button
              type="button"
              onClick={() => onInsertToken(argSeparator)}
              aria-label={`Pemisah argumen ${argSeparator}`}
              className="tabular-cell flex h-10 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--color-input-border)] bg-[var(--color-muted)] text-sm font-bold text-[var(--color-foreground)]"
            >
              {argSeparator}
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => setKeypadOpen((v) => !v)}
          aria-expanded={keypadOpen}
          aria-label={keypadOpen ? "Tutup keypad angka" : "Buka keypad angka"}
          className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-2 text-[11px] font-bold text-[var(--color-foreground)]"
        >
          <span>123</span>
          {keypadOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
        </button>

        {!keypadOpen && (
          <button
            type="button"
            onClick={onCommit}
            aria-label="Simpan rumus (Enter)"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-lg bg-[var(--color-primary)] px-2.5 text-xs font-bold text-[var(--color-on-primary)]"
          >
            <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Expandable Full 44x44px Keypad when user taps 123 */}
      {keypadOpen && (
        <div className="mt-2 space-y-2 border-t border-[var(--color-border)] pt-2">
          <div className="grid grid-cols-5 gap-2">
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
      )}
    </div>
  );
}
