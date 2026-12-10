import { describe, expect, it } from "vitest";
import {
  isTimestampAfter,
  mergeCompletedLabs,
  mergeLearnerProfile,
  mergeLocalAndCloudState,
  mergeMockExamSessions,
  mergePlacementBonus,
  mergePreferences,
  parseIsoTimestampMs,
  recomputeDeterministicXp,
  type SyncStateBundle,
} from "../merge-logic";
import {
  applyLearnerProfilePatch,
  applyPreferencePatch,
  DEFAULT_LEARNER_PROFILE,
  DEFAULT_PREFERENCES,
  detectFreshDevicePreferences,
  resolveSyncedPreferences,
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

  it("rejects impossible calendar dates and parses Safari/Postgres timestamp variants deterministically", () => {
    // Impossible calendar dates must NOT silently roll over (e.g. Feb 31 -> Mar 3)
    expect(parseIsoTimestampMs("2026-02-30T10:00:00Z")).toBeNull();
    expect(parseIsoTimestampMs("2026-02-31T10:00:00Z")).toBeNull();
    expect(parseIsoTimestampMs("2026-04-31T10:00:00Z")).toBeNull();
    expect(parseIsoTimestampMs("2025-02-29T10:00:00Z")).toBeNull(); // non-leap year
    expect(parseIsoTimestampMs("2026-12-09T24:00:00Z")).toBeNull();
    expect(parseIsoTimestampMs("2026-12-09T10:00:00+25:00")).toBeNull();
    expect(parseIsoTimestampMs("2026-12-09T10:00:00+07:60")).toBeNull();

    // Leap year date and Postgres/lowercase ISO variants must parse deterministically
    expect(parseIsoTimestampMs("2024-02-29T10:00:00Z")).toBe(Date.UTC(2024, 1, 29, 10, 0, 0, 0));
    expect(parseIsoTimestampMs("2026-12-09T10:00:01+00")).toBe(Date.UTC(2026, 11, 9, 10, 0, 1, 0));
    expect(parseIsoTimestampMs("2026-12-09t10:00:01z")).toBe(Date.UTC(2026, 11, 9, 10, 0, 1, 0));
    expect(parseIsoTimestampMs("2026-12-09 10:00:01.123456+07")).toBe(
      Date.UTC(2026, 11, 9, 3, 0, 1, 123)
    );
  });

  it("compares workbook, progress, and dojo timestamps chronologically across PostgREST +00:00 vs Z formats", () => {
    const cloud = makeEmptyBundle();
    cloud.progress["t1-subtotal-ppn"] = {
      missionId: "t1-subtotal-ppn",
      bestStars: 3,
      bestEfficiencyScore: 95,
      attemptsCount: 2,
      lastAttemptAt: "2026-12-09T10:00:00.500+00:00",
    };
    cloud.workbooks["t1-subtotal-ppn"] = {
      missionId: "t1-subtotal-ppn",
      snapshot: { activeSheet: "S1", sheets: [] },
      snapshotHash: "cloud-newer-500ms",
      updatedAt: "2026-12-09T10:00:00.500+00:00",
    };
    cloud.dojoRecords["foundations-speed"] = {
      arenaSlug: "foundations-speed",
      bestScore: 1000,
      bestCombo: 5,
      bestTimeMs: 12000,
      accuracyPct: 95,
      updatedAt: "2026-12-09T10:05:00+00:00",
    };

    const local = makeEmptyBundle();
    local.progress["t1-subtotal-ppn"] = {
      missionId: "t1-subtotal-ppn",
      bestStars: 2,
      bestEfficiencyScore: 80,
      attemptsCount: 1,
      // Older by 500ms, yet lexicographically 'Z' > '.' would falsely look newer!
      lastAttemptAt: "2026-12-09T10:00:00Z",
    };
    local.workbooks["t1-subtotal-ppn"] = {
      missionId: "t1-subtotal-ppn",
      snapshot: { activeSheet: "S1", sheets: [] },
      snapshotHash: "local-older-z",
      updatedAt: "2026-12-09T10:00:00Z",
    };
    local.dojoRecords["foundations-speed"] = {
      arenaSlug: "foundations-speed",
      bestScore: 900,
      bestCombo: 4,
      bestTimeMs: 13000,
      accuracyPct: 90,
      // 17:00+07:00 == 10:00Z, which is 5 minutes OLDER than cloud 10:05+00:00
      updatedAt: "2026-12-09T17:00:00+07:00",
    };

    expect(isTimestampAfter("2026-12-09T10:00:00Z", "2026-12-09T10:00:00.500+00:00")).toBe(false);
    expect(isTimestampAfter("2026-12-09T17:00:00+07:00", "2026-12-09T10:05:00+00:00")).toBe(false);

    const res = mergeLocalAndCloudState(local, cloud, "sync-postgrest-tz-order", "2026-12-09");
    expect(res.merged.workbooks["t1-subtotal-ppn"].snapshotHash).toBe("cloud-newer-500ms");
    expect(res.conflictArchives).toHaveLength(0);
    expect(res.merged.progress["t1-subtotal-ppn"].lastAttemptAt).toBe(
      "2026-12-09T10:00:00.500+00:00"
    );
    expect(res.merged.dojoRecords["foundations-speed"].updatedAt).toBe(
      "2026-12-09T10:05:00+00:00"
    );
  });

  it("advances preference updatedAt monotonically under clock skew and protects in-flight edits during sync hydration", () => {
    const freshWin = detectFreshDevicePreferences("Win32");
    expect(freshWin.osKeymap).toBe("win");
    expect(freshWin.updatedAt).toBeUndefined();

    // Hydrated cloud preference stamped 5 seconds ahead of Device B's local clock
    const hydratedFromCloud = {
      ...DEFAULT_PREFERENCES,
      theme: "dark" as const,
      updatedAt: "2026-12-09T12:00:05.000Z",
    };
    const editedUnderSkew = applyPreferencePatch(
      hydratedFromCloud,
      { theme: "light" },
      "2026-12-09T12:00:00.000Z" // local clock is 5s behind!
    );
    expect(editedUnderSkew.theme).toBe("light");
    expect(editedUnderSkew.updatedAt).toBe("2026-12-09T12:00:05.001Z");
    expect(mergePreferences(editedUnderSkew, hydratedFromCloud).theme).toBe("light");

    // In-flight local edit (T2) must not be clobbered when an older server sync response (T1) resolves
    const inFlightLocal = applyPreferencePatch(
      hydratedFromCloud,
      { audioEnabled: true },
      "2026-12-09T12:00:10.000Z"
    );
    const resolved = resolveSyncedPreferences(inFlightLocal, {
      ...hydratedFromCloud,
      audioEnabled: false,
      updatedAt: "2026-12-09T12:00:05.000Z",
    });
    expect(resolved.audioEnabled).toBe(true);
    expect(resolved.updatedAt).toBe("2026-12-09T12:00:10.000Z");
  });

  it("merges learnerProfile timestamps, deduplicates completedLabs, and keeps max placementBonus across devices", () => {
    const cloudProfile = {
      onboardingCompleted: true,
      selectedTier: 5 as const,
      preferredMode: "challenge" as const,
      updatedAt: "2026-12-09T10:00:00.000Z",
    };

    // Untouched fresh device default must never overwrite cloud Tier 5 profile
    expect(mergeLearnerProfile(DEFAULT_LEARNER_PROFILE, cloudProfile)).toEqual(cloudProfile);

    // Newer local edit wins deterministically
    const newerLocal = applyLearnerProfilePatch(
      cloudProfile,
      { selectedTier: 4, preferredMode: "tutorial" },
      "2026-12-09T11:00:00.000Z"
    );
    expect(mergeLearnerProfile(newerLocal, cloudProfile)).toEqual({
      onboardingCompleted: true,
      selectedTier: 4,
      preferredMode: "tutorial",
      updatedAt: "2026-12-09T11:00:00.000Z",
    });

    expect(mergeCompletedLabs(["lab-pq-1", "lab-pivot-1"], ["lab-pivot-1", "lab-vba-1"])).toEqual([
      "lab-pivot-1",
      "lab-vba-1",
      "lab-pq-1",
    ]);

    expect(
      mergePlacementBonus(
        { formulas: 85, automation: 70 },
        { formulas: 65, pivot_analytics: 90 }
      )
    ).toEqual({
      formulas: 85,
      pivot_analytics: 90,
      automation: 70,
    });

    const mergedExams = mergeMockExamSessions(
      [
        {
          localExamId: "exam-A-1",
          seed: "BARCELL-A",
          scorePct: 89,
          starsBreakdown: { "t1-komisi-absolut-f4": 3 },
          radarSnapshot: { formulas: 90 },
          completedAt: "2026-12-10T10:00:00.000Z",
        },
      ],
      [
        {
          localExamId: "exam-A-1",
          seed: "BARCELL-A",
          scorePct: 67,
          starsBreakdown: { "t1-komisi-absolut-f4": 2 },
          radarSnapshot: { formulas: 70 },
          completedAt: "2026-12-10T09:00:00.000Z",
        },
      ]
    );
    expect(mergedExams).toHaveLength(1);
    expect(mergedExams[0].scorePct).toBe(89);

    const bundleWithExam = makeEmptyBundle();
    bundleWithExam.mockExamSessions = mergedExams;
    expect(recomputeDeterministicXp(bundleWithExam)).toBe(25);
  });
});
