"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowDownToLine,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Eraser,
  ListOrdered,
  Minimize2,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import { BariMascot, type BariMood } from "@/components/mascot/BariMascot";
import { computeShadowOverlayState } from "@/lib/engine/tutorial-engine";
import type { TutorialStepPlan } from "@/lib/engine/types";
import { cn } from "@/lib/utils";

interface TutorialCellPopupProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  steps: TutorialStepPlan[];
  currentStepIdx: number;
  activeSheet: string;
  activeCell: string;
  isEditing: boolean;
  draftValue: string;
  revision: number;
  onSelectStep: (idx: number) => void;
  onFocusTargetCell: (sheetName: string, cellAddr: string) => void;
  onStartTypingTarget: (sheetName: string, cellAddr: string) => void;
  onApplyAutofill: (originCell: string, destCell: string) => void;
  onClearTargetCell: (sheetName: string, cellAddr: string) => void;
  onRunGrader: () => void;
  onOpenDeepTheory: () => void;
}

type AnchorPlacement = "below" | "above" | "right" | "left";

interface AnchorLayout {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  placement: AnchorPlacement;
  arrowOffset: number;
  visible: boolean;
}

export function TutorialCellPopup({
  containerRef,
  steps,
  currentStepIdx,
  activeSheet,
  activeCell,
  isEditing,
  draftValue,
  revision,
  onSelectStep,
  onFocusTargetCell,
  onStartTypingTarget,
  onApplyAutofill,
  onClearTargetCell,
  onRunGrader,
  onOpenDeepTheory,
}: TutorialCellPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const [minimized, setMinimized] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) return false;
    return true;
  });
  const [layout, setLayout] = useState<AnchorLayout>({
    left: 16,
    top: 48,
    width: 356,
    maxHeight: 360,
    placement: "below",
    arrowOffset: 48,
    visible: false,
  });

  const safeIdx = Math.max(0, Math.min(currentStepIdx, Math.max(0, steps.length - 1)));
  const step = steps[safeIdx];
  const allStepsDone = steps.length > 0 && steps.every((s) => s.isCompleted);

  const isOnTargetSheet = step ? activeSheet === step.sheetName : false;
  const isOnTargetCell = step ? isOnTargetSheet && activeCell === step.targetCell : false;

  const shadowState = useMemo(() => {
    if (!step || step.kind !== "type_formula") return null;
    const effectiveDraft = isOnTargetCell ? draftValue : "";
    return computeShadowOverlayState(effectiveDraft, step.expectedLocalized);
  }, [draftValue, isOnTargetCell, step]);

  // Only scroll container if target cell is genuinely outside safe sticky-header visible area
  useEffect(() => {
    if (!step || minimized || !isOnTargetSheet) return;
    const container = containerRef.current;
    if (!container) return;
    const targetEl = container.querySelector<HTMLElement>(`[data-cell-addr="${step.targetCell}"]`);
    if (!targetEl) return;

    const cRect = container.getBoundingClientRect();
    const tRect = targetEl.getBoundingClientRect();
    const safeTop = cRect.top + 32;
    const safeBottom = cRect.bottom - 10;
    const safeLeft = cRect.left + 44;
    const safeRight = cRect.right - 10;

    let deltaTop = 0;
    if (tRect.top < safeTop) {
      deltaTop = tRect.top - safeTop - 8;
    } else if (tRect.bottom > safeBottom) {
      deltaTop = tRect.bottom - safeBottom + 12;
    }

    let deltaLeft = 0;
    if (tRect.left < safeLeft) {
      deltaLeft = tRect.left - safeLeft - 8;
    } else if (tRect.right > safeRight) {
      deltaLeft = tRect.right - safeRight + 12;
    }

    if ((deltaTop !== 0 || deltaLeft !== 0) && typeof container.scrollBy === "function") {
      container.scrollBy({ top: deltaTop, left: deltaLeft, behavior: "smooth" });
    }
  }, [containerRef, isOnTargetSheet, minimized, step]);

  // 4-way non-occluding viewport-relative anchoring (never covers target cell, never clips below viewport)
  useLayoutEffect(() => {
    if (!step || minimized || !isOnTargetSheet) return;
    const container = containerRef.current;
    if (!container) return;

    const computePos = () => {
      const cRect = container.getBoundingClientRect();
      const viewW = container.clientWidth;
      const viewH = container.clientHeight;
      if (viewW <= 0 || viewH <= 0) return;

      const pad = 10;
      const headerSafeTop = 34; // sticky column headers
      const rowSafeLeft = 46; // sticky row numbers
      const gap = 12;

      const targetEl = container.querySelector<HTMLElement>(`[data-cell-addr="${step.targetCell}"]`);
      if (!targetEl) {
        const fallbackW = Math.min(356, Math.max(260, viewW - pad * 2));
        setLayout({
          left: Math.max(pad, viewW - fallbackW - pad),
          top: headerSafeTop + 6,
          width: fallbackW,
          maxHeight: Math.max(160, viewH - headerSafeTop - pad * 2),
          placement: "below",
          arrowOffset: 40,
          visible: true,
        });
        return;
      }

      const tRect = targetEl.getBoundingClientRect();
      const cellLeft = tRect.left - cRect.left;
      const cellRight = cellLeft + tRect.width;
      const cellTop = tRect.top - cRect.top;
      const cellBottom = cellTop + tRect.height;
      const cellCenterX = cellLeft + tRect.width / 2;
      const cellCenterY = cellTop + tRect.height / 2;

      const popupW = Math.min(360, Math.max(260, viewW - pad * 2));
      const measuredH = popupRef.current?.scrollHeight ?? (detailsExpanded ? 340 : 210);

      const spaceBelow = viewH - pad - (cellBottom + gap);
      const spaceAbove = cellTop - gap - headerSafeTop;
      const spaceRight = viewW - pad - (cellRight + gap);
      const spaceLeft = cellLeft - gap - rowSafeLeft;

      let placement: AnchorPlacement = "below";
      // Prefer docking to empty right columns when right-side height gives better clearance OR FormulaBar dropdown is open
      const preferRightDock =
        spaceRight >= 288 &&
        viewH >= 280 &&
        (spaceBelow < measuredH + 14 || (isEditing && cellTop < 260) || cellRight < viewW * 0.62);

      if (preferRightDock) {
        placement = "right";
      } else if (spaceBelow >= Math.min(measuredH, 230) || (spaceBelow >= spaceAbove && spaceBelow >= 170)) {
        placement = "below";
      } else if (spaceRight >= 280 && viewH >= 260) {
        placement = "right";
      } else if (spaceAbove >= 190) {
        placement = "above";
      } else if (spaceLeft >= 280 && viewH >= 260) {
        placement = "left";
      } else {
        placement = spaceBelow >= spaceAbove ? "below" : "above";
      }

      let left = pad;
      let top = headerSafeTop;
      let finalW = popupW;
      let maxAllowedH = viewH - headerSafeTop - pad;
      let arrowOffset = 36;

      if (placement === "right") {
        finalW = Math.min(360, Math.max(264, spaceRight));
        left = Math.max(rowSafeLeft, Math.min(viewW - finalW - pad, cellRight + gap));
        maxAllowedH = Math.max(180, viewH - headerSafeTop - pad);
        const effH = Math.min(measuredH, maxAllowedH);
        const rawTop = cellCenterY - Math.min(effH * 0.25, 76);
        top = Math.max(headerSafeTop, Math.min(rawTop, Math.max(headerSafeTop, viewH - pad - effH)));
        arrowOffset = Math.max(22, Math.min(effH - 26, cellCenterY - top));
      } else if (placement === "left") {
        finalW = Math.min(360, Math.max(264, spaceLeft));
        left = Math.max(rowSafeLeft, cellLeft - gap - finalW);
        maxAllowedH = Math.max(180, viewH - headerSafeTop - pad);
        const effH = Math.min(measuredH, maxAllowedH);
        const rawTop = cellCenterY - Math.min(effH * 0.25, 76);
        top = Math.max(headerSafeTop, Math.min(rawTop, Math.max(headerSafeTop, viewH - pad - effH)));
        arrowOffset = Math.max(22, Math.min(effH - 26, cellCenterY - top));
      } else if (placement === "below") {
        const rawLeft = cellCenterX - finalW * 0.28;
        left = Math.max(pad, Math.min(rawLeft, Math.max(pad, viewW - pad - finalW)));
        top = Math.max(headerSafeTop, cellBottom + gap);
        maxAllowedH = Math.max(150, viewH - pad - top);
        arrowOffset = Math.max(20, Math.min(finalW - 24, cellCenterX - left));
      } else {
        // placement === "above" — strictly stay ABOVE cellTop - gap so target cell is NEVER covered!
        const rawLeft = cellCenterX - finalW * 0.28;
        left = Math.max(pad, Math.min(rawLeft, Math.max(pad, viewW - pad - finalW)));
        maxAllowedH = Math.max(150, cellTop - gap - headerSafeTop);
        const effH = Math.min(measuredH, maxAllowedH);
        top = Math.max(headerSafeTop, cellTop - gap - effH);
        arrowOffset = Math.max(20, Math.min(finalW - 24, cellCenterX - left));
      }

      setLayout({
        left: Math.round(left),
        top: Math.round(top),
        width: Math.round(finalW),
        maxHeight: Math.round(maxAllowedH),
        placement,
        arrowOffset: Math.round(arrowOffset),
        visible: true,
      });
    };

    const raf = requestAnimationFrame(computePos);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(computePos) : null;
    ro?.observe(container);
    if (popupRef.current) ro?.observe(popupRef.current);
    container.addEventListener("scroll", computePos, { passive: true });
    window.addEventListener("resize", computePos);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      container.removeEventListener("scroll", computePos);
      window.removeEventListener("resize", computePos);
    };
  }, [containerRef, detailsExpanded, isEditing, isOnTargetSheet, minimized, revision, step, steps.length]);

  if (!step) return null;

  const bariMood: BariMood = allStepsDone
    ? "celebrating"
    : step.isCompleted || shadowState?.status === "complete"
      ? "cheering"
      : shadowState?.status === "diverged"
        ? "encouraging"
        : isEditing || isOnTargetCell
          ? "thinking"
          : "waving";

  const autofillDest = step.autofillRange?.split(":")[1] ?? step.targetCell;

  // Minimized Corner Pill (pinned cleanly to visible grid bottom-right without affecting scroll)
  if (minimized) {
    return (
      <div className="pointer-events-auto absolute right-3 bottom-3 z-30">
        <button
          type="button"
          onClick={() => setMinimized(false)}
          className="inline-flex items-center gap-2 rounded-full border-2 border-[var(--color-primary)] bg-[var(--color-card)] py-1.5 pr-3.5 pl-2 text-xs font-bold text-[var(--color-foreground)] shadow-xl transition-transform hover:scale-[1.02]"
        >
          <BariMascot mood={bariMood} size="sm" />
          <div className="text-left">
            <div className="text-[10px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
              Mode Tutorial · Langkah {step.stepNumber}/{step.totalSteps}
            </div>
            <div className="tabular-cell text-xs font-bold">
              Buka Panduan Bari ({step.sheetName}!{step.targetCell})
            </div>
          </div>
        </button>
      </div>
    );
  }

  // Off-sheet compact non-blocking banner (so user can inspect/POINT-click cells on Master/MutasiBank sheets!)
  if (!isOnTargetSheet) {
    return (
      <div className="pointer-events-auto absolute top-2.5 right-3 z-30 max-w-xs rounded-2xl border-2 border-[var(--color-primary)] bg-[var(--color-card)] p-3 shadow-2xl">
        <div className="flex items-start gap-2.5">
          <div className="shrink-0">
            <BariMascot mood={isEditing ? "thinking" : "waving"} size="sm" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
              Bari Tutorial · Sheet Referensi ({activeSheet})
            </div>
            <p className="mt-0.5 text-xs leading-snug text-[var(--color-foreground)]">
              {isEditing
                ? `Kamu sedang melihat sheet ${activeSheet} saat mengetik rumus untuk ${step.sheetName}!${step.targetCell}. Klik sel referensi atau kembali ke sheet target.`
                : `Langkah ${step.stepNumber}/${step.totalSteps} dikerjakan di sheet ${step.sheetName} sel ${step.targetCell}.`}
            </p>
            <div className="mt-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onFocusTargetCell(step.sheetName, step.targetCell)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--color-primary)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--color-on-primary)] hover:opacity-95"
              >
                <Crosshair className="h-3 w-3" />
                <span>Pindah ke {step.sheetName}!{step.targetCell}</span>
              </button>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                aria-label="Kecilkan pop-up Bari"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={popupRef}
      style={{
        left: `${layout.left}px`,
        top: `${layout.top}px`,
        width: `${layout.width}px`,
        maxHeight: `${layout.maxHeight}px`,
        opacity: layout.visible ? 1 : 0,
      }}
      role="region"
      aria-label={`Panduan Tutorial Bari untuk sel ${step.targetCell}`}
      className="pointer-events-auto absolute z-30 hidden flex-col rounded-2xl border-2 border-[var(--color-primary)] bg-[var(--color-card)] shadow-2xl transition-[left,top,opacity] duration-150 ease-out md:flex"
    >
      {/* 4-Way Directional Caret Pointing Directly to the Target Cell */}
      {layout.placement === "below" && (
        <div
          aria-hidden="true"
          style={{ left: `${layout.arrowOffset - 7}px` }}
          className="absolute -top-[8px] h-3.5 w-3.5 rotate-45 border-t-2 border-l-2 border-[var(--color-primary)] bg-[var(--color-card)]"
        />
      )}
      {layout.placement === "above" && (
        <div
          aria-hidden="true"
          style={{ left: `${layout.arrowOffset - 7}px` }}
          className="absolute -bottom-[8px] h-3.5 w-3.5 rotate-45 border-r-2 border-b-2 border-[var(--color-primary)] bg-[var(--color-card)]"
        />
      )}
      {layout.placement === "right" && (
        <div
          aria-hidden="true"
          style={{ top: `${layout.arrowOffset - 7}px` }}
          className="absolute -left-[8px] h-3.5 w-3.5 rotate-45 border-b-2 border-l-2 border-[var(--color-primary)] bg-[var(--color-card)]"
        />
      )}
      {layout.placement === "left" && (
        <div
          aria-hidden="true"
          style={{ top: `${layout.arrowOffset - 7}px` }}
          className="absolute -right-[8px] h-3.5 w-3.5 rotate-45 border-t-2 border-r-2 border-[var(--color-primary)] bg-[var(--color-card)]"
        />
      )}

      {/* Header Strip: Bari + Exact Sheet / Column / Row Badge + Controls */}
      <motion.div
        key={step.id}
        initial={{ opacity: 0.7 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16 }}
        className="flex items-start gap-2.5 rounded-t-2xl border-b border-[var(--color-border)] bg-[var(--color-primary)]/8 px-3.5 py-2.5"
      >
        <div className="shrink-0">
          <BariMascot mood={bariMood} size="sm" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-on-primary)] uppercase">
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Bari Tutorial · {step.stepNumber}/{step.totalSteps}</span>
            </span>
            <span className="tabular-cell rounded-full border border-[var(--color-primary)]/40 bg-[var(--color-card)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-primary)]">
              {step.sheetName}!{step.targetCell} (Kol {step.colLabel} · Baris {step.rowNumber})
            </span>
          </div>

          <p className="mt-1 text-xs leading-snug font-bold text-[var(--color-foreground)]">
            {allStepsDone
              ? "Mantap! Seluruh sel target sudah terisi — tinggal klik Periksa untuk verifikasi AST 5 Dimensi!"
              : step.actionHeadlineId}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMinimized(true)}
          title="Kecilkan pop-up Bari agar grid lebih lega"
          aria-label="Kecilkan pop-up panduan Bari"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
      </motion.div>

      {/* Scrollable Body (strictly bounded by flex-1 min-h-0 inside maxHeight so footer/CTA NEVER clip!) */}
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3.5 py-2.5">
        {/* Shadow Formula Live Tracker (for type_formula steps) */}
        {step.kind === "type_formula" && shadowState && (
          <div className="rounded-xl border border-[var(--color-primary)]/35 bg-[var(--color-background)] p-2.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase">
              <span className="whitespace-nowrap text-[var(--color-primary)]">
                Bayangan · {step.targetCell}
              </span>
              <span
                className={cn(
                  "tabular-cell whitespace-nowrap",
                  shadowState.status === "complete"
                    ? "text-[var(--color-success)]"
                    : shadowState.status === "diverged"
                      ? "text-[var(--color-warning)]"
                      : "text-[var(--color-muted-foreground)]"
                )}
              >
                {shadowState.status === "complete"
                  ? "100% Cocok · Enter!"
                  : shadowState.status === "matching"
                    ? `${shadowState.progressPct}% cocok`
                    : shadowState.status === "diverged"
                      ? "Cek bayangan"
                      : "Siap diketik"}
              </span>
            </div>

            {/* Character-by-character Highlighted Formula + Ghost Remaining */}
            <div className="tabular-cell mt-1.5 overflow-x-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-sheet-surface)] px-2.5 py-1.5 text-xs whitespace-nowrap">
              {shadowState.status === "diverged" ? (
                <>
                  <span className="font-bold text-[var(--color-success)]">
                    {shadowState.matchedPrefix}
                  </span>
                  <span className="font-semibold italic text-[var(--color-primary)]/65">
                    {shadowState.remainingGhost}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-bold text-[var(--color-success)]">
                    {shadowState.matchedPrefix}
                  </span>
                  <span className="font-medium italic text-[var(--color-muted-foreground)]/70">
                    {shadowState.remainingGhost}
                  </span>
                </>
              )}
            </div>

            {/* Live Typing Progress Bar */}
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-muted)]">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-150",
                  shadowState.status === "complete"
                    ? "bg-[var(--color-success)]"
                    : shadowState.status === "diverged"
                      ? "bg-[var(--color-warning)]"
                      : "bg-[var(--color-primary)]"
                )}
                style={{ width: `${shadowState.progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Autofill Visual Banner */}
        {step.kind === "autofill" && step.autofillRange && (
          <div className="rounded-xl border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/10 p-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[var(--color-accent)]">
              <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rentang Autofill: {step.autofillRange}</span>
            </div>
            <p className="mt-1 leading-relaxed text-[var(--color-foreground)]">
              Seret kotak kecil <strong>Fill Handle</strong> di sudut kanan bawah sel{" "}
              <code className="tabular-cell font-bold">{step.targetCell}</code> sampai{" "}
              <code className="tabular-cell font-bold">{autofillDest}</code> — atau klik tombol{" "}
              <strong>Terapkan Autofill</strong> di bawah.
            </p>
          </div>
        )}

        {/* Clear Cell Banner (#SPILL! Clinic) */}
        {step.kind === "clear_cell" && (
          <div className="rounded-xl border border-[var(--color-destructive)]/40 bg-[var(--color-destructive)]/10 p-2.5 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[var(--color-destructive)]">
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hapus Sel Penghalang {step.targetCell}</span>
            </div>
            <p className="mt-1 leading-relaxed text-[var(--color-foreground)]">
              Sel ini menghalangi jalur tumpahan (spill) Dynamic Array. Klik sel{" "}
              <code className="tabular-cell font-bold">{step.targetCell}</code> lalu tekan{" "}
              <kbd className="tabular-cell rounded border border-[var(--color-border)] bg-[var(--color-card)] px-1 py-0.5 text-[10px] font-bold">
                Delete
              </kbd>{" "}
              atau klik tombol <strong>Kosongkan Sel</strong> di bawah.
            </p>
          </div>
        )}

        {/* Deep Pedagogical Breakdown Accordion ("Pahami Operasi & Kegunaannya") */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-background)]">
          <button
            type="button"
            onClick={() => setDetailsExpanded((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] font-bold text-[var(--color-foreground)]"
          >
            <span className="flex items-center gap-1.5 tracking-wider text-[var(--color-primary)] uppercase">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pahami Operasi, Arti Rumus &amp; Gunanya</span>
            </span>
            {detailsExpanded ? (
              <ChevronUp className="h-3.5 w-3.5 text-[var(--color-muted-foreground)]" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-[var(--color-muted-foreground)]" />
            )}
          </button>

          {detailsExpanded && (
            <div className="space-y-2.5 border-t border-[var(--color-border)] px-3 py-2.5 text-xs">
              {/* 1. Operasi ini untuk apa & gunanya apa */}
              <div>
                <span className="text-[10px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
                  1. Untuk Apa Operasi Ini?
                </span>
                <p className="mt-0.5 leading-relaxed text-[var(--color-foreground)]">
                  {step.whyOperationId}
                </p>
              </div>

              {/* 2. Persamaan Matematika & Contoh Kasus Ini */}
              <div className="rounded-lg border border-[var(--color-primary)]/25 bg-[var(--color-card)] px-2.5 py-2">
                <div className="flex items-center gap-1 text-[10px] font-bold text-[var(--color-muted-foreground)] uppercase">
                  <Calculator className="h-3 w-3 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>2. Logika Matematika &amp; Hitungan Sel Ini</span>
                </div>
                <code className="tabular-cell mt-0.5 block text-[11px] font-bold text-[var(--color-foreground)]">
                  {step.mathEquationDisplay}
                </code>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-muted-foreground)]">
                  {step.workedExampleId}
                </p>
              </div>

              {/* 3. Bedah Tiap Bagian Rumus */}
              {step.tokenExplanations.length > 0 && (
                <div>
                  <span className="text-[10px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
                    3. Bedah Tiap Bagian Rumus
                  </span>
                  <div className="mt-1 space-y-1">
                    {step.tokenExplanations.map((tok) => (
                      <div
                        key={tok.token}
                        className="rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2 py-1.5 text-[11px]"
                      >
                        <code className="tabular-cell font-bold text-[var(--color-primary)]">
                          {tok.token}
                        </code>
                        <span className="ml-1.5 leading-snug text-[var(--color-foreground)]">
                          — {tok.roleId}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Urutan Eksekusi Excel */}
              {step.executionStepsId.length > 0 && (
                <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2.5 py-2">
                  <div className="flex items-center gap-1 text-[10px] font-bold text-[var(--color-primary)] uppercase">
                    <ListOrdered className="h-3 w-3" aria-hidden="true" />
                    <span>4. Urutan Kerja Excel</span>
                  </div>
                  <ol className="mt-1 space-y-1 text-[11px] text-[var(--color-foreground)]">
                    {step.executionStepsId.map((exStep, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="tabular-cell mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)]/15 text-[10px] font-bold text-[var(--color-primary)]">
                          {i + 1}
                        </span>
                        <span className="leading-snug">{exStep}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* 5. Gunanya di Dunia Kerja & Jebakan Umum */}
              <div className="rounded-lg border border-[var(--color-warning)]/35 bg-[var(--color-warning)]/10 p-2 text-[11px] leading-relaxed text-[var(--color-foreground)]">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]"
                    aria-hidden="true"
                  />
                  <div>
                    <strong>Jebakan Umum: </strong>
                    {step.pitfallWarningId}
                  </div>
                </div>
                <div className="mt-1 border-t border-[var(--color-warning)]/25 pt-1 text-[var(--color-muted-foreground)]">
                  <strong className="text-[var(--color-foreground)]">Dipakai Kerja Untuk: </strong>
                  {step.realWorldUseCaseId}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenDeepTheory}
                className="text-[11px] font-bold text-[var(--color-primary)] hover:underline"
              >
                Buka Materi &amp; Persamaan Lengkap di Panel Kiri →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Pinned Contextual Action Button (always visible without scrolling!) */}
      <div className="border-t border-[var(--color-border)] bg-[var(--color-card)] px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {allStepsDone ? (
            <button
              type="button"
              onClick={onRunGrader}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-success)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-success)] shadow-xs transition-opacity hover:opacity-95"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Semua Siap! Klik Periksa Sekarang</span>
            </button>
          ) : step.kind === "autofill" ? (
            steps[safeIdx - 1] && !steps[safeIdx - 1].isCompleted ? (
              <button
                type="button"
                onClick={() => onSelectStep(safeIdx - 1)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-95"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>Tulis Rumus di {step.targetCell} Terlebih Dahulu</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onApplyAutofill(step.targetCell, autofillDest)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-accent)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-accent)] transition-opacity hover:opacity-95"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                <span>Terapkan Autofill {step.autofillRange} (Ctrl+D)</span>
              </button>
            )
          ) : !isOnTargetCell ? (
            <button
              type="button"
              onClick={() => onFocusTargetCell(step.sheetName, step.targetCell)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-95"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>Arahkan ke Sel {step.targetCell}</span>
            </button>
          ) : step.kind === "clear_cell" ? (
            <button
              type="button"
              onClick={() => onClearTargetCell(step.sheetName, step.targetCell)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-destructive)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-destructive)] transition-opacity hover:opacity-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Kosongkan Sel {step.targetCell} (Delete)</span>
            </button>
          ) : !isEditing ? (
            <button
              type="button"
              onClick={() => onStartTypingTarget(step.sheetName, step.targetCell)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3.5 py-2 text-xs font-bold text-[var(--color-on-primary)] transition-opacity hover:opacity-95"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Mulai Ketik di {step.targetCell}</span>
            </button>
          ) : (
            <div className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 px-3 py-1.5 text-[11px] font-bold text-[var(--color-primary)]">
              {shadowState?.status === "complete" ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-success)]" />
                  <span className="text-[var(--color-success)]">
                    Rumus cocok! Tekan Enter untuk simpan
                  </span>
                </>
              ) : (
                <span>Sedang mengetik di {step.targetCell} — ikuti huruf bayangan</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer: Step Stepper */}
      {steps.length > 1 && (
        <div className="flex items-center justify-between rounded-b-2xl border-t border-[var(--color-border)] bg-[var(--color-muted)]/40 px-3 py-1.5 text-[11px]">
          <button
            type="button"
            disabled={safeIdx === 0}
            onClick={() => onSelectStep(Math.max(0, safeIdx - 1))}
            className="inline-flex items-center gap-0.5 font-semibold text-[var(--color-foreground)] disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Sebelumnya</span>
          </button>

          <div className="flex items-center gap-1">
            {steps.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Langkah ${idx + 1}: ${s.targetCell}`}
                onClick={() => onSelectStep(idx)}
                className={cn(
                  "h-2 rounded-full transition-all",
                  idx === safeIdx
                    ? "w-5 bg-[var(--color-primary)]"
                    : s.isCompleted
                      ? "w-2 bg-[var(--color-success)]"
                      : "w-2 bg-[var(--color-border)]"
                )}
              />
            ))}
          </div>

          <button
            type="button"
            disabled={safeIdx >= steps.length - 1}
            onClick={() => onSelectStep(Math.min(steps.length - 1, safeIdx + 1))}
            className="inline-flex items-center gap-0.5 font-semibold text-[var(--color-foreground)] disabled:opacity-35"
          >
            <span>Berikutnya</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Compact docked Tutorial strip rendered outside the Grid on mobile (< 768px)
 * so floating popups never cover spreadsheet cells on small screens.
 */
export function TutorialMobileStrip({
  steps,
  currentStepIdx,
  isEditing,
  draftValue,
  onSelectStep,
  onStartTypingTarget,
  onApplyAutofill,
  onClearTargetCell,
  onRunGrader,
}: Pick<
  TutorialCellPopupProps,
  | "steps"
  | "currentStepIdx"
  | "isEditing"
  | "draftValue"
  | "onSelectStep"
  | "onStartTypingTarget"
  | "onApplyAutofill"
  | "onClearTargetCell"
  | "onRunGrader"
>) {
  const [expanded, setExpanded] = useState(false);
  const safeIdx = Math.max(0, Math.min(currentStepIdx, Math.max(0, steps.length - 1)));
  const step = steps[safeIdx];
  if (!step) return null;

  const allDone = steps.every((s) => s.isCompleted);
  const autofillDest = step.autofillRange?.split(":")[1] ?? step.targetCell;

  return (
    <div className="shrink-0 border-b border-[var(--color-primary)]/30 bg-[var(--color-primary)]/8 px-2.5 py-2 md:hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="shrink-0">
            <BariMascot mood={allDone ? "celebrating" : isEditing ? "thinking" : "waving"} size="sm" />
          </div>
          <div className="min-w-0">
            <div className="tabular-cell flex items-center gap-1.5 text-[10px] font-bold text-[var(--color-primary)] uppercase">
              <span>Bari {step.stepNumber}/{step.totalSteps}</span>
              <span>· {step.sheetName}!{step.targetCell}</span>
            </div>
            {step.kind === "type_formula" && (
              <div className="tabular-cell truncate text-[11px] font-semibold italic text-[var(--color-foreground)]">
                {draftValue ? draftValue : step.expectedLocalized}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {allDone ? (
            <button
              type="button"
              onClick={onRunGrader}
              className="rounded-lg bg-[var(--color-success)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--color-on-success)]"
            >
              Periksa
            </button>
          ) : step.kind === "autofill" ? (
            <button
              type="button"
              onClick={() => onApplyAutofill(step.targetCell, autofillDest)}
              className="rounded-lg bg-[var(--color-accent)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--color-on-accent)]"
            >
              Autofill
            </button>
          ) : step.kind === "clear_cell" ? (
            <button
              type="button"
              onClick={() => onClearTargetCell(step.sheetName, step.targetCell)}
              className="rounded-lg bg-[var(--color-destructive)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--color-on-destructive)]"
            >
              Hapus
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStartTypingTarget(step.sheetName, step.targetCell)}
              className="rounded-lg bg-[var(--color-primary)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--color-on-primary)]"
            >
              {isEditing ? "Mengetik..." : "Ketik"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Ringkas panduan Bari" : "Lihat alasan operasi"}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)]"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-2 space-y-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-2.5 text-[11px]">
          <p className="font-bold text-[var(--color-foreground)]">{step.actionHeadlineId}</p>
          <p className="leading-relaxed text-[var(--color-muted-foreground)]">{step.whyOperationId}</p>
          <code className="tabular-cell block rounded bg-[var(--color-background)] px-2 py-1 font-semibold text-[var(--color-primary)]">
            {step.mathEquationDisplay}
          </code>
          {steps.length > 1 && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => onSelectStep(Math.max(0, safeIdx - 1))}
                className="font-semibold disabled:opacity-40"
              >
                ← Sebelumnya
              </button>
              <button
                type="button"
                disabled={safeIdx >= steps.length - 1}
                onClick={() => onSelectStep(Math.min(steps.length - 1, safeIdx + 1))}
                className="font-semibold text-[var(--color-primary)] disabled:opacity-40"
              >
                Berikutnya →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
