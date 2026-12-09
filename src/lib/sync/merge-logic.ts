import { computeStreaksFromActivity } from "@/lib/engine/skill-radar";
import type { FsrsItem } from "@/lib/engine/fsrs-lite";
import type { UserPreferences, WorkbookSnapshot } from "@/lib/engine/types";

export interface LocalMissionProgress {
  missionId: string;
  bestStars: 0 | 1 | 2 | 3;
  bestEfficiencyScore: number;
  attemptsCount: number;
  isBoss?: boolean;
  firstCompletedAt?: string;
  lastAttemptAt: string;
}

export interface LocalWorkbookDraft {
  missionId: string;
  snapshot: WorkbookSnapshot;
  snapshotHash: string;
  updatedAt: string;
  isConflictArchive?: boolean;
}

export interface LocalDojoRecord {
  arenaSlug: string;
  bestScore: number;
  bestCombo: number;
  bestTimeMs: number;
  accuracyPct: number;
  updatedAt: string;
}

export interface LocalActivityDay {
  dateKey: string;
  xpEarned: number;
  sessionsCount: number;
}

export interface SyncStateBundle {
  progress: Record<string, LocalMissionProgress>;
  workbooks: Record<string, LocalWorkbookDraft>;
  drillItems: Record<string, FsrsItem>;
  dojoRecords: Record<string, LocalDojoRecord>;
  activityLog: Record<string, LocalActivityDay>;
  preferences: UserPreferences;
  processedSyncIds?: string[];
}

export interface MergeSummary {
  idempotentReplay: boolean;
  clientSyncId: string;
  missionsMerged: number;
  workbooksSynced: number;
  conflictArchivesCreated: number;
  xpTotal: number;
  streakCurrent: number;
  longestStreak: number;
}

export interface MergeOutput {
  merged: SyncStateBundle;
  conflictArchives: LocalWorkbookDraft[];
  summary: MergeSummary;
}

const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/i;

/**
 * Parse a strict ISO-8601 / Postgres timestamptz string into epoch milliseconds.
 * Rejects bare numeric strings (e.g. "12345"), empty strings, and unparseable values.
 */
export function parseIsoTimestampMs(ts?: string | null): number | null {
  if (!ts || typeof ts !== "string") return null;
  const trimmed = ts.trim();
  if (!ISO_TIMESTAMP_PATTERN.test(trimmed)) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Resolve UserPreferences conflicts using last-write-wins timestamp semantics:
 * - Untouched fresh-device local defaults (no valid updatedAt) never clobber cloud preferences.
 * - Customized local preferences win if cloud has no timestamp or local is strictly newer.
 * - Newer cloud timestamps or exact ties preserve cloud preferences deterministically.
 */
export function mergePreferences(
  local: UserPreferences,
  cloud: UserPreferences
): UserPreferences {
  const localMs = parseIsoTimestampMs(local.updatedAt);
  const cloudMs = parseIsoTimestampMs(cloud.updatedAt);

  if (localMs !== null && (cloudMs === null || localMs > cloudMs)) {
    return {
      argSeparator: local.argSeparator,
      osKeymap: local.osKeymap,
      theme: local.theme,
      audioEnabled: local.audioEnabled,
      reducedMotion: local.reducedMotion,
      displayName: local.displayName,
      updatedAt: new Date(localMs).toISOString(),
    };
  }

  const cloudBase: UserPreferences = {
    argSeparator: cloud.argSeparator,
    osKeymap: cloud.osKeymap,
    theme: cloud.theme,
    audioEnabled: cloud.audioEnabled,
    reducedMotion: cloud.reducedMotion,
    displayName: cloud.displayName,
  };

  return cloudMs !== null
    ? { ...cloudBase, updatedAt: new Date(cloudMs).toISOString() }
    : cloudBase;
}

/**
 * Pure deterministic Idempotent Guest-to-Cloud Merge (PRD.md §10.2).
 * - Duplicate clientSyncId returns identical result without re-mutating state.
 * - Progress uses max(bestStars, bestEfficiencyScore).
 * - Newer local workbook with differing hash archives old cloud snapshot instead of overwriting silently.
 * - Preferences use timestamp-based conflict resolution so untouched fresh-device defaults never clobber cloud preferences.
 * - XP and streaks recompute deterministically from deduplicated merged progress & activity logs.
 */
export function mergeLocalAndCloudState(
  local: SyncStateBundle,
  cloud: SyncStateBundle,
  clientSyncId: string,
  todayKey?: string
): MergeOutput {
  const existingSyncIds = new Set(cloud.processedSyncIds ?? []);
  if (existingSyncIds.has(clientSyncId)) {
    const xpTotal = recomputeDeterministicXp(cloud);
    const streaks = computeStreaksFromActivity(cloud.activityLog, todayKey);
    return {
      merged: cloud,
      conflictArchives: [],
      summary: {
        idempotentReplay: true,
        clientSyncId,
        missionsMerged: 0,
        workbooksSynced: 0,
        conflictArchivesCreated: 0,
        xpTotal,
        streakCurrent: streaks.currentStreak,
        longestStreak: streaks.longestStreak,
      },
    };
  }

  // 1. Merge mission progress (max-star wins)
  const mergedProgress: Record<string, LocalMissionProgress> = { ...cloud.progress };
  let missionsMerged = 0;
  for (const [mId, loc] of Object.entries(local.progress)) {
    const cld = mergedProgress[mId];
    if (!cld) {
      mergedProgress[mId] = { ...loc };
      missionsMerged++;
    } else {
      const nextStars = Math.max(cld.bestStars, loc.bestStars) as 0 | 1 | 2 | 3;
      const nextEff = Math.max(cld.bestEfficiencyScore, loc.bestEfficiencyScore);
      const nextAttempts = Math.max(cld.attemptsCount, loc.attemptsCount);
      if (nextStars !== cld.bestStars || nextEff !== cld.bestEfficiencyScore) {
        missionsMerged++;
      }
      mergedProgress[mId] = {
        missionId: mId,
        bestStars: nextStars,
        bestEfficiencyScore: nextEff,
        attemptsCount: nextAttempts,
        isBoss: cld.isBoss || loc.isBoss,
        firstCompletedAt: cld.firstCompletedAt ?? loc.firstCompletedAt,
        lastAttemptAt:
          loc.lastAttemptAt > cld.lastAttemptAt ? loc.lastAttemptAt : cld.lastAttemptAt,
      };
    }
  }

  // 2. Merge workbooks with conflict archive safety
  const mergedWorkbooks: Record<string, LocalWorkbookDraft> = { ...cloud.workbooks };
  const conflictArchives: LocalWorkbookDraft[] = [];
  let workbooksSynced = 0;

  for (const [mId, locWb] of Object.entries(local.workbooks)) {
    const cldWb = mergedWorkbooks[mId];
    if (!cldWb) {
      mergedWorkbooks[mId] = { ...locWb };
      workbooksSynced++;
    } else if (
      locWb.updatedAt > cldWb.updatedAt &&
      locWb.snapshotHash !== cldWb.snapshotHash
    ) {
      // Preserve old cloud snapshot as conflict archive before promoting local
      conflictArchives.push({
        ...cldWb,
        isConflictArchive: true,
      });
      mergedWorkbooks[mId] = { ...locWb };
      workbooksSynced++;
    }
  }

  // 3. Merge FSRS drill items (keep higher reviewCount or more recent review)
  const mergedDrills: Record<string, FsrsItem> = { ...cloud.drillItems };
  for (const [key, locItem] of Object.entries(local.drillItems)) {
    const cldItem = mergedDrills[key];
    if (!cldItem || locItem.reviewCount >= cldItem.reviewCount) {
      mergedDrills[key] = { ...locItem };
    }
  }

  // 4. Merge Dojo Personal Bests
  const mergedDojo: Record<string, LocalDojoRecord> = { ...cloud.dojoRecords };
  for (const [slug, locRec] of Object.entries(local.dojoRecords)) {
    const cldRec = mergedDojo[slug];
    if (!cldRec) {
      mergedDojo[slug] = { ...locRec };
    } else {
      mergedDojo[slug] = {
        arenaSlug: slug,
        bestScore: Math.max(cldRec.bestScore, locRec.bestScore),
        bestCombo: Math.max(cldRec.bestCombo, locRec.bestCombo),
        bestTimeMs:
          cldRec.bestTimeMs === 0
            ? locRec.bestTimeMs
            : locRec.bestTimeMs === 0
              ? cldRec.bestTimeMs
              : Math.min(cldRec.bestTimeMs, locRec.bestTimeMs),
        accuracyPct: Math.max(cldRec.accuracyPct, locRec.accuracyPct),
        updatedAt: locRec.updatedAt > cldRec.updatedAt ? locRec.updatedAt : cldRec.updatedAt,
      };
    }
  }

  // 5. Merge daily activity log (take max per day to avoid double counting)
  const mergedActivity: Record<string, LocalActivityDay> = { ...cloud.activityLog };
  for (const [dateKey, locDay] of Object.entries(local.activityLog)) {
    const cldDay = mergedActivity[dateKey];
    if (!cldDay) {
      mergedActivity[dateKey] = { ...locDay };
    } else {
      mergedActivity[dateKey] = {
        dateKey,
        xpEarned: Math.max(cldDay.xpEarned, locDay.xpEarned),
        sessionsCount: Math.max(cldDay.sessionsCount, locDay.sessionsCount),
      };
    }
  }

  const merged: SyncStateBundle = {
    progress: mergedProgress,
    workbooks: mergedWorkbooks,
    drillItems: mergedDrills,
    dojoRecords: mergedDojo,
    activityLog: mergedActivity,
    preferences: mergePreferences(local.preferences, cloud.preferences),
    processedSyncIds: [...existingSyncIds, clientSyncId],
  };

  const xpTotal = recomputeDeterministicXp(merged);
  const streaks = computeStreaksFromActivity(merged.activityLog, todayKey);

  return {
    merged,
    conflictArchives,
    summary: {
      idempotentReplay: false,
      clientSyncId,
      missionsMerged,
      workbooksSynced,
      conflictArchivesCreated: conflictArchives.length,
      xpTotal,
      streakCurrent: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
    },
  };
}

export function recomputeDeterministicXp(bundle: SyncStateBundle): number {
  let missionXp = 0;
  for (const p of Object.values(bundle.progress)) {
    const mult = p.isBoss ? 2 : 1;
    missionXp += p.bestStars * 10 * mult;
  }
  const drillXp = Object.values(bundle.drillItems).reduce(
    (acc, item) => acc + item.reviewCount * 5,
    0
  );
  const dojoXp = Object.values(bundle.dojoRecords).reduce(
    (acc, r) => acc + Math.min(60, Math.round(r.bestScore / 10)),
    0
  );
  return missionXp + drillXp + dojoXp;
}
