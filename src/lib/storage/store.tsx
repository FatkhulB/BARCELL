"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MISSIONS } from "@/data/curriculum";
import { scheduleFsrsReview, type DrillQuality, type FsrsItem } from "@/lib/engine/fsrs-lite";
import {
  computeLevelInfo,
  computeSkillRadar,
  computeStreaksFromActivity,
} from "@/lib/engine/skill-radar";
import type { SkillAxis, UserPreferences, WorkbookSnapshot } from "@/lib/engine/types";
import { getBarcellDb, hashWorkbookSnapshot } from "./dexie-db";
import {
  parseIsoTimestampMs,
  recomputeDeterministicXp,
  type LocalActivityDay,
  type LocalDojoRecord,
  type LocalMissionProgress,
  type LocalWorkbookDraft,
  type SyncStateBundle,
} from "@/lib/sync/merge-logic";
import { getBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export type SyncStatus = "local" | "syncing" | "synced" | "error";

interface BarcellStoreValue {
  hydrated: boolean;
  preferences: UserPreferences;
  progress: Record<string, LocalMissionProgress>;
  workbooks: Record<string, LocalWorkbookDraft>;
  drillItems: Record<string, FsrsItem>;
  dojoRecords: Record<string, LocalDojoRecord>;
  activityLog: Record<string, LocalActivityDay>;
  placementBonus: Partial<Record<SkillAxis, number>>;
  completedLabs: string[];
  xpTotal: number;
  levelInfo: ReturnType<typeof computeLevelInfo>;
  streaks: { currentStreak: number; longestStreak: number };
  skillRadar: Record<SkillAxis, number>;
  totalStars: number;
  maxStars: number;
  syncStatus: SyncStatus;
  cloudUserEmail: string | null;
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
  triggerCloudSync: () => Promise<void>;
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
  displayName: "Fatkhul Barri",
};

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

export function applyPreferencePatch(
  prev: UserPreferences,
  patch: Partial<UserPreferences>,
  nowIso: string = new Date().toISOString()
): UserPreferences {
  const nextUpdatedAt =
    parseIsoTimestampMs(patch.updatedAt) !== null ? patch.updatedAt : nowIso;
  return sanitizePreferences({
    ...prev,
    ...patch,
    updatedAt: nextUpdatedAt,
  });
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
  const [progress, setProgress] = useState<Record<string, LocalMissionProgress>>({});
  const [workbooks, setWorkbooks] = useState<Record<string, LocalWorkbookDraft>>({});
  const [drillItems, setDrillItems] = useState<Record<string, FsrsItem>>({});
  const [dojoRecords, setDojoRecords] = useState<Record<string, LocalDojoRecord>>({});
  const [activityLog, setActivityLog] = useState<Record<string, LocalActivityDay>>({});
  const [placementBonus, setPlacementBonus] = useState<Partial<Record<SkillAxis, number>>>({});
  const [completedLabs, setCompletedLabs] = useState<string[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [cloudUserEmail, setCloudUserEmail] = useState<string | null>(null);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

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
        const [progArr, wbArr, drillArr, dojoArr, actArr, prefRow] = await Promise.all([
          db.progress.toArray(),
          db.workbooks.toArray(),
          db.drillItems.toArray(),
          db.dojoRecords.toArray(),
          db.activityLog.toArray(),
          db.preferences.get("me"),
        ]);

        if (!active) return;

        if (prefRow) {
          setPreferences(sanitizePreferences(prefRow));
        } else if (typeof navigator !== "undefined") {
          const isMac = /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
          // Leave updatedAt undefined on auto-detected fresh-device defaults so first cloud sign-in never clobbers cloud preferences.
          const detected: UserPreferences = {
            ...DEFAULT_PREFERENCES,
            osKeymap: isMac ? "mac" : "win",
            argSeparator: ";", // default ';' for Indonesian workplace Excel realism
          };
          setPreferences(detected);
          await db.preferences.put({ id: "me", ...detected });
        }

        setProgress(Object.fromEntries(progArr.map((p) => [p.missionId, p])));
        setWorkbooks(Object.fromEntries(wbArr.map((w) => [w.missionId, w])));
        setDrillItems(Object.fromEntries(drillArr.map((d) => [d.conceptKey, d])));
        setDojoRecords(Object.fromEntries(dojoArr.map((r) => [r.arenaSlug, r])));
        setActivityLog(Object.fromEntries(actArr.map((a) => [a.dateKey, a])));

        const savedBonus = window.localStorage.getItem("barcell_placement_bonus");
        if (savedBonus) setPlacementBonus(JSON.parse(savedBonus));
        const savedLabs = window.localStorage.getItem("barcell_completed_labs");
        if (savedLabs) setCompletedLabs(JSON.parse(savedLabs));
      } catch {
        // Fallback gracefully in restricted browsing contexts
      } finally {
        if (active) setHydrated(true);
      }
    }
    load();

    // Listen to Supabase personal session if configured
    const sb = getBrowserSupabaseClient();
    if (sb) {
      sb.auth.getUser().then(({ data }) => {
        if (active && data.user?.email) {
          setCloudUserEmail(data.user.email);
          setSyncStatus("synced");
        }
      });
      const { data: sub } = sb.auth.onAuthStateChange((_evt, session) => {
        if (!active) return;
        setCloudUserEmail(session?.user?.email ?? null);
        setSyncStatus(session?.user ? "synced" : "local");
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
      return { ...prev, [key]: updated };
    });
  }, []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = applyPreferencePatch(prev, patch);
      getBarcellDb()?.preferences.put({ id: "me", ...next }).catch(() => {});
      return next;
    });
  }, []);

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
      const old = progress[missionId];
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
        return { ...prev, [missionId]: mergedEntry };
      });
      if (xpDelta > 0 || stars > 0) {
        bumpTodayActivity(Math.max(xpDelta, stars > 0 ? 15 : 5));
      }
    },
    [bumpTodayActivity, progress]
  );

  const saveWorkbookDraft = useCallback((missionId: string, snapshot: WorkbookSnapshot) => {
    const draft: LocalWorkbookDraft = {
      missionId,
      snapshot,
      snapshotHash: hashWorkbookSnapshot(snapshot),
      updatedAt: new Date().toISOString(),
    };
    setWorkbooks((prev) => ({ ...prev, [missionId]: draft }));
    getBarcellDb()?.workbooks.put(draft).catch(() => {});
  }, []);

  const recordDrillAnswer = useCallback(
    (conceptKey: string, quality: DrillQuality) => {
      setDrillItems((prev) => {
        const updated = scheduleFsrsReview(prev[conceptKey], conceptKey, quality);
        getBarcellDb()?.drillItems.put(updated).catch(() => {});
        return { ...prev, [conceptKey]: updated };
      });
      bumpTodayActivity(quality === "incorrect" ? 5 : 15);
    },
    [bumpTodayActivity]
  );

  const recordDojoRun = useCallback(
    (rec: Omit<LocalDojoRecord, "updatedAt">) => {
      const nowIso = new Date().toISOString();
      setDojoRecords((prev) => {
        const old = prev[rec.arenaSlug];
        const next: LocalDojoRecord = {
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
        getBarcellDb()?.dojoRecords.put(next).catch(() => {});
        return { ...prev, [rec.arenaSlug]: next };
      });
      bumpTodayActivity(Math.max(15, Math.min(30, Math.round(rec.bestScore / 15))));
    },
    [bumpTodayActivity]
  );

  const recordLabCompletion = useCallback(
    (labId: string, axis: SkillAxis, xp = 25) => {
      setCompletedLabs((prev) => {
        const next = prev.includes(labId) ? prev : [...prev, labId];
        if (typeof window !== "undefined") {
          window.localStorage.setItem("barcell_completed_labs", JSON.stringify(next));
        }
        return next;
      });
      setPlacementBonus((prev) => {
        const next = { ...prev, [axis]: Math.min(100, Math.max(prev[axis] ?? 0, 55) + 15) };
        if (typeof window !== "undefined") {
          window.localStorage.setItem("barcell_placement_bonus", JSON.stringify(next));
        }
        return next;
      });
      bumpTodayActivity(xp);
    },
    [bumpTodayActivity]
  );

  const recordPlacementBonus = useCallback(
    (scores: Partial<Record<SkillAxis, number>>) => {
      setPlacementBonus((prev) => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(scores) as Array<[SkillAxis, number]>) {
          next[k] = Math.max(prev[k] ?? 0, v);
        }
        if (typeof window !== "undefined") {
          window.localStorage.setItem("barcell_placement_bonus", JSON.stringify(next));
        }
        return next;
      });
      bumpTodayActivity(20);
    },
    [bumpTodayActivity]
  );

  const triggerCloudSync = useCallback(async () => {
    if (!supabaseAvailable || !cloudUserEmail) {
      setLastSyncMessage("Mode Local Sandbox aktif — hubungkan Supabase di /settings untuk sinkron lintas perangkat.");
      return;
    }
    setSyncStatus("syncing");
    try {
      const clientSyncId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `sync-${Date.now()}`;
      const bundle: SyncStateBundle = {
        progress,
        workbooks,
        drillItems,
        dojoRecords,
        activityLog,
        preferences,
      };
      const res = await fetch("/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientSyncId, bundle }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.mode === "local_only") {
        setSyncStatus("local");
        setLastSyncMessage(
          data.message ?? "Supabase belum dikonfigurasi. Progres tersimpan lokal di IndexedDB."
        );
        return;
      }

      // Hydrate cloud-merged state back into React state & IndexedDB (essential for cross-device sync!)
      if (data.merged && typeof data.merged === "object") {
        const merged = data.merged as SyncStateBundle;
        const db = getBarcellDb();
        if (merged.progress) {
          setProgress(merged.progress);
          await db?.progress.bulkPut(Object.values(merged.progress)).catch(() => {});
        }
        if (merged.workbooks) {
          setWorkbooks(merged.workbooks);
          await db?.workbooks.bulkPut(Object.values(merged.workbooks)).catch(() => {});
        }
        if (merged.drillItems) {
          setDrillItems(merged.drillItems);
          await db?.drillItems.bulkPut(Object.values(merged.drillItems)).catch(() => {});
        }
        if (merged.dojoRecords) {
          setDojoRecords(merged.dojoRecords);
          await db?.dojoRecords.bulkPut(Object.values(merged.dojoRecords)).catch(() => {});
        }
        if (merged.activityLog) {
          setActivityLog(merged.activityLog);
          await db?.activityLog.bulkPut(Object.values(merged.activityLog)).catch(() => {});
        }
        if (merged.preferences) {
          const nextPrefs = sanitizePreferences(merged.preferences);
          setPreferences(nextPrefs);
          await db?.preferences.put({ id: "me", ...nextPrefs }).catch(() => {});
        }
      }

      setSyncStatus("synced");
      setLastSyncMessage(
        `Tersinkronisasi: ${data.summary?.missionsMerged ?? 0} misi, ${data.summary?.workbooksSynced ?? 0} workbook, ${data.summary?.xpTotal ?? 0} XP, streak ${data.summary?.streakCurrent ?? 0} hari.`
      );
    } catch {
      setSyncStatus("error");
      setLastSyncMessage("Gagal menyinkronkan ke cloud. Data lokal Anda tetap aman di IndexedDB.");
    }
  }, [
    activityLog,
    cloudUserEmail,
    dojoRecords,
    drillItems,
    preferences,
    progress,
    supabaseAvailable,
    workbooks,
  ]);

  const exportLocalBackupJson = useCallback(() => {
    return JSON.stringify(
      {
        version: "barcell-v2",
        exportedAt: new Date().toISOString(),
        preferences,
        progress,
        workbooks,
        drillItems,
        dojoRecords,
        activityLog,
        placementBonus,
        completedLabs,
      },
      null,
      2
    );
  }, [
    activityLog,
    completedLabs,
    dojoRecords,
    drillItems,
    placementBonus,
    preferences,
    progress,
    workbooks,
  ]);

  const importLocalBackupJson = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== "object") return false;
      const db = getBarcellDb();
      if (parsed.preferences) {
        const nextPrefs = sanitizePreferences(parsed.preferences);
        setPreferences(nextPrefs);
        db?.preferences.put({ id: "me", ...nextPrefs }).catch(() => {});
      }
      if (parsed.progress) {
        setProgress(parsed.progress);
        db?.progress.bulkPut(Object.values(parsed.progress)).catch(() => {});
      }
      if (parsed.workbooks) {
        setWorkbooks(parsed.workbooks);
        db?.workbooks.bulkPut(Object.values(parsed.workbooks)).catch(() => {});
      }
      if (parsed.drillItems) {
        setDrillItems(parsed.drillItems);
        db?.drillItems.bulkPut(Object.values(parsed.drillItems)).catch(() => {});
      }
      if (parsed.dojoRecords) {
        setDojoRecords(parsed.dojoRecords);
        db?.dojoRecords.bulkPut(Object.values(parsed.dojoRecords)).catch(() => {});
      }
      if (parsed.activityLog) {
        setActivityLog(parsed.activityLog);
        db?.activityLog.bulkPut(Object.values(parsed.activityLog)).catch(() => {});
      }
      if (parsed.placementBonus && typeof parsed.placementBonus === "object") {
        setPlacementBonus(parsed.placementBonus);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            "barcell_placement_bonus",
            JSON.stringify(parsed.placementBonus)
          );
        }
      }
      if (Array.isArray(parsed.completedLabs)) {
        setCompletedLabs(parsed.completedLabs);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            "barcell_completed_labs",
            JSON.stringify(parsed.completedLabs)
          );
        }
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetLocalSandbox = useCallback(async () => {
    const db = getBarcellDb();
    if (db) {
      await Promise.all([
        db.progress.clear(),
        db.workbooks.clear(),
        db.drillItems.clear(),
        db.dojoRecords.clear(),
        db.activityLog.clear(),
      ]);
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("barcell_placement_bonus");
      window.localStorage.removeItem("barcell_completed_labs");
    }
    setProgress({});
    setWorkbooks({});
    setDrillItems({});
    setDojoRecords({});
    setActivityLog({});
    setPlacementBonus({});
    setCompletedLabs([]);
  }, []);

  const xpTotal = useMemo(() => {
    const base = recomputeDeterministicXp({
      progress,
      workbooks,
      drillItems,
      dojoRecords,
      activityLog,
      preferences,
    });
    return base + completedLabs.length * 25;
  }, [activityLog, completedLabs.length, dojoRecords, drillItems, preferences, progress, workbooks]);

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
    return computeSkillRadar(MISSIONS, progress, mergedBonus);
  }, [dojoRecords, placementBonus, progress]);

  const totalStars = useMemo(
    () => Object.values(progress).reduce((acc, p) => acc + p.bestStars, 0),
    [progress]
  );
  const maxStars = MISSIONS.length * 3;

  const value = useMemo<BarcellStoreValue>(
    () => ({
      hydrated,
      preferences,
      progress,
      workbooks,
      drillItems,
      dojoRecords,
      activityLog,
      placementBonus,
      completedLabs,
      xpTotal,
      levelInfo,
      streaks,
      skillRadar,
      totalStars,
      maxStars,
      syncStatus,
      cloudUserEmail,
      supabaseAvailable,
      lastSyncMessage,
      updatePreferences,
      recordMissionResult,
      saveWorkbookDraft,
      recordDrillAnswer,
      recordDojoRun,
      recordLabCompletion,
      recordPlacementBonus,
      triggerCloudSync,
      exportLocalBackupJson,
      importLocalBackupJson,
      resetLocalSandbox,
    }),
    [
      activityLog,
      cloudUserEmail,
      completedLabs,
      dojoRecords,
      drillItems,
      exportLocalBackupJson,
      hydrated,
      importLocalBackupJson,
      lastSyncMessage,
      levelInfo,
      maxStars,
      placementBonus,
      preferences,
      progress,
      recordDojoRun,
      recordDrillAnswer,
      recordLabCompletion,
      recordMissionResult,
      recordPlacementBonus,
      resetLocalSandbox,
      saveWorkbookDraft,
      skillRadar,
      streaks,
      supabaseAvailable,
      syncStatus,
      totalStars,
      triggerCloudSync,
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
