import { computeStreaksFromActivity } from "@/lib/engine/skill-radar";
import type { FsrsItem } from "@/lib/engine/fsrs-lite";
import type {
  LearnerProfile,
  SkillAxis,
  SkillTierLevel,
  StudioLearningMode,
  UserPreferences,
  WorkbookSnapshot,
} from "@/lib/engine/types";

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

export interface LocalMockExamSession {
  localExamId: string;
  seed: string;
  scorePct: number;
  starsBreakdown: Record<string, number>;
  radarSnapshot: Partial<Record<SkillAxis, number>>;
  completedAt: string;
}

export interface SyncStateBundle {
  progress: Record<string, LocalMissionProgress>;
  workbooks: Record<string, LocalWorkbookDraft>;
  drillItems: Record<string, FsrsItem>;
  dojoRecords: Record<string, LocalDojoRecord>;
  activityLog: Record<string, LocalActivityDay>;
  preferences: UserPreferences;
  learnerProfile?: LearnerProfile;
  completedLabs?: string[];
  placementBonus?: Partial<Record<SkillAxis, number>>;
  mockExamSessions?: LocalMockExamSession[];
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
  /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|z|([+-])(\d{2})(?::?(\d{2}))?)$/;

/**
 * Parse a strict ISO-8601 / Postgres timestamptz string into epoch milliseconds
 * using explicit calendar validation and Date.UTC arithmetic (engine-independent
 * across V8 and Safari/WebKit JavaScriptCore).
 * Rejects empty strings, bare numeric strings (e.g. "12345"), impossible calendar
 * dates (e.g. "2026-02-31T10:00:00Z"), and out-of-range times/offsets.
 */
export function parseIsoTimestampMs(ts?: string | null): number | null {
  if (!ts || typeof ts !== "string") return null;
  const trimmed = ts.trim();
  const match = ISO_TIMESTAMP_PATTERN.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;
  const fracMs = match[7] ? Number(match[7].slice(0, 3).padEnd(3, "0")) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  let tzOffsetMs = 0;
  const tzSign = match[9];
  if (tzSign) {
    const tzHour = Number(match[10]);
    const tzMin = match[11] ? Number(match[11]) : 0;
    if (tzHour < 0 || tzHour > 23 || tzMin < 0 || tzMin > 59) {
      return null;
    }
    const offsetMinutes = tzHour * 60 + tzMin;
    tzOffsetMs = (tzSign === "+" ? 1 : -1) * offsetMinutes * 60_000;
  }

  const utcDate = new Date(0);
  utcDate.setUTCFullYear(year, month - 1, day);
  utcDate.setUTCHours(hour, minute, second, fracMs);

  // Guard against calendar rollover (e.g. Feb 30 -> Mar 2, Apr 31 -> May 1)
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  const epochMs = utcDate.getTime() - tzOffsetMs;
  return Number.isFinite(epochMs) ? epochMs : null;
}

/**
 * Chronologically compare two ISO / Postgres timestamps (handles mixed Z, +00:00,
 * +07:00, and fractional-second PostgREST formats safely).
 */
export function isTimestampAfter(
  candidate?: string | null,
  baseline?: string | null
): boolean {
  const candMs = parseIsoTimestampMs(candidate);
  const baseMs = parseIsoTimestampMs(baseline);
  if (candMs !== null && baseMs !== null) {
    return candMs > baseMs;
  }
  if (candMs !== null && baseMs === null) {
    return true;
  }
  if (candMs === null && baseMs !== null) {
    return false;
  }
  return (candidate ?? "") > (baseline ?? "");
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

const DEFAULT_SYNC_LEARNER_PROFILE: LearnerProfile = {
  onboardingCompleted: false,
  selectedTier: 0,
  preferredMode: "tutorial",
};

function sanitizeProfileFields(raw?: Partial<LearnerProfile>): LearnerProfile {
  const tier =
    typeof raw?.selectedTier === "number" &&
    Number.isInteger(raw.selectedTier) &&
    raw.selectedTier >= 0 &&
    raw.selectedTier <= 5
      ? (raw.selectedTier as SkillTierLevel)
      : DEFAULT_SYNC_LEARNER_PROFILE.selectedTier;
  const preferredMode: StudioLearningMode =
    raw?.preferredMode === "challenge" ? "challenge" : "tutorial";
  return {
    onboardingCompleted:
      typeof raw?.onboardingCompleted === "boolean"
        ? raw.onboardingCompleted
        : DEFAULT_SYNC_LEARNER_PROFILE.onboardingCompleted,
    selectedTier: tier,
    preferredMode,
  };
}

/**
 * Resolve LearnerProfile conflicts using identical timestamp semantics as preferences:
 * untouched fresh devices (without updatedAt) never clobber an existing cloud profile.
 */
export function mergeLearnerProfile(
  local?: LearnerProfile,
  cloud?: LearnerProfile
): LearnerProfile {
  const localMs = parseIsoTimestampMs(local?.updatedAt);
  const cloudMs = parseIsoTimestampMs(cloud?.updatedAt);

  if (local && localMs !== null && (cloudMs === null || localMs > cloudMs)) {
    return {
      ...sanitizeProfileFields(local),
      updatedAt: new Date(localMs).toISOString(),
    };
  }

  if (cloud) {
    const base = sanitizeProfileFields(cloud);
    return cloudMs !== null ? { ...base, updatedAt: new Date(cloudMs).toISOString() } : base;
  }

  if (local) {
    const base = sanitizeProfileFields(local);
    return localMs !== null ? { ...base, updatedAt: new Date(localMs).toISOString() } : base;
  }

  return { ...DEFAULT_SYNC_LEARNER_PROFILE };
}

export function mergeCompletedLabs(local?: string[], cloud?: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of [...(cloud ?? []), ...(local ?? [])]) {
    if (typeof id === "string" && id.trim() && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

const VALID_SKILL_AXES: ReadonlyArray<SkillAxis> = [
  "formulas",
  "data_cleaning",
  "pivot_analytics",
  "visualization",
  "speed_shortcuts",
  "automation",
];

export function mergePlacementBonus(
  local?: Partial<Record<SkillAxis, number>>,
  cloud?: Partial<Record<SkillAxis, number>>
): Partial<Record<SkillAxis, number>> {
  const merged: Partial<Record<SkillAxis, number>> = {};
  for (const axis of VALID_SKILL_AXES) {
    const locVal = local?.[axis];
    const cldVal = cloud?.[axis];
    const validLoc = typeof locVal === "number" && Number.isFinite(locVal) ? Math.min(100, Math.max(0, locVal)) : undefined;
    const validCld = typeof cldVal === "number" && Number.isFinite(cldVal) ? Math.min(100, Math.max(0, cldVal)) : undefined;
    if (validLoc !== undefined || validCld !== undefined) {
      merged[axis] = Math.max(validLoc ?? 0, validCld ?? 0);
    }
  }
  return merged;
}

export function mergeMockExamSessions(
  local?: LocalMockExamSession[],
  cloud?: LocalMockExamSession[]
): LocalMockExamSession[] {
  const byId = new Map<string, LocalMockExamSession>();
  for (const session of [...(cloud ?? []), ...(local ?? [])]) {
    if (!session || typeof session.localExamId !== "string" || !session.localExamId.trim()) {
      continue;
    }
    const prev = byId.get(session.localExamId);
    if (!prev || session.scorePct > prev.scorePct) {
      byId.set(session.localExamId, session);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, 50);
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
        lastAttemptAt: isTimestampAfter(loc.lastAttemptAt, cld.lastAttemptAt)
          ? loc.lastAttemptAt
          : cld.lastAttemptAt,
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
      isTimestampAfter(locWb.updatedAt, cldWb.updatedAt) &&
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
        updatedAt: isTimestampAfter(locRec.updatedAt, cldRec.updatedAt)
          ? locRec.updatedAt
          : cldRec.updatedAt,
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

  const mergedProfile =
    local.learnerProfile || cloud.learnerProfile
      ? mergeLearnerProfile(local.learnerProfile, cloud.learnerProfile)
      : undefined;
  const mergedLabs = mergeCompletedLabs(local.completedLabs, cloud.completedLabs);
  const mergedPlacementBonus = mergePlacementBonus(local.placementBonus, cloud.placementBonus);
  const mergedExamSessions = mergeMockExamSessions(
    local.mockExamSessions,
    cloud.mockExamSessions
  );

  const merged: SyncStateBundle = {
    progress: mergedProgress,
    workbooks: mergedWorkbooks,
    drillItems: mergedDrills,
    dojoRecords: mergedDojo,
    activityLog: mergedActivity,
    preferences: mergePreferences(local.preferences, cloud.preferences),
    ...(mergedProfile ? { learnerProfile: mergedProfile } : {}),
    ...(local.completedLabs !== undefined || cloud.completedLabs !== undefined
      ? { completedLabs: mergedLabs }
      : {}),
    ...(local.placementBonus !== undefined || cloud.placementBonus !== undefined
      ? { placementBonus: mergedPlacementBonus }
      : {}),
    ...(local.mockExamSessions !== undefined || cloud.mockExamSessions !== undefined
      ? { mockExamSessions: mergedExamSessions }
      : {}),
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
  const labsXp = (bundle.completedLabs?.length ?? 0) * 25;
  const passedSeeds = new Set<string>();
  for (const s of bundle.mockExamSessions ?? []) {
    if (s.scorePct >= 70 && typeof s.seed === "string" && s.seed.trim()) {
      passedSeeds.add(s.seed.trim());
    }
  }
  const examXp = Math.min(150, passedSeeds.size * 25);
  return missionXp + drillXp + dojoXp + labsXp + examXp;
}
