"use client";

import React, { useState } from "react";
import { Table2, Radar } from "lucide-react";
import { SKILL_AXES } from "@/lib/engine/skill-radar";
import type { SkillAxis } from "@/lib/engine/types";

interface SkillRadarChartProps {
  scores: Record<SkillAxis, number>;
  targetBenchmark?: number;
}

/**
 * WCAG 2.2 AA Accessible 6-Axis Skill Radar (PRD.md §7.4 & §9).
 * Includes direct numeric score pills, distinct marker shapes, and "Lihat sebagai tabel" toggle.
 */
export function SkillRadarChart({
  scores,
  targetBenchmark = 80,
}: SkillRadarChartProps) {
  const [tableView, setTableView] = useState(false);

  const cx = 150;
  const cy = 140;
  const radius = 92;

  const pointFor = (idx: number, pct: number) => {
    const angle = (Math.PI * 2 * idx) / 6 - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  };

  const userPolygon = SKILL_AXES.map((a, idx) => {
    const pt = pointFor(idx, scores[a.key] ?? 0);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(" ");

  const targetPolygon = SKILL_AXES.map((_, idx) => {
    const pt = pointFor(idx, targetBenchmark);
    return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
  }).join(" ");

  return (
    <div className="flex flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-[var(--color-muted-foreground)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-primary)]" />
            Skor Saat Ini
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rotate-45 border border-[var(--color-accent)]" />
            Target Pro ({targetBenchmark})
          </span>
        </div>

        <button
          type="button"
          onClick={() => setTableView((v) => !v)}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-background)] px-2.5 py-1 text-xs font-semibold text-[var(--color-foreground)] hover:border-[var(--color-primary)]"
        >
          {tableView ? (
            <>
              <Radar className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>Lihat Radar</span>
            </>
          ) : (
            <>
              <Table2 className="h-3.5 w-3.5 text-[var(--color-primary)]" />
              <span>Lihat sebagai tabel</span>
            </>
          )}
        </button>
      </div>

      {tableView ? (
        <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[var(--color-muted)] text-[var(--color-muted-foreground)]">
                <th className="px-3 py-2 font-semibold">Sumbu Kompetensi</th>
                <th className="px-3 py-2 text-right font-semibold">Skor</th>
                <th className="px-3 py-2 text-right font-semibold">Target</th>
              </tr>
            </thead>
            <tbody>
              {SKILL_AXES.map((axis) => (
                <tr key={axis.key} className="border-t border-[var(--color-border)]">
                  <td className="px-3 py-2 font-medium text-[var(--color-foreground)]">
                    {axis.labelId}
                  </td>
                  <td className="tabular-cell px-3 py-2 text-right font-bold text-[var(--color-primary)]">
                    {scores[axis.key] ?? 0} / 100
                  </td>
                  <td className="tabular-cell px-3 py-2 text-right text-[var(--color-muted-foreground)]">
                    {targetBenchmark}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 300 280"
            role="img"
            aria-label="Grafik Skill Radar 6 Sumbu Kompetensi Excel Barcell"
            className="h-64 w-full max-w-[320px]"
          >
            {/* Concentric hexagon rings */}
            {[25, 50, 75, 100].map((level) => (
              <polygon
                key={level}
                points={SKILL_AXES.map((_, idx) => {
                  const pt = pointFor(idx, level);
                  return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                }).join(" ")}
                fill="none"
                stroke="var(--color-border)"
                strokeWidth="1"
              />
            ))}

            {/* Axis spokes */}
            {SKILL_AXES.map((axis, idx) => {
              const outer = pointFor(idx, 100);
              const labelPt = pointFor(idx, 124);
              const val = scores[axis.key] ?? 0;
              return (
                <g key={axis.key}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={outer.x}
                    y2={outer.y}
                    stroke="var(--color-border)"
                    strokeWidth="1"
                  />
                  <text
                    x={labelPt.x}
                    y={labelPt.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="var(--color-foreground)"
                  >
                    {axis.shortLabel}
                  </text>
                  <text
                    x={labelPt.x}
                    y={labelPt.y + 12}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill="var(--color-primary)"
                    className="tabular-cell"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {/* Target Benchmark Polygon (dashed) */}
            <polygon
              points={targetPolygon}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="1.5"
              strokeDasharray="5 3"
              strokeOpacity="0.8"
            />

            {/* User Current Mastery Polygon */}
            <polygon
              points={userPolygon}
              fill="var(--color-primary)"
              fillOpacity="0.22"
              stroke="var(--color-primary)"
              strokeWidth="2.2"
            />

            {/* Vertex circular markers */}
            {SKILL_AXES.map((axis, idx) => {
              const pt = pointFor(idx, scores[axis.key] ?? 0);
              return (
                <circle
                  key={axis.key}
                  cx={pt.x}
                  cy={pt.y}
                  r="4"
                  fill="var(--color-primary)"
                  stroke="var(--color-card)"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
