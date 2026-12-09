"use client";

import React, { useMemo, useState } from "react";
import { Check, Lock, X } from "lucide-react";
import { PLAYBOOK_FUNCTIONS } from "@/data/playbook";
import { formatSyntaxSignature } from "@/lib/engine/regional-lexer";
import type { ArgSeparator } from "@/lib/engine/types";
import { cn } from "@/lib/utils";

interface FormulaBarProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  activeCell: string;
  draftValue: string;
  isEditing: boolean;
  isErrorShake?: boolean;
  argSeparator: ArgSeparator;
  onChange: (next: string, cursor: number) => void;
  onCommit: () => void;
  onCancel: () => void;
  onFocusEdit: () => void;
  onCycleF4: () => void;
  onJumpAddress?: (addr: string) => void;
  inputMode?: "text" | "none";
}

export function FormulaBar({
  inputRef,
  activeCell,
  draftValue,
  isEditing,
  isErrorShake = false,
  argSeparator,
  onChange,
  onCommit,
  onCancel,
  onFocusEdit,
  onCycleF4,
  onJumpAddress,
  inputMode = "text",
}: FormulaBarProps) {
  const [nameBoxInput, setNameBoxInput] = useState<string | null>(null);
  const [selectedAutoIdx, setSelectedAutoIdx] = useState(0);

  // Detect active function prefix at caret for autocomplete (e.g. "=XL" -> XLOOKUP)
  const autocompleteSuggestions = useMemo(() => {
    if (!isEditing || !draftValue.startsWith("=")) return [];
    const match = /([A-Za-z][A-Za-z0-9_.]*)$/.exec(draftValue);
    if (!match) return [];
    const prefix = match[1].toUpperCase();
    if (prefix.length < 1) return [];
    // Don't suggest if token looks like a cell reference like A1 or B12
    if (/^[A-Z]{1,2}[0-9]+$/.test(prefix)) return [];
    return PLAYBOOK_FUNCTIONS.filter((f) => f.name.startsWith(prefix)).slice(0, 6);
  }, [draftValue, isEditing]);

  // Detect currently open function call for live syntax tooltip (e.g. "=XLOOKUP(A2, ...")
  const activeCallHint = useMemo(() => {
    if (!isEditing || !draftValue.startsWith("=")) return null;
    const openMatch = /([A-Za-z][A-Za-z0-9_.]*)\(([^()]*)$/.exec(draftValue);
    if (!openMatch) return null;
    const fnName = openMatch[1].toUpperCase();
    const fnInfo = PLAYBOOK_FUNCTIONS.find((f) => f.name === fnName);
    if (!fnInfo) return null;
    const argsTyped = openMatch[2];
    const sepRegex = argSeparator === ";" ? /;/g : /,/g;
    const activeArgIdx = (argsTyped.match(sepRegex) ?? []).length;
    return {
      fn: fnInfo,
      signature: formatSyntaxSignature(fnInfo.syntaxCanonical, argSeparator),
      activeArgIdx,
    };
  }, [argSeparator, draftValue, isEditing]);

  const applyAutocomplete = (fnName: string) => {
    const next = draftValue.replace(/([A-Za-z][A-Za-z0-9_.]*)$/, `${fnName}(`);
    onChange(next, next.length);
    setSelectedAutoIdx(0);
    setTimeout(() => {
      inputRef.current?.focus();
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

      {/* fx Indicator + Monospace Formula Input */}
      <div className="relative flex flex-1 items-center rounded-md border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2.5 focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-ring)]/25">
        <span
          aria-hidden="true"
          className="tabular-cell mr-2 select-none text-xs font-bold italic text-[var(--color-primary)]"
        >
          fx
        </span>
        <input
          ref={inputRef}
          type="text"
          inputMode={inputMode}
          spellCheck={false}
          autoComplete="off"
          aria-label={`Formula Bar untuk sel ${activeCell}`}
          value={draftValue}
          onFocus={onFocusEdit}
          onChange={(e) => {
            onChange(e.target.value, e.target.selectionStart ?? e.target.value.length);
            setSelectedAutoIdx(0);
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
          placeholder={`Ketik nilai atau rumus (contoh: =SUM(B2:B5), pemisah '${argSeparator}')`}
          className="tabular-cell h-8 w-full bg-transparent text-[13px] font-medium text-[var(--color-foreground)] placeholder:font-sans placeholder:text-xs placeholder:text-[var(--color-muted-foreground)] focus:outline-none"
        />

        {/* Autocomplete Intellisense Dropdown */}
        {autocompleteSuggestions.length > 0 && (
          <div
            role="listbox"
            aria-label="Saran Fungsi Excel"
            className="absolute top-full left-0 z-40 mt-1 w-full max-w-md overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] shadow-xl"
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
          <div className="pointer-events-none absolute top-full left-0 z-40 mt-1 max-w-lg rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-card)] px-3 py-1.5 shadow-lg">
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
