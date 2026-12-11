"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Play, Sparkles } from "lucide-react";
import { extractFormulaReferences } from "@/lib/engine/formula-ast";
import { canonicalToLocalized, localizeToCanonical } from "@/lib/engine/regional-lexer";
import { evaluateWorkbook } from "@/lib/engine/workbook-engine";
import type { WorkbookSnapshot } from "@/lib/engine/types";
import { useBarcellStore } from "@/lib/storage/store";
import { playTactileSound } from "@/lib/audio";
import { SvgDataFlowOverlay } from "@/components/studio/SvgDataFlowOverlay";
import { cn } from "@/lib/utils";

const HERO_BASE: WorkbookSnapshot = {
  activeSheet: "Hero",
  sheets: [
    {
      name: "Hero",
      rows: 5,
      cols: 4,
      cells: {
        A1: { raw: "Menu Kafe", header: true, bold: true },
        B1: { raw: "Qty", header: true, bold: true, align: "right" },
        C1: { raw: "Harga", header: true, bold: true, align: "right" },
        D1: { raw: "Total", header: true, bold: true, align: "right" },
        A2: { raw: "Kopi Susu" },
        B2: { raw: 12, align: "right" },
        C2: { raw: 25000, format: "currency_idr", align: "right" },
        D2: { raw: null, format: "currency_idr", align: "right" },
        A3: { raw: "Matcha" },
        B3: { raw: 8, align: "right" },
        C3: { raw: 30000, format: "currency_idr", align: "right" },
        D3: { raw: "=B3*C3", format: "currency_idr", align: "right" },
        A4: { raw: "Croissant" },
        B4: { raw: 10, align: "right" },
        C4: { raw: 22000, format: "currency_idr", align: "right" },
        D4: { raw: "=B4*C4", format: "currency_idr", align: "right" },
        A5: { raw: "Grand Total", bold: true },
        D5: { raw: "=SUM(D2:D4)", format: "currency_idr", bold: true, align: "right" },
      },
    },
  ],
};

export function HeroMiniChallenge({
  onSolvedChange,
}: {
  onSolvedChange?: (state: { solved: boolean; typing: boolean }) => void;
}) {
  const { preferences } = useBarcellStore();
  const sep = preferences.argSeparator;
  const [formulaInput, setFormulaInput] = useState("");
  const [revision, setRevision] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);

  const canonicalFormula = useMemo(() => {
    const trimmed = formulaInput.trim();
    if (!trimmed) return "";
    return trimmed.startsWith("=") ? localizeToCanonical(trimmed, sep) : trimmed;
  }, [formulaInput, sep]);

  const workbook = useMemo<WorkbookSnapshot>(() => {
    const copy: WorkbookSnapshot = {
      activeSheet: "Hero",
      sheets: [
        {
          ...HERO_BASE.sheets[0],
          cells: {
            ...HERO_BASE.sheets[0].cells,
            D2: {
              ...HERO_BASE.sheets[0].cells["D2"],
              raw: canonicalFormula || null,
            },
          },
        },
      ],
    };
    return copy;
  }, [canonicalFormula]);

  const evaluated = useMemo(() => evaluateWorkbook(workbook, sep), [workbook, sep]);
  const sheet = evaluated.sheets["Hero"];
  const d2Cell = sheet.cells["D2"];
  const solved =
    canonicalFormula.startsWith("=") &&
    typeof d2Cell?.value === "number" &&
    Math.abs(d2Cell.value - 300000) < 1;

  const { refs, overflowCount } = useMemo(() => {
    if (!canonicalFormula.startsWith("=")) return { refs: [], overflowCount: 0 };
    return extractFormulaReferences(canonicalFormula, "Hero");
  }, [canonicalFormula]);

  const refSlotByAddr = useMemo(() => {
    const m = new Map<string, number>();
    refs.forEach((r) => m.set(r.start, r.slot));
    return m;
  }, [refs]);

  const handleApply = (val: string) => {
    setFormulaInput(val);
    setRevision((r) => r + 1);
    const norm = localizeToCanonical(val.trim(), sep);
    const isNowSolved = norm === "=B2*C2" || norm === "=C2*B2";
    if (isNowSolved) {
      playTactileSound("star_win", preferences.audioEnabled);
    }
    onSolvedChange?.({ solved: isNowSolved, typing: val.trim().length > 0 && !isNowSolved });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] shadow-xl">
      {/* Studio Mini Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-primary)]" />
          <span className="text-xs font-bold tracking-wide text-[var(--color-foreground)] uppercase">
            Mini-Challenge 0 Detik — Live Engine
          </span>
        </div>
        <span
          className={cn(
            "tabular-cell rounded-full px-2.5 py-0.5 text-[11px] font-bold",
            solved
              ? "bg-[var(--color-success)]/15 text-[var(--color-success)]"
              : "bg-[var(--color-accent)]/15 text-[var(--color-accent)]"
          )}
        >
          {solved ? "Lulus · Rp 300.000" : "Target: Hitung Total di D2"}
        </span>
      </div>

      {/* Live Formula Input */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2">
        <span className="tabular-cell shrink-0 rounded border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2 py-1 text-xs font-bold text-[var(--color-primary)]">
          D2
        </span>
        <div className="flex min-w-[160px] flex-1 items-center rounded-md border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2.5 focus-within:border-[var(--color-primary)] focus-within:ring-2 focus-within:ring-[var(--color-ring)]/25">
          <span className="tabular-cell mr-2 text-xs font-bold italic text-[var(--color-primary)]">
            fx
          </span>
          <input
            type="text"
            aria-label="Ketik rumus Excel di sel D2"
            value={formulaInput}
            onChange={(e) => handleApply(e.target.value)}
            placeholder="Ketik =B2*C2 lalu Enter..."
            className="tabular-cell h-9 w-full min-w-0 bg-transparent text-sm font-medium text-[var(--color-foreground)] placeholder:font-sans placeholder:text-xs placeholder:text-[var(--color-muted-foreground)] focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => handleApply(canonicalToLocalized("=B2*C2", sep))}
          className="tabular-cell inline-flex h-9 items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
        >
          <Play className="h-3 w-3 text-[var(--color-primary)]" />
          <span>Coba =B2*C2</span>
        </button>
      </div>

      {/* Mini Live Grid with real SVG Data-Flow Connectors */}
      <div ref={gridRef} className="relative overflow-x-auto bg-[var(--color-sheet-surface)] p-3">
        <table className="tabular-cell w-full border-collapse text-xs">
          <thead>
            <tr>
              <th className="w-8 border border-[var(--color-gridline)] bg-[var(--color-header-surface)] py-1.5 text-center text-[11px] text-[var(--color-muted-foreground)]">
                #
              </th>
              {["A", "B", "C", "D"].map((col) => (
                <th
                  key={col}
                  className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-2.5 py-1.5 text-center text-[11px] font-semibold text-[var(--color-muted-foreground)]"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[1, 2, 3, 4, 5].map((r) => (
              <tr key={r}>
                <th className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] py-2 text-center text-[11px] text-[var(--color-muted-foreground)]">
                  {r}
                </th>
                {["A", "B", "C", "D"].map((col) => {
                  const addr = `${col}${r}`;
                  const cell = sheet.cells[addr];
                  const isD2 = addr === "D2";
                  const slot = refSlotByAddr.get(addr);
                  return (
                    <td
                      key={addr}
                      data-cell-addr={addr}
                      style={
                        slot
                          ? {
                              outline: `2px ${slot === 1 ? "solid" : "dashed"} var(--color-ref-${slot})`,
                              outlineOffset: "-2px",
                            }
                          : undefined
                      }
                      className={cn(
                        "relative border border-[var(--color-gridline)] px-2.5 py-2.5",
                        cell?.header && "bg-[var(--color-header-surface)] font-semibold",
                        cell?.bold && "font-semibold",
                        (col === "B" || col === "C" || col === "D") && "text-right",
                        isD2 &&
                          "bg-[var(--color-selection-fill)] ring-2 ring-inset ring-[var(--color-selection-ring)] font-bold"
                      )}
                    >
                      {slot && (
                        <span
                          style={{ backgroundColor: `var(--color-ref-${slot})` }}
                          className="pointer-events-none absolute top-0.5 left-0.5 z-10 rounded px-1 text-[8px] leading-tight font-bold text-white"
                        >
                          [{slot}]
                        </span>
                      )}
                      {isD2 && !formulaInput ? (
                        <span className="text-[var(--color-primary)]">Ketik di atas...</span>
                      ) : (
                        cell?.displayValue ?? ""
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <SvgDataFlowOverlay
          containerRef={gridRef}
          activeSheet="Hero"
          activeCell="D2"
          references={refs}
          overflowCount={overflowCount}
          revision={revision}
        />
      </div>

      {/* Result Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2.5 text-xs">
        {solved ? (
          <div className="flex items-center gap-2 font-semibold text-[var(--color-success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Keren! Alur data B2 → D2 dan C2 → D2 langsung menyala & Grand Total D5 ikut terhitung otomatis.
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[var(--color-muted-foreground)]">
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
            <span>
              Ketik <code className="tabular-cell font-bold text-[var(--color-foreground)]">=B2*C2</code> untuk melihat SVG Data-Flow Connector & kalkulasi real-time.
            </span>
          </div>
        )}

        <Link
          href="/learn/0/t0-anatomi-sel-aritmatika"
          className="inline-flex items-center gap-1 font-bold text-[var(--color-primary)] hover:underline"
        >
          <span>Mulai dari Tier 0 (Nol)</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
