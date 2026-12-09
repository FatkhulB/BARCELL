"use client";

import React, { useMemo } from "react";
import type { LocalActivityDay } from "@/lib/sync/merge-logic";
import { cn } from "@/lib/utils";

interface ActivityHeatmapProps {
  activityLog: Record<string, LocalActivityDay>;
}

/**
 * 12-Week Personal Bootcamp Practice Heatmap (84 days).
 */
export function ActivityHeatmap({ activityLog }: ActivityHeatmapProps) {
  const days = useMemo(() => {
    const list: Array<{ dateKey: string; xp: number; label: string }> = [];
    const today = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const dateKey = `${y}-${m}-${day}`;
      list.push({
        dateKey,
        xp: activityLog[dateKey]?.xpEarned ?? 0,
        label: d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
      });
    }
    return list;
  }, [activityLog]);

  const activeDaysCount = days.filter((d) => d.xp > 0).length;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--color-foreground)]">
          Kalender Latihan 12 Minggu Terakhir
        </span>
        <span className="tabular-cell text-[var(--color-muted-foreground)]">
          {activeDaysCount} hari aktif
        </span>
      </div>

      <div
        role="img"
        aria-label={`Heatmap aktivitas latihan 12 minggu terakhir: ${activeDaysCount} hari aktif`}
        className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1"
      >
        {days.map((d) => {
          const level =
            d.xp === 0 ? 0 : d.xp < 20 ? 1 : d.xp < 50 ? 2 : d.xp < 90 ? 3 : 4;
          return (
            <div
              key={d.dateKey}
              title={`${d.label} (${d.dateKey}): ${d.xp} XP`}
              className={cn(
                "h-3.5 w-3.5 rounded-[3px] border border-[var(--color-border)]/40",
                level === 0 && "bg-[var(--color-muted)]",
                level === 1 && "bg-[var(--color-primary)]/30",
                level === 2 && "bg-[var(--color-primary)]/55",
                level === 3 && "bg-[var(--color-primary)]/80",
                level === 4 && "bg-[var(--color-primary)]"
              )}
            />
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-[var(--color-muted-foreground)]">
        <span>Santai</span>
        <span className="h-3 w-3 rounded-[2px] bg-[var(--color-muted)]" />
        <span className="h-3 w-3 rounded-[2px] bg-[var(--color-primary)]/35" />
        <span className="h-3 w-3 rounded-[2px] bg-[var(--color-primary)]/65" />
        <span className="h-3 w-3 rounded-[2px] bg-[var(--color-primary)]" />
        <span>Intensif</span>
      </div>
    </div>
  );
}
