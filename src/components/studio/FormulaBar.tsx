"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Lock, X } from "lucide-react";
import { PLAYBOOK_FUNCTIONS } from "@/data/playbook";
import { formatSyntaxSignature } from "@/lib/engine/regional-lexer";
import { computeShadowOverlayState } from "@/lib/engine/tutorial-engine";
import type { ArgSeparator } from "@/lib/engine/types";
import { cn } from "@/lib/utils";

interface FormulaBarProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  activeCell: string;
  draftValue: string;
  cursorPos?: number;
  isEditing: boolean;
  isErrorShake?: boolean;
  argSeparator: ArgSeparator;
  onChange: (next: string, cursor: number) => void;
  onCursorChange?: (cursor: number) => void;
  onCommit: () => void;
  onCancel: () => void;
  onFocusEdit: () => void;
  onCycleF4: () => void;
  onJumpAddress?: (addr: string) => void;
  inputMode?: "text" | "none";
  /** Localized target formula shown as translucent Shadow Font layer in Mode Tutorial */
  shadowFormula?: string | null;
}

/**
 * Finds the innermost unclosed function call before `caret` even across nested completed calls,
 * e.g. `=IF(SUM(A1:A3)>10, ` returns `{ fnName: "IF", activeArgIdx: 1 }`.
 */
function detectActiveFunctionCall(
  formula: string,
  caret: number,
  argSeparator: ArgSeparator
): { fnName: string; activeArgIdx: number } | null {
  const before = formula.slice(0, caret);
  const stack: Array<{ fnName: string | null; argIdx: number }> = [];
  let inStr = false;

  for (let i = 0; i < before.length; i++) {
    const ch = before[i];
    if (inStr) {
      if (ch === '"') {
        if (before[i + 1] === '"') {
          i++;
          continue;
        }
        inStr = false;
      }
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === "(") {
      const m = /([A-Za-z][A-Za-z0-9_.]*)$/.exec(before.slice(0, i));
      stack.push({ fnName: m ? m[1].toUpperCase() : null, argIdx: 0 });
    } else if (ch === ")") {
      stack.pop();
    } else if (ch === argSeparator && stack.length > 0) {
      stack[stack.length - 1].argIdx++;
    }
  }

  for (let i = stack.length - 1; i >= 0; i--) {
    if (stack[i].fnName) {
      return { fnName: stack[i].fnName!, activeArgIdx: stack[i].argIdx };
    }
  }
  return null;
}

export function FormulaBar({
  inputRef,
  activeCell,
  draftValue,
  cursorPos,
  isEditing,
  isErrorShake = false,
  argSeparator,
  onChange,
  onCursorChange,
  onCommit,
  onCancel,
  onFocusEdit,
  onCycleF4,
  onJumpAddress,
  inputMode = "text",
  shadowFormula = null,
}: FormulaBarProps) {
  const [nameBoxInput, setNameBoxInput] = useState<string | null>(null);
  const [selectedAutoIdx, setSelectedAutoIdx] = useState(0);
  const [inputScrollLeft, setInputScrollLeft] = useState(0);
  const caret = cursorPos ?? draftValue.length;

  const syncScrollLeft = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    setInputScrollLeft(el.scrollLeft);
  }, [inputRef]);

  useEffect(() => {
    const raf = requestAnimationFrame(syncScrollLeft);
    return () => cancelAnimationFrame(raf);
  }, [activeCell, draftValue, syncScrollLeft]);

  const shadowState = useMemo(
    () => (shadowFormula ? computeShadowOverlayState(draftValue, shadowFormula) : null),
    [draftValue, shadowFormula]
  );

  // Detect active function prefix at caret for autocomplete (e.g. "=XL" -> XLOOKUP)
  const autocompleteSuggestions = useMemo(() => {
    if (!isEditing || !draftValue.startsWith("=")) return [];
    const beforeCaret = draftValue.slice(0, caret);
    const match = /([A-Za-z][A-Za-z0-9_.]*)$/.exec(beforeCaret);
    if (!match) return [];
    const prefix = match[1].toUpperCase();
    if (prefix.length < 1) return [];
    // Don't suggest if token looks like a cell reference like A1 or B12
    if (/^[A-Z]{1,2}[0-9]+$/.test(prefix)) return [];
    return PLAYBOOK_FUNCTIONS.filter((f) => f.name.startsWith(prefix)).slice(0, 5);
  }, [caret, draftValue, isEditing]);

  // Detect currently open function call at caret (handles nested completed calls!)
  const activeCallHint = useMemo(() => {
    if (!isEditing || !draftValue.startsWith("=")) return null;
    const detected = detectActiveFunctionCall(draftValue, caret, argSeparator);
    if (!detected) return null;
    const fnInfo = PLAYBOOK_FUNCTIONS.find((f) => f.name === detected.fnName);
    if (!fnInfo) return null;
    return {
      fn: fnInfo,
      signature: formatSyntaxSignature(fnInfo.syntaxCanonical, argSeparator),
      activeArgIdx: detected.activeArgIdx,
    };
  }, [argSeparator, caret, draftValue, isEditing]);

  const applyAutocomplete = (fnName: string) => {
    const beforeCaret = draftValue.slice(0, caret);
    const afterCaret = draftValue.slice(caret);
    const replacedBefore = beforeCaret.replace(/([A-Za-z][A-Za-z0-9_.]*)$/, `${fnName}(`);
    const next = replacedBefore + afterCaret;
    const nextPos = replacedBefore.length;
    onChange(next, nextPos);
    setSelectedAutoIdx(0);
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(nextPos, nextPos);
    }, 0);
  };

  return (
    <div
      className={cn(
        "relative flex items-center gap-1.5 border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-2 py-1.5",
        isErrorShake && "formula-error-shake"
      )}
    >
      {/* Name Box */}
      <input
        type="text"
        aria-label="Name Box — alamat sel aktif"
        value={nameBoxInput ?? activeCell}
        onFocus={() => setNameBoxInput(activeCell)}
        onChange={(e) => setNameBoxInput(e.target.value.toUpperCase())}
        onBlur={() => setNameBoxInput(null)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && nameBoxInput && onJumpAddress) {
            e.preventDefault();
            onJumpAddress(nameBoxInput.trim());
            setNameBoxInput(null);
          } else if (e.key === "Escape") {
            setNameBoxInput(null);
          }
        }}
        className="tabular-cell h-8 w-16 shrink-0 rounded-md border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2 text-center text-xs font-semibold text-[var(--color-foreground)]"
      />

      {/* Quick Commit / Cancel / F4 Lock Controls */}
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onCycleF4}
          title="Kunci Referensi $ (F4)"
          aria-label="Siklus kunci referensi absolut F4"
          className="tabular-cell inline-flex h-8 items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
        >
          <Lock className="h-3 w-3" aria-hidden="true" />
          <span>$</span>
        </button>

        {isEditing && (
          <>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Batalkan edit sel"
              title="Batal (Esc)"
              className="inline-flex h-8 w-7 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-destructive)] hover:bg-[var(--color-muted)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onCommit}
              aria-label="Simpan rumus sel"
              title="Simpan (Enter)"
              className="inline-flex h-8 w-7 items-center justify-center rounded-md bg-[var(--color-primary)] text-[var(--color-on-primary)]"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>

      {/* fx Indicator + Monospace Formula Input + Tutorial Shadow Font Layer */}
      <div className="relative flex flex-1 items-center rounded-md border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2.5 focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-ring)]/25">
        <span
          aria-hidden="true"
          className="tabular-cell mr-2 shrink-0 select-none text-xs font-bold italic text-[var(--color-primary)]"
        >
          fx
        </span>
        <div className="relative flex-1 min-w-0">
          {/* Pixel-aligned Shadow / Ghost Formula Layer synced with horizontal input scroll (Mode Tutorial only) */}
          {shadowState && (shadowState.status === "empty" || shadowState.status === "matching") && (
            <div
              aria-hidden="true"
              className="tabular-cell pointer-events-none absolute inset-0 flex items-center overflow-hidden text-[13px] font-medium whitespace-pre select-none"
            >
              <span
                className="inline-flex items-center whitespace-pre"
                style={{
                  transform: inputScrollLeft > 0 ? `translateX(-${inputScrollLeft}px)` : undefined,
                }}
              >
                {shadowState.status === "empty" ? (
                  <span className="italic text-[var(--color-primary)]/45">
                    {shadowState.expectedLocalized}
                  </span>
                ) : (
                  <>
                    <span className="invisible">{draftValue}</span>
                    <span className="italic text-[var(--color-primary)]/45">
                      {shadowState.remainingGhost}
                    </span>
                  </>
                )}
              </span>
            </div>
          )}

          <input
            ref={inputRef}
            type="text"
            inputMode={inputMode}
            spellCheck={false}
            autoComplete="off"
            aria-label={`Formula Bar untuk sel ${activeCell}`}
            value={draftValue}
            onScroll={(e) => {
              setInputScrollLeft(e.currentTarget.scrollLeft);
            }}
            onFocus={(e) => {
              onFocusEdit();
              onCursorChange?.(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
              requestAnimationFrame(syncScrollLeft);
            }}
            onSelect={(e) => {
              onCursorChange?.(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
              setInputScrollLeft(e.currentTarget.scrollLeft);
            }}
            onClick={(e) => {
              onCursorChange?.(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
              setInputScrollLeft(e.currentTarget.scrollLeft);
            }}
            onKeyUp={(e) => {
              onCursorChange?.(e.currentTarget.selectionStart ?? e.currentTarget.value.length);
              setInputScrollLeft(e.currentTarget.scrollLeft);
            }}
            onChange={(e) => {
              onChange(e.target.value, e.target.selectionStart ?? e.target.value.length);
              setSelectedAutoIdx(0);
              requestAnimationFrame(syncScrollLeft);
            }}
            onKeyDown={(e) => {
              if (autocompleteSuggestions.length > 0) {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setSelectedAutoIdx((i) => (i + 1) % autocompleteSuggestions.length);
                  return;
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setSelectedAutoIdx(
                    (i) => (i - 1 + autocompleteSuggestions.length) % autocompleteSuggestions.length
                  );
                  return;
                }
                if (e.key === "Tab") {
                  e.preventDefault();
                  applyAutocomplete(autocompleteSuggestions[selectedAutoIdx].name);
                  return;
                }
              }
              if (e.key === "F4") {
                e.preventDefault();
                onCycleF4();
              } else if (e.key === "Enter") {
                e.preventDefault();
                onCommit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                onCancel();
              }
            }}
            placeholder={
              shadowState
                ? ""
                : `Ketik nilai atau rumus (contoh: =SUM(B2:B5), pemisah '${argSeparator}')`
            }
            className="tabular-cell relative z-10 h-8 w-full bg-transparent text-[13px] font-medium text-[var(--color-foreground)] placeholder:font-sans placeholder:text-xs placeholder:text-[var(--color-muted-foreground)] focus:outline-none"
          />
        </div>

        {/* Live Shadow Match Status Pill in Mode Tutorial */}
        {shadowState && (
          <span
            aria-hidden="true"
            className={cn(
              "tabular-cell ml-2 hidden shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold sm:inline-block",
              shadowState.status === "complete"
                ? "bg-[var(--color-success)]/15 text-[var(--color-success)]"
                : shadowState.status === "diverged"
                  ? "max-w-[220px] truncate bg-[var(--color-warning)]/15 text-[var(--color-warning)]"
                  : "bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
            )}
          >
            {shadowState.status === "complete"
              ? "Cocok · Tekan Enter"
              : shadowState.status === "diverged"
                ? `Bayangan: ${shadowState.expectedLocalized}`
                : "Shadow Aktif"}
          </span>
        )}

        {/* Autocomplete Intellisense Dropdown */}
        {autocompleteSuggestions.length > 0 && (
          <div
            role="listbox"
            aria-label="Saran Fungsi Excel"
            className="absolute top-full left-0 z-40 mt-1 max-h-48 w-full max-w-[290px] overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] shadow-xl"
          >
            {autocompleteSuggestions.map((fn, idx) => (
              <button
                key={fn.slug}
                type="button"
                role="option"
                aria-selected={idx === selectedAutoIdx}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyAutocomplete(fn.name);
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors",
                  idx === selectedAutoIdx
                    ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "hover:bg-[var(--color-muted)]"
                )}
              >
                <div className="min-w-0">
                  <span className="tabular-cell font-bold">{fn.name}</span>
                  {fn.indoAlias && (
                    <span className="ml-1.5 opacity-75">({fn.indoAlias})</span>
                  )}
                  <p className="truncate text-[11px] opacity-85">{fn.summaryId}</p>
                </div>
                <kbd className="tabular-cell shrink-0 rounded border border-current/30 px-1 py-0.5 text-[10px]">
                  Tab
                </kbd>
              </button>
            ))}
          </div>
        )}

        {/* Active Function Syntax Tooltip */}
        {activeCallHint && autocompleteSuggestions.length === 0 && (
          <div className="pointer-events-none absolute top-full left-0 z-40 mt-1 max-w-[300px] rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-card)] px-3 py-1.5 shadow-lg">
            <div className="tabular-cell text-xs font-semibold text-[var(--color-primary)]">
              {activeCallHint.signature}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--color-muted-foreground)]">
              Argumen aktif ke-{activeCallHint.activeArgIdx + 1} · {activeCallHint.fn.summaryId}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
