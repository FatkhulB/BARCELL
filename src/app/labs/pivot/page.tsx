"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Filter, RotateCcw, TableProperties, X } from "lucide-react";
import { PIVOT_CHALLENGES, PIVOT_SALES_DATASET } from "@/data/bootcamp-labs";
import {
  computePivotTable,
  type PivotAgg,
  type PivotConfig,
  type PivotShowAs,
} from "@/lib/engine/pivot-engine";
import { playTactileSound } from "@/lib/audio";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

const DIM_FIELDS = ["Cabang", "Kategori", "Kanal", "Kuartal"];
const METRIC_FIELDS = ["Omzet", "Laba", "Qty"];

export default function PivotStudioPage() {
  const { preferences, recordLabCompletion } = useBarcellStore();
  const [challengeIdx, setChallengeIdx] = useState(0);
  const challenge = PIVOT_CHALLENGES[challengeIdx];

  const [config, setConfig] = useState<PivotConfig>({
    rows: ["Cabang"],
    columns: ["Kategori"],
    values: [{ field: "Omzet", agg: "sum", showAs: "normal" }],
    filters: {},
  });
  const [verifiedIds, setVerifiedIds] = useState<string[]>([]);
  const [verifyFeedback, setVerifyFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const result = useMemo(
    () => computePivotTable(PIVOT_SALES_DATASET, config),
    [config]
  );

  const toggleField = (zone: "rows" | "columns", field: string) => {
    setConfig((prev) => {
      const otherZone = zone === "rows" ? "columns" : "rows";
      const exists = prev[zone].includes(field);
      return {
        ...prev,
        [zone]: exists ? prev[zone].filter((f) => f !== field) : [...prev[zone], field],
        [otherZone]: prev[otherZone].filter((f) => f !== field),
      };
    });
  };

  const toggleSlicer = (field: string, val: string) => {
    setConfig((prev) => {
      const current = prev.filters[field] ?? [];
      const next = current.includes(val)
        ? current.filter((v) => v !== val)
        : [...current, val];
      return {
        ...prev,
        filters: { ...prev.filters, [field]: next },
      };
    });
  };

  const checkChallenge = () => {
    const valSpec = config.values[0];
    const rowsOk =
      challenge.requiredRows.length === config.rows.length &&
      challenge.requiredRows.every((r) => config.rows.includes(r));
    const colsOk =
      challenge.requiredColumns.length === config.columns.length &&
      challenge.requiredColumns.every((c) => config.columns.includes(c));
    const valOk =
      valSpec?.field === challenge.requiredValueField &&
      valSpec?.agg === challenge.requiredAgg &&
      valSpec?.showAs === challenge.requiredShowAs;
    const filterOk = challenge.requiredFilter
      ? (config.filters[challenge.requiredFilter.field] ?? []).length === 1 &&
        config.filters[challenge.requiredFilter.field]?.[0] === challenge.requiredFilter.value
      : true;

    if (rowsOk && colsOk && valOk && filterOk) {
      if (!verifiedIds.includes(challenge.id)) {
        setVerifiedIds((prev) => [...prev, challenge.id]);
        recordLabCompletion(`pivot-${challenge.id}`, "pivot_analytics", 25);
      }
      setVerifyFeedback({
        ok: true,
        text: "Struktur Pivot 100% tepat! Rows, Columns, Values, Show Values As, dan Slicer sesuai brief.",
      });
      playTactileSound("star_win", preferences.audioEnabled);
    } else {
      const reasons: string[] = [];
      if (!rowsOk)
        reasons.push(
          `Rows diharapkan [${challenge.requiredRows.join(", ") || "kosong"}], saat ini [${config.rows.join(", ") || "kosong"}]`
        );
      if (!colsOk)
        reasons.push(
          `Columns diharapkan [${challenge.requiredColumns.join(", ") || "kosong"}], saat ini [${config.columns.join(", ") || "kosong"}]`
        );
      if (!valOk)
        reasons.push(
          `Values diharapkan ${challenge.requiredAgg.toUpperCase()} of ${challenge.requiredValueField} (${challenge.requiredShowAs})`
        );
      if (!filterOk && challenge.requiredFilter)
        reasons.push(
          `Aktifkan Slicer ${challenge.requiredFilter.field} = ${challenge.requiredFilter.value}`
        );
      setVerifyFeedback({ ok: false, text: reasons.join(" · ") });
      playTactileSound("error", preferences.audioEnabled);
    }
  };

  const activeAgg = config.values[0]?.agg ?? "sum";
  const activeShowAs = config.values[0]?.showAs ?? "normal";

  const formatCellVal = (v: number) => {
    if (result.displayFormat === "percent") {
      return `${(v * 100).toFixed(1)}%`;
    }
    if (activeAgg === "count" || activeAgg === "distinct_count") {
      return Math.round(v).toLocaleString("id-ID");
    }
    const f = config.values[0]?.field;
    if (f === "Omzet" || f === "Laba") {
      return `Rp ${Math.round(v).toLocaleString("id-ID")}`;
    }
    return Math.round(v * 10) / 10;
  };

  const maxChartVal = Math.max(1, ...result.chartSeries.map((s) => s.value));
  const isSolved = verifiedIds.includes(challenge.id);

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Header & Challenge Switcher */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
            Tier 3 PowerLab · Structured Analytics
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[var(--color-foreground)]">
            <TableProperties className="h-6 w-6 text-[var(--color-primary)]" />
            <span>Pivot Table Studio + Slicers</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PIVOT_CHALLENGES.map((c, idx) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setChallengeIdx(idx);
                setVerifyFeedback(null);
              }}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold",
                idx === challengeIdx
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)]"
              )}
            >
              {verifiedIds.includes(c.id) && <CheckCircle2 className="h-3.5 w-3.5" />}
              <span>Misi {idx + 1}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Active Challenge Brief Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-primary)]/35 bg-[var(--color-primary)]/8 p-4">
        <div>
          <h2 className="text-sm font-bold text-[var(--color-foreground)]">{challenge.titleId}</h2>
          <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">{challenge.briefId}</p>
        </div>
        <div className="flex items-center gap-2">
          {isSolved && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success)]/15 px-3 py-1 text-xs font-bold text-[var(--color-success)]">
              <CheckCircle2 className="h-4 w-4" />
              Struktur Pivot Lulus!
            </span>
          )}
          <button
            type="button"
            onClick={checkChallenge}
            className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
          >
            Verifikasi Struktur Pivot
          </button>
        </div>
      </div>

      {verifyFeedback && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            "mt-3 flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold",
            verifyFeedback.ok
              ? "border-[var(--color-success)]/45 bg-[var(--color-success)]/12 text-[var(--color-success)]"
              : "border-[var(--color-destructive)]/45 bg-[var(--color-destructive)]/10 text-[var(--color-destructive)]"
          )}
        >
          {verifyFeedback.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{verifyFeedback.text}</span>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left 4 cols: PivotTable Fields + Slicers (100% Keyboard/Button Accessible) */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
                PivotTable Fields
              </h3>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    rows: [],
                    columns: [],
                    values: [{ field: "Omzet", agg: "sum", showAs: "normal" }],
                    filters: {},
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            <div className="mt-3 space-y-2">
              {DIM_FIELDS.map((field) => {
                const inRows = config.rows.includes(field);
                const inCols = config.columns.includes(field);
                return (
                  <div
                    key={field}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[var(--color-foreground)]">{field}</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => toggleField("rows", field)}
                        className={cn(
                          "rounded px-2 py-0.5 text-[11px] font-bold",
                          inRows
                            ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                            : "border border-[var(--color-border)] bg-[var(--color-card)]"
                        )}
                      >
                        Rows
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleField("columns", field)}
                        className={cn(
                          "rounded px-2 py-0.5 text-[11px] font-bold",
                          inCols
                            ? "bg-[var(--color-accent)] text-[var(--color-on-accent)]"
                            : "border border-[var(--color-border)] bg-[var(--color-card)]"
                        )}
                      >
                        Cols
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Values & Show Values As Controls */}
            <div className="mt-4 space-y-2.5 border-t border-[var(--color-border)] pt-3">
              <div className="text-xs font-bold text-[var(--color-muted-foreground)] uppercase">
                Values Configuration
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs">
                  <span className="block text-[11px] text-[var(--color-muted-foreground)]">Field Nilai</span>
                  <select
                    value={config.values[0]?.field ?? "Omzet"}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        values: [{ ...p.values[0], field: e.target.value }],
                      }))
                    }
                    className="mt-1 h-8 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2 text-xs font-semibold"
                  >
                    {METRIC_FIELDS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-xs">
                  <span className="block text-[11px] text-[var(--color-muted-foreground)]">Summarize By</span>
                  <select
                    value={config.values[0]?.agg ?? "sum"}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        values: [{ ...p.values[0], agg: e.target.value as PivotAgg }],
                      }))
                    }
                    className="mt-1 h-8 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2 text-xs font-semibold"
                  >
                    <option value="sum">Sum</option>
                    <option value="avg">Average</option>
                    <option value="count">Count</option>
                    <option value="max">Max</option>
                    <option value="min">Min</option>
                    <option value="distinct_count">Distinct Count</option>
                  </select>
                </label>
              </div>

              <label className="block text-xs">
                <span className="block text-[11px] text-[var(--color-muted-foreground)]">Show Values As</span>
                <select
                  value={config.values[0]?.showAs ?? "normal"}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      values: [{ ...p.values[0], showAs: e.target.value as PivotShowAs }],
                    }))
                  }
                  className="mt-1 h-8 w-full rounded-md border border-[var(--color-input-border)] bg-[var(--color-sheet-surface)] px-2 text-xs font-semibold"
                >
                  <option value="normal">No Calculation (Nilai Asli)</option>
                  <option value="pct_grand">% of Grand Total</option>
                  <option value="pct_row">% of Row Total</option>
                  <option value="pct_col">% of Column Total</option>
                  <option value="running_total">Running Total</option>
                </select>
              </label>
            </div>
          </div>

          {/* Interactive Slicers */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-muted-foreground)] uppercase">
                <Filter className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                <span>Interactive Slicers</span>
              </div>
              {Object.values(config.filters).some((a) => a.length > 0) && (
                <button
                  type="button"
                  onClick={() => setConfig((p) => ({ ...p, filters: {} }))}
                  className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[var(--color-destructive)]"
                >
                  <X className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>

            {(
              [
                { field: "Kanal", vals: ["Dine-In", "Online"] },
                { field: "Kuartal", vals: ["Q1", "Q2"] },
              ] as const
            ).map((slicer) => (
              <div key={slicer.field} className="mt-3">
                <div className="text-[11px] font-semibold text-[var(--color-muted-foreground)]">
                  {slicer.field}
                </div>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {slicer.vals.map((val) => {
                    const active = (config.filters[slicer.field] ?? []).includes(val);
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => toggleSlicer(slicer.field, val)}
                        className={cn(
                          "rounded-lg border py-1.5 text-xs font-bold transition-colors",
                          active
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                            : "border-[var(--color-border)] bg-[var(--color-background)] text-[var(--color-foreground)]"
                        )}
                      >
                        {val}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right 8 cols: Live Pivot Table Matrix + Live Comparison Bar Chart */}
        <div className="space-y-5 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-4 py-2.5 text-xs">
              <span className="font-bold text-[var(--color-foreground)]">
                Hasil Pivot Table ({config.values[0]?.agg.toUpperCase()} of {config.values[0]?.field})
              </span>
              <span className="tabular-cell text-[var(--color-muted-foreground)]">
                {result.filteredRowCount} / {PIVOT_SALES_DATASET.length} baris sumber aktif
              </span>
            </div>

            <div className="overflow-x-auto bg-[var(--color-sheet-surface)] p-3">
              <table className="tabular-cell w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-3 py-2 text-left font-bold">
                      {config.rows.join(" / ") || "Row Labels"}
                    </th>
                    {result.colHeaders.map((ch) => (
                      <th
                        key={ch}
                        className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-3 py-2 text-right font-bold"
                      >
                        {ch}
                      </th>
                    ))}
                    <th className="border border-[var(--color-gridline)] bg-[var(--color-primary)]/12 px-3 py-2 text-right font-bold text-[var(--color-primary)]">
                      Grand Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {result.rowHeaders.map((rh, ri) => (
                    <tr key={rh}>
                      <td className="border border-[var(--color-gridline)] px-3 py-2 font-semibold">
                        {rh}
                      </td>
                      {result.matrix[ri].map((val, ci) => (
                        <td
                          key={ci}
                          className="border border-[var(--color-gridline)] px-3 py-2 text-right"
                        >
                          {formatCellVal(val)}
                        </td>
                      ))}
                      <td className="border border-[var(--color-gridline)] bg-[var(--color-muted)]/40 px-3 py-2 text-right font-bold">
                        {activeShowAs === "pct_row"
                          ? "100.0%"
                          : result.displayFormat === "percent"
                            ? `${((result.rowTotals[ri] / (result.grandTotal || 1)) * 100).toFixed(1)}%`
                            : formatCellVal(result.rowTotals[ri])}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[var(--color-header-surface)] font-bold">
                    <td className="border border-[var(--color-gridline)] px-3 py-2">Grand Total</td>
                    {result.colTotals.map((ct, ci) => (
                      <td
                        key={ci}
                        className="border border-[var(--color-gridline)] px-3 py-2 text-right"
                      >
                        {activeShowAs === "pct_col"
                          ? "100.0%"
                          : result.displayFormat === "percent"
                            ? `${((ct / (result.grandTotal || 1)) * 100).toFixed(1)}%`
                            : formatCellVal(ct)}
                      </td>
                    ))}
                    <td className="border border-[var(--color-gridline)] px-3 py-2 text-right text-[var(--color-primary)]">
                      {result.displayFormat === "percent" ? "100.0%" : formatCellVal(result.grandTotal)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Pivot Comparison Chart */}
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4">
            <h3 className="text-xs font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
              Live Pivot Chart — Ringkasan per {config.rows.join(" / ") || "Grup"}
            </h3>
            <div className="mt-4 space-y-2.5">
              {result.chartSeries.map((bar) => (
                <div key={bar.label} className="grid grid-cols-12 items-center gap-2 text-xs">
                  <span className="col-span-3 truncate font-semibold text-[var(--color-foreground)]">
                    {bar.label}
                  </span>
                  <div className="col-span-6 h-5 overflow-hidden rounded-md bg-[var(--color-muted)]">
                    <div
                      className="h-full rounded-md bg-[var(--color-primary)] transition-all duration-300"
                      style={{ width: `${Math.max(3, (bar.value / maxChartVal) * 100)}%` }}
                    />
                  </div>
                  <span className="tabular-cell col-span-3 text-right font-bold text-[var(--color-foreground)]">
                    {result.displayFormat === "percent"
                      ? `${bar.value.toFixed(1)}%`
                      : formatCellVal(bar.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
