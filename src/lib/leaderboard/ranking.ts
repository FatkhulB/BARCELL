import { computeLevelInfo } from "@/lib/engine/skill-radar";
import type { SkillTierLevel } from "@/lib/engine/types";

export type LeaderboardSortKey = "xp" | "streak" | "stars";

export interface RawLeaderboardEntry {
  displayName: string;
  selectedTier: SkillTierLevel;
  xpTotal: number;
  level: number;
  levelTitle: string;
  streakCurrent: number;
  longestStreak: number;
  missionsCompleted: number;
  totalStars: number;
  completedLabsCount: number;
  updatedAt: string;
  isCurrentUser?: boolean;
  isLocalPreview?: boolean;
}

export interface RankedLeaderboardEntry extends RawLeaderboardEntry {
  rank: number;
  levelProgressPct: number;
  xpToNextLevel: number;
}

export const LEVEL_LADDER_MILESTONES: Array<{
  minLevel: number;
  title: string;
  minXp: number;
  badgeLabel: string;
}> = [
  { minLevel: 1, title: "Cell Rookie", minXp: 0, badgeLabel: "Dasar Grid & Formula" },
  { minLevel: 5, title: "Range Runner", minXp: 800, badgeLabel: "F4 Anchor & Logika" },
  { minLevel: 10, title: "Formula Crafter", minXp: 2700, badgeLabel: "XLOOKUP & Agregasi" },
  { minLevel: 15, title: "Pivot Pro", minXp: 5233, badgeLabel: "Pivot, ETL & Power Query" },
  { minLevel: 20, title: "Data Alchemist", minXp: 8282, badgeLabel: "Dynamic Array & LAMBDA" },
  { minLevel: 30, title: "Barcell Architect", minXp: 15617, badgeLabel: "Financial Modeling Pro" },
];

export function compareLeaderboardRows(
  a: RawLeaderboardEntry,
  b: RawLeaderboardEntry,
  sortBy: LeaderboardSortKey = "xp"
): number {
  if (sortBy === "streak") {
    if (b.streakCurrent !== a.streakCurrent) return b.streakCurrent - a.streakCurrent;
    if (b.longestStreak !== a.longestStreak) return b.longestStreak - a.longestStreak;
    if (b.xpTotal !== a.xpTotal) return b.xpTotal - a.xpTotal;
  } else if (sortBy === "stars") {
    if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
    if (b.missionsCompleted !== a.missionsCompleted) {
      return b.missionsCompleted - a.missionsCompleted;
    }
    if (b.xpTotal !== a.xpTotal) return b.xpTotal - a.xpTotal;
  } else {
    if (b.level !== a.level) return b.level - a.level;
    if (b.xpTotal !== a.xpTotal) return b.xpTotal - a.xpTotal;
    if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
    if (b.streakCurrent !== a.streakCurrent) return b.streakCurrent - a.streakCurrent;
  }

  return a.updatedAt.localeCompare(b.updatedAt);
}

export function enrichRankedEntry(
  row: RawLeaderboardEntry,
  rank: number
): RankedLeaderboardEntry {
  const safeXp = Math.max(0, Math.round(row.xpTotal));
  const computed = computeLevelInfo(safeXp);
  return {
    ...row,
    xpTotal: safeXp,
    level: computed.level,
    levelTitle: computed.title,
    rank,
    levelProgressPct: computed.progressPct,
    xpToNextLevel: Math.max(0, computed.nextLevelXp - computed.currentLevelXp),
  };
}

export function rankLeaderboardEntries(
  rows: RawLeaderboardEntry[],
  options: {
    tierFilter?: SkillTierLevel | "all";
    sortBy?: LeaderboardSortKey;
  } = {}
): RankedLeaderboardEntry[] {
  const { tierFilter = "all", sortBy = "xp" } = options;
  const filtered =
    tierFilter === "all" ? rows : rows.filter((row) => row.selectedTier === tierFilter);
  const sorted = [...filtered].sort((a, b) => compareLeaderboardRows(a, b, sortBy));
  return sorted.map((row, idx) => enrichRankedEntry(row, idx + 1));
}

export function mergeLocalSandboxPreview(
  cloudRows: RawLeaderboardEntry[],
  localPreview: RawLeaderboardEntry | null,
  options: {
    tierFilter?: SkillTierLevel | "all";
    sortBy?: LeaderboardSortKey;
  } = {}
): {
  ranked: RankedLeaderboardEntry[];
  previewEntry: RankedLeaderboardEntry | null;
} {
  const hasSignedInRow = cloudRows.some((r) => r.isCurrentUser);
  const combined =
    !hasSignedInRow && localPreview
      ? [...cloudRows, { ...localPreview, isLocalPreview: true, isCurrentUser: true }]
      : cloudRows;

  const ranked = rankLeaderboardEntries(combined, options);
  const previewEntry = ranked.find((r) => r.isCurrentUser) ?? null;
  return { ranked, previewEntry };
}
