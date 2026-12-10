"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  Layers,
  Star,
  Upload,
} from "lucide-react";
import { getMissionHref, getMissionsByMode } from "@/data/curriculum";
import { getBranchesForMission } from "@/data/mission-branches";
import { colIndexToLabel, formatCellAddress } from "@/lib/engine/cell-coords";
import type { WorkbookSnapshot } from "@/lib/engine/types";
import { evaluateWorkbook } from "@/lib/engine/workbook-engine";
import { exportWorkbookToXlsx, importWorkbookFromXlsx } from "@/lib/engine/xlsx-pipeline";
import { useBarcellStore } from "@/lib/storage/store";
import { cn } from "@/lib/utils";

export default function CapstoneIndexPage() {
  const { preferences, progress, learnerProfile } = useBarcellStore();
  const capstones = getMissionsByMode("capstone");

  const [uploadedWb, setUploadedWb] = useState<WorkbookSnapshot | null>(null);
  const [uploadMeta, setUploadMeta] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const evaluatedUpload = useMemo(
    () => (uploadedWb ? evaluateWorkbook(uploadedWb, preferences.argSeparator) : null),
    [preferences.argSeparator, uploadedWb]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadErr(null);
    const buf = await file.arrayBuffer();
    const res = await importWorkbookFromXlsx(buf);
    if (!res.ok || !res.workbook) {
      setUploadErr(res.error ?? "Gagal membaca file .xlsx");
      setUploadedWb(null);
      return;
    }
    setUploadedWb(res.workbook);
    setUploadMeta(
      `${file.name} · ${res.workbook.sheets.length} sheet · ${res.cellCount ?? 0} sel berhasil dibaca`
    );
  };

  const handleReExport = async () => {
    if (!uploadedWb) return;
    const bytes = await exportWorkbookToXlsx(uploadedWb, { title: "Barcell Audited Workbook" });
    const blob = new Blob([bytes as BlobPart], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "barcell-export.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <p className="text-xs font-bold tracking-wider text-[var(--color-primary)] uppercase">
        Real .xlsx Deliverables · ExcelJS Round-Trip
      </p>
      <h1 className="mt-1 flex items-center gap-2 text-3xl font-bold text-[var(--color-foreground)]">
        <FileSpreadsheet className="h-7 w-7 text-[var(--color-primary)]" />
        <span>Capstone &amp; .xlsx Inspector</span>
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--color-muted-foreground)]">
        Bangun proyek keuangan dan rekonsiliasi siap pakai lalu ekspor file <code className="tabular-cell font-bold">.xlsx</code> dengan rumus asli tetap utuh — atau unggah workbook kantor Anda sendiri untuk diaudit di mesin Barcell.
      </p>

      {/* Guided Capstones */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {capstones.map((c) => {
          const branches = getBranchesForMission(c.id);
          const branchStars = branches.map((br) => progress[br.mission.id]?.bestStars ?? 0);
          const stars = Math.max(0, ...branchStars);
          const solvedBranches = branchStars.filter((s) => s >= 1).length;
          const nextUnsolvedBranch =
            solvedBranches > 0
              ? branches.find((br) => (progress[br.mission.id]?.bestStars ?? 0) === 0)?.branchIndex
              : undefined;
          const href = getMissionHref(c, learnerProfile.preferredMode, nextUnsolvedBranch);
          return (
            <Link
              key={c.id}
              href={href}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-5 transition-colors hover:border-[var(--color-primary)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="tabular-cell rounded-full bg-[var(--color-primary)]/12 px-2.5 py-0.5 text-xs font-bold text-[var(--color-primary)]">
                      Tier {c.tier} · {c.moduleCode}
                    </span>
                    <span className="tabular-cell inline-flex items-center gap-1 rounded-full bg-[var(--color-muted)] px-2 py-0.5 text-[10px] font-bold text-[var(--color-foreground)]">
                      <Layers className="h-2.5 w-2.5 text-[var(--color-primary)]" aria-hidden="true" />
                      {solvedBranches}/{branches.length} Kasus
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={cn(
                          "h-4 w-4",
                          s <= stars
                            ? "fill-[var(--color-accent)] text-[var(--color-accent)]"
                            : "text-[var(--color-muted-foreground)]/30"
                        )}
                      />
                    ))}
                  </div>
                </div>

                <h2 className="mt-3 text-base font-bold text-[var(--color-foreground)] group-hover:text-[var(--color-primary)]">
                  {c.titleId}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
                  {c.subtitleId}
                </p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-primary)]">
                <span>Buka Capstone Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Custom .xlsx Upload & Inspector */}
      <section className="mt-10 rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--color-foreground)]">
              Unggah &amp; Inspeksi File .xlsx Pribadi
            </h2>
            <p className="mt-1 text-xs text-[var(--color-muted-foreground)]">
              Batas aman: maks 10 MB &amp; 50.000 sel berisi. File diproses 100% lokal di browser tanpa dikirim ke server.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-xs font-bold text-[var(--color-on-primary)]">
              <Upload className="h-4 w-4" />
              <span>Pilih File .xlsx</span>
              <input
                type="file"
                accept=".xlsx"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {uploadedWb && (
              <button
                type="button"
                onClick={handleReExport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-xs font-bold"
              >
                <Download className="h-4 w-4 text-[var(--color-primary)]" />
                <span>Ekspor Ulang</span>
              </button>
            )}
          </div>
        </div>

        {uploadErr && (
          <div className="mt-4 rounded-lg border border-[var(--color-destructive)]/40 bg-[var(--color-destructive)]/10 p-3 text-xs font-semibold text-[var(--color-destructive)]">
            {uploadErr}
          </div>
        )}

        {uploadMeta && evaluatedUpload && (
          <div className="mt-4 space-y-3">
            <div className="tabular-cell text-xs font-bold text-[var(--color-success)]">
              {uploadMeta}
            </div>
            {(() => {
              const sheet = evaluatedUpload.sheets[evaluatedUpload.activeSheet];
              if (!sheet) return null;
              const previewRows = Math.min(sheet.rows, 20);
              const previewCols = Math.min(sheet.cols, 10);
              return (
                <div className="overflow-x-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-sheet-surface)]">
                  <table className="tabular-cell w-full border-collapse text-xs">
                    <thead>
                      <tr>
                        <th className="w-8 border border-[var(--color-gridline)] bg-[var(--color-header-surface)] py-1 text-center">
                          #
                        </th>
                        {Array.from({ length: previewCols }, (_, c) => (
                          <th
                            key={c}
                            className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] px-2 py-1 text-center"
                          >
                            {colIndexToLabel(c)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: previewRows }, (_, r) => (
                        <tr key={r}>
                          <td className="border border-[var(--color-gridline)] bg-[var(--color-header-surface)] text-center text-[11px]">
                            {r + 1}
                          </td>
                          {Array.from({ length: previewCols }, (_, c) => {
                            const cell = sheet.cells[formatCellAddress(c, r)];
                            return (
                              <td
                                key={c}
                                title={cell?.isFormula ? String(cell.raw) : undefined}
                                className={cn(
                                  "border border-[var(--color-gridline)] px-2 py-1.5",
                                  cell?.header && "bg-[var(--color-header-surface)] font-bold",
                                  cell?.isError && "text-[var(--color-destructive)] font-bold"
                                )}
                              >
                                {cell?.displayValue ?? ""}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        )}
      </section>
    </div>
  );
}
