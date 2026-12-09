import { describe, expect, it } from "vitest";
import { mergeLocalAndCloudState, type SyncStateBundle } from "../merge-logic";

const defaultPrefs = {
  argSeparator: ";" as const,
  osKeymap: "mac" as const,
  theme: "light" as const,
  audioEnabled: false,
  reducedMotion: false,
  displayName: "Fatkhul Barri",
};

function makeEmptyBundle(): SyncStateBundle {
  return {
    progress: {},
    workbooks: {},
    drillItems: {},
    dojoRecords: {},
    activityLog: {},
    preferences: { ...defaultPrefs },
    processedSyncIds: [],
  };
}

describe("Idempotent Guest-to-Cloud Sync Merge", () => {
  it("keeps max stars, archives conflicting cloud workbook drafts, and replays idempotently", () => {
    const cloud = makeEmptyBundle();
    cloud.progress["t1-subtotal-ppn"] = {
      missionId: "t1-subtotal-ppn",
      bestStars: 2,
      bestEfficiencyScore: 65,
      attemptsCount: 2,
      lastAttemptAt: "2026-12-08T10:00:00Z",
    };
    cloud.workbooks["t1-subtotal-ppn"] = {
      missionId: "t1-subtotal-ppn",
      snapshot: { activeSheet: "S1", sheets: [] },
      snapshotHash: "hash-cloud-old",
      updatedAt: "2026-12-08T10:00:00Z",
    };
    cloud.activityLog["2026-12-08"] = { dateKey: "2026-12-08", xpEarned: 20, sessionsCount: 1 };

    const local = makeEmptyBundle();
    local.progress["t1-subtotal-ppn"] = {
      missionId: "t1-subtotal-ppn",
      bestStars: 3,
      bestEfficiencyScore: 100,
      attemptsCount: 3,
      lastAttemptAt: "2026-12-09T10:00:00Z",
    };
    local.workbooks["t1-subtotal-ppn"] = {
      missionId: "t1-subtotal-ppn",
      snapshot: { activeSheet: "S1", sheets: [] },
      snapshotHash: "hash-local-new",
      updatedAt: "2026-12-09T10:00:00Z",
    };
    local.activityLog["2026-12-09"] = { dateKey: "2026-12-09", xpEarned: 30, sessionsCount: 1 };

    const first = mergeLocalAndCloudState(local, cloud, "sync-uuid-1", "2026-12-09");
    expect(first.summary.idempotentReplay).toBe(false);
    expect(first.merged.progress["t1-subtotal-ppn"].bestStars).toBe(3);
    expect(first.conflictArchives).toHaveLength(1);
    expect(first.conflictArchives[0].snapshotHash).toBe("hash-cloud-old");
    expect(first.merged.workbooks["t1-subtotal-ppn"].snapshotHash).toBe("hash-local-new");
    expect(first.summary.streakCurrent).toBe(2);
    expect(first.summary.xpTotal).toBe(30);

    // Replaying identical clientSyncId must be idempotent
    const replay = mergeLocalAndCloudState(local, first.merged, "sync-uuid-1", "2026-12-09");
    expect(replay.summary.idempotentReplay).toBe(true);
    expect(replay.conflictArchives).toHaveLength(0);
    expect(replay.summary.xpTotal).toBe(first.summary.xpTotal);
  });
});
