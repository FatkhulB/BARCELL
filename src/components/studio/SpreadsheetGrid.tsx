"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  colIndexToLabel,
  formatCellAddress,
  parseCellAddress,
} from "@/lib/engine/cell-coords";
import { computeShadowOverlayState } from "@/lib/engine/tutorial-engine";
import type {
  EvaluatedSheet,
  FormulaReferenceSpan,
} from "@/lib/engine/types";
import { cn } from "@/lib/utils";
import { SvgDataFlowOverlay } from "./SvgDataFlowOverlay";

const REF_BORDER_COLORS: Record<number, string> = {
  1: "var(--color-ref-1)",
  2: "var(--color-ref-2)",
  3: "var(--color-ref-3)",
  4: "var(--color-ref-4)",
  5: "var(--color-ref-5)",
  6: "var(--color-ref-6)",
};

const REF_BORDER_STYLES: Record<number, "solid" | "dashed" | "dotted" | "double"> = {
  1: "solid",
  2: "dashed",
  3: "dotted",
  4: "dashed",
  5: "dotted",
  6: "double",
};

export interface TutorialGridGuide {
  activeTargetCell: string;
  kind: "type_formula" | "autofill" | "clear_cell";
  shadowByCell: Record<string, string>;
  autofillCells?: Set<string>;
}

interface SpreadsheetGridProps {
  sheet: EvaluatedSheet;
  activeCell: string;
  selectionEnd?: string;
  isEditing: boolean;
  isPointMode: boolean;
  draftValue: string;
  targetHighlightCells?: Set<string>;
  tutorialGuide?: TutorialGridGuide | null;
  renderGridOverlay?: (containerRef: React.RefObject<HTMLDivElement | null>) => React.ReactNode;
  references: FormulaReferenceSpan[];
  overflowCount: number;
  dependents?: Array<{ sheet: string; address: string }>;
  showDependents?: boolean;
  showConnectors?: boolean;
  noMouseLock?: boolean;
  compact?: boolean;
  onSelectCell: (addr: string, extendSelection?: boolean) => void;
  onPointInsertRef: (addr: string) => void;
  onStartEdit: (initialChar?: string) => void;
  onFillToCell: (originAddr: string, destAddr: string) => void;
  onDoubleClickFillHandle: (originAddr: string) => void;
  onGridKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  revision: number;
}

export function SpreadsheetGrid({
  sheet,
  activeCell,
  selectionEnd,
  isEditing,
  isPointMode,
  draftValue,
  targetHighlightCells,
  tutorialGuide = null,
  renderGridOverlay,
  references,
  overflowCount,
  dependents = [],
  showDependents = false,
  showConnectors = true,
  noMouseLock = false,
  compact = false,
  onSelectCell,
  onPointInsertRef,
  onStartEdit,
  onFillToCell,
  onDoubleClickFillHandle,
  onGridKeyDown,
  revision,
}: SpreadsheetGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [draggingFill, setDraggingFill] = useState(false);
  const [fillPreviewEnd, setFillPreviewEnd] = useState<string | null>(null);
  const [draggingSelect, setDraggingSelect] = useState(false);

  // Commit/clear active Fill Handle or Selection drag even if pointer releases outside the grid
  useEffect(() => {
    if (!draggingFill && !draggingSelect) return;
    const onWindowMouseUp = () => {
      if (draggingFill && fillPreviewEnd && fillPreviewEnd !== activeCell) {
        onFillToCell(activeCell, fillPreviewEnd);
      }
      setDraggingFill(false);
      setFillPreviewEnd(null);
      setDraggingSelect(false);
    };
    window.addEventListener("mouseup", onWindowMouseUp);
    return () => window.removeEventListener("mouseup", onWindowMouseUp);
  }, [activeCell, draggingFill, draggingSelect, fillPreviewEnd, onFillToCell]);

  // Precompute reference slot highlights per cell on the current sheet
  const refHighlightByCell = useMemo(() => {
    const map = new Map<string, { slot: 1 | 2 | 3 | 4 | 5 | 6; isTopLeft: boolean }>();
    for (const ref of references) {
      if (ref.sheet !== sheet.name) continue;
      const s = parseCellAddress(ref.start);
      const e = parseCellAddress(ref.end);
      if (!s || !e) continue;
      const minR = Math.min(s.row, e.row);
      const maxR = Math.max(s.row, e.row);
      const minC = Math.min(s.col, e.col);
      const maxC = Math.max(s.col, e.col);
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const addr = formatCellAddress(c, r);
          if (!map.has(addr)) {
            map.set(addr, { slot: ref.slot, isTopLeft: r === minR && c === minC });
          }
        }
      }
    }
    return map;
  }, [references, sheet.name]);

  // Compute selection rectangle bounds
  const selectionBounds = useMemo(() => {
    const a = parseCellAddress(activeCell);
    const b = parseCellAddress(selectionEnd ?? activeCell);
    if (!a || !b) return null;
    return {
      minR: Math.min(a.row, b.row),
      maxR: Math.max(a.row, b.row),
      minC: Math.min(a.col, b.col),
      maxC: Math.max(a.col, b.col),
    };
  }, [activeCell, selectionEnd]);

  const fillBounds = useMemo(() => {
    if (!draggingFill || !fillPreviewEnd) return null;
    const a = parseCellAddress(activeCell);
    const b = parseCellAddress(fillPreviewEnd);
    if (!a || !b) return null;
    return {
      minR: Math.min(a.row, b.row),
      maxR: Math.max(a.row, b.row),
      minC: Math.min(a.col, b.col),
      maxC: Math.max(a.col, b.col),
    };
  }, [activeCell, draggingFill, fillPreviewEnd]);

  const activeParsed = parseCellAddress(activeCell);
  const tutorialTargetParsed = tutorialGuide
    ? parseCellAddress(tutorialGuide.activeTargetCell)
    : null;

  return (
    <div className="relative flex flex-1 min-h-0 flex-col overflow-hidden">
      <div
        ref={containerRef}
        role="grid"
        aria-label={`Spreadsheet ${sheet.name}`}
        aria-rowcount={sheet.rows}
        aria-colcount={sheet.cols}
        tabIndex={0}
        onKeyDown={onGridKeyDown}
        onMouseUp={() => {
          if (draggingFill && fillPreviewEnd && fillPreviewEnd !== activeCell) {
            onFillToCell(activeCell, fillPreviewEnd);
          }
          setDraggingFill(false);
          setFillPreviewEnd(null);
          setDraggingSelect(false);
        }}
        className={cn(
          "relative flex-1 overflow-auto overscroll-contain bg-[var(--color-sheet-surface)] outline-none select-none",
          noMouseLock && "cursor-not-allowed"
        )}
      >
      <table className="w-max min-w-full border-collapse">
        <thead className="sticky top-0 z-20 bg-[var(--color-header-surface)]">
          <tr role="row">
            <th
              role="columnheader"
              className="tabular-cell sticky top-0 left-0 z-30 h-7 w-10 border border-[var(--color-gridline)] bg-[var(--color-header-surface)] text-center text-[11px] font-semibold text-[var(--color-muted-foreground)]"
            >
              #
            </th>
            {Array.from({ length: sheet.cols }, (_, c) => {
              const colSelected = activeParsed?.col === c;
              const colTutorial = tutorialTargetParsed?.col === c;
              return (
                <th
                  key={c}
                  role="columnheader"
                  aria-colindex={c + 1}
                  className={cn(
                    "tabular-cell sticky top-0 z-20 h-7 min-w-[104px] border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-2 text-center text-[11px] font-semibold",
                    compact && "min-w-[84px]",
                    colTutorial
                      ? "shadow-[inset_0_-2px_0_var(--color-primary)] font-bold text-[var(--color-primary)]"
                      : colSelected
                        ? "shadow-[inset_0_-2px_0_var(--color-primary)] font-bold text-[var(--color-primary)]"
                        : "text-[var(--color-muted-foreground)]"
                  )}
                >
                  {colTutorial && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-0 bg-[var(--color-primary)]/14"
                    />
                  )}
                  <span className="relative z-10">{colIndexToLabel(c)}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: sheet.rows }, (_, r) => {
            const rowSelected = activeParsed?.row === r;
            const rowTutorial = tutorialTargetParsed?.row === r;
            return (
              <tr key={r} role="row" aria-rowindex={r + 1}>
                <th
                  role="rowheader"
                  className={cn(
                    "tabular-cell sticky left-0 z-20 h-9 w-10 border border-[var(--color-gridline)] bg-[var(--color-header-surface)] text-center text-[11px] font-semibold",
                    rowTutorial || rowSelected
                      ? "shadow-[inset_-2px_0_0_var(--color-primary)] font-bold text-[var(--color-primary)]"
                      : "text-[var(--color-muted-foreground)]"
                  )}
                >
                  {rowTutorial && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-0 bg-[var(--color-primary)]/14"
                    />
                  )}
                  <span className="relative z-10">{r + 1}</span>
                </th>
                {Array.from({ length: sheet.cols }, (_, c) => {
                  const addr = formatCellAddress(c, r);
                  const cell = sheet.cells[addr];
                  const isActive = addr === activeCell;
                  const inSelection =
                    selectionBounds !== null &&
                    r >= selectionBounds.minR &&
                    r <= selectionBounds.maxR &&
                    c >= selectionBounds.minC &&
                    c <= selectionBounds.maxC;
                  const inFillPreview =
                    fillBounds !== null &&
                    r >= fillBounds.minR &&
                    r <= fillBounds.maxR &&
                    c >= fillBounds.minC &&
                    c <= fillBounds.maxC;
                  const refMeta = refHighlightByCell.get(addr);
                  const isMissionTarget = targetHighlightCells?.has(addr);
                  const isSpilled = Boolean(cell?.spilledFrom);
                  const isSpillOrigin = Boolean(sheet.spillRanges[addr]);
                  const isTutorialTarget = tutorialGuide?.activeTargetCell === addr;
                  const isTutorialAutofill = Boolean(tutorialGuide?.autofillCells?.has(addr));
                  const cellShadowFormula = tutorialGuide?.shadowByCell[addr] ?? null;
                  const isEmptyUnspilled =
                    (cell?.raw === null || cell?.raw === undefined || cell?.raw === "") &&
                    !isSpilled;
                  const liveEditShadow =
                    isActive && isEditing && cellShadowFormula
                      ? computeShadowOverlayState(draftValue, cellShadowFormula)
                      : null;

                  return (
                    <td
                      key={addr}
                      role="gridcell"
                      data-cell-addr={addr}
                      aria-rowindex={r + 1}
                      aria-colindex={c + 1}
                      aria-selected={isActive || inSelection}
                      onMouseDown={(e) => {
                        if (noMouseLock) return;
                        if (isEditing && isPointMode) {
                          e.preventDefault();
                          onPointInsertRef(addr);
                          return;
                        }
                        if (e.shiftKey) {
                          onSelectCell(addr, true);
                        } else {
                          onSelectCell(addr, false);
                          setDraggingSelect(true);
                        }
                      }}
                      onMouseEnter={() => {
                        if (noMouseLock) return;
                        if (draggingFill) {
                          setFillPreviewEnd(addr);
                        } else if (draggingSelect && !isEditing) {
                          onSelectCell(addr, true);
                        }
                      }}
                      onDoubleClick={() => {
                        if (noMouseLock) return;
                        onSelectCell(addr, false);
                        onStartEdit();
                      }}
                      style={
                        refMeta
                          ? {
                              outline: `2px ${REF_BORDER_STYLES[refMeta.slot]} ${REF_BORDER_COLORS[refMeta.slot]}`,
                              outlineOffset: "-2px",
                            }
                          : undefined
                      }
                      className={cn(
                        "tabular-cell relative h-9 max-w-[200px] border border-[var(--color-gridline)] px-2 text-[13px] leading-tight whitespace-nowrap",
                        cell?.header && "bg-[var(--color-header-surface)] font-semibold",
                        cell?.bold && "font-semibold",
                        cell?.align === "right" && "text-right",
                        cell?.align === "center" && "text-center",
                        !cell?.align && typeof cell?.value === "number" && "text-right",
                        cell?.isError &&
                          "bg-[var(--color-destructive)]/12 font-bold text-[var(--color-destructive)]",
                        isMissionTarget &&
                          !cell?.raw &&
                          !isSpilled &&
                          "bg-[var(--color-primary)]/[0.06]",
                        inSelection && !isActive && "bg-[var(--color-selection-fill)]",
                        inFillPreview && "bg-[var(--color-accent)]/15",
                        (isSpilled || isSpillOrigin) &&
                          "bg-[var(--color-ref-3)]/[0.07]",
                        isTutorialAutofill &&
                          !isActive &&
                          "bg-[var(--color-accent)]/[0.11] outline-1 outline-dashed -outline-offset-1 outline-[var(--color-accent)]",
                        isTutorialTarget &&
                          tutorialGuide?.kind === "clear_cell" &&
                          "z-[5] bg-[var(--color-destructive)]/14 ring-2 ring-inset ring-[var(--color-destructive)]",
                        isTutorialTarget &&
                          tutorialGuide?.kind !== "clear_cell" &&
                          !isActive &&
                          "z-[5] bg-[var(--color-primary)]/14 ring-2 ring-inset ring-[var(--color-primary)]",
                        isActive &&
                          "z-[5] bg-[var(--color-selection-fill)] ring-2 ring-inset ring-[var(--color-selection-ring)]"
                      )}
                    >
                      {/* Colorblind-safe Reference Slot Badge [1..6] inside cell top-left */}
                      {refMeta?.isTopLeft && (
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: REF_BORDER_COLORS[refMeta.slot] }}
                          className="pointer-events-none absolute top-[2px] left-[2px] z-[8] rounded px-1 py-[1px] text-[8px] leading-none font-bold text-white shadow-xs"
                        >
                          [{refMeta.slot}]
                        </span>
                      )}

                      {/* Tutorial Target Pill Indicator strictly inside cell bounds (hidden once target is filled cleanly) */}
                      {isTutorialTarget && (isEmptyUnspilled || tutorialGuide?.kind === "autofill") && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "pointer-events-none absolute top-[2px] right-[2px] z-[8] rounded px-1 py-[1px] text-[8px] leading-none font-bold shadow-xs",
                            tutorialGuide?.kind === "clear_cell"
                              ? "bg-[var(--color-destructive)] text-[var(--color-on-destructive)]"
                              : "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                          )}
                        >
                          {tutorialGuide?.kind === "clear_cell"
                            ? "Del"
                            : tutorialGuide?.kind === "autofill"
                              ? "Autofill"
                              : "Ketik"}
                        </span>
                      )}

                      {/* Cell Value Display OR Live Shadow Font Layer (Mode Tutorial) */}
                      {isActive && isEditing && liveEditShadow ? (
                        <span className="block truncate text-left font-medium">
                          <span className="text-[var(--color-foreground)]">{draftValue}</span>
                          {(liveEditShadow.status === "empty" ||
                            liveEditShadow.status === "matching") && (
                            <span className="italic text-[var(--color-primary)]/50">
                              {liveEditShadow.remainingGhost}
                            </span>
                          )}
                        </span>
                      ) : cellShadowFormula && isEmptyUnspilled ? (
                        <span
                          aria-hidden="true"
                          title={`Bayangan rumus Mode Tutorial: ${cellShadowFormula}`}
                          className="pointer-events-none block truncate text-left italic text-[var(--color-primary)]/50 select-none"
                        >
                          {cellShadowFormula}
                        </span>
                      ) : (
                        <span className="block truncate">
                          {cell?.displayValue ?? ""}
                        </span>
                      )}

                      {/* Subtle target hint corner triangle for empty graded cells */}
                      {isMissionTarget && !cell?.raw && !isSpilled && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 right-0 h-2 w-2 bg-[var(--color-primary)]/45"
                          style={{ clipPath: "polygon(100% 0, 0 0, 100% 100%)" }}
                        />
                      )}

                      {/* Fill Handle (6x6px bottom-right square on active cell) */}
                      {isActive && !isEditing && !noMouseLock && (
                        <span
                          role="button"
                          tabIndex={-1}
                          aria-label="Fill Handle — seret atau klik ganda untuk autofill"
                          title="Seret untuk Autofill atau klik ganda untuk Fill Down"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setDraggingFill(true);
                            setFillPreviewEnd(addr);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            onDoubleClickFillHandle(addr);
                          }}
                          className="absolute -right-1 -bottom-1 z-[9] h-2.5 w-2.5 cursor-crosshair border border-white bg-[var(--color-selection-ring)]"
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Animated SVG Data-Flow Connectors Overlay */}
      {showConnectors && (
        <SvgDataFlowOverlay
          containerRef={containerRef}
          activeSheet={sheet.name}
          activeCell={activeCell}
          references={references}
          overflowCount={overflowCount}
          dependents={dependents}
          showDependents={showDependents}
          revision={revision}
        />
      )}
      </div>

      {/* Non-scroll-inflating Overlay Frame for Cell-Anchored Tutorial Character Popup */}
      {renderGridOverlay && (
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {renderGridOverlay(containerRef)}
        </div>
      )}
    </div>
  );
}
