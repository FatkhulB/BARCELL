import type { MissionDefinition, SkillAxis } from "./types";

export const SKILL_AXES: Array<{ key: SkillAxis; labelId: string; shortLabel: string }> = [
  { key: "formulas", labelId: "Formulas & Logika", shortLabel: "Formulas" },
  { key: "data_cleaning", labelId: "Data Cleaning", shortLabel: "Cleaning" },
  { key: "pivot_analytics", labelId: "Pivot & Analytics", shortLabel: "Analytics" },
  { key: "visualization", labelId: "Visualization", shortLabel: "Visual" },
  { key: "speed_shortcuts", labelId: "Speed & Shortcuts", shortLabel: "Shortcuts" },
  { key: "automation", labelId: "ETL & Automation", shortLabel: "Automation" },
];

const TIER_WEIGHTS: Record<0 | 1 | 2 | 3 | 4 | 5, number> = {
  0: 0.45,
  1: 0.6,
  2: 0.8,
  3: 1.0,
  4: 1.2,
  5: 1.4,
};

export interface MissionProgressEntry {
  missionId: string;
  bestStars: 0 | 1 | 2 | 3;
  lastAttemptAt?: string;
}

export function retentionFactor(lastAttemptIso?: string, now: Date = new Date()): number {
  if (!lastAttemptIso) return 1.0;
  const days = Math.max(
    0,
    (now.getTime() - new Date(lastAttemptIso).getTime()) / (1000 * 60 * 60 * 24)
  );
  if (days <= 14) return 1.0;
  if (days >= 45) return 0.85;
  const ratio = (days - 14) / (45 - 14);
  return 1.0 - ratio * 0.15;
}

export function computeSkillRadar(
  missions: MissionDefinition[],
  progressByMission: Record<string, MissionProgressEntry>,
  bonusScores: Partial<Record<SkillAxis, number>> = {},
  now: Date = new Date()
): Record<SkillAxis, number> {
  const result: Record<SkillAxis, number> = {
    formulas: 0,
    data_cleaning: 0,
    pivot_analytics: 0,
    visualization: 0,
    speed_shortcuts: 0,
    automation: 0,
  };

  for (const { key } of SKILL_AXES) {
    let numerator = 0;
    let denominator = 0;

    for (const m of missions) {
      const w = m.skillWeights[key];
      if (!w || w <= 0) continue;
      const d = TIER_WEIGHTS[m.tier];
      denominator += w * d;

      const prog = progressByMission[m.id];
      if (prog && prog.bestStars > 0) {
        const ret = retentionFactor(prog.lastAttemptAt, now);
        numerator += w * d * (prog.bestStars / 3) * ret;
      }
    }

    const base = denominator > 0 ? (numerator / denominator) * 100 : 0;
    const bonus = bonusScores[key] ?? 0;
    result[key] = Math.max(0, Math.min(100, Math.round(Math.max(base, bonus))));
  }

  return result;
}

/**
 * XP Curve: XP_level(n) = round(100 * n^1.5) (PRD.md §7).
 */
export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(100 * Math.pow(level - 1, 1.5));
}

export function computeLevelInfo(xpTotal: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  let level = 1;
  while (xpRequiredForLevel(level + 1) <= xpTotal && level < 99) {
    level++;
  }
  const currentFloor = xpRequiredForLevel(level);
  const nextFloor = xpRequiredForLevel(level + 1);
  const span = Math.max(1, nextFloor - currentFloor);
  const progressPct = Math.min(100, Math.round(((xpTotal - currentFloor) / span) * 100));

  let title = "Cell Rookie";
  if (level >= 30) title = "Barcell Architect";
  else if (level >= 20) title = "Data Alchemist";
  else if (level >= 15) title = "Pivot Pro";
  else if (level >= 10) title = "Formula Crafter";
  else if (level >= 5) title = "Range Runner";

  return {
    level,
    title,
    currentLevelXp: xpTotal - currentFloor,
    nextLevelXp: span,
    progressPct,
  };
}

export function computeStreaksFromActivity(
  activityByDate: Record<string, { xpEarned: number }>,
  todayKey?: string
): { currentStreak: number; longestStreak: number } {
  const qualifyingDates = Object.entries(activityByDate)
    .filter(([, v]) => v.xpEarned >= 15)
    .map(([d]) => d)
    .sort();

  if (qualifyingDates.length === 0) return { currentStreak: 0, longestStreak: 0 };

  const toDayNum = (isoDate: string): number => {
    const [y, m, d] = isoDate.split("-").map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < qualifyingDates.length; i++) {
    const diff = toDayNum(qualifyingDates[i]) - toDayNum(qualifyingDates[i - 1]);
    if (diff === 1) {
      run++;
      if (run > longest) longest = run;
    } else if (diff > 1) {
      run = 1;
    }
  }

  const localTodayKey = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  const refToday = todayKey ?? localTodayKey();
  const todayNum = toDayNum(refToday);
  const dateSet = new Set(qualifyingDates.map(toDayNum));

  // Active streak counts back from today (or yesterday if user hasn't practiced yet today)
  let cursor = dateSet.has(todayNum) ? todayNum : dateSet.has(todayNum - 1) ? todayNum - 1 : -1;
  let current = 0;
  while (cursor !== -1 && dateSet.has(cursor)) {
    current++;
    cursor--;
  }

  return { currentStreak: current, longestStreak: longest };
}
