import { describe, expect, it } from "vitest";
import {
  mergeLocalAndCloudState,
  mergePreferences,
  parseIsoTimestampMs,
  type SyncStateBundle,
} from "../merge-logic";
import {
  applyPreferencePatch,
  DEFAULT_PREFERENCES,
  sanitizePreferences,
} from "@/lib/storage/store";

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

  it("never lets untouched fresh-device defaults overwrite customized cloud preferences", () => {
    const cloud = makeEmptyBundle();
    cloud.preferences = {
      argSeparator: ",",
      osKeymap: "win",
      theme: "dark",
      audioEnabled: true,
      reducedMotion: true,
      displayName: "Fatkhul Cloud",
      updatedAt: "2026-12-08T10:00:00Z",
    };

    // Fresh device with untouched DEFAULT_PREFERENCES (updatedAt is undefined)
    const freshLocal = makeEmptyBundle();
    freshLocal.preferences = { ...DEFAULT_PREFERENCES };
    expect(freshLocal.preferences.updatedAt).toBeUndefined();

    const result = mergeLocalAndCloudState(freshLocal, cloud, "sync-fresh-device-1", "2026-12-09");
    expect(result.merged.preferences).toEqual({
      argSeparator: ",",
      osKeymap: "win",
      theme: "dark",
      audioEnabled: true,
      reducedMotion: true,
      displayName: "Fatkhul Cloud",
      updatedAt: "2026-12-08T10:00:00.000Z",
    });

    // Legacy cloud row without preferences_updated_at also must not be clobbered by fresh device
    const legacyCloud = makeEmptyBundle();
    legacyCloud.preferences = {
      argSeparator: ",",
      osKeymap: "win",
      theme: "dark",
      audioEnabled: true,
      reducedMotion: false,
      displayName: "Legacy Cloud User",
    };
    const legacyResult = mergeLocalAndCloudState(
      freshLocal,
      legacyCloud,
      "sync-fresh-legacy-1",
      "2026-12-09"
    );
    expect(legacyResult.merged.preferences).toEqual(legacyCloud.preferences);
    expect(legacyResult.merged.preferences.updatedAt).toBeUndefined();
  });

  it("promotes customized local preferences over untouched cloud or older cloud timestamps", () => {
    const untouchedCloud = makeEmptyBundle();
    untouchedCloud.preferences = { ...DEFAULT_PREFERENCES };

    const editedLocal = makeEmptyBundle();
    editedLocal.preferences = applyPreferencePatch(
      DEFAULT_PREFERENCES,
      { theme: "dark", argSeparator: ",", displayName: "Barri Pro" },
      "2026-12-09T09:00:00.000Z"
    );

    // Local has timestamp, cloud has none -> local wins
    const vsUntouched = mergeLocalAndCloudState(
      editedLocal,
      untouchedCloud,
      "sync-local-over-untouched",
      "2026-12-09"
    );
    expect(vsUntouched.merged.preferences.theme).toBe("dark");
    expect(vsUntouched.merged.preferences.argSeparator).toBe(",");
    expect(vsUntouched.merged.preferences.displayName).toBe("Barri Pro");
    expect(vsUntouched.merged.preferences.updatedAt).toBe("2026-12-09T09:00:00.000Z");

    // Local strictly newer than cloud -> local wins
    const olderCloud = makeEmptyBundle();
    olderCloud.preferences = {
      ...DEFAULT_PREFERENCES,
      theme: "system",
      updatedAt: "2026-12-08T23:59:59.000Z",
    };
    const vsOlder = mergeLocalAndCloudState(
      editedLocal,
      olderCloud,
      "sync-local-newer",
      "2026-12-09"
    );
    expect(vsOlder.merged.preferences.theme).toBe("dark");
    expect(vsOlder.merged.preferences.updatedAt).toBe("2026-12-09T09:00:00.000Z");
  });

  it("resolves preference conflicts accurately across newer cloud, ties, timezone offsets, Postgres formats, and invalid timestamps", () => {
    // Cloud strictly newer -> cloud wins
    const localOlder = {
      ...DEFAULT_PREFERENCES,
      theme: "light" as const,
      updatedAt: "2026-12-08T10:00:00Z",
    };
    const cloudNewer = {
      ...DEFAULT_PREFERENCES,
      theme: "dark" as const,
      displayName: "Newer Cloud",
      updatedAt: "2026-12-09T12:00:00Z",
    };
    expect(mergePreferences(localOlder, cloudNewer)).toEqual({
      ...cloudNewer,
      updatedAt: "2026-12-09T12:00:00.000Z",
    });

    // Timezone offset awareness: 17:00:00+07:00 == 10:00:00Z, which is 1s OLDER than 10:00:01Z
    const localWib = {
      ...DEFAULT_PREFERENCES,
      argSeparator: "," as const,
      updatedAt: "2026-12-09T17:00:00+07:00",
    };
    const cloudUtcOneSecLater = {
      ...DEFAULT_PREFERENCES,
      argSeparator: ";" as const,
      updatedAt: "2026-12-09 10:00:01+00", // Postgres space-separated timestamptz format
    };
    const tzMerged = mergePreferences(localWib, cloudUtcOneSecLater);
    expect(tzMerged.argSeparator).toBe(";");
    expect(tzMerged.updatedAt).toBe("2026-12-09T10:00:01.000Z");

    // Equal timestamp tie -> cloud wins deterministically
    const tieLocal = {
      ...DEFAULT_PREFERENCES,
      displayName: "Local Tie",
      updatedAt: "2026-12-09T10:00:00.000Z",
    };
    const tieCloud = {
      ...DEFAULT_PREFERENCES,
      displayName: "Cloud Tie",
      updatedAt: "2026-12-09T10:00:00+00:00",
    };
    expect(mergePreferences(tieLocal, tieCloud).displayName).toBe("Cloud Tie");

    // Invalid / empty / bare-numeric updatedAt must be ignored safely
    expect(parseIsoTimestampMs("")).toBeNull();
    expect(parseIsoTimestampMs("not-a-date")).toBeNull();
    expect(parseIsoTimestampMs("12345")).toBeNull();

    const malformedLocal = {
      ...DEFAULT_PREFERENCES,
      theme: "light" as const,
      updatedAt: "12345",
    };
    const safeMerged = mergePreferences(malformedLocal, cloudNewer);
    expect(safeMerged.theme).toBe("dark");
    expect(safeMerged.updatedAt).toBe("2026-12-09T12:00:00.000Z");

    // sanitizePreferences strips invalid updatedAt and extra Dexie keys
    const sanitized = sanitizePreferences({
      ...DEFAULT_PREFERENCES,
      theme: "dark",
      updatedAt: "not-valid",
    });
    expect(sanitized.theme).toBe("dark");
    expect(sanitized.updatedAt).toBeUndefined();
  });
});
