"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Database,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { POWER_QUERY_LABS } from "@/data/bootcamp-labs";
import {
  generatePowerQueryMCode,
  runPowerQueryPipeline,
  type PowerQueryStep,
} from "@/lib/engine/power-query-engine";
import { playTactileSound } from "@/lib/audio";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export default function PowerQueryLabPage() {
  const { preferences, recordLabCompletion } = useBarcellStore();
  const [labIdx, setLabIdx] = useState(0);
  const lab = POWER_QUERY_LABS[labIdx];

  const [steps, setSteps] = useState<PowerQueryStep[]>([]);
  const [previewStepIdx, setPreviewStepIdx] = useState<number | null>(null);
  const [useMonth2, setUseMonth2] = useState(false);
  const [showMCode, setShowMCode] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const stepSeqRef = useRef(1);
  const nextStepId = () => `pq-step-${stepSeqRef.current++}`;

  const source = useMonth2 ? lab.sourceMonth2Refresh : lab.sourceMonth1;
  const activeStepLimit =
    previewStepIdx === null ? steps.length - 1 : Math.min(previewStepIdx, steps.length - 1);

  const outputTable = useMemo(
    () =>
      steps.length === 0
        ? source
        : runPowerQueryPipeline(source, steps, activeStepLimit),
    [activeStepLimit, source, steps]
  );

  const mCode = useMemo(
    () => generatePowerQueryMCode(lab.sourceName, steps),
    [lab.sourceName, steps]
  );

  const addStep = (step: PowerQueryStep) => {
    const next = [...steps, step];
    setSteps(next);
    setPreviewStepIdx(next.length - 1);
    setVerifyMsg(null);
    playTactileSound("tick", preferences.audioEnabled);
  };

  const removeStep = (id: string) => {
    const next = steps.filter((s) => s.id !== id);
    setSteps(next);
    setPreviewStepIdx(next.length > 0 ? next.length - 1 : null);
    setVerifyMsg(null);
  };

  const verifyPipeline = () => {
    // Test BOTH Month 1 AND Month 2 Refresh completely!
    const m1 = runPowerQueryPipeline(lab.sourceMonth1, steps);
    const m2 = runPowerQueryPipeline(lab.sourceMonth2Refresh, steps);

    const colsMatch =
      JSON.stringify(m1.columns) === JSON.stringify(lab.expectedColumns) &&
      JSON.stringify(m2.columns) === JSON.stringify(lab.expectedColumns);

    const isClean = (tbl: typeof m1) =>
      tbl.rows.every((r) =>
        Object.values(r).every((v) => typeof v !== "string" || v === v.trim())
      );
    const hasNoNullPrimary = (tbl: typeof m1) =>
      tbl.rows.every((r) => {
        const firstVal = r[tbl.columns[0]];
        return firstVal !== null && firstVal !== "";
      });

    const noDirtyStrings = isClean(m1) && isClean(m2);
    const noNullPrimary = hasNoNullPrimary(m1) && hasNoNullPrimary(m2);
    const numericOk = lab.expectedNumericCol
      ? m1.rows.every((r) => typeof r[lab.expectedNumericCol!] === "number") &&
        m2.rows.every((r) => typeof r[lab.expectedNumericCol!] === "number")
      : true;
    const rowCountOk =
      m1.rows.length >= lab.expectedMinRows &&
      m1.rows.length <= lab.expectedMaxRows &&
      m2.rows.length >= lab.expectedMinRows &&
      m2.rows.length <= lab.expectedMaxRows;

    if (colsMatch && noDirtyStrings && noNullPrimary && numericOk && rowCountOk) {
      setVerifyMsg({
        ok: true,
        text: "Pipeline ETL Lulus 100%! Skema kolom, kebersihan teks, tipe angka, dan simulasi Refresh Bulan ke-2 semuanya valid!",
      });
      recordLabCompletion(`power-query-${lab.id}`, "automation", 30);
      playTactileSound("star_win", preferences.audioEnabled);
    } else {
      const hints: string[] = [];
      if (!colsMatch)
        hints.push(`Kolom diharapkan [${lab.expectedColumns.join(", ")}], saat ini [${m1.columns.join(", ")}]`);
      if (!noDirtyStrings) hints.push("Masih ada spasi berlebih (jalankan Trim & Clean)");
      if (!noNullPrimary) hints.push("Masih ada nilai kosong pada kolom pertama (jalankan Fill Down)");
      if (!numericOk) hints.push(`Kolom ${lab.expectedNumericCol} belum bertipe angka (Change Type Number)`);
      if (!rowCountOk) hints.push("Jumlah baris belum sesuai (cek Remove Duplicates / Unpivot)");
      setVerifyMsg({ ok: false, text: hints.join(" · ") });
      playTactileSound("error", preferences.audioEnabled);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
            Tier 4 PowerLab · Visual ETL &amp; M-Code
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-bold text-[var(--color-foreground)]">
            <Database className="h-6 w-6 text-[var(--color-primary)]" />
            <span>Visual Power Query Simulator</span>
          </h1>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {POWER_QUERY_LABS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setLabIdx(idx);
                setSteps([]);
                setPreviewStepIdx(null);
                setUseMonth2(false);
                setVerifyMsg(null);
              }}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-bold",
                idx === labIdx
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)]"
              )}
            >
              Lab {idx + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Goal Banner */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-primary)]/35 bg-[var(--color-primary)]/8 p-4">
        <div className="max-w-3xl">
          <h2 className="text-sm font-bold text-[var(--color-foreground)]">{lab.titleId}</h2>
          <p className="mt-0.5 text-xs text-[var(--color-muted-foreground)]">
            {lab.goalDescriptionId.replace(/\*\*/g, "")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setUseMonth2((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold",
              useMonth2
                ? "border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-on-accent)]"
                : "border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-foreground)]"
            )}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{useMonth2 ? "Sumber: Bulan ke-2 (Refresh)" : "Simulasi Refresh Bulan 2"}</span>
          </button>

          <button
            type="button"
            onClick={verifyPipeline}
            className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]"
          >
            Uji &amp; Verifikasi ETL
          </button>
        </div>
      </div>

      {verifyMsg && (
        <div
          className={cn(
            "mt-3 flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold",
            verifyMsg.ok
              ? "border-[var(--color-success)]/45 bg-[var(--color-success)]/12 text-[var(--color-success)]"
              : "border-[var(--color-destructive)]/45 bg-[var(--color-destructive)]/10 text-[var(--color-destructive)]"
          )}
        >
          {verifyMsg.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          <span>{verifyMsg.text}</span>
        </div>
      )}

      {/* Transform Ribbon */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-3">
        <span className="mr-1 text-[11px] font-bold text-[var(--color-muted-foreground)] uppercase">
          Transform Ribbon:
        </span>
        <button
          type="button"
          onClick={() =>
            addStep({ id: nextStepId(), type: "remove_top_rows", count: 1, label: "Remove Top 1 Row" })
          }
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
        >
          <Plus className="h-3 w-3 text-[var(--color-primary)]" />
          Remove Top Row
        </button>
        <button
          type="button"
          onClick={() =>
            addStep({ id: nextStepId(), type: "promote_headers", label: "Promote Headers" })
          }
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
        >
          <Plus className="h-3 w-3 text-[var(--color-primary)]" />
          Promote Headers
        </button>
        <button
          type="button"
          onClick={() =>
            addStep({ id: nextStepId(), type: "trim_clean", label: "Trim & Clean Text" })
          }
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
        >
          <Plus className="h-3 w-3 text-[var(--color-primary)]" />
          Trim &amp; Clean
        </button>
        <button
          type="button"
          onClick={() =>
            addStep({
              id: nextStepId(),
              type: "fill_down",
              column: outputTable.columns[0] ?? "Cabang",
              label: `Fill Down (${outputTable.columns[0] ?? "Cabang"})`,
            })
          }
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
        >
          <Plus className="h-3 w-3 text-[var(--color-primary)]" />
          Fill Down ({outputTable.columns[0]})
        </button>
        <button
          type="button"
          onClick={() =>
            addStep({ id: nextStepId(), type: "remove_duplicates", label: "Remove Duplicates" })
          }
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
        >
          <Plus className="h-3 w-3 text-[var(--color-primary)]" />
          Remove Duplicates
        </button>
        <button
          type="button"
          onClick={() =>
            addStep({
              id: nextStepId(),
              type: "change_type_number",
              column: outputTable.columns[outputTable.columns.length - 1] ?? "Omzet",
              label: `Change Type Number (${outputTable.columns[outputTable.columns.length - 1]})`,
            })
          }
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
        >
          <Plus className="h-3 w-3 text-[var(--color-primary)]" />
          To Number ({outputTable.columns[outputTable.columns.length - 1]})
        </button>
        <button
          type="button"
          onClick={() =>
            addStep({
              id: nextStepId(),
              type: "unpivot_columns",
              idColumns: [outputTable.columns[0] ?? "Cabang"],
              attributeName: "Bulan",
              valueName: "Omzet",
              label: "Unpivot Other Columns",
            })
          }
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
        >
          <Plus className="h-3 w-3 text-[var(--color-accent)]" />
          Unpivot Months
        </button>
        <button
          type="button"
          onClick={() =>
            addStep({
              id: nextStepId(),
              type: "sort_rows",
              column: outputTable.columns[outputTable.columns.length - 1] ?? "Omzet",
              direction: "desc",
              label: "Sort Descending",
            })
          }
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--color-primary)]"
        >
          <Plus className="h-3 w-3 text-[var(--color-primary)]" />
          Sort Desc
        </button>

        <button
          type="button"
          onClick={() => setShowMCode((v) => !v)}
          className={cn(
            "ml-auto inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold",
            showMCode
              ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
              : "border-[var(--color-border)] bg-[var(--color-background)]"
          )}
        >
          <Code2 className="h-3.5 w-3.5" />
          <span>Lihat Kode M</span>
        </button>
      </div>

      {/* Main Power Query Workspace: Table Preview + Applied Steps Sidebar */}
      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-4 py-2 text-xs">
              <span className="font-bold">
                Pratinjau Tabel ({outputTable.rows.length} baris × {outputTable.columns.length} kolom)
              </span>
              <span className="tabular-cell text-[var(--color-muted-foreground)]">
                {previewStepIdx === null ? "Source (Mentah)" : `Step ${activeStepLimit + 1}`}
              </span>
            </div>
            <div className="overflow-x-auto bg-[var(--color-sheet-surface)] p-3">
              <table className="tabular-cell w-full border-collapse text-xs">
                <thead>
                  <tr>
                    <th className="w-8 border border-[var(--color-gridline)] bg-[var(--color-header-surface)] py-1.5 text-center text-[11px]">
                      #
                    </th>
                    {outputTable.columns.map((col) => (
                      <th
                        key={col}
                        className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-3 py-1.5 text-left font-bold"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {outputTable.rows.map((row, ri) => (
                    <tr key={ri}>
                      <td className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] text-center text-[11px] text-[var(--color-muted-foreground)]">
                        {ri + 1}
                      </td>
                      {outputTable.columns.map((col) => {
                        const val = row[col];
                        const isNull = val === null || val === undefined || val === "";
                        return (
                          <td
                            key={col}
                            className={cn(
                              "border border-[var(--color-gridline)] px-3 py-1.5",
                              isNull && "italic text-[var(--color-muted-foreground)]",
                              typeof val === "number" && "text-right font-semibold text-[var(--color-primary)]"
                            )}
                          >
                            {isNull ? "null" : String(val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {showMCode && (
            <div className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-card)]">
              <div className="border-b border-[var(--color-border)] bg-[var(--color-header-surface)] px-4 py-2 text-xs font-bold">
                Power Query M-Code (Read-Only Generated Script)
              </div>
              <pre className="tabular-cell overflow-x-auto bg-[var(--color-background)] p-4 text-xs leading-relaxed text-[var(--color-foreground)]">
                {mCode}
              </pre>
            </div>
          )}
        </div>

        {/* Right 4 cols: Applied Steps Time-Travel */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-card)] p-4 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[var(--color-muted-foreground)] uppercase">
              <Layers className="h-4 w-4 text-[var(--color-primary)]" />
              <span>Applied Steps ({steps.length})</span>
            </h3>
            {steps.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSteps([]);
                  setPreviewStepIdx(null);
                  setVerifyMsg(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted-foreground)] hover:text-[var(--color-destructive)]"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] text-[var(--color-muted-foreground)]">
            Klik langkah mana pun untuk melakukan <em>time-travel preview</em> tabel pada titik tersebut.
          </p>

          <div className="mt-3 space-y-1.5">
            <button
              type="button"
              onClick={() => setPreviewStepIdx(null)}
              className={cn(
                "w-full rounded-lg border px-3 py-2 text-left text-xs font-semibold",
                previewStepIdx === null
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-background)]"
              )}
            >
              0. Source ({lab.sourceName})
            </button>

            {steps.map((st, idx) => (
              <div
                key={st.id}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs",
                  activeStepLimit === idx && previewStepIdx !== null
                    ? "border-[var(--color-primary)] bg-[var(--color-primary)]/12 font-bold"
                    : "border-[var(--color-border)] bg-[var(--color-background)]"
                )}
              >
                <button
                  type="button"
                  onClick={() => setPreviewStepIdx(idx)}
                  className="flex-1 truncate text-left"
                >
                  {idx + 1}. {st.label ?? st.type}
                </button>
                <button
                  type="button"
                  onClick={() => removeStep(st.id)}
                  aria-label={`Hapus langkah ${st.label ?? st.type}`}
                  className="text-[var(--color-muted-foreground)] hover:text-[var(--color-destructive)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
