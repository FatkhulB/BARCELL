"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MISSIONS } from "@/data/curriculum";
import { ALL_CURATED_CASE_IDS, getBranchesForMission } from "@/data/mission-branches";
import { scheduleFsrsReview, type DrillQuality, type FsrsItem } from "@/lib/engine/fsrs-lite";
import {
  computeLevelInfo,
  computeSkillRadar,
  computeStreaksFromActivity,
} from "@/lib/engine/skill-radar";
import type {
  LearnerProfile,
  SkillAxis,
  SkillTierLevel,
  StudioLearningMode,
  UserPreferences,
  WorkbookSnapshot,
} from "@/lib/engine/types";
import {
  getBarcellDb,
  hashWorkbookSnapshot,
  type StoredPreferenceRow,
} from "./dexie-db";
import {
  mergeCompletedLabs,
  mergeLearnerProfile,
  mergeMockExamSessions,
  mergePlacementBonus,
  mergePreferences,
  parseIsoTimestampMs,
  recomputeDeterministicXp,
  type LocalActivityDay,
  type LocalDojoRecord,
  type LocalMissionProgress,
  type LocalMockExamSession,
  type LocalWorkbookDraft,
  type SyncStateBundle,
} from "@/lib/sync/merge-logic";
import { getBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getSupabasePublicKey, getSupabaseUrl } from "@/lib/supabase/env";

export type SyncStatus = "local" | "syncing" | "synced" | "error";

export interface AuthCapabilities {
  checked: boolean;
  mailerAutoconfirm: boolean;
  anonymousEnabled: boolean;
}

const CLOUD_OWNER_STORAGE_KEY = "barcell_cloud_owner_uid";

interface BarcellStoreValue {
  hydrated: boolean;
  preferences: UserPreferences;
  learnerProfile: LearnerProfile;
  tierPickerOpen: boolean;
  setTierPickerOpen: (open: boolean) => void;
  accountModalOpen: boolean;
  setAccountModalOpen: (open: boolean) => void;
  updateLearnerProfile: (patch: Partial<LearnerProfile>) => void;
  progress: Record<string, LocalMissionProgress>;
  workbooks: Record<string, LocalWorkbookDraft>;
  drillItems: Record<string, FsrsItem>;
  dojoRecords: Record<string, LocalDojoRecord>;
  activityLog: Record<string, LocalActivityDay>;
  placementBonus: Partial<Record<SkillAxis, number>>;
  completedLabs: string[];
  mockExamSessions: LocalMockExamSession[];
  xpTotal: number;
  levelInfo: ReturnType<typeof computeLevelInfo>;
  streaks: { currentStreak: number; longestStreak: number };
  skillRadar: Record<SkillAxis, number>;
  totalStars: number;
  maxStars: number;
  completedCasesCount: number;
  totalCasesCount: number;
  completedSubchaptersCount: number;
  syncStatus: SyncStatus;
  cloudUserId: string | null;
  cloudUserEmail: string | null;
  cloudUserLabel: string | null;
  isAnonymousCloudUser: boolean;
  lastSyncedAt: string | null;
  authCapabilities: AuthCapabilities;
  supabaseAvailable: boolean;
  lastSyncMessage: string | null;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  recordMissionResult: (args: {
    missionId: string;
    stars: 0 | 1 | 2 | 3;
    efficiencyScore: number;
    isBoss?: boolean;
  }) => void;
  saveWorkbookDraft: (missionId: string, snapshot: WorkbookSnapshot) => void;
  recordDrillAnswer: (conceptKey: string, quality: DrillQuality) => void;
  recordDojoRun: (rec: Omit<LocalDojoRecord, "updatedAt">) => void;
  recordLabCompletion: (labId: string, axis: SkillAxis, xp?: number) => void;
  recordPlacementBonus: (scores: Partial<Record<SkillAxis, number>>) => void;
  recordMockExamResult: (session: LocalMockExamSession) => void;
  triggerCloudSync: () => Promise<void>;
  signOutCloudAccount: () => Promise<void>;
  exportLocalBackupJson: () => string;
  importLocalBackupJson: (jsonText: string) => boolean;
  resetLocalSandbox: () => Promise<void>;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  argSeparator: ";",
  osKeymap: "mac",
  theme: "light",
  audioEnabled: false,
  reducedMotion: false,
  displayName: "Pelajar Barcell",
};

export const DEFAULT_LEARNER_PROFILE: LearnerProfile = {
  onboardingCompleted: false,
  selectedTier: 0,
  preferredMode: "tutorial",
};

export function sanitizeLearnerProfile(raw: Partial<LearnerProfile>): LearnerProfile {
  const updatedAtMs = parseIsoTimestampMs(raw.updatedAt);
  const tier =
    typeof raw.selectedTier === "number" &&
    Number.isInteger(raw.selectedTier) &&
    raw.selectedTier >= 0 &&
    raw.selectedTier <= 5
      ? (raw.selectedTier as SkillTierLevel)
      : DEFAULT_LEARNER_PROFILE.selectedTier;
  const preferredMode: StudioLearningMode =
    raw.preferredMode === "challenge" ? "challenge" : "tutorial";
  return {
    onboardingCompleted:
      typeof raw.onboardingCompleted === "boolean"
        ? raw.onboardingCompleted
        : DEFAULT_LEARNER_PROFILE.onboardingCompleted,
    selectedTier: tier,
    preferredMode,
    ...(updatedAtMs !== null ? { updatedAt: new Date(updatedAtMs).toISOString() } : {}),
  };
}

export function applyLearnerProfilePatch(
  prev: LearnerProfile,
  patch: Partial<LearnerProfile>,
  nowIso: string = new Date().toISOString()
): LearnerProfile {
  const explicitMs = parseIsoTimestampMs(patch.updatedAt);
  let nextMs: number;
  if (explicitMs !== null) {
    nextMs = explicitMs;
  } else {
    const candidateMs = parseIsoTimestampMs(nowIso) ?? Date.now();
    const prevMs = parseIsoTimestampMs(prev.updatedAt);
    nextMs = prevMs !== null && candidateMs <= prevMs ? prevMs + 1 : candidateMs;
  }
  return sanitizeLearnerProfile({
    ...prev,
    ...patch,
    updatedAt: new Date(nextMs).toISOString(),
  });
}

export function sanitizePreferences(raw: Partial<UserPreferences>): UserPreferences {
  const updatedAtMs = parseIsoTimestampMs(raw.updatedAt);
  return {
    argSeparator: raw.argSeparator === "," ? "," : DEFAULT_PREFERENCES.argSeparator,
    osKeymap: raw.osKeymap === "win" ? "win" : DEFAULT_PREFERENCES.osKeymap,
    theme:
      raw.theme === "dark" || raw.theme === "system" ? raw.theme : DEFAULT_PREFERENCES.theme,
    audioEnabled:
      typeof raw.audioEnabled === "boolean"
        ? raw.audioEnabled
        : DEFAULT_PREFERENCES.audioEnabled,
    reducedMotion:
      typeof raw.reducedMotion === "boolean"
        ? raw.reducedMotion
        : DEFAULT_PREFERENCES.reducedMotion,
    displayName:
      typeof raw.displayName === "string" ? raw.displayName : DEFAULT_PREFERENCES.displayName,
    ...(updatedAtMs !== null ? { updatedAt: new Date(updatedAtMs).toISOString() } : {}),
  };
}

export function detectFreshDevicePreferences(platformOrUa: string): UserPreferences {
  const isMac = /mac|iphone|ipad/i.test(platformOrUa);
  // Leave updatedAt undefined on auto-detected fresh-device defaults so first cloud sign-in never clobbers cloud preferences.
  return {
    ...DEFAULT_PREFERENCES,
    osKeymap: isMac ? "mac" : "win",
    argSeparator: ";", // default ';' for Indonesian workplace Excel realism
  };
}

export function applyPreferencePatch(
  prev: UserPreferences,
  patch: Partial<UserPreferences>,
  nowIso: string = new Date().toISOString()
): UserPreferences {
  const explicitMs = parseIsoTimestampMs(patch.updatedAt);
  let nextMs: number;
  if (explicitMs !== null) {
    nextMs = explicitMs;
  } else {
    const candidateMs = parseIsoTimestampMs(nowIso) ?? Date.now();
    const prevMs = parseIsoTimestampMs(prev.updatedAt);
    // Guarantee monotonic timestamp progression even under client clock skew or same-ms edits.
    nextMs = prevMs !== null && candidateMs <= prevMs ? prevMs + 1 : candidateMs;
  }
  return sanitizePreferences({
    ...prev,
    ...patch,
    updatedAt: new Date(nextMs).toISOString(),
  });
}

export function resolveSyncedPreferences(
  currentLocal: UserPreferences,
  serverMerged: Partial<UserPreferences>
): UserPreferences {
  return mergePreferences(currentLocal, sanitizePreferences(serverMerged));
}

export interface PreferenceStoreAdapter {
  get(id: string): Promise<StoredPreferenceRow | undefined>;
  put(row: StoredPreferenceRow): Promise<unknown>;
}

export async function hydrateOrInitPreferences(
  prefStore: PreferenceStoreAdapter,
  platformOrUa: string | null
): Promise<UserPreferences> {
  const existing = await prefStore.get("me");
  if (existing) {
    return sanitizePreferences(existing);
  }
  if (platformOrUa === null) {
    return { ...DEFAULT_PREFERENCES };
  }
  const detected = detectFreshDevicePreferences(platformOrUa);
  await prefStore.put({ id: "me", ...detected });
  return detected;
}

export interface SyncPersistenceAdapter {
  progress: { bulkPut(items: LocalMissionProgress[]): Promise<unknown> };
  workbooks: { bulkPut(items: LocalWorkbookDraft[]): Promise<unknown> };
  drillItems: { bulkPut(items: FsrsItem[]): Promise<unknown> };
  dojoRecords: { bulkPut(items: LocalDojoRecord[]): Promise<unknown> };
  activityLog: { bulkPut(items: LocalActivityDay[]): Promise<unknown> };
  preferences: { put(row: StoredPreferenceRow): Promise<unknown> };
}

export type CloudSyncExecutionResult =
  | { mode: "local_only"; message: string }
  | {
      mode: "synced";
      summary?: {
        missionsMerged?: number;
        workbooksSynced?: number;
        xpTotal?: number;
        streakCurrent?: number;
        idempotentReplay?: boolean;
      };
      merged?: SyncStateBundle;
      resolvedPreferences?: UserPreferences;
    };

export async function executeCloudSyncRequest(args: {
  clientSyncId: string;
  bundle: SyncStateBundle;
  getLatestPreferences: () => UserPreferences;
  db?: SyncPersistenceAdapter | null;
  fetchImpl?: typeof fetch;
}): Promise<CloudSyncExecutionResult> {
  const fetchFn = args.fetchImpl ?? fetch;
  const res = await fetchFn("/api/sync/merge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientSyncId: args.clientSyncId, bundle: args.bundle }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (data.mode === "local_only") {
    return {
      mode: "local_only",
      message:
        data.message ??
        "Supabase belum dikonfigurasi. Progres tersimpan lokal di IndexedDB.",
    };
  }

  let resolvedPreferences: UserPreferences | undefined;
  if (data.merged && typeof data.merged === "object") {
    const merged = data.merged as SyncStateBundle;
    if (merged.progress) {
      await args.db?.progress.bulkPut(Object.values(merged.progress)).catch(() => {});
    }
    if (merged.workbooks) {
      await args.db?.workbooks.bulkPut(Object.values(merged.workbooks)).catch(() => {});
    }
    if (merged.drillItems) {
      await args.db?.drillItems.bulkPut(Object.values(merged.drillItems)).catch(() => {});
    }
    if (merged.dojoRecords) {
      await args.db?.dojoRecords.bulkPut(Object.values(merged.dojoRecords)).catch(() => {});
    }
    if (merged.activityLog) {
      await args.db?.activityLog.bulkPut(Object.values(merged.activityLog)).catch(() => {});
    }
    if (merged.preferences) {
      resolvedPreferences = resolveSyncedPreferences(
        args.getLatestPreferences(),
        merged.preferences
      );
      await args.db?.preferences
        .put({ id: "me", ...resolvedPreferences })
        .catch(() => {});
    }
  }

  return {
    mode: "synced",
    summary: data.summary,
    merged: data.merged as SyncStateBundle | undefined,
    resolvedPreferences,
  };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

const BarcellStoreContext = createContext<BarcellStoreValue | null>(null);

function todayIsoKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function BarcellStoreProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [learnerProfile, setLearnerProfile] = useState<LearnerProfile>(DEFAULT_LEARNER_PROFILE);
  const [tierPickerOpen, setTierPickerOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const preferencesRef = useRef<UserPreferences>(DEFAULT_PREFERENCES);
  const learnerProfileRef = useRef<LearnerProfile>(DEFAULT_LEARNER_PROFILE);
  const syncInFlightRef = useRef(false);
  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialCloudSyncDoneRef = useRef(false);
  const localMutationVersionRef = useRef(0);
  const [progress, setProgress] = useState<Record<string, LocalMissionProgress>>({});
  const [workbooks, setWorkbooks] = useState<Record<string, LocalWorkbookDraft>>({});
  const [drillItems, setDrillItems] = useState<Record<string, FsrsItem>>({});
  const [dojoRecords, setDojoRecords] = useState<Record<string, LocalDojoRecord>>({});
  const [activityLog, setActivityLog] = useState<Record<string, LocalActivityDay>>({});
  const [placementBonus, setPlacementBonus] = useState<Partial<Record<SkillAxis, number>>>({});
  const [completedLabs, setCompletedLabs] = useState<string[]>([]);
  const [mockExamSessions, setMockExamSessions] = useState<LocalMockExamSession[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [cloudUserId, setCloudUserId] = useState<string | null>(null);
  const [cloudUserEmail, setCloudUserEmail] = useState<string | null>(null);
  const [isAnonymousCloudUser, setIsAnonymousCloudUser] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);
  const [authCapabilities, setAuthCapabilities] = useState<AuthCapabilities>({
    checked: false,
    mailerAutoconfirm: false,
    anonymousEnabled: false,
  });

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const workbooksRef = useRef(workbooks);
  workbooksRef.current = workbooks;
  const drillItemsRef = useRef(drillItems);
  drillItemsRef.current = drillItems;
  const dojoRecordsRef = useRef(dojoRecords);
  dojoRecordsRef.current = dojoRecords;
  const activityLogRef = useRef(activityLog);
  activityLogRef.current = activityLog;
  const placementBonusRef = useRef(placementBonus);
  placementBonusRef.current = placementBonus;
  const completedLabsRef = useRef(completedLabs);
  completedLabsRef.current = completedLabs;
  const mockExamSessionsRef = useRef(mockExamSessions);
  mockExamSessionsRef.current = mockExamSessions;
  const cloudUserIdRef = useRef(cloudUserId);
  cloudUserIdRef.current = cloudUserId;
  const cloudUserEmailRef = useRef(cloudUserEmail);
  cloudUserEmailRef.current = cloudUserEmail;

  const supabaseAvailable = isSupabaseConfigured();

  // Hydrate from IndexedDB + detect OS/language on first visit
  useEffect(() => {
    let active = true;
    async function load() {
      const db = getBarcellDb();
      if (!db) {
        if (active) setHydrated(true);
        return;
      }
      try {
        const [progArr, wbArr, drillArr, dojoArr, actArr, initialPrefs] = await Promise.all([
          db.progress.toArray(),
          db.workbooks.toArray(),
          db.drillItems.toArray(),
          db.dojoRecords.toArray(),
          db.activityLog.toArray(),
          hydrateOrInitPreferences(
            db.preferences,
            typeof navigator !== "undefined"
              ? navigator.platform || navigator.userAgent
              : null
          ),
        ]);

        if (!active) return;

        const hydratedPrefs = resolveSyncedPreferences(preferencesRef.current, initialPrefs);
        preferencesRef.current = hydratedPrefs;
        setPreferences(hydratedPrefs);

        setProgress(Object.fromEntries(progArr.map((p) => [p.missionId, p])));
        setWorkbooks(Object.fromEntries(wbArr.map((w) => [w.missionId, w])));
        setDrillItems(Object.fromEntries(drillArr.map((d) => [d.conceptKey, d])));
        setDojoRecords(Object.fromEntries(dojoArr.map((r) => [r.arenaSlug, r])));
        setActivityLog(Object.fromEntries(actArr.map((a) => [a.dateKey, a])));

        const savedBonus = window.localStorage.getItem("barcell_placement_bonus");
        if (savedBonus) {
          const parsedBonus = JSON.parse(savedBonus);
          setPlacementBonus(parsedBonus);
          placementBonusRef.current = parsedBonus;
        }
        const savedLabs = window.localStorage.getItem("barcell_completed_labs");
        if (savedLabs) {
          const parsedLabs = JSON.parse(savedLabs);
          setCompletedLabs(parsedLabs);
          completedLabsRef.current = parsedLabs;
        }
        const savedProfile = window.localStorage.getItem("barcell_learner_profile");
        if (savedProfile) {
          const nextProfile = sanitizeLearnerProfile(JSON.parse(savedProfile));
          const mergedInitProfile = mergeLearnerProfile(
            learnerProfileRef.current,
            nextProfile
          );
          learnerProfileRef.current = mergedInitProfile;
          setLearnerProfile(mergedInitProfile);
        }
        const savedExams = window.localStorage.getItem("barcell_mock_exam_sessions");
        if (savedExams) {
          const parsedExams = JSON.parse(savedExams);
          if (Array.isArray(parsedExams)) {
            const mergedInitExams = mergeMockExamSessions(
              parsedExams as LocalMockExamSession[],
              mockExamSessionsRef.current
            );
            mockExamSessionsRef.current = mergedInitExams;
            setMockExamSessions(mergedInitExams);
          }
        }
      } catch {
        // Fallback gracefully in restricted browsing contexts
      } finally {
        if (active) setHydrated(true);
      }
    }
    load();

    const stripAuthCodeFromUrl = () => {
      if (typeof window === "undefined") return;
      const url = new URL(window.location.href);
      if (url.searchParams.has("code")) {
        url.searchParams.delete("code");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      }
    };

    // Discover Supabase Auth capabilities (public settings endpoint) & subscribe to session
    const sbUrl = getSupabaseUrl();
    const sbKey = getSupabasePublicKey();
    if (sbUrl && sbKey) {
      fetch(`${sbUrl}/auth/v1/settings`, {
        headers: { apikey: sbKey },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((cfg) => {
          if (!active || !cfg || typeof cfg !== "object") return;
          const ext = (cfg as { external?: Record<string, unknown> }).external;
          setAuthCapabilities({
            checked: true,
            mailerAutoconfirm: Boolean((cfg as { mailer_autoconfirm?: boolean }).mailer_autoconfirm),
            anonymousEnabled: Boolean(ext?.anonymous_users),
          });
        })
        .catch(() => {
          if (active) {
            setAuthCapabilities((prev) => ({ ...prev, checked: true }));
          }
        });
    }

    const applySignedInUser = (
      user: { id?: string; email?: string | null; is_anonymous?: boolean } | null | undefined
    ) => {
      const uid = user?.id ?? null;
      const email = user?.email?.trim() || null;
      const anon = Boolean(user?.is_anonymous);
      cloudUserIdRef.current = uid;
      cloudUserEmailRef.current = email;
      setCloudUserId(uid);
      setCloudUserEmail(email);
      setIsAnonymousCloudUser(anon);
      if (uid) {
        setSyncStatus("synced");
        stripAuthCodeFromUrl();
      } else {
        initialCloudSyncDoneRef.current = false;
        setSyncStatus("local");
      }
    };

    const sb = getBrowserSupabaseClient();
    if (sb) {
      sb.auth.getUser().then(({ data }) => {
        if (active) {
          applySignedInUser(data.user);
        }
      });
      const { data: sub } = sb.auth.onAuthStateChange((_evt, session) => {
        if (!active) return;
        applySignedInUser(session?.user ?? null);
      });
      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, []);

  const triggerCloudSyncRef = useRef<() => Promise<void>>(async () => {});

  const scheduleAutoCloudSync = useCallback(() => {
    if (!supabaseAvailable || !cloudUserIdRef.current) return;
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current);
    }
    autoSyncTimerRef.current = setTimeout(() => {
      autoSyncTimerRef.current = null;
      void triggerCloudSyncRef.current();
    }, 1500);
  }, [supabaseAvailable]);

  const markLocalDirty = useCallback(() => {
    localMutationVersionRef.current += 1;
    scheduleAutoCloudSync();
  }, [scheduleAutoCloudSync]);

  const bumpTodayActivity = useCallback((xpDelta: number) => {
    const key = todayIsoKey();
    setActivityLog((prev) => {
      const existing = prev[key] ?? { dateKey: key, xpEarned: 0, sessionsCount: 0 };
      const updated: LocalActivityDay = {
        dateKey: key,
        xpEarned: existing.xpEarned + Math.max(0, xpDelta),
        sessionsCount: existing.sessionsCount + 1,
      };
      getBarcellDb()?.activityLog.put(updated).catch(() => {});
      const next = { ...prev, [key]: updated };
      activityLogRef.current = next;
      return next;
    });
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      const next = applyPreferencePatch(preferencesRef.current, patch);
      preferencesRef.current = next;
      setPreferences(next);
      getBarcellDb()?.preferences.put({ id: "me", ...next }).catch(() => {});
      markLocalDirty();
    },
    [markLocalDirty]
  );

  const updateLearnerProfile = useCallback(
    (patch: Partial<LearnerProfile>) => {
      const next = applyLearnerProfilePatch(learnerProfileRef.current, patch);
      learnerProfileRef.current = next;
      setLearnerProfile(next);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem("barcell_learner_profile", JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
      }
      markLocalDirty();
    },
    [markLocalDirty]
  );

  const recordMissionResult = useCallback(
    ({
      missionId,
      stars,
      efficiencyScore,
      isBoss,
    }: {
      missionId: string;
      stars: 0 | 1 | 2 | 3;
      efficiencyScore: number;
      isBoss?: boolean;
    }) => {
      const nowIso = new Date().toISOString();
      const old = progressRef.current[missionId];
      const prevStars = old?.bestStars ?? 0;
      const bestStars = Math.max(prevStars, stars) as 0 | 1 | 2 | 3;
      const xpDelta = Math.max(0, bestStars - prevStars) * 10 * (isBoss ? 2 : 1);
      setProgress((prev) => {
        const cur = prev[missionId];
        const mergedEntry: LocalMissionProgress = {
          missionId,
          bestStars: Math.max(cur?.bestStars ?? 0, stars) as 0 | 1 | 2 | 3,
          bestEfficiencyScore: Math.max(cur?.bestEfficiencyScore ?? 0, efficiencyScore),
          attemptsCount: (cur?.attemptsCount ?? 0) + 1,
          isBoss: Boolean(isBoss || cur?.isBoss),
          firstCompletedAt: cur?.firstCompletedAt ?? (stars >= 1 ? nowIso : undefined),
          lastAttemptAt: nowIso,
        };
        getBarcellDb()?.progress.put(mergedEntry).catch(() => {});
        const next = { ...prev, [missionId]: mergedEntry };
        progressRef.current = next;
        return next;
      });
      if (xpDelta > 0 || stars > 0) {
        bumpTodayActivity(Math.max(xpDelta, stars > 0 ? 15 : 5));
      }
      markLocalDirty();
    },
    [bumpTodayActivity, markLocalDirty]
  );

  const saveWorkbookDraft = useCallback(
    (missionId: string, snapshot: WorkbookSnapshot) => {
      const draft: LocalWorkbookDraft = {
        missionId,
        snapshot,
        snapshotHash: hashWorkbookSnapshot(snapshot),
        updatedAt: new Date().toISOString(),
      };
      setWorkbooks((prev) => {
        const next = { ...prev, [missionId]: draft };
        workbooksRef.current = next;
        return next;
      });
      getBarcellDb()?.workbooks.put(draft).catch(() => {});
      markLocalDirty();
    },
    [markLocalDirty]
  );

  const recordDrillAnswer = useCallback(
    (conceptKey: string, quality: DrillQuality) => {
      setDrillItems((prev) => {
        const updated = scheduleFsrsReview(prev[conceptKey], conceptKey, quality);
        getBarcellDb()?.drillItems.put(updated).catch(() => {});
        const next = { ...prev, [conceptKey]: updated };
        drillItemsRef.current = next;
        return next;
      });
      bumpTodayActivity(quality === "incorrect" ? 5 : 15);
      markLocalDirty();
    },
    [bumpTodayActivity, markLocalDirty]
  );

  const recordDojoRun = useCallback(
    (rec: Omit<LocalDojoRecord, "updatedAt">) => {
      const nowIso = new Date().toISOString();
      setDojoRecords((prev) => {
        const old = prev[rec.arenaSlug];
        const nextRec: LocalDojoRecord = {
          arenaSlug: rec.arenaSlug,
          bestScore: Math.max(old?.bestScore ?? 0, rec.bestScore),
          bestCombo: Math.max(old?.bestCombo ?? 0, rec.bestCombo),
          bestTimeMs:
            !old || old.bestTimeMs === 0
              ? rec.bestTimeMs
              : Math.min(old.bestTimeMs, rec.bestTimeMs),
          accuracyPct: Math.max(old?.accuracyPct ?? 0, rec.accuracyPct),
          updatedAt: nowIso,
        };
        getBarcellDb()?.dojoRecords.put(nextRec).catch(() => {});
        const next = { ...prev, [rec.arenaSlug]: nextRec };
        dojoRecordsRef.current = next;
        return next;
      });
      bumpTodayActivity(Math.max(15, Math.min(30, Math.round(rec.bestScore / 15))));
      markLocalDirty();
    },
    [bumpTodayActivity, markLocalDirty]
  );

  const recordLabCompletion = useCallback(
    (labId: string, axis: SkillAxis, xp = 25) => {
      setCompletedLabs((prev) => {
        const next = prev.includes(labId) ? prev : [...prev, labId];
        completedLabsRef.current = next;
        if (typeof window !== "undefined") {
          window.localStorage.setItem("barcell_completed_labs", JSON.stringify(next));
        }
        return next;
      });
      setPlacementBonus((prev) => {
        const next = { ...prev, [axis]: Math.min(100, Math.max(prev[axis] ?? 0, 55) + 15) };
        placementBonusRef.current = next;
        if (typeof window !== "undefined") {
          window.localStorage.setItem("barcell_placement_bonus", JSON.stringify(next));
        }
        return next;
      });
      bumpTodayActivity(xp);
      markLocalDirty();
    },
    [bumpTodayActivity, markLocalDirty]
  );

  const recordPlacementBonus = useCallback(
    (scores: Partial<Record<SkillAxis, number>>) => {
      setPlacementBonus((prev) => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(scores) as Array<[SkillAxis, number]>) {
          next[k] = Math.max(prev[k] ?? 0, v);
        }
        placementBonusRef.current = next;
        if (typeof window !== "undefined") {
          window.localStorage.setItem("barcell_placement_bonus", JSON.stringify(next));
        }
        return next;
      });
      bumpTodayActivity(20);
      markLocalDirty();
    },
    [bumpTodayActivity, markLocalDirty]
  );

  const recordMockExamResult = useCallback(
    (session: LocalMockExamSession) => {
      setMockExamSessions((prev) => {
        const next = mergeMockExamSessions([session], prev);
        mockExamSessionsRef.current = next;
        if (typeof window !== "undefined") {
          try {
            window.localStorage.setItem("barcell_mock_exam_sessions", JSON.stringify(next));
          } catch {
            // Ignore storage quota issues
          }
        }
        return next;
      });
      bumpTodayActivity(session.scorePct >= 70 ? 25 : 10);
      markLocalDirty();
    },
    [bumpTodayActivity, markLocalDirty]
  );

  const triggerCloudSync = useCallback(async () => {
    if (!supabaseAvailable || !cloudUserIdRef.current) {
      setLastSyncMessage("Mode Local Sandbox aktif — daftar atau masuk untuk menyimpan & update progres di cloud.");
      return;
    }
    if (syncInFlightRef.current) return;
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    const versionAtStart = localMutationVersionRef.current;
    syncInFlightRef.current = true;
    setSyncStatus("syncing");
    try {
      const clientSyncId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `sync-${Date.now()}`;
      const bundle: SyncStateBundle = {
        progress: progressRef.current,
        workbooks: workbooksRef.current,
        drillItems: drillItemsRef.current,
        dojoRecords: dojoRecordsRef.current,
        activityLog: activityLogRef.current,
        preferences: preferencesRef.current,
        learnerProfile: learnerProfileRef.current,
        completedLabs: completedLabsRef.current,
        placementBonus: placementBonusRef.current,
        mockExamSessions: mockExamSessionsRef.current,
      };
      const result = await executeCloudSyncRequest({
        clientSyncId,
        bundle,
        getLatestPreferences: () => preferencesRef.current,
        db: getBarcellDb(),
      });
      if (result.mode === "local_only") {
        setSyncStatus("local");
        setLastSyncMessage(result.message);
        return;
      }

      // Hydrate cloud-merged state back into React state (essential for cross-device sync!)
      if (result.merged && typeof result.merged === "object") {
        if (result.merged.progress) {
          progressRef.current = result.merged.progress;
          setProgress(result.merged.progress);
        }
        if (result.merged.workbooks) {
          workbooksRef.current = result.merged.workbooks;
          setWorkbooks(result.merged.workbooks);
        }
        if (result.merged.drillItems) {
          drillItemsRef.current = result.merged.drillItems;
          setDrillItems(result.merged.drillItems);
        }
        if (result.merged.dojoRecords) {
          dojoRecordsRef.current = result.merged.dojoRecords;
          setDojoRecords(result.merged.dojoRecords);
        }
        if (result.merged.activityLog) {
          activityLogRef.current = result.merged.activityLog;
          setActivityLog(result.merged.activityLog);
        }
        if (result.merged.learnerProfile) {
          const finalProfile = mergeLearnerProfile(
            learnerProfileRef.current,
            sanitizeLearnerProfile(result.merged.learnerProfile)
          );
          learnerProfileRef.current = finalProfile;
          setLearnerProfile(finalProfile);
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem("barcell_learner_profile", JSON.stringify(finalProfile));
            } catch {
              // Ignore storage quota issues
            }
          }
        }
        if (Array.isArray(result.merged.completedLabs)) {
          const finalLabs = mergeCompletedLabs(
            completedLabsRef.current,
            result.merged.completedLabs
          );
          completedLabsRef.current = finalLabs;
          setCompletedLabs(finalLabs);
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem("barcell_completed_labs", JSON.stringify(finalLabs));
            } catch {
              // Ignore storage quota issues
            }
          }
        }
        if (result.merged.placementBonus) {
          const finalBonus = mergePlacementBonus(
            placementBonusRef.current,
            result.merged.placementBonus
          );
          placementBonusRef.current = finalBonus;
          setPlacementBonus(finalBonus);
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem("barcell_placement_bonus", JSON.stringify(finalBonus));
            } catch {
              // Ignore storage quota issues
            }
          }
        }
        if (Array.isArray(result.merged.mockExamSessions)) {
          const finalExams = mergeMockExamSessions(
            mockExamSessionsRef.current,
            result.merged.mockExamSessions
          );
          mockExamSessionsRef.current = finalExams;
          setMockExamSessions(finalExams);
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem(
                "barcell_mock_exam_sessions",
                JSON.stringify(finalExams)
              );
            } catch {
              // Ignore storage quota issues
            }
          }
        }
      }
      if (result.resolvedPreferences) {
        const finalPrefs = resolveSyncedPreferences(
          preferencesRef.current,
          result.resolvedPreferences
        );
        preferencesRef.current = finalPrefs;
        setPreferences(finalPrefs);
        if (finalPrefs.updatedAt !== result.resolvedPreferences.updatedAt) {
          await getBarcellDb()?.preferences.put({ id: "me", ...finalPrefs }).catch(() => {});
        }
      }

      setSyncStatus("synced");
      setLastSyncedAt(new Date().toISOString());
      setLastSyncMessage(
        `Tersinkronisasi ke Supabase: ${result.summary?.missionsMerged ?? 0} misi, ${result.summary?.workbooksSynced ?? 0} workbook, ${result.summary?.xpTotal ?? 0} XP, streak ${result.summary?.streakCurrent ?? 0} hari.`
      );
    } catch {
      setSyncStatus("error");
      setLastSyncMessage("Gagal menyinkronkan ke cloud. Data lokal Anda tetap aman di IndexedDB.");
    } finally {
      syncInFlightRef.current = false;
      if (
        localMutationVersionRef.current > versionAtStart &&
        supabaseAvailable &&
        cloudUserIdRef.current
      ) {
        scheduleAutoCloudSync();
      }
    }
  }, [scheduleAutoCloudSync, supabaseAvailable]);

  triggerCloudSyncRef.current = triggerCloudSync;

  const clearWorkspaceProgress = useCallback(async (resetIdentity: boolean) => {
    const db = getBarcellDb();
    if (db) {
      await Promise.all([
        db.progress.clear(),
        db.workbooks.clear(),
        db.drillItems.clear(),
        db.dojoRecords.clear(),
        db.activityLog.clear(),
        ...(resetIdentity
          ? [
              db.preferences.put({
                id: "me",
                ...preferencesRef.current,
                displayName: DEFAULT_PREFERENCES.displayName,
                updatedAt: undefined,
              }),
            ]
          : []),
      ]);
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("barcell_placement_bonus");
      window.localStorage.removeItem("barcell_completed_labs");
      window.localStorage.removeItem("barcell_learner_profile");
      window.localStorage.removeItem("barcell_mock_exam_sessions");
    }
    progressRef.current = {};
    workbooksRef.current = {};
    drillItemsRef.current = {};
    dojoRecordsRef.current = {};
    activityLogRef.current = {};
    placementBonusRef.current = {};
    completedLabsRef.current = [];
    mockExamSessionsRef.current = [];
    learnerProfileRef.current = DEFAULT_LEARNER_PROFILE;
    setProgress({});
    setWorkbooks({});
    setDrillItems({});
    setDojoRecords({});
    setActivityLog({});
    setPlacementBonus({});
    setCompletedLabs([]);
    setMockExamSessions([]);
    setLearnerProfile(DEFAULT_LEARNER_PROFILE);
    if (resetIdentity) {
      const nextPrefs: UserPreferences = {
        ...preferencesRef.current,
        displayName: DEFAULT_PREFERENCES.displayName,
      };
      delete nextPrefs.updatedAt;
      preferencesRef.current = nextPrefs;
      setPreferences(nextPrefs);
    }
  }, []);

  const resetLocalSandbox = useCallback(async () => {
    await clearWorkspaceProgress(false);
  }, [clearWorkspaceProgress]);

  const signOutCloudAccount = useCallback(async () => {
    if (autoSyncTimerRef.current) {
      clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = null;
    }
    const sb = getBrowserSupabaseClient();
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(CLOUD_OWNER_STORAGE_KEY);
    }
    initialCloudSyncDoneRef.current = false;
    cloudUserIdRef.current = null;
    cloudUserEmailRef.current = null;
    setCloudUserId(null);
    setCloudUserEmail(null);
    setIsAnonymousCloudUser(false);
    setLastSyncedAt(null);
    setSyncStatus("local");
    await clearWorkspaceProgress(true);
    setLastSyncMessage("Anda telah keluar. Cache lokal dibersihkan agar aman untuk pengguna berikutnya.");
  }, [clearWorkspaceProgress]);

  useEffect(() => {
    if (!hydrated) return;
    if (cloudUserId && supabaseAvailable && !initialCloudSyncDoneRef.current) {
      initialCloudSyncDoneRef.current = true;
      let cancelled = false;
      (async () => {
        if (typeof window !== "undefined") {
          const prevOwner = window.localStorage.getItem(CLOUD_OWNER_STORAGE_KEY);
          if (prevOwner && prevOwner !== cloudUserId) {
            // Prevent User A's cached browser progress from merging into User B's cloud account.
            await clearWorkspaceProgress(true);
          }
          if (!cancelled) {
            window.localStorage.setItem(CLOUD_OWNER_STORAGE_KEY, cloudUserId);
          }
        }
        if (!cancelled) {
          await triggerCloudSync();
        }
      })();
      return () => {
        cancelled = true;
      };
    } else if (!cloudUserId) {
      initialCloudSyncDoneRef.current = false;
      if (autoSyncTimerRef.current) {
        clearTimeout(autoSyncTimerRef.current);
        autoSyncTimerRef.current = null;
      }
    }
  }, [clearWorkspaceProgress, cloudUserId, hydrated, supabaseAvailable, triggerCloudSync]);

  useEffect(() => {
    return () => {
      if (autoSyncTimerRef.current) {
        clearTimeout(autoSyncTimerRef.current);
      }
    };
  }, []);

  const exportLocalBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        version: "barcell-v2",
        exportedAt: new Date().toISOString(),
        preferences,
        learnerProfile,
        progress,
        workbooks,
        drillItems,
        dojoRecords,
        activityLog,
        placementBonus,
        completedLabs,
        mockExamSessions,
      },
      null,
      2
    );
  }, [
    activityLog,
    completedLabs,
    dojoRecords,
    drillItems,
    learnerProfile,
    mockExamSessions,
    placementBonus,
    preferences,
    progress,
    workbooks,
  ]);

  const importLocalBackupJson = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!isPlainRecord(parsed)) return false;
      const db = getBarcellDb();
      if (isPlainRecord(parsed.preferences)) {
        const nextPrefs = sanitizePreferences(parsed.preferences as Partial<UserPreferences>);
        preferencesRef.current = nextPrefs;
        setPreferences(nextPrefs);
        db?.preferences.put({ id: "me", ...nextPrefs }).catch(() => {});
      }
      if (isPlainRecord(parsed.learnerProfile)) {
        const nextProfile = sanitizeLearnerProfile(parsed.learnerProfile as Partial<LearnerProfile>);
        learnerProfileRef.current = nextProfile;
        setLearnerProfile(nextProfile);
        if (typeof window !== "undefined") {
          window.localStorage.setItem("barcell_learner_profile", JSON.stringify(nextProfile));
        }
      }
      if (isPlainRecord(parsed.progress)) {
        const nextProgress = parsed.progress as Record<string, LocalMissionProgress>;
        progressRef.current = nextProgress;
        setProgress(nextProgress);
        db?.progress.bulkPut(Object.values(nextProgress)).catch(() => {});
      }
      if (isPlainRecord(parsed.workbooks)) {
        const nextWorkbooks = parsed.workbooks as Record<string, LocalWorkbookDraft>;
        workbooksRef.current = nextWorkbooks;
        setWorkbooks(nextWorkbooks);
        db?.workbooks.bulkPut(Object.values(nextWorkbooks)).catch(() => {});
      }
      if (isPlainRecord(parsed.drillItems)) {
        const nextDrills = parsed.drillItems as Record<string, FsrsItem>;
        drillItemsRef.current = nextDrills;
        setDrillItems(nextDrills);
        db?.drillItems.bulkPut(Object.values(nextDrills)).catch(() => {});
      }
      if (isPlainRecord(parsed.dojoRecords)) {
        const nextDojo = parsed.dojoRecords as Record<string, LocalDojoRecord>;
        dojoRecordsRef.current = nextDojo;
        setDojoRecords(nextDojo);
        db?.dojoRecords.bulkPut(Object.values(nextDojo)).catch(() => {});
      }
      if (isPlainRecord(parsed.activityLog)) {
        const nextActivity = parsed.activityLog as Record<string, LocalActivityDay>;
        activityLogRef.current = nextActivity;
        setActivityLog(nextActivity);
        db?.activityLog.bulkPut(Object.values(nextActivity)).catch(() => {});
      }
      if (isPlainRecord(parsed.placementBonus)) {
        const nextBonus = parsed.placementBonus as Partial<Record<SkillAxis, number>>;
        placementBonusRef.current = nextBonus;
        setPlacementBonus(nextBonus);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            "barcell_placement_bonus",
            JSON.stringify(nextBonus)
          );
        }
      }
      if (Array.isArray(parsed.completedLabs)) {
        const nextLabs = parsed.completedLabs.filter((x): x is string => typeof x === "string");
        completedLabsRef.current = nextLabs;
        setCompletedLabs(nextLabs);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            "barcell_completed_labs",
            JSON.stringify(nextLabs)
          );
        }
      }
      if (Array.isArray(parsed.mockExamSessions)) {
        const nextExams = mergeMockExamSessions(
          parsed.mockExamSessions as LocalMockExamSession[],
          mockExamSessionsRef.current
        );
        mockExamSessionsRef.current = nextExams;
        setMockExamSessions(nextExams);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            "barcell_mock_exam_sessions",
            JSON.stringify(nextExams)
          );
        }
      }
      markLocalDirty();
      return true;
    } catch {
      return false;
    }
  }, [markLocalDirty]);

  const cloudUserLabel = cloudUserId
    ? cloudUserEmail || (isAnonymousCloudUser ? "Akun Tamu Cloud" : "Akun Barcell")
    : null;

  const xpTotal = useMemo(() => {
    return recomputeDeterministicXp({
      progress,
      workbooks,
      drillItems,
      dojoRecords,
      activityLog,
      preferences,
      completedLabs,
      mockExamSessions,
    });
  }, [
    activityLog,
    completedLabs,
    dojoRecords,
    drillItems,
    mockExamSessions,
    preferences,
    progress,
    workbooks,
  ]);

  const levelInfo = useMemo(() => computeLevelInfo(xpTotal), [xpTotal]);
  const streaks = useMemo(
    () => computeStreaksFromActivity(activityLog, todayIsoKey()),
    [activityLog]
  );

  const skillRadar = useMemo(() => {
    const dojoTopAcc = Object.values(dojoRecords).reduce(
      (max, r) => Math.max(max, r.accuracyPct),
      0
    );
    const mergedBonus: Partial<Record<SkillAxis, number>> = {
      ...placementBonus,
      speed_shortcuts: Math.max(placementBonus.speed_shortcuts ?? 0, Math.round(dojoTopAcc * 0.85)),
    };
    // Roll up best stars across all branches of each sub-chapter so practicing harder branches boosts Skill Radar!
    const rolledUpProgress: Record<string, { missionId: string; bestStars: 0 | 1 | 2 | 3; lastAttemptAt?: string }> = {};
    for (const m of MISSIONS) {
      const branches = getBranchesForMission(m.id);
      let bestStars: 0 | 1 | 2 | 3 = 0;
      let latestAt: string | undefined;
      for (const br of branches) {
        const p = progress[br.mission.id];
        if (p) {
          if (p.bestStars > bestStars) bestStars = p.bestStars;
          if (!latestAt || p.lastAttemptAt > latestAt) latestAt = p.lastAttemptAt;
        }
      }
      if (bestStars > 0) {
        rolledUpProgress[m.id] = { missionId: m.id, bestStars, lastAttemptAt: latestAt };
      }
    }
    return computeSkillRadar(MISSIONS, rolledUpProgress, mergedBonus);
  }, [dojoRecords, placementBonus, progress]);

  const curatedCaseSet = useMemo(() => new Set(ALL_CURATED_CASE_IDS), []);
  const totalStars = useMemo(
    () =>
      Object.values(progress).reduce(
        (acc, p) => acc + (curatedCaseSet.has(p.missionId) ? p.bestStars : 0),
        0
      ),
    [curatedCaseSet, progress]
  );
  const totalCasesCount = ALL_CURATED_CASE_IDS.length;
  const maxStars = totalCasesCount * 3;

  const completedCasesCount = useMemo(
    () =>
      Object.values(progress).filter(
        (p) => curatedCaseSet.has(p.missionId) && p.bestStars >= 1
      ).length,
    [curatedCaseSet, progress]
  );

  const completedSubchaptersCount = useMemo(
    () =>
      MISSIONS.filter((m) =>
        getBranchesForMission(m.id).some((br) => (progress[br.mission.id]?.bestStars ?? 0) >= 1)
      ).length,
    [progress]
  );

  const value = useMemo<BarcellStoreValue>(
    () => ({
      hydrated,
      preferences,
      learnerProfile,
      tierPickerOpen,
      setTierPickerOpen,
      accountModalOpen,
      setAccountModalOpen,
      updateLearnerProfile,
      progress,
      workbooks,
      drillItems,
      dojoRecords,
      activityLog,
      placementBonus,
      completedLabs,
      mockExamSessions,
      xpTotal,
      levelInfo,
      streaks,
      skillRadar,
      totalStars,
      maxStars,
      completedCasesCount,
      totalCasesCount,
      completedSubchaptersCount,
      syncStatus,
      cloudUserId,
      cloudUserEmail,
      cloudUserLabel,
      isAnonymousCloudUser,
      lastSyncedAt,
      authCapabilities,
      supabaseAvailable,
      lastSyncMessage,
      updatePreferences,
      recordMissionResult,
      saveWorkbookDraft,
      recordDrillAnswer,
      recordDojoRun,
      recordLabCompletion,
      recordPlacementBonus,
      recordMockExamResult,
      triggerCloudSync,
      signOutCloudAccount,
      exportLocalBackupJson,
      importLocalBackupJson,
      resetLocalSandbox,
    }),
    [
      accountModalOpen,
      activityLog,
      authCapabilities,
      cloudUserEmail,
      cloudUserId,
      cloudUserLabel,
      completedCasesCount,
      completedLabs,
      completedSubchaptersCount,
      dojoRecords,
      drillItems,
      exportLocalBackupJson,
      hydrated,
      importLocalBackupJson,
      isAnonymousCloudUser,
      lastSyncMessage,
      lastSyncedAt,
      learnerProfile,
      levelInfo,
      maxStars,
      mockExamSessions,
      placementBonus,
      preferences,
      progress,
      recordDojoRun,
      recordDrillAnswer,
      recordLabCompletion,
      recordMissionResult,
      recordMockExamResult,
      recordPlacementBonus,
      resetLocalSandbox,
      saveWorkbookDraft,
      signOutCloudAccount,
      skillRadar,
      streaks,
      supabaseAvailable,
      syncStatus,
      tierPickerOpen,
      totalCasesCount,
      totalStars,
      triggerCloudSync,
      updateLearnerProfile,
      updatePreferences,
      workbooks,
      xpTotal,
    ]
  );

  return <BarcellStoreContext.Provider value={value}>{children}</BarcellStoreContext.Provider>;
}

export function useBarcellStore(): BarcellStoreValue {
  const ctx = useContext(BarcellStoreContext);
  if (!ctx) throw new Error("useBarcellStore must be used inside BarcellStoreProvider");
  return ctx;
}
