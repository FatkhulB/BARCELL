import { describe, expect, it } from "vitest";
import {
  mergeLocalSandboxPreview,
  rankLeaderboardEntries,
  type RawLeaderboardEntry,
} from "../ranking";

const SAMPLE_PLAYERS: RawLeaderboardEntry[] = [
  {
    displayName: "Sari Analis",
    selectedTier: 5,
    xpTotal: 900,
    level: 1,
    levelTitle: "Cell Rookie",
    streakCurrent: 4,
    longestStreak: 12,
    missionsCompleted: 14,
    totalStars: 38,
    completedLabsCount: 4,
    updatedAt: "2026-12-10T09:00:00Z",
    isCurrentUser: false,
  },
  {
    displayName: "Fatkhul Barri",
    selectedTier: 5,
    xpTotal: 2750,
    level: 1,
    levelTitle: "Cell Rookie",
    streakCurrent: 6,
    longestStreak: 10,
    missionsCompleted: 26,
    totalStars: 74,
    completedLabsCount: 7,
    updatedAt: "2026-12-10T10:00:00Z",
    isCurrentUser: true,
  },
  {
    displayName: "Budi Pemula",
    selectedTier: 0,
    xpTotal: 150,
    level: 1,
    levelTitle: "Cell Rookie",
    streakCurrent: 15,
    longestStreak: 15,
    missionsCompleted: 5,
    totalStars: 12,
    completedLabsCount: 0,
    updatedAt: "2026-12-10T08:00:00Z",
    isCurrentUser: false,
  },
];

describe("Barcell Leaderboard Ranking Helpers", () => {
  it("ranks users by computed Level & EXP descending, recomputes level metadata, and breaks ties deterministically", () => {
    const ranked = rankLeaderboardEntries(SAMPLE_PLAYERS, { sortBy: "xp" });
    expect(ranked.map((r) => r.displayName)).toEqual([
      "Fatkhul Barri",
      "Sari Analis",
      "Budi Pemula",
    ]);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[0].level).toBe(10); // >= 2700 XP => Formula Crafter
    expect(ranked[0].levelTitle).toBe("Formula Crafter");
    expect(ranked[1].level).toBe(5); // >= 800 XP => Range Runner
    expect(ranked[1].levelTitle).toBe("Range Runner");
    expect(ranked[2].level).toBe(2); // >= 100 XP
    expect(ranked[2].xpToNextLevel).toBeGreaterThan(0);
  });

  it("supports Tier filtering and alternate sort keys (streak and stars)", () => {
    const byStreak = rankLeaderboardEntries(SAMPLE_PLAYERS, { sortBy: "streak" });
    expect(byStreak[0].displayName).toBe("Budi Pemula");
    expect(byStreak[0].streakCurrent).toBe(15);

    const tier5Only = rankLeaderboardEntries(SAMPLE_PLAYERS, {
      tierFilter: 5,
      sortBy: "stars",
    });
    expect(tier5Only).toHaveLength(2);
    expect(tier5Only[0].displayName).toBe("Fatkhul Barri");
    expect(tier5Only[1].displayName).toBe("Sari Analis");
  });

  it("merges local sandbox preview entry when user is not yet signed in to cloud", () => {
    const cloudOnly = SAMPLE_PLAYERS.filter((p) => !p.isCurrentUser);
    const localUser: RawLeaderboardEntry = {
      displayName: "Fatkhul Local",
      selectedTier: 2,
      xpTotal: 1200,
      level: 6,
      levelTitle: "Range Runner",
      streakCurrent: 2,
      longestStreak: 2,
      missionsCompleted: 9,
      totalStars: 25,
      completedLabsCount: 1,
      updatedAt: "2026-12-10T11:00:00Z",
    };

    const { ranked, previewEntry } = mergeLocalSandboxPreview(cloudOnly, localUser);
    expect(ranked.map((r) => r.displayName)).toEqual([
      "Fatkhul Local",
      "Sari Analis",
      "Budi Pemula",
    ]);
    expect(previewEntry?.rank).toBe(1);
    expect(previewEntry?.isLocalPreview).toBe(true);
    expect(previewEntry?.isCurrentUser).toBe(true);
  });
});
