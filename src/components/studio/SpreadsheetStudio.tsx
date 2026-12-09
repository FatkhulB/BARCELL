"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Bot,
  CheckCircle2,
  Download,
  GitBranch,
  Info,
  Microscope,
  Play,
  Redo2,
  RotateCcw,
  Sparkles,
  Star,
  Stethoscope,
  Undo2,
  XCircle,
} from "lucide-react";
import { playTactileSound } from "@/lib/audio";
import {
  cycleF4AtCursor,
  expandRange,
  formatCellAddress,
  parseCellAddress,
  shiftFormulaReferences,
} from "@/lib/engine/cell-coords";
import { extractFormulaReferences } from "@/lib/engine/formula-ast";
import { cloneWorkbook, gradeMissionSubmission, valuesMatch } from "@/lib/engine/grader";
import {
  canonicalToLocalized,
  localizeEmbeddedFormulas,
  localizeToCanonical,
} from "@/lib/engine/regional-lexer";
import type { ArgSeparator, GradeResult, MissionDefinition, WorkbookSnapshot } from "@/lib/engine/types";
import {
  buildXRaySteps,
  evaluateWorkbook,
  getCellDependents,
} from "@/lib/engine/workbook-engine";
import { exportWorkbookToXlsx } from "@/lib/engine/xlsx-pipeline";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";
import { BariCompanionBanner, BariMascot, type BariMood } from "@/components/mascot/BariMascot";
import { CelebrationBurst } from "@/components/motion/MotionPrimitives";
import { DeepConceptPanel } from "./DeepConceptPanel";
import { FormulaBar } from "./FormulaBar";
import { FormulaXRayDrawer } from "./FormulaXRayDrawer";
import { MobileSmartFormulaDeck } from "./MobileSmartFormulaDeck";
import { SpreadsheetGrid } from "./SpreadsheetGrid";

interface SpreadsheetStudioProps {
  mission: MissionDefinition;
  nextMissionHref?: string;
  nextMissionTitle?: string;
  isMockExam?: boolean;
  initialSnapshot?: WorkbookSnapshot;
  onWorkbookChange?: (wb: WorkbookSnapshot) => void;
  onExamGraded?: (result: GradeResult) => void;
}

function formatCrossSheetPrefix(sheetName: string): string {
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(sheetName)) {
    return `${sheetName}!`;
  }
  return `'${sheetName.replace(/'/g, "''")}'!`;
}

/**
 * Renders lightweight inline markdown (`**bold**` and `` `code` ``) with regional formula localization
 * so mission briefs and step instructions never display raw backticks or asterisks.
 */
function renderInlineRichText(raw: string, sep: ArgSeparator): React.ReactNode {
  const localized = localizeEmbeddedFormulas(raw, sep);
  const parts = localized.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--color-foreground)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="tabular-cell rounded bg-[var(--color-muted)] px-1 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function SpreadsheetStudio({
  mission,
  nextMissionHref,
  nextMissionTitle,
  isMockExam = false,
  initialSnapshot,
  onWorkbookChange,
  onExamGraded,
}: SpreadsheetStudioProps) {
  const {
    hydrated,
    preferences,
    workbooks,
    updatePreferences,
    recordMissionResult,
    saveWorkbookDraft,
  } = useBarcellStore();
  const sep = preferences.argSeparator;

  const [workbook, setWorkbook] = useState<WorkbookSnapshot>(() =>
    cloneWorkbook(initialSnapshot ?? mission.initialWorkbook)
  );
  const [undoStack, setUndoStack] = useState<WorkbookSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<WorkbookSnapshot[]>([]);
  const [activeSheet, setActiveSheet] = useState(
    (initialSnapshot ?? mission.initialWorkbook).activeSheet
  );
  const [activeCell, setActiveCell] = useState(
    mission.gradingRules.targetCells[0] ?? "A1"
  );
  const [selectionEnd, setSelectionEnd] = useState<string>(
    mission.gradingRules.targetCells[0] ?? "A1"
  );
  const [isEditing, setIsEditing] = useState(false);
  const [editingOrigin, setEditingOrigin] = useState<{ sheet: string; cell: string } | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [cursorPos, setCursorPos] = useState(0);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [showDependents, setShowDependents] = useState(false);
  const [showConnectors, setShowConnectors] = useState(true);
  const [errorShake, setErrorShake] = useState(false);
  const [revision, setRevision] = useState(0);
  const [gradeResult, setGradeResult] = useState<GradeResult | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [osKeyboardOpen, setOsKeyboardOpen] = useState(false);
  const [mobileBriefExpanded, setMobileBriefExpanded] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  // Barcell Sensei Socratic Hint Drawer state
  const [senseiOpen, setSenseiOpen] = useState(false);
  const [senseiStage, setSenseiStage] = useState<0 | 1 | 2 | 3>(0);
  const [senseiHints, setSenseiHints] = useState<string[]>([]);
  const [senseiLoading, setSenseiLoading] = useState(false);

  // Broken Sheet Clinic root-cause quiz state
  const [clinicAnswerIdx, setClinicAnswerIdx] = useState<number | null>(null);
  const [leftTab, setLeftTab] = useState<"practice" | "theory">("practice");

  const formulaInputRef = useRef<HTMLInputElement>(null);
  const briefPaneRef = useRef<HTMLDivElement>(null);
  const sheetTabsRef = useRef<HTMLDivElement>(null);
  const restoredMissionIdRef = useRef<string | null>(null);
  const userMutatedRef = useRef(false);
  const initialSnapshotRef = useRef(initialSnapshot);
  initialSnapshotRef.current = initialSnapshot;

  // Detect <768px mobile viewport so FormulaBar switches inputMode="none" when Smart Deck is active
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Reset studio state only when switching to a different mission (never on live draft callbacks)
  useEffect(() => {
    const fresh = cloneWorkbook(initialSnapshotRef.current ?? mission.initialWorkbook);
    setWorkbook(fresh);
    setUndoStack([]);
    setRedoStack([]);
    setActiveSheet(fresh.activeSheet);
    const firstTarget = mission.gradingRules.targetCells[0] ?? "A1";
    setActiveCell(firstTarget);
    setSelectionEnd(firstTarget);
    setIsEditing(false);
    setEditingOrigin(null);
    setGradeResult(null);
    setShowCelebration(false);
    setSenseiStage(0);
    setSenseiHints([]);
    setClinicAnswerIdx(null);
    restoredMissionIdRef.current = null;
    userMutatedRef.current = false;
    setRevision((r) => r + 1);
  }, [mission]);

  // Hydrate previously saved IndexedDB / cloud workbook draft for non-exam missions
  useEffect(() => {
    if (isMockExam || initialSnapshot || !hydrated || userMutatedRef.current) return;
    if (restoredMissionIdRef.current === mission.id) return;
    restoredMissionIdRef.current = mission.id;
    const saved = workbooks[mission.id]?.snapshot;
    if (!saved || !Array.isArray(saved.sheets) || saved.sheets.length === 0) return;
    const expectedSheets = mission.initialWorkbook.sheets.map((s) => s.name);
    const savedNames = new Set(saved.sheets.map((s) => s.name));
    if (expectedSheets.every((name) => savedNames.has(name))) {
      setWorkbook(cloneWorkbook(saved));
      setRevision((r) => r + 1);
    }
  }, [hydrated, initialSnapshot, isMockExam, mission.id, mission.initialWorkbook.sheets, workbooks]);

  const evaluated = useMemo(
    () => evaluateWorkbook(workbook, sep),
    [workbook, sep]
  );

  const currentEvalSheet = evaluated.sheets[activeSheet] ?? Object.values(evaluated.sheets)[0];

  // Sync draft display value whenever active cell, sheet, workbook, or regional sep changes
  useEffect(() => {
    if (isEditing) return;
    const rawSheet = workbook.sheets.find((s) => s.name === activeSheet);
    const raw = rawSheet?.cells[activeCell]?.raw;
    let nextDraft = "";
    if (raw === null || raw === undefined) {
      nextDraft = "";
    } else if (typeof raw === "string" && raw.trim().startsWith("=")) {
      nextDraft = canonicalToLocalized(raw.trim(), sep);
    } else {
      nextDraft = String(raw);
    }
    setDraftValue(nextDraft);
    setCursorPos(nextDraft.length);
  }, [activeCell, activeSheet, isEditing, sep, workbook]);

  // Detect POINT mode (clicking a cell inserts its coordinate when typing after = ( , ; : + - * / & < >)
  const isPointMode = useMemo(() => {
    if (!isEditing || !draftValue.startsWith("=")) return false;
    const safePos = Math.max(0, Math.min(cursorPos, draftValue.length));
    const before = draftValue.slice(0, safePos);
    return /[=(,;:+*/&<>-]\s*$/.test(before);
  }, [cursorPos, draftValue, isEditing]);

  // Extract formula references for colorblind-safe highlights + SVG Data-Flow Connectors
  const { refs: formulaRefs, overflowCount } = useMemo(() => {
    const originSheet = editingOrigin?.sheet ?? activeSheet;
    const formulaSource = isEditing
      ? localizeToCanonical(draftValue, sep)
      : (() => {
          const raw = workbook.sheets.find((s) => s.name === activeSheet)?.cells[activeCell]?.raw;
          return typeof raw === "string" ? raw : "";
        })();
    if (!formulaSource.trim().startsWith("=")) return { refs: [], overflowCount: 0 };
    return extractFormulaReferences(formulaSource.trim(), originSheet);
  }, [activeCell, activeSheet, draftValue, editingOrigin?.sheet, isEditing, sep, workbook]);

  const dependents = useMemo(
    () => getCellDependents(workbook, activeSheet, activeCell),
    [activeCell, activeSheet, workbook]
  );

  const xraySteps = useMemo(() => {
    if (!xrayOpen) return [];
    return buildXRaySteps(workbook, activeSheet, activeCell, sep);
  }, [activeCell, activeSheet, sep, workbook, xrayOpen]);

  const targetCellsSet = useMemo(
    () => new Set(mission.gradingRules.targetCells),
    [mission.gradingRules.targetCells]
  );

  const persistWorkbookSnapshot = useCallback(
    (nextWb: WorkbookSnapshot) => {
      onWorkbookChange?.(nextWb);
      if (!isMockExam) {
        saveWorkbookDraft(mission.id, nextWb);
      }
    },
    [isMockExam, mission.id, onWorkbookChange, saveWorkbookDraft]
  );

  const pushWorkbookMutation = useCallback(
    (mutator: (draft: WorkbookSnapshot) => void) => {
      userMutatedRef.current = true;
      const previous = cloneWorkbook(workbook);
      const next = cloneWorkbook(workbook);
      mutator(next);
      setUndoStack((u) => [...u.slice(-99), previous]);
      setRedoStack([]);
      setWorkbook(next);
      setRevision((r) => r + 1);
      persistWorkbookSnapshot(next);
    },
    [persistWorkbookSnapshot, workbook]
  );

  const beginEditing = useCallback(
    (nextDraft?: string, nextCursor?: number) => {
      if (!isEditing) {
        setEditingOrigin({ sheet: activeSheet, cell: activeCell });
        setIsEditing(true);
      }
      if (nextDraft !== undefined) {
        setDraftValue(nextDraft);
        setCursorPos(nextCursor ?? nextDraft.length);
      }
    },
    [activeCell, activeSheet, isEditing]
  );

  const commitDraft = useCallback(
    (moveAfter?: "down" | "right" | "up" | "left") => {
      const targetSheet = editingOrigin?.sheet ?? activeSheet;
      const targetCell = editingOrigin?.cell ?? activeCell;
      const trimmed = draftValue.trim();
      let parsedRaw: string | number | boolean | null = null;
      if (trimmed === "") {
        parsedRaw = null;
      } else if (trimmed.startsWith("=")) {
        parsedRaw = localizeToCanonical(trimmed, sep);
      } else if (/^-?[0-9]+(?:[.,][0-9]+)?$/.test(trimmed)) {
        const normNum = sep === ";" ? trimmed.replace(",", ".") : trimmed;
        const n = Number(normNum);
        parsedRaw = Number.isFinite(n) ? n : trimmed;
      } else if (trimmed.toUpperCase() === "TRUE") {
        parsedRaw = true;
      } else if (trimmed.toUpperCase() === "FALSE") {
        parsedRaw = false;
      } else {
        parsedRaw = trimmed;
      }

      pushWorkbookMutation((wb) => {
        const s = wb.sheets.find((x) => x.name === targetSheet);
        if (!s) return;
        const prevCell = s.cells[targetCell];
        if (parsedRaw === null) {
          if (prevCell) s.cells[targetCell] = { ...prevCell, raw: null };
        } else {
          s.cells[targetCell] = { ...(prevCell ?? {}), raw: parsedRaw };
        }
      });

      playTactileSound("tick", preferences.audioEnabled);
      setIsEditing(false);
      setEditingOrigin(null);
      if (targetSheet !== activeSheet) {
        setActiveSheet(targetSheet);
      }
      setLiveAnnouncement(`Sel ${targetCell} diperbarui`);

      if (moveAfter) {
        const p = parseCellAddress(targetCell);
        const targetEvalSheet = evaluated.sheets[targetSheet] ?? currentEvalSheet;
        if (p && targetEvalSheet) {
          const nr =
            moveAfter === "down"
              ? Math.min(targetEvalSheet.rows - 1, p.row + 1)
              : moveAfter === "up"
                ? Math.max(0, p.row - 1)
                : p.row;
          const nc =
            moveAfter === "right"
              ? Math.min(targetEvalSheet.cols - 1, p.col + 1)
              : moveAfter === "left"
                ? Math.max(0, p.col - 1)
                : p.col;
          const nextAddr = formatCellAddress(nc, nr);
          setActiveCell(nextAddr);
          setSelectionEnd(nextAddr);
        }
      } else {
        setActiveCell(targetCell);
        setSelectionEnd(targetCell);
      }
    },
    [
      activeCell,
      activeSheet,
      currentEvalSheet,
      draftValue,
      editingOrigin,
      evaluated.sheets,
      preferences.audioEnabled,
      pushWorkbookMutation,
      sep,
    ]
  );

  const handleCycleF4 = useCallback(() => {
    if (!draftValue.startsWith("=")) return;
    // Only trust input.selectionStart when the input is actively focused;
    // when typing via MobileSmartFormulaDeck the unfocused input reports selectionStart === 0!
    const inputFocused =
      typeof document !== "undefined" && document.activeElement === formulaInputRef.current;
    const pos =
      inputFocused && formulaInputRef.current?.selectionStart !== null && formulaInputRef.current?.selectionStart !== undefined
        ? formulaInputRef.current.selectionStart
        : cursorPos;
    const res = cycleF4AtCursor(draftValue, pos);
    if (res.cycled) {
      beginEditing(res.formula, res.cursorPos);
      playTactileSound("tick", preferences.audioEnabled);
      if (!isMobileViewport || osKeyboardOpen) {
        setTimeout(() => {
          formulaInputRef.current?.focus();
          formulaInputRef.current?.setSelectionRange(res.cursorPos, res.cursorPos);
        }, 0);
      }
    }
  }, [beginEditing, cursorPos, draftValue, isMobileViewport, osKeyboardOpen, preferences.audioEnabled]);

  const handleFillRange = useCallback(
    (originAddr: string, destAddr: string) => {
      const origin = parseCellAddress(originAddr);
      const dest = parseCellAddress(destAddr);
      if (!origin || !dest) return;
      const rawSheet = workbook.sheets.find((s) => s.name === activeSheet);
      const originRaw = rawSheet?.cells[originAddr]?.raw;
      if (originRaw === null || originRaw === undefined) return;

      const minR = Math.min(origin.row, dest.row);
      const maxR = Math.max(origin.row, dest.row);
      const minC = Math.min(origin.col, dest.col);
      const maxC = Math.max(origin.col, dest.col);

      pushWorkbookMutation((wb) => {
        const s = wb.sheets.find((x) => x.name === activeSheet);
        if (!s) return;
        for (let r = minR; r <= maxR; r++) {
          for (let c = minC; c <= maxC; c++) {
            if (r === origin.row && c === origin.col) continue;
            const addr = formatCellAddress(c, r);
            const nextVal =
              typeof originRaw === "string" && originRaw.trim().startsWith("=")
                ? shiftFormulaReferences(originRaw.trim(), r - origin.row, c - origin.col)
                : originRaw;
            s.cells[addr] = { ...(s.cells[addr] ?? {}), raw: nextVal };
          }
        }
      });

      setSelectionEnd(destAddr);
      playTactileSound("step_pass", preferences.audioEnabled);
      setLiveAnnouncement(`Autofill dari ${originAddr} hingga ${destAddr} selesai.`);
    },
    [activeSheet, preferences.audioEnabled, pushWorkbookMutation, workbook]
  );

  const handleDoubleClickFillHandle = useCallback(
    (originAddr: string) => {
      const p = parseCellAddress(originAddr);
      if (!p || !currentEvalSheet) return;
      // Fill down to match the last target cell or adjacent non-empty row in left column
      let maxRow = p.row;
      for (const tc of mission.gradingRules.targetCells) {
        const tp = parseCellAddress(tc);
        if (tp && tp.col === p.col && tp.row > maxRow) maxRow = tp.row;
      }
      if (maxRow === p.row && p.col > 0) {
        for (let r = p.row + 1; r < currentEvalSheet.rows; r++) {
          const leftVal = currentEvalSheet.cells[formatCellAddress(p.col - 1, r)]?.raw;
          if (leftVal !== null && leftVal !== undefined && leftVal !== "") maxRow = r;
          else break;
        }
      }
      if (maxRow > p.row) {
        handleFillRange(originAddr, formatCellAddress(p.col, maxRow));
      }
    },
    [currentEvalSheet, handleFillRange, mission.gradingRules.targetCells]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, cloneWorkbook(workbook)]);
    setWorkbook(previous);
    setRevision((v) => v + 1);
    persistWorkbookSnapshot(previous);
  }, [persistWorkbookSnapshot, undoStack, workbook]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, cloneWorkbook(workbook)]);
    setWorkbook(next);
    setRevision((v) => v + 1);
    persistWorkbookSnapshot(next);
  }, [persistWorkbookSnapshot, redoStack, workbook]);

  const handleRunGrader = useCallback(() => {
    const res = gradeMissionSubmission(mission, workbook, {
      hintsStageUsed: senseiStage,
    });
    setGradeResult(res);

    if (res.passed) {
      playTactileSound(res.stars === 3 ? "star_win" : "step_pass", preferences.audioEnabled);
      setLiveAnnouncement(`Lulus dengan ${res.stars} bintang!`);
      if (isMockExam && onExamGraded) {
        onExamGraded(res);
      } else {
        recordMissionResult({
          missionId: mission.id,
          stars: res.stars,
          efficiencyScore: res.efficiencyScore,
          isBoss: mission.isBoss,
        });
        setShowCelebration(true);
      }
    } else {
      playTactileSound("error", preferences.audioEnabled);
      setErrorShake(true);
      setTimeout(() => setErrorShake(false), 260);
      setLiveAnnouncement("Belum lulus. Periksa kartu diagnostik AST untuk detailnya.");
    }
  }, [
    isMockExam,
    mission,
    onExamGraded,
    preferences.audioEnabled,
    recordMissionResult,
    senseiStage,
    workbook,
  ]);

  const handleAskSensei = useCallback(
    async (nextStage: 1 | 2 | 3) => {
      if (isMockExam) return;
      setSenseiOpen(true);
      setSenseiLoading(true);
      try {
        const res = await fetch("/api/coach/hint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            missionSlug: mission.slug,
            stepIndex: 0,
            stage: nextStage,
            argSeparator: sep,
            userFormula: draftValue,
            diagnosticCodes: gradeResult?.diagnostics.map((d) => d.code) ?? [],
            isMockExam,
          }),
        });
        const data = await res.json();
        if (data.hint) {
          setSenseiStage((prev) => Math.max(prev, nextStage) as 0 | 1 | 2 | 3);
          setSenseiHints((prev) => {
            const copy = [...prev];
            copy[nextStage - 1] = data.hint;
            return copy;
          });
        }
      } catch {
        const fallback = mission.steps[0]?.staticHints[nextStage - 1];
        if (fallback) {
          setSenseiStage((prev) => Math.max(prev, nextStage) as 0 | 1 | 2 | 3);
          setSenseiHints((prev) => {
            const copy = [...prev];
            copy[nextStage - 1] = fallback;
            return copy;
          });
        }
      } finally {
        setSenseiLoading(false);
      }
    },
    [draftValue, gradeResult?.diagnostics, isMockExam, mission.slug, mission.steps, sep]
  );

  const handleExportXlsx = useCallback(async () => {
    const bytes = await exportWorkbookToXlsx(workbook, {
      title: `Barcell — ${mission.titleId}`,
      notes: `Diekspor dari misi ${mission.moduleCode}: ${mission.titleId}.`,
    });
    const blob = new Blob([bytes as BlobPart], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `barcell-${mission.slug}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  }, [mission.moduleCode, mission.slug, mission.titleId, workbook]);

  // Global Studio Keyboard Shortcuts (F6 pane escape, Ctrl+Shift+X Formula X-Ray)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "x") {
        e.preventDefault();
        setXrayOpen((v) => !v);
      } else if (e.key === "F6") {
        e.preventDefault();
        if (document.activeElement === formulaInputRef.current) {
          briefPaneRef.current?.focus();
        } else {
          formulaInputRef.current?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleGridKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!currentEvalSheet) return;
      const p = parseCellAddress(activeCell);
      if (!p) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        if (selectionEnd !== activeCell) {
          handleFillRange(activeCell, selectionEnd);
        } else {
          handleDoubleClickFillHandle(activeCell);
        }
        return;
      }
      if (e.altKey && (e.key === "=" || e.code === "Equal")) {
        e.preventDefault();
        // AutoSum upward numeric column (avoiding self-reference on row 1-2)
        const colLabel = formatCellAddress(p.col, 0).replace(/\d+$/, "");
        let autoFormula = "=SUM(";
        if (p.row >= 2) {
          autoFormula = `=SUM(${colLabel}2:${colLabel}${p.row})`;
        } else if (p.col >= 2) {
          const prevCol = formatCellAddress(p.col - 1, 0).replace(/\d+$/, "");
          autoFormula = `=SUM(B${p.row + 1}:${prevCol}${p.row + 1})`;
        } else {
          autoFormula = "=SUM()";
        }
        beginEditing(autoFormula, autoFormula.length);
        setTimeout(() => {
          formulaInputRef.current?.focus();
          formulaInputRef.current?.setSelectionRange(autoFormula.length, autoFormula.length);
        }, 0);
        return;
      }
      if (e.key === "F2") {
        e.preventDefault();
        beginEditing();
        setTimeout(() => formulaInputRef.current?.focus(), 0);
        return;
      }
      if (e.key === "F4") {
        e.preventDefault();
        handleCycleF4();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        pushWorkbookMutation((wb) => {
          const s = wb.sheets.find((x) => x.name === activeSheet);
          if (!s) return;
          const cellsToClear =
            selectionEnd !== activeCell
              ? expandRange(`${activeCell}:${selectionEnd}`)
              : [activeCell];
          for (const addr of cellsToClear) {
            if (s.cells[addr]) s.cells[addr] = { ...s.cells[addr], raw: null };
          }
        });
        setDraftValue("");
        setCursorPos(0);
        return;
      }

      // Navigation arrows (supports Shift+Enter up & Shift+Tab left)
      let dRow = 0;
      let dCol = 0;
      if (e.key === "ArrowUp" || (e.key === "Enter" && e.shiftKey)) dRow = -1;
      else if (e.key === "ArrowDown" || e.key === "Enter") dRow = 1;
      else if (e.key === "ArrowLeft" || (e.key === "Tab" && e.shiftKey)) dCol = -1;
      else if (e.key === "ArrowRight" || e.key === "Tab") dCol = 1;

      if (dRow !== 0 || dCol !== 0) {
        e.preventDefault();
        const curEnd = e.shiftKey && e.key.startsWith("Arrow") ? parseCellAddress(selectionEnd) ?? p : p;
        const nr = Math.max(0, Math.min(currentEvalSheet.rows - 1, curEnd.row + dRow));
        const nc = Math.max(0, Math.min(currentEvalSheet.cols - 1, curEnd.col + dCol));
        const nextAddr = formatCellAddress(nc, nr);
        if (e.shiftKey && e.key.startsWith("Arrow")) {
          setSelectionEnd(nextAddr);
        } else {
          setActiveCell(nextAddr);
          setSelectionEnd(nextAddr);
        }
        return;
      }

      // Direct typing starts ENTER_TYPING mode cleanly
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        beginEditing(e.key, 1);
        setTimeout(() => {
          formulaInputRef.current?.focus();
          formulaInputRef.current?.setSelectionRange(1, 1);
        }, 0);
      }
    },
    [
      activeCell,
      activeSheet,
      beginEditing,
      currentEvalSheet,
      handleCycleF4,
      handleDoubleClickFillHandle,
      handleFillRange,
      handleRedo,
      handleUndo,
      pushWorkbookMutation,
      selectionEnd,
    ]
  );

  // Compute live step completion checks
  const stepStatuses = useMemo(() => {
    const evalSheet = evaluated.sheets[mission.gradingRules.sheet ?? mission.initialWorkbook.activeSheet];
    return mission.steps.map((step) => {
      const cells = expandRange(step.targetRange);
      const checked = cells.filter((c) => c in mission.gradingRules.expectedValues);
      if (checked.length === 0) return false;
      return checked.every((c) =>
        valuesMatch(evalSheet?.cells[c]?.value ?? null, mission.gradingRules.expectedValues[c])
      );
    });
  }, [evaluated.sheets, mission]);

  const bariState = useMemo<{ mood: BariMood; message: string }>(() => {
    if (gradeResult) {
      if (gradeResult.stars === 3) {
        return {
          mood: "celebrating",
          message: "Mastery ★3 sempurna! Rumus Anda tahan autofill, bebas hardcode, dan lulus seluruh hidden test.",
        };
      }
      if (gradeResult.stars >= 1) {
        return {
          mood: "cheering",
          message: `Lulus ★${gradeResult.stars}! Lihat catatan AST Diagnostics di bawah untuk menyempurnakan ke ★3.`,
        };
      }
      return {
        mood: "encouraging",
        message: "Belum lolos — tenang, salah di sini gratis! Cek AST Diagnostics atau klik Bedah Materi & Matematika.",
      };
    }
    if (xrayOpen || senseiOpen) {
      return {
        mood: "thinking",
        message: "Mode X-Ray / Sokratik aktif: ikuti evaluasi node langkah demi langkah dari bagian paling dalam.",
      };
    }
    if (isEditing) {
      return {
        mood: "thinking",
        message: "Sedang mengetik rumus... ingat klik sel di grid untuk mode POINT atau tekan F4 untuk kunci $!",
      };
    }
    return {
      mood: "idle",
      message:
        mission.tier === 0
          ? "Baru mulai dari nol? Baca tab 'Bedah Materi & Matematika' dulu supaya paham logikanya sebelum mengetik!"
          : "Klik target sel di grid, ketik '=', lalu tekan Periksa untuk uji AST 5 Dimensi.",
    };
  }, [gradeResult, isEditing, mission.tier, senseiOpen, xrayOpen]);

  // Left panel content (reused on desktop resizable split & mobile collapsible panel)
  const leftBriefContent = (
    <div
      ref={briefPaneRef}
      tabIndex={-1}
      className="flex h-full flex-col overflow-y-auto bg-[var(--color-card)] p-4 outline-none"
    >
      {/* Studio Left Pane Tab Switcher (Misi vs Bedah Materi & Matematika) */}
      <div
        role="tablist"
        aria-label="Panel Materi dan Latihan"
        className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)]/60 p-1"
      >
        {(
          [
            { id: "practice", label: "Misi & Latihan" },
            { id: "theory", label: "Materi & Matematika" },
          ] as const
        ).map((tabItem) => {
          const active = leftTab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setLeftTab(tabItem.id)}
              className={cn(
                "relative rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors",
                active
                  ? "text-[var(--color-on-primary)]"
                  : "text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              )}
            >
              {active && (
                <motion.span
                  layoutId="studio-left-tab"
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                  className="absolute inset-0 rounded-lg bg-[var(--color-primary)]"
                />
              )}
              <span className="relative z-10">{tabItem.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mission Header */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="tabular-cell rounded-full bg-[var(--color-primary)]/12 px-2.5 py-0.5 text-xs font-bold text-[var(--color-primary)]">
          Tier {mission.tier} · {mission.moduleCode}
        </span>
        {mission.mode === "clinic" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-destructive)]/12 px-2.5 py-0.5 text-xs font-bold text-[var(--color-destructive)]">
            <Stethoscope className="h-3 w-3" />
            Forensic Clinic
          </span>
        )}
        {mission.isBoss && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent)]/15 px-2.5 py-0.5 text-xs font-bold text-[var(--color-accent)]">
            <Sparkles className="h-3 w-3" />
            Boss 2× XP
          </span>
        )}
      </div>

      <h1 className="mt-2 text-lg font-bold tracking-tight text-[var(--color-foreground)]">
        {mission.titleId}
      </h1>

      {leftTab === "theory" ? (
        <div className="mt-3">
          <DeepConceptPanel
            missionTitle={mission.titleId}
            lesson={mission.deepLesson}
            sep={sep}
            onStartPractice={() => setLeftTab("practice")}
          />
        </div>
      ) : (
        <>
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
            {renderInlineRichText(mission.businessContextMd, sep)}
          </p>

          <BariCompanionBanner
            compact
            mood={bariState.mood}
            title="Bari"
            message={bariState.message}
            className="mt-3"
          />

          {/* Quick Formula & Math Teaser Button */}
          <button
            type="button"
            onClick={() => setLeftTab("theory")}
            className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/8 px-3 py-2 text-left text-xs transition-colors hover:border-[var(--color-primary)]"
          >
            <div className="min-w-0">
              <span className="block text-[10px] font-bold tracking-wider text-[var(--color-primary)] uppercase">
                Rumus &amp; Alasan Pakai
              </span>
              <code className="tabular-cell block truncate font-semibold text-[var(--color-foreground)]">
                {mission.deepLesson.mathSection.equationDisplay}
              </code>
            </div>
            <span className="shrink-0 font-bold text-[var(--color-primary)]">Bedah →</span>
          </button>

      {/* Interactive Step Checklist */}
      <div className="mt-4 space-y-2">
        <h2 className="text-xs font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
          Langkah Bootcamp
        </h2>
        {mission.steps.map((step, idx) => {
          const done = stepStatuses[idx];
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => {
                const firstCell = expandRange(step.targetRange)[0];
                if (firstCell) {
                  setActiveCell(firstCell);
                  setSelectionEnd(firstCell);
                }
              }}
              className={cn(
                "w-full rounded-lg border p-3 text-left transition-colors",
                done
                  ? "border-[var(--color-success)]/45 bg-[var(--color-success)]/8"
                  : "border-[var(--color-border)] bg-[var(--color-background)] hover:border-[var(--color-primary)]"
              )}
            >
              <div className="flex items-start gap-2">
                <CheckCircle2
                  className={cn(
                    "mt-0.5 h-4 w-4 shrink-0",
                    done ? "text-[var(--color-success)]" : "text-[var(--color-muted-foreground)]/50"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--color-foreground)]">
                      {idx + 1}. {step.titleId}
                    </span>
                    <span className="tabular-cell shrink-0 rounded bg-[var(--color-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-primary)]">
                      {step.targetRange}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                    {renderInlineRichText(step.instructionMd, sep)}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Clinic Root-Cause Forensic Question */}
      {mission.rootCauseQuestion && (
        <div className="mt-4 rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/8 p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-foreground)]">
            <Stethoscope className="h-3.5 w-3.5 text-[var(--color-warning)]" />
            <span>Diagnosis Akar Masalah</span>
          </div>
          <p className="mt-1 text-xs text-[var(--color-foreground)]">
            {mission.rootCauseQuestion.promptId}
          </p>
          <div className="mt-2 space-y-1.5">
            {mission.rootCauseQuestion.options.map((opt, idx) => {
              const selected = clinicAnswerIdx === idx;
              const correct = idx === mission.rootCauseQuestion?.correctIndex;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setClinicAnswerIdx(idx)}
                  className={cn(
                    "w-full rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors",
                    selected
                      ? correct
                        ? "border-[var(--color-success)] bg-[var(--color-success)]/15 font-semibold"
                        : "border-[var(--color-destructive)] bg-[var(--color-destructive)]/12"
                      : "border-[var(--color-border)] bg-[var(--color-card)] hover:border-[var(--color-primary)]"
                  )}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {clinicAnswerIdx !== null && (
            <p className="mt-2 text-xs text-[var(--color-muted-foreground)]">
              {clinicAnswerIdx === mission.rootCauseQuestion.correctIndex
                ? `Tepat! ${mission.rootCauseQuestion.explanationId}`
                : "Belum tepat — periksa lagi sel error di grid dan coba opsi lainnya."}
            </p>
          )}
        </div>
      )}

      {/* Layer-1 AST Differential Diagnostics Card */}
      {gradeResult && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)] p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wide text-[var(--color-foreground)] uppercase">
              Layer-1 AST Diagnostics
            </span>
            <div className="flex items-center gap-0.5" aria-label={`${gradeResult.stars} dari 3 bintang`}>
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={cn(
                    "h-4 w-4",
                    s <= gradeResult.stars
                      ? "fill-[var(--color-accent)] text-[var(--color-accent)]"
                      : "text-[var(--color-muted-foreground)]/35"
                  )}
                />
              ))}
            </div>
          </div>

          {/* 5 Dimensions Mini-Matrix */}
          <div className="mt-2 grid grid-cols-5 gap-1 text-center">
            {[
              { label: "D1 Out", ok: gradeResult.dimensions.d1Output },
              { label: "D2 AST", ok: gradeResult.dimensions.d2Structure },
              { label: "D3 F4", ok: gradeResult.dimensions.d3AnchorInvariance },
              { label: "D4 Clean", ok: gradeResult.dimensions.d4Hygiene },
              { label: "D5 Eff", ok: gradeResult.dimensions.d5Efficiency },
            ].map((dim) => (
              <div
                key={dim.label}
                className={cn(
                  "tabular-cell rounded px-1 py-1 text-[10px] font-bold",
                  dim.ok
                    ? "bg-[var(--color-success)]/15 text-[var(--color-success)]"
                    : "bg-[var(--color-destructive)]/12 text-[var(--color-destructive)]"
                )}
              >
                {dim.label}
              </div>
            ))}
          </div>

          <div className="mt-2.5 space-y-1.5">
            {gradeResult.diagnostics.map((d, i) => (
              <div
                key={`${d.code}-${i}`}
                className="flex items-start gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-2 text-xs"
              >
                {d.severity === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
                ) : d.severity === "warning" ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]" />
                ) : d.severity === "info" ? (
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
                ) : (
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-destructive)]" />
                )}
                <span className="leading-relaxed text-[var(--color-foreground)]">
                  {d.messageId}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Layer-2 Barcell Sensei Socratic Hint Drawer */}
      {!isMockExam && (
        <div className="mt-4 rounded-xl border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/5 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-[var(--color-primary)]" />
              <span className="text-xs font-bold text-[var(--color-foreground)]">
                Barcell Sensei (Sokratik)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSenseiOpen((v) => !v)}
              className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
            >
              {senseiOpen ? "Sembunyikan" : "Minta Petunjuk"}
            </button>
          </div>

          {senseiOpen && (
            <div className="mt-2.5 space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {([1, 2, 3] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={senseiLoading}
                    onClick={() => handleAskSensei(st)}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors",
                      senseiStage >= st
                        ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                        : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
                    )}
                  >
                    {st === 1 ? "Tahap 1: Nudge" : st === 2 ? "Tahap 2: Fungsi" : "Tahap 3: Pola"}
                  </button>
                ))}
              </div>
              {senseiStage === 3 && (
                <p className="text-[11px] text-[var(--color-warning)]">
                  Catatan: Kerangka Tahap 3 membatasi percobaan ini maksimal ★2 (★3 tetap bisa diraih saat mengulang mandiri).
                </p>
              )}
              {senseiHints.map(
                (h, i) =>
                  h && (
                    <div
                      key={i}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] p-2.5 text-xs leading-relaxed text-[var(--color-foreground)]"
                    >
                      <span className="mr-1.5 font-bold text-[var(--color-primary)]">
                        [Tahap {i + 1}]
                      </span>
                      {h}
                    </div>
                  )
              )}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );

  // Right Workspace Shell (Toolbar + FormulaBar + Grid + X-Ray + SheetTabs + Mobile Deck)
  const rightWorkspaceContent = (
    <div className="flex h-full min-h-0 flex-col bg-[var(--color-sheet-surface)]">
      {/* Compact Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          {/* Regional , / ; Segmented Toggle */}
          <div
            role="group"
            aria-label="Pemisah argumen regional"
            className="inline-flex overflow-hidden rounded-md border border-[var(--color-border)] bg-[var(--color-card)]"
          >
            <button
              type="button"
              onClick={() => updatePreferences({ argSeparator: ";" })}
              className={cn(
                "tabular-cell px-2 py-1 text-xs font-bold",
                sep === ";"
                  ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "text-[var(--color-muted-foreground)]"
              )}
              title="Locale Indonesia (pemisah ; dan desimal ,)"
            >
              ID (;)
            </button>
            <button
              type="button"
              onClick={() => updatePreferences({ argSeparator: "," })}
              className={cn(
                "tabular-cell px-2 py-1 text-xs font-bold",
                sep === ","
                  ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "text-[var(--color-muted-foreground)]"
              )}
              title="Locale Internasional (pemisah , dan desimal .)"
            >
              EN (,)
            </button>
          </div>

          {/* Undo / Redo */}
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl/Cmd + Z)"
            aria-label="Undo"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] disabled:opacity-40"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl/Cmd + Y)"
            aria-label="Redo"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] disabled:opacity-40"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>

          {/* Fill Down Keyboard/Button Alternative (WCAG 2.5.7) */}
          <button
            type="button"
            onClick={() => {
              if (selectionEnd !== activeCell) handleFillRange(activeCell, selectionEnd);
              else handleDoubleClickFillHandle(activeCell);
            }}
            title="Autofill ke bawah (Ctrl/Cmd + D)"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 text-[var(--color-primary)]" />
            <span className="hidden sm:inline">Fill Down</span>
          </button>

          {/* SVG Connector & Precedents/Dependents Toggle */}
          <button
            type="button"
            onClick={() => {
              if (!showConnectors) {
                setShowConnectors(true);
                setShowDependents(false);
              } else if (!showDependents) {
                setShowDependents(true);
              } else {
                setShowConnectors(false);
                setShowDependents(false);
              }
            }}
            title="Alur Data SVG: Precedents → Dependents → Sembunyi"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-semibold transition-colors",
              showConnectors
                ? "border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 text-[var(--color-primary)]"
                : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)]"
            )}
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {!showConnectors ? "Alur Off" : showDependents ? "Dependents" : "Precedents"}
            </span>
          </button>

          {/* Formula X-Ray Toggle */}
          <button
            type="button"
            onClick={() => setXrayOpen((v) => !v)}
            title="Formula X-Ray AST Stepper (Ctrl/Cmd + Shift + X)"
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-semibold transition-colors",
              xrayOpen
                ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
            )}
          >
            <Microscope className="h-3.5 w-3.5" />
            <span>X-Ray</span>
          </button>
        </div>

        {/* Right Actions: Export .xlsx, Reset, Primary Periksa CTA */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportXlsx}
            title="Ekspor workbook ke file .xlsx sungguhan (ExcelJS)"
            className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-card)] px-2 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">.xlsx</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const resetWb = cloneWorkbook(mission.initialWorkbook);
              setWorkbook(resetWb);
              setUndoStack([]);
              setRedoStack([]);
              setIsEditing(false);
              setEditingOrigin(null);
              setGradeResult(null);
              setRevision((r) => r + 1);
              persistWorkbookSnapshot(resetWb);
            }}
            title="Reset sheet ke kondisi awal"
            aria-label="Reset sheet"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleRunGrader}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--color-primary)] px-3.5 text-xs font-bold text-[var(--color-on-primary)] shadow-xs transition-opacity hover:opacity-95"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Periksa</span>
          </button>
        </div>
      </div>

      {/* Formula Bar */}
      <FormulaBar
        inputRef={formulaInputRef}
        activeCell={
          editingOrigin && editingOrigin.sheet !== activeSheet
            ? `${editingOrigin.sheet}!${editingOrigin.cell}`
            : (editingOrigin?.cell ?? activeCell)
        }
        draftValue={draftValue}
        cursorPos={cursorPos}
        isEditing={isEditing}
        isErrorShake={errorShake}
        argSeparator={sep}
        inputMode={isMobileViewport && !osKeyboardOpen ? "none" : "text"}
        onChange={(next, pos) => {
          beginEditing(next, pos);
        }}
        onCursorChange={(pos) => setCursorPos(pos)}
        onFocusEdit={() => beginEditing()}
        onCommit={() => commitDraft("down")}
        onCancel={() => {
          const originSheet = editingOrigin?.sheet;
          setIsEditing(false);
          setEditingOrigin(null);
          if (originSheet && originSheet !== activeSheet) {
            setActiveSheet(originSheet);
          }
        }}
        onCycleF4={handleCycleF4}
        onJumpAddress={(addr) => {
          const parsed = parseCellAddress(addr);
          if (parsed && currentEvalSheet) {
            const norm = formatCellAddress(
              Math.min(currentEvalSheet.cols - 1, parsed.col),
              Math.min(currentEvalSheet.rows - 1, parsed.row)
            );
            setActiveCell(norm);
            setSelectionEnd(norm);
          }
        }}
      />

      {/* Interactive 2D Spreadsheet Grid + SVG Data-Flow Connectors */}
      {currentEvalSheet && (
        <SpreadsheetGrid
          sheet={currentEvalSheet}
          activeCell={activeCell}
          selectionEnd={selectionEnd}
          isEditing={isEditing}
          isPointMode={isPointMode}
          draftValue={draftValue}
          targetHighlightCells={targetCellsSet}
          references={formulaRefs}
          overflowCount={overflowCount}
          dependents={dependents}
          showDependents={showDependents}
          showConnectors={showConnectors}
          revision={revision}
          onSelectCell={(addr, extend) => {
            if (isEditing && !isPointMode) {
              commitDraft();
            }
            if (extend) {
              setSelectionEnd(addr);
            } else {
              setActiveCell(addr);
              setSelectionEnd(addr);
            }
          }}
          onPointInsertRef={(addr) => {
            const originSheet = editingOrigin?.sheet ?? activeSheet;
            const refToken =
              activeSheet !== originSheet
                ? `${formatCrossSheetPrefix(activeSheet)}${addr}`
                : addr;
            const safePos = Math.max(0, Math.min(cursorPos, draftValue.length));
            const before = draftValue.slice(0, safePos);
            const after = draftValue.slice(safePos);
            const next = `${before}${refToken}${after}`;
            const nextPos = before.length + refToken.length;
            setDraftValue(next);
            setCursorPos(nextPos);
            if (!isMobileViewport || osKeyboardOpen) {
              setTimeout(() => {
                formulaInputRef.current?.focus();
                formulaInputRef.current?.setSelectionRange(nextPos, nextPos);
              }, 0);
            }
          }}
          onStartEdit={() => {
            beginEditing();
            setTimeout(() => formulaInputRef.current?.focus(), 0);
          }}
          onFillToCell={handleFillRange}
          onDoubleClickFillHandle={handleDoubleClickFillHandle}
          onGridKeyDown={handleGridKeyDown}
        />
      )}

      {/* Formula X-Ray Bottom Drawer */}
      <FormulaXRayDrawer
        open={xrayOpen}
        cellAddr={activeCell}
        localizedFormula={draftValue}
        steps={xraySteps}
        onClose={() => setXrayOpen(false)}
      />

      {/* Sheet Tabs Bar */}
      <div
        ref={sheetTabsRef}
        role="tablist"
        aria-label="Sheet Workbook"
        className="flex items-center justify-between gap-2 border-t border-[var(--color-border)] bg-[var(--color-header-surface)] px-2 py-1"
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          {workbook.sheets.map((s) => (
            <button
              key={s.name}
              type="button"
              role="tab"
              aria-selected={s.name === activeSheet}
              onClick={() => {
                if (isEditing && !isPointMode) {
                  commitDraft();
                }
                setActiveSheet(s.name);
              }}
              className={cn(
                "rounded-t-md border px-3 py-1 text-xs font-semibold transition-colors",
                s.name === activeSheet
                  ? "border-[var(--color-primary)] bg-[var(--color-sheet-surface)] text-[var(--color-primary)]"
                  : "border-transparent text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              )}
            >
              {s.name}
            </button>
          ))}
        </div>
        <span className="tabular-cell hidden text-[11px] text-[var(--color-muted-foreground)] sm:inline">
          F2 Edit · F4 Kunci $ · Ctrl+D Fill Down · Ctrl+Shift+X X-Ray · F6 Pindah Panel
        </span>
      </div>

      {/* Mobile Smart Formula Deck (<768px) */}
      <MobileSmartFormulaDeck
        argSeparator={sep}
        suggestedFunctions={mission.gradingRules.astChecks.requiredFunctions ?? ["SUM", "IF"]}
        osKeyboardOpen={osKeyboardOpen}
        onInsertToken={(tok) => {
          const safePos = Math.max(0, Math.min(cursorPos, draftValue.length));
          const next = draftValue.slice(0, safePos) + tok + draftValue.slice(safePos);
          beginEditing(next, safePos + tok.length);
        }}
        onBackspace={() => {
          const safePos = Math.max(0, Math.min(cursorPos, draftValue.length));
          if (safePos === 0) return;
          const next = draftValue.slice(0, safePos - 1) + draftValue.slice(safePos);
          beginEditing(next, safePos - 1);
        }}
        onCycleF4={handleCycleF4}
        onCommit={() => commitDraft("down")}
        onToggleOsKeyboard={() => {
          const nextOpen = !osKeyboardOpen;
          setOsKeyboardOpen(nextOpen);
          if (nextOpen) {
            setTimeout(() => formulaInputRef.current?.focus(), 0);
          } else {
            formulaInputRef.current?.blur();
          }
        }}
      />
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden">
      {/* Screen-reader live region (WCAG 2.2 AA) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Desktop Resizable Split-Screen Studio (>= 1024px) */}
      <div className="hidden h-full min-h-0 flex-1 lg:flex">
        <PanelGroup direction="horizontal" autoSaveId="barcell-studio-split">
          <Panel defaultSize={34} minSize={24} maxSize={48}>
            {leftBriefContent}
          </Panel>
          <PanelResizeHandle className="w-1.5 bg-[var(--color-border)] transition-colors hover:bg-[var(--color-primary)]" />
          <Panel defaultSize={66} minSize={50}>
            {rightWorkspaceContent}
          </Panel>
        </PanelGroup>
      </div>

      {/* Mobile / Tablet Stacked Studio (< 1024px) */}
      <div className="flex h-full min-h-0 flex-1 flex-col lg:hidden">
        <div className="border-b border-[var(--color-border)] bg-[var(--color-card)] px-3 py-2">
          <button
            type="button"
            onClick={() => setMobileBriefExpanded((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-left"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[var(--color-primary)]">
                Tier {mission.tier} · {mission.moduleCode}
              </div>
              <div className="truncate text-sm font-bold text-[var(--color-foreground)]">
                {mission.titleId}
              </div>
            </div>
            <span className="shrink-0 rounded-md border border-[var(--color-border)] px-2 py-1 text-xs font-semibold">
              {mobileBriefExpanded ? "Tutup Brief" : "Lihat Brief"}
            </span>
          </button>
          {mobileBriefExpanded && (
            <div className="mt-2 max-h-[38dvh] overflow-y-auto border-t border-[var(--color-border)] pt-2">
              {leftBriefContent}
            </div>
          )}
        </div>
        <div className="flex-1 min-h-0">{rightWorkspaceContent}</div>
      </div>

      {/* 3-Star Mastery Celebration Modal */}
      {showCelebration && gradeResult && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hasil Evaluasi Misi Barcell"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-xs"
          onClick={() => setShowCelebration(false)}
        >
          <div
            className="bento-enter relative w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <CelebrationBurst active={gradeResult.stars === 3} />
            <div className="flex justify-center">
              <BariMascot
                mood={
                  gradeResult.stars === 3
                    ? "celebrating"
                    : gradeResult.stars >= 1
                      ? "cheering"
                      : "encouraging"
                }
                size="lg"
              />
            </div>
            <div className="mt-2 flex justify-center gap-2">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={cn(
                    "h-10 w-10 transition-transform",
                    s <= gradeResult.stars
                      ? "fill-[var(--color-accent)] text-[var(--color-accent)]"
                      : "text-[var(--color-muted-foreground)]/30"
                  )}
                />
              ))}
            </div>

            <h2 className="mt-3 text-center text-xl font-bold text-[var(--color-foreground)]">
              {gradeResult.stars === 3
                ? "Mastery Pro ★3 Diraih!"
                : gradeResult.stars === 2
                  ? "Dinamis & Bersih ★2!"
                  : "Output Akurat ★1!"}
            </h2>
            <p className="mt-1.5 text-center text-sm text-[var(--color-muted-foreground)]">
              {gradeResult.stars === 3
                ? "Rumus Anda lulus seluruh hidden seed, bebas hardcode, tahan autofill, dan bersih secara struktural."
                : "Cek kartu diagnostik AST untuk menyempurnakan rumus hingga meraih ★3."}
            </p>

            <div className="mt-4 flex items-center justify-center gap-3">
              <span className="tabular-cell rounded-full bg-[var(--color-primary)]/12 px-3 py-1 text-xs font-bold text-[var(--color-primary)]">
                +{gradeResult.stars * 10 * (mission.isBoss ? 2 : 1)} XP
              </span>
              <span className="tabular-cell rounded-full bg-[var(--color-muted)] px-3 py-1 text-xs font-semibold text-[var(--color-foreground)]">
                Skor Efisiensi {gradeResult.efficiencyScore}/100
              </span>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowCelebration(false)}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-4 py-2 text-sm font-semibold text-[var(--color-foreground)]"
              >
                Tinjau Grid
              </button>
              {nextMissionHref && (
                <Link
                  href={nextMissionHref}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-[var(--color-on-primary)]"
                >
                  <span>{nextMissionTitle ?? "Misi Berikutnya"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
