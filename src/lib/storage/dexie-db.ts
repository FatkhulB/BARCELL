import Dexie, { type Table } from "dexie";
import type { FsrsItem } from "@/lib/engine/fsrs-lite";
import type { UserPreferences } from "@/lib/engine/types";
import type {
  LocalActivityDay,
  LocalDojoRecord,
  LocalMissionProgress,
  LocalWorkbookDraft,
} from "@/lib/sync/merge-logic";

export interface StoredPreferenceRow extends UserPreferences {
  id: string;
}

class BarcellDatabase extends Dexie {
  progress!: Table<LocalMissionProgress, string>;
  workbooks!: Table<LocalWorkbookDraft, string>;
  drillItems!: Table<FsrsItem, string>;
  dojoRecords!: Table<LocalDojoRecord, string>;
  activityLog!: Table<LocalActivityDay, string>;
  preferences!: Table<StoredPreferenceRow, string>;

  constructor() {
    super("barcell_sandbox_v1");
    this.version(1).stores({
      progress: "missionId, bestStars, lastAttemptAt",
      workbooks: "missionId, updatedAt",
      drillItems: "conceptKey, nextReviewAt",
      dojoRecords: "arenaSlug, bestScore",
      activityLog: "dateKey",
      preferences: "id",
    });
  }
}

let dbInstance: BarcellDatabase | null = null;

export function getBarcellDb(): BarcellDatabase | null {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return null;
  }
  if (!dbInstance) {
    dbInstance = new BarcellDatabase();
  }
  return dbInstance;
}

export function hashWorkbookSnapshot(obj: unknown): string {
  const str = JSON.stringify(obj);
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = (h * 33) ^ str.charCodeAt(i);
  }
  return (h >>> 0).toString(16);
}
