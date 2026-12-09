"use client";

import React, { useMemo, useState } from "react";
import {
  Bug,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  Play,
  Sliders,
  Terminal,
} from "lucide-react";
import {
  GUIDED_VBA_GRID,
  GUIDED_VBA_STARTER,
  OFFICE_SCRIPT_GRID,
  OFFICE_SCRIPT_STARTER,
} from "@/data/bootcamp-labs";
import {
  runGuidedVbaTrace,
  runOfficeScriptInWorker,
  type GuidedVbaResult,
  type OfficeScriptResult,
} from "@/lib/engine/automation-sandbox";
import { buildSensitivityTable, calcMonthlyPmt, solveGoalSeek } from "@/lib/engine/whatif-engine";
import { colIndexToLabel, formatCellAddress } from "@/lib/engine/cell-coords";
import { playTactileSound } from "@/lib/audio";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

type SandboxTab = "office_scripts" | "guided_vba" | "what_if";

const SENSITIVITY_RATES = [0.07, 0.08, 0.09, 0.1, 0.11];
const SENSITIVITY_TENORS = [5, 10, 15, 20];

export default function AutomationLabPage() {
  const { preferences, recordLabCompletion } = useBarcellStore();
  const [tab, setTab] = useState<SandboxTab>("office_scripts");

  // Office Scripts state
  const [tsCode, setTsCode] = useState(OFFICE_SCRIPT_STARTER);
  const [tsRes, setTsRes] = useState<OfficeScriptResult | null>(null);
  const [tsRunning, setTsRunning] = useState(false);

  // Guided VBA state
  const [vbaCode, setVbaCode] = useState(GUIDED_VBA_STARTER);
  const [vbaRes, setVbaRes] = useState<GuidedVbaResult | null>(null);
  const [traceIdx, setTraceIdx] = useState(0);

  // What-If Goal Seek & Sensitivity state
  const [unitCost, setUnitCost] = useState(18000);
  const [fixedCost, setFixedCost] = useState(6000000);
  const [monthlyUnits, setMonthlyUnits] = useState(400);
  const [targetProfit, setTargetProfit] = useState(0);
  const [kprPrincipal, setKprPrincipal] = useState(500000000);

  const goalSeekResult = useMemo(
    () =>
      solveGoalSeek(
        (price) => (price - unitCost) * monthlyUnits - fixedCost,
        targetProfit,
        unitCost + 10000
      ),
    [fixedCost, monthlyUnits, targetProfit, unitCost]
  );

  const sensitivity = useMemo(
    () =>
      buildSensitivityTable(SENSITIVITY_RATES, SENSITIVITY_TENORS, (r, y) =>
        Math.round(calcMonthlyPmt(r, y, kprPrincipal))
      ),
    [kprPrincipal]
  );

  const runTs = async () => {
    setTsRunning(true);
    try {
      const res = await runOfficeScriptInWorker(tsCode, OFFICE_SCRIPT_GRID, 3000);
      setTsRes(res);
      if (res.ok) {
        recordLabCompletion("automation-office-scripts", "automation", 25);
        playTactileSound("step_pass", preferences.audioEnabled);
      } else {
        playTactileSound("error", preferences.audioEnabled);
      }
    } finally {
      setTsRunning(false);
    }
  };

  const runVba = () => {
    const res = runGuidedVbaTrace(vbaCode, GUIDED_VBA_GRID);
    setVbaRes(res);
    setTraceIdx(0);
    if (res.ok) {
      recordLabCompletion("automation-guided-vba", "automation", 25);
      playTactileSound("step_pass", preferences.audioEnabled);
    } else {
      playTactileSound("error", preferences.audioEnabled);
    }
  };

  const activeTraceStep = vbaRes?.trace[traceIdx];

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
            Tier 5 PowerLab · Pro Modeling &amp; Automation
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[var(--color-foreground)]">
            <Cpu className="h-6 w-6 text-[var(--color-primary)]" />
            <span>Automation &amp; What-If Sandbox</span>
          </h1>
        </div>

        {/* Mode Tabs */}
        <div className="inline-flex flex-wrap gap-1.5">
          {(
            [
              { key: "office_scripts", label: "Office Scripts (TS)", icon: Code2 },
              { key: "guided_vba", label: "Guided VBA Trace", icon: Bug },
              { key: "what_if", label: "Goal Seek & Sensitivity", icon: Sliders },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors",
                  tab === item.key
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                    : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)]"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: OFFICE SCRIPTS (TYPESCRIPT) */}
      {tab === "office_scripts" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--color-foreground)]">
                Editor Office Scripts (Web Worker · Cap 3 dtk / 50.000 ops)
              </span>
              <button
                type="button"
                disabled={tsRunning}
                onClick={runTs}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-bold text-[var(--color-on-primary)] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{tsRunning ? "Menjalankan..." : "Jalankan Skrip"}</span>
              </button>
            </div>
            <textarea
              aria-label="Editor kode Office Scripts TypeScript"
              value={tsCode}
              onChange={(e) => setTsCode(e.target.value)}
              spellCheck={false}
              rows={16}
              className="tabular-cell mt-3 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] p-3 text-xs leading-relaxed text-[var(--color-foreground)]"
            />
            {tsRes?.error && (
              <div className="mt-2 rounded-lg border border-[var(--color-destructive)]/40 bg-[var(--color-destructive)]/10 p-2.5 text-xs font-semibold text-[var(--color-destructive)]">
                {tsRes.error}
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-4 py-2 text-xs">
                <span className="font-bold">Grid Target (ExcelScript.Workbook)</span>
                {tsRes && (
                  <span className="tabular-cell text-[var(--color-primary)] font-semibold">
                    {tsRes.opsCount} range ops · {tsRes.mutations.length} mutasi
                  </span>
                )}
              </div>
              <div className="overflow-x-auto bg-[var(--color-sheet-surface)] p-3">
                <table className="tabular-cell w-full border-collapse text-xs">
                  <thead>
                    <tr>
                      <th className="w-8 border border-[var(--color-gridline)] bg-[var(--color-header-surface)] py-1 text-center">
                        #
                      </th>
                      {[0, 1, 2, 3].map((c) => (
                        <th
                          key={c}
                          className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-3 py-1 text-center"
                        >
                          {colIndexToLabel(c)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(tsRes?.grid ?? OFFICE_SCRIPT_GRID).map((row, ri) => (
                      <tr key={ri}>
                        <td className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] text-center text-[11px]">
                          {ri + 1}
                        </td>
                        {row.map((val, ci) => {
                          const addr = formatCellAddress(ci, ri);
                          const st = tsRes?.styles[addr];
                          return (
                            <td
                              key={ci}
                              style={
                                st?.fillColor
                                  ? { backgroundColor: st.fillColor, color: "#064E3B" }
                                  : undefined
                              }
                              className={cn(
                                "border border-[var(--color-gridline)] px-3 py-2",
                                (ri === 0 || st?.bold) && "font-bold",
                                typeof val === "number" && "text-right"
                              )}
                            >
                              {val === null
                                ? ""
                                : typeof val === "number" && ci >= 2
                                  ? `Rp ${val.toLocaleString("id-ID")}`
                                  : String(val)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-muted-foreground)] uppercase">
                <Terminal className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                <span>Console Log</span>
              </div>
              <div className="tabular-cell mt-2 min-h-14 rounded-lg bg-[var(--color-background)] p-3 text-xs text-[var(--color-foreground)]">
                {tsRes?.logs.length
                  ? tsRes.logs.map((l, i) => <div key={i}>&gt; {l}</div>)
                  : "Klik 'Jalankan Skrip' untuk melihat eksekusi Office Script."}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GUIDED VBA EXECUTION TRACE */}
      {tab === "guided_vba" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--color-foreground)]">
                Guided VBA AST Interpreter (Cap 100.000 iterasi)
              </span>
              <button
                type="button"
                onClick={runVba}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-bold text-[var(--color-on-primary)]"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Jalankan &amp; Trace</span>
              </button>
            </div>
            <textarea
              aria-label="Editor kode Guided VBA"
              value={vbaCode}
              onChange={(e) => setVbaCode(e.target.value)}
              spellCheck={false}
              rows={15}
              className="tabular-cell mt-3 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] p-3 text-xs leading-relaxed text-[var(--color-foreground)]"
            />
            {vbaRes?.error && (
              <div className="mt-2 rounded-lg border border-[var(--color-destructive)]/40 bg-[var(--color-destructive)]/10 p-2.5 text-xs font-semibold text-[var(--color-destructive)]">
                {vbaRes.error}
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-6">
            {/* Step-by-step Execution Trace Debugger */}
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-[var(--color-muted-foreground)]">
                  Execution Trace &amp; Locals Watch
                </span>
                {vbaRes && vbaRes.trace.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={traceIdx === 0}
                      onClick={() => setTraceIdx((i) => Math.max(0, i - 1))}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--color-border)] disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <span className="tabular-cell text-xs font-bold">
                      Step {traceIdx + 1}/{vbaRes.trace.length}
                    </span>
                    <button
                      type="button"
                      disabled={traceIdx >= vbaRes.trace.length - 1}
                      onClick={() =>
                        setTraceIdx((i) => Math.min(vbaRes.trace.length - 1, i + 1))
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--color-border)] disabled:opacity-40"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {activeTraceStep ? (
                <div className="mt-3 space-y-2 text-xs">
                  <div className="tabular-cell rounded-lg bg-[var(--color-primary)]/12 px-3 py-2 font-bold text-[var(--color-primary)]">
                    Baris {activeTraceStep.lineNumber}: {activeTraceStep.lineText}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(activeTraceStep.locals).map(([k, v]) => (
                      <span
                        key={k}
                        className="tabular-cell rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1 font-semibold"
                      >
                        {k} = <strong className="text-[var(--color-accent)]">{String(v)}</strong>
                      </span>
                    ))}
                  </div>
                  {activeTraceStep.message && (
                    <div className="rounded-lg bg-[var(--color-success)]/15 px-3 py-1.5 font-bold text-[var(--color-success)]">
                      MsgBox: &quot;{activeTraceStep.message}&quot;
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-[var(--color-muted-foreground)]">
                  Klik &quot;Jalankan &amp; Trace&quot; untuk melacak nilai variabel &amp; sel yang dimutasi baris demi baris.
                </p>
              )}
            </div>

            {/* Result Sheet */}
            <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
              <div className="border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-4 py-2 text-xs font-bold">
                Worksheet Output (VBA)
              </div>
              <div className="overflow-x-auto bg-[var(--color-sheet-surface)] p-3">
                <table className="tabular-cell w-full border-collapse text-xs">
                  <tbody>
                    {(vbaRes?.grid ?? GUIDED_VBA_GRID).map((row, ri) => (
                      <tr key={ri}>
                        {row.map((val, ci) => {
                          const addr = formatCellAddress(ci, ri);
                          const touched = activeTraceStep?.touchedCell === addr;
                          return (
                            <td
                              key={ci}
                              className={cn(
                                "border border-[var(--color-gridline)] px-3 py-2",
                                ri === 0 && "bg-[var(--color-header-surface)] font-bold",
                                touched &&
                                  "bg-[var(--color-accent)]/20 ring-2 ring-inset ring-[var(--color-accent)] font-bold"
                              )}
                            >
                              {val === null
                                ? ""
                                : typeof val === "number"
                                  ? `Rp ${val.toLocaleString("id-ID")}`
                                  : String(val)}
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
        </div>
      )}

      {/* TAB 3: WHAT-IF GOAL SEEK & 2D SENSITIVITY HEATMAP */}
      {tab === "what_if" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Goal Seek Break-Even Solver */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 lg:col-span-5">
            <h2 className="text-base font-bold text-[var(--color-foreground)]">
              Goal Seek — Pencarian Harga Jual Titik Impas
            </h2>
            <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
              Model: <code className="tabular-cell">Laba = (Harga − HPP) × Volume − Biaya Tetap</code>. Ubah target laba dan lihat Goal Seek memecahkan Harga Jual optimal secara numerik!
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <label className="block">
                <span className="font-semibold">HPP per Unit (Rp)</span>
                <input
                  type="number"
                  value={unitCost}
                  onChange={(e) => setUnitCost(Number(e.target.value) || 0)}
                  className="tabular-cell mt-1 h-9 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 font-semibold"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Biaya Operasional Tetap / Bulan (Rp)</span>
                <input
                  type="number"
                  value={fixedCost}
                  onChange={(e) => setFixedCost(Number(e.target.value) || 0)}
                  className="tabular-cell mt-1 h-9 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 font-semibold"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Volume Penjualan / Bulan (Unit)</span>
                <input
                  type="number"
                  value={monthlyUnits}
                  onChange={(e) => setMonthlyUnits(Math.max(1, Number(e.target.value) || 1))}
                  className="tabular-cell mt-1 h-9 w-full rounded-lg border border-[var(--color-input-border)] bg-[var(--color-background)] px-3 font-semibold"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Target Laba (Set Cell To Value, Rp)</span>
                <input
                  type="number"
                  value={targetProfit}
                  onChange={(e) => setTargetProfit(Number(e.target.value) || 0)}
                  className="tabular-cell mt-1 h-9 w-full rounded-lg border border-[var(--color-primary)] bg-[var(--color-primary)]/5 px-3 font-bold text-[var(--color-primary)]"
                />
              </label>
            </div>

            <div className="mt-5 rounded-xl border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-4">
              <div className="text-xs font-bold text-[var(--color-primary)] uppercase">
                Solusi Goal Seek ({goalSeekResult.iterations} iterasi)
              </div>
              <div className="tabular-cell mt-1 text-2xl font-bold text-[var(--color-foreground)]">
                Rp {Math.round(goalSeekResult.solutionX).toLocaleString("id-ID")} / unit
              </div>
              <div className="tabular-cell mt-1 text-xs text-[var(--color-muted-foreground)]">
                Laba tercapai: Rp {Math.round(goalSeekResult.achievedY).toLocaleString("id-ID")}
              </div>
            </div>
          </div>

          {/* 2-Variable Sensitivity Heatmap Table (KPR Interest x Tenor) */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--color-foreground)]">
                  2-Variable Data Table — Sensitivitas Cicilan KPR (PMT)
                </h2>
                <p className="text-xs text-[var(--color-muted-foreground)]">
                  Bunga Tahunan (Baris) × Tenor Tahun (Kolom)
                </p>
              </div>
              <div className="tabular-cell rounded-lg bg-[var(--color-muted)] px-3 py-1.5 text-xs font-bold">
                Pokok: Rp {kprPrincipal.toLocaleString("id-ID")}
              </div>
            </div>

            <div className="mt-3">
              <input
                type="range"
                aria-label="Pokok Pinjaman KPR"
                min={200000000}
                max={1500000000}
                step={50000000}
                value={kprPrincipal}
                onChange={(e) => setKprPrincipal(Number(e.target.value))}
                className="w-full accent-[var(--color-primary)]"
              />
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="tabular-cell w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-3 py-2 text-left">
                      Bunga \ Tenor
                    </th>
                    {SENSITIVITY_TENORS.map((yr) => (
                      <th
                        key={yr}
                        className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-3 py-2 text-right font-bold"
                      >
                        {yr} Thn
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sensitivity.matrix.map((row, ri) => (
                    <tr key={SENSITIVITY_RATES[ri]}>
                      <td className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-3 py-2 font-bold">
                        {(SENSITIVITY_RATES[ri] * 100).toFixed(0)}% / thn
                      </td>
                      {row.map((val, ci) => {
                        const ratio =
                          (val - sensitivity.min) / Math.max(1, sensitivity.max - sensitivity.min);
                        return (
                          <td
                            key={ci}
                            style={{
                              backgroundColor:
                                ratio < 0.35
                                  ? "rgba(21, 128, 61, 0.14)"
                                  : ratio < 0.7
                                    ? "rgba(180, 83, 9, 0.13)"
                                    : "rgba(220, 38, 38, 0.13)",
                            }}
                            className="border border-[var(--color-gridline)] px-3 py-2.5 text-right font-semibold text-[var(--color-foreground)]"
                          >
                            Rp {val.toLocaleString("id-ID")}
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
      )}
    </div>
  );
}
