import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoredPreferenceRow } from "@/lib/storage/dexie-db";
import {
  applyPreferencePatch,
  executeCloudSyncRequest,
  hydrateOrInitPreferences,
  type SyncPersistenceAdapter,
} from "@/lib/storage/store";
import type { UserPreferences } from "@/lib/engine/types";

interface TableWriteRecord {
  table: string;
  op: "upsert" | "insert" | "update";
  payload: unknown;
  options?: unknown;
}

const mockState = {
  configured: true,
  user: { id: "user-uuid-1", email: "fatkhul@barcell.dev" } as { id: string; email: string } | null,
  existingSyncLog: null as { summary_json: Record<string, unknown> } | null,
  syncLogsById: new Map<string, { summary_json: Record<string, unknown> }>(),
  applyWritesToCloud: false,
  cloudRows: {
    users: null as Record<string, unknown> | null,
    user_mission_progress: [] as Array<Record<string, unknown>>,
    saved_workbooks: [] as Array<Record<string, unknown>>,
    spaced_repetition_items: [] as Array<Record<string, unknown>>,
    dojo_records: [] as Array<Record<string, unknown>>,
    daily_activity_log: [] as Array<Record<string, unknown>>,
  },
  failOnTable: null as string | null,
  failOnReadTable: null as string | null,
  writes: [] as TableWriteRecord[],
};

function makeFakeSupabase() {
  return {
    auth: {
      async getUser() {
        return { data: { user: mockState.user } };
      },
    },
    from(table: string) {
      return {
        select() {
          const filters: Array<{ col: string; val: unknown }> = [];
          const chain = {
            eq(col: string, val: unknown) {
              filters.push({ col, val });
              return chain;
            },
            async maybeSingle() {
              if (mockState.failOnReadTable === table) {
                return { data: null, error: { message: `simulated ${table} read failure` } };
              }
              if (table === "sync_logs") {
                const syncIdFilter = filters.find((f) => f.col === "client_sync_id")?.val;
                if (typeof syncIdFilter === "string" && mockState.syncLogsById.has(syncIdFilter)) {
                  return { data: mockState.syncLogsById.get(syncIdFilter) ?? null, error: null };
                }
                return { data: mockState.existingSyncLog, error: null };
              }
              if (table === "users") {
                return { data: mockState.cloudRows.users, error: null };
              }
              return { data: null, error: null };
            },
            then(
              resolve: (value: {
                data: unknown;
                error: { message: string } | null;
              }) => void
            ) {
              if (mockState.failOnReadTable === table) {
                resolve({ data: null, error: { message: `simulated ${table} read failure` } });
                return;
              }
              const rows =
                mockState.cloudRows[table as keyof typeof mockState.cloudRows] ?? [];
              resolve({ data: rows, error: null });
            },
          };
          return chain;
        },
        async upsert(payload: unknown, options?: unknown) {
          mockState.writes.push({ table, op: "upsert", payload, options });
          if (mockState.failOnTable === table) {
            return { error: { message: `simulated ${table} upsert failure` } };
          }
          if (mockState.applyWritesToCloud && table === "users" && payload && typeof payload === "object") {
            mockState.cloudRows.users = { ...(payload as Record<string, unknown>) };
          }
          return { error: null };
        },
        async insert(payload: unknown) {
          mockState.writes.push({ table, op: "insert", payload });
          if (mockState.failOnTable === table) {
            return { error: { message: `simulated ${table} insert failure` } };
          }
          if (mockState.applyWritesToCloud && table === "sync_logs" && payload && typeof payload === "object") {
            const row = payload as { client_sync_id?: string; summary_json?: Record<string, unknown> };
            if (row.client_sync_id && row.summary_json) {
              mockState.syncLogsById.set(row.client_sync_id, { summary_json: row.summary_json });
            }
          }
          return { error: null };
        },
        update(payload: unknown) {
          mockState.writes.push({ table, op: "update", payload });
          const res =
            mockState.failOnTable === table
              ? { error: { message: `simulated ${table} update failure` } }
              : { error: null };
          const chain = {
            eq() {
              return chain;
            },
            then(resolve: (v: typeof res) => void) {
              resolve(res);
            },
          };
          return chain;
        },
      };
    },
  };
}

vi.mock("@/lib/supabase/server", () => ({
  isServerSupabaseConfigured: () => mockState.configured,
  createServerSupabaseClient: async () => (mockState.configured ? makeFakeSupabase() : null),
}));

import { POST as postSyncMerge } from "../sync/merge/route";

describe("POST /api/sync/merge (Authenticated Personal Supabase Path)", () => {
  beforeEach(() => {
    mockState.configured = true;
    mockState.user = { id: "user-uuid-1", email: "fatkhul@barcell.dev" };
    mockState.existingSyncLog = null;
    mockState.syncLogsById = new Map();
    mockState.applyWritesToCloud = false;
    mockState.failOnTable = null;
    mockState.failOnReadTable = null;
    mockState.writes = [];
    mockState.cloudRows = {
      users: {
        id: "user-uuid-1",
        email: "fatkhul@barcell.dev",
        display_name: "Fatkhul Cloud",
        arg_separator: ";",
        os_keymap: "mac",
        theme: "dark",
        audio_enabled: true,
        reduced_motion: false,
      },
      user_mission_progress: [
        {
          mission_id: "t1-subtotal-ppn",
          best_stars: 2,
          best_efficiency_score: 70,
          attempts_count: 1,
          first_completed_at: "2026-12-08T10:00:00Z",
          last_attempt_at: "2026-12-08T10:00:00Z",
        },
      ],
      saved_workbooks: [
        {
          id: "wb-row-1",
          mission_id: "t1-subtotal-ppn",
          snapshot_json: { activeSheet: "Pesanan", sheets: [] },
          snapshot_hash: "cloud-old-hash",
          is_conflict_archive: false,
          updated_at: "2026-12-08T10:00:00Z",
        },
      ],
      spaced_repetition_items: [],
      dojo_records: [],
      daily_activity_log: [
        { date_key: "2026-12-08", xp_earned: 20, sessions_count: 1 },
      ],
    };
  });

  const makePayload = () => ({
    clientSyncId: "sync-authenticated-001",
    bundle: {
      progress: {
        "t1-subtotal-ppn": {
          missionId: "t1-subtotal-ppn",
          bestStars: 3,
          bestEfficiencyScore: 100,
          attemptsCount: 2,
          lastAttemptAt: "2026-12-09T10:00:00Z",
        },
      },
      workbooks: {
        "t1-subtotal-ppn": {
          missionId: "t1-subtotal-ppn",
          snapshot: { activeSheet: "Pesanan", sheets: [] },
          snapshotHash: "local-new-hash",
          updatedAt: "2026-12-09T10:00:00Z",
        },
        "t2-sumifs-cabang": {
          missionId: "t2-sumifs-cabang",
          snapshot: { activeSheet: "Penjualan", sheets: [] },
          snapshotHash: "brand-new-wb",
          updatedAt: "2026-12-09T10:05:00Z",
        },
      },
      drillItems: {
        F4_LOCK: {
          conceptKey: "F4_LOCK",
          stability: 2.5,
          intervalDays: 3,
          nextReviewAt: "2026-12-12T10:00:00Z",
          lastQuality: "fast_correct",
          reviewCount: 1,
        },
      },
      dojoRecords: {
        "foundations-speed": {
          arenaSlug: "foundations-speed",
          bestScore: 1200,
          bestCombo: 6,
          bestTimeMs: 14500,
          accuracyPct: 100,
          updatedAt: "2026-12-09T10:00:00Z",
        },
      },
      activityLog: {
        "2026-12-09": { dateKey: "2026-12-09", xpEarned: 35, sessionsCount: 2 },
      },
      preferences: {
        argSeparator: ";" as const,
        osKeymap: "mac" as const,
        theme: "dark" as const,
        audioEnabled: true,
        reducedMotion: false,
        displayName: "Fatkhul Barri",
      },
    },
  });

  it("persists ALL personal tables including FSRS, Dojo, active workbooks, and conflict archives", async () => {
    const res = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(makePayload()),
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.merged.progress["t1-subtotal-ppn"].bestStars).toBe(3);
    expect(data.merged.drillItems["F4_LOCK"].reviewCount).toBe(1);
    expect(data.merged.dojoRecords["foundations-speed"].bestScore).toBe(1200);
    expect(data.summary.conflictArchivesCreated).toBe(1);

    const writtenTables = mockState.writes.map((w) => `${w.table}:${w.op}`);
    expect(writtenTables).toContain("users:upsert");
    expect(writtenTables).toContain("user_mission_progress:upsert");
    expect(writtenTables).toContain("spaced_repetition_items:upsert");
    expect(writtenTables).toContain("dojo_records:upsert");
    expect(writtenTables).toContain("daily_activity_log:upsert");
    expect(writtenTables).toContain("saved_workbooks:update"); // existing t1-subtotal-ppn updated
    expect(writtenTables).toContain("saved_workbooks:insert"); // new t2-sumifs-cabang + conflict archive
    expect(writtenTables).toContain("sync_logs:insert");
  });

  it("propagates Supabase write errors as HTTP 500 instead of silently returning 200", async () => {
    mockState.failOnTable = "spaced_repetition_items";
    const res = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(makePayload()),
      })
    );
    expect(res.status).toBe(500);
    const data = await res.json();
    expect(data.error).toContain("spaced_repetition_items");
  });

  it("returns 401 when unauthenticated and replays idempotently when sync_log exists", async () => {
    mockState.user = null;
    const unauth = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(makePayload()),
      })
    );
    expect(unauth.status).toBe(401);

    mockState.user = { id: "user-uuid-1", email: "fatkhul@barcell.dev" };
    mockState.existingSyncLog = {
      summary_json: { clientSyncId: "sync-authenticated-001", xpTotal: 95 },
    };
    const replay = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(makePayload()),
      })
    );
    expect(replay.status).toBe(200);
    const replayData = await replay.json();
    expect(replayData.summary.idempotentReplay).toBe(true);
    expect(mockState.writes).toHaveLength(0);
  });

  it("preserves customized cloud preferences when a fresh device signs in with untouched defaults", async () => {
    mockState.cloudRows.users = {
      id: "user-uuid-1",
      email: "fatkhul@barcell.dev",
      display_name: "Fatkhul Cloud Pro",
      arg_separator: ",",
      os_keymap: "win",
      theme: "dark",
      audio_enabled: true,
      reduced_motion: true,
      preferences_updated_at: "2026-12-08T10:00:00+00:00",
    };

    const freshPayload = {
      clientSyncId: "sync-fresh-device-prefs-001",
      bundle: {
        progress: {},
        workbooks: {},
        drillItems: {},
        dojoRecords: {},
        activityLog: {},
        preferences: {
          argSeparator: ";" as const,
          osKeymap: "mac" as const,
          theme: "light" as const,
          audioEnabled: false,
          reducedMotion: false,
          displayName: "Fatkhul Barri",
          // No updatedAt -> untouched fresh-device defaults
        },
      },
    };

    const res = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(freshPayload),
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.merged.preferences).toEqual({
      argSeparator: ",",
      osKeymap: "win",
      theme: "dark",
      audioEnabled: true,
      reducedMotion: true,
      displayName: "Fatkhul Cloud Pro",
      updatedAt: "2026-12-08T10:00:00.000Z",
    });

    const userUpsert = mockState.writes.find(
      (w) => w.table === "users" && w.op === "upsert"
    );
    expect(userUpsert?.payload).toMatchObject({
      display_name: "Fatkhul Cloud Pro",
      arg_separator: ",",
      os_keymap: "win",
      theme: "dark",
      audio_enabled: true,
      reduced_motion: true,
      preferences_updated_at: "2026-12-08T10:00:00.000Z",
    });
  });

  it("updates cloud preferences only when local preferences.updatedAt is strictly newer than cloud", async () => {
    mockState.cloudRows.users = {
      id: "user-uuid-1",
      email: "fatkhul@barcell.dev",
      display_name: "Fatkhul Cloud",
      arg_separator: ",",
      os_keymap: "win",
      theme: "dark",
      audio_enabled: true,
      reduced_motion: false,
      preferences_updated_at: "2026-12-08T10:00:00Z",
    };

    // 1. Older local edit -> cloud wins
    const olderRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-older-local-prefs",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "light",
              audioEnabled: false,
              reducedMotion: false,
              displayName: "Older Local",
              updatedAt: "2026-12-07T10:00:00Z",
            },
          },
        }),
      })
    );
    expect(olderRes.status).toBe(200);
    const olderData = await olderRes.json();
    expect(olderData.merged.preferences.displayName).toBe("Fatkhul Cloud");
    expect(olderData.merged.preferences.theme).toBe("dark");
    expect(olderData.merged.preferences.updatedAt).toBe("2026-12-08T10:00:00.000Z");

    // 2. Newer local edit -> local wins and updates preferences_updated_at in DB
    mockState.writes = [];
    const newerRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-newer-local-prefs",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "system",
              audioEnabled: false,
              reducedMotion: true,
              displayName: "Newer Local",
              updatedAt: "2026-12-09T14:30:00+07:00",
            },
          },
        }),
      })
    );
    expect(newerRes.status).toBe(200);
    const newerData = await newerRes.json();
    expect(newerData.merged.preferences).toEqual({
      argSeparator: ";",
      osKeymap: "mac",
      theme: "system",
      audioEnabled: false,
      reducedMotion: true,
      displayName: "Newer Local",
      updatedAt: "2026-12-09T07:30:00.000Z",
    });

    const userUpsert = mockState.writes.find(
      (w) => w.table === "users" && w.op === "upsert"
    );
    expect(userUpsert?.payload).toMatchObject({
      display_name: "Newer Local",
      theme: "system",
      reduced_motion: true,
      preferences_updated_at: "2026-12-09T07:30:00.000Z",
    });
  });

  it("stores preferences_updated_at as null for brand-new fresh-device users and rejects invalid preference timestamps with 400", async () => {
    mockState.cloudRows.users = null;

    const brandNewRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-brand-new-fresh-user",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "light",
              audioEnabled: false,
              reducedMotion: false,
              displayName: "Fatkhul Barri",
            },
          },
        }),
      })
    );
    expect(brandNewRes.status).toBe(200);
    const userUpsert = mockState.writes.find(
      (w) => w.table === "users" && w.op === "upsert"
    );
    expect(userUpsert?.payload).toMatchObject({
      preferences_updated_at: null,
    });

    const invalidTsRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-invalid-prefs-ts",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "light",
              audioEnabled: false,
              reducedMotion: false,
              displayName: "Fatkhul Barri",
              updatedAt: "12345",
            },
          },
        }),
      })
    );
    expect(invalidTsRes.status).toBe(400);

    // Impossible calendar dates and malformed JSON must also return 400 (never silently roll over or 500)
    const impossibleDateRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-impossible-date",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "light",
              audioEnabled: false,
              reducedMotion: false,
              displayName: "Fatkhul Barri",
              updatedAt: "2026-02-31T10:00:00Z",
            },
          },
        }),
      })
    );
    expect(impossibleDateRes.status).toBe(400);

    const malformedJsonRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-valid-json",
      })
    );
    expect(malformedJsonRes.status).toBe(400);
  });

  it("preserves intentionally empty cloud display_name, propagates sync_logs read errors, and returns merged cloud state on idempotent replay", async () => {
    mockState.cloudRows.users = {
      id: "user-uuid-1",
      email: "fatkhul@barcell.dev",
      display_name: "",
      arg_separator: ",",
      os_keymap: "win",
      theme: "dark",
      audio_enabled: true,
      reduced_motion: false,
      preferences_updated_at: "2026-12-08T10:00:00Z",
    };

    const emptyNameRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-empty-display-name",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "light",
              audioEnabled: false,
              reducedMotion: false,
              displayName: "Fatkhul Barri",
            },
          },
        }),
      })
    );
    expect(emptyNameRes.status).toBe(200);
    const emptyNameData = await emptyNameRes.json();
    expect(emptyNameData.merged.preferences.displayName).toBe("");

    // sync_logs query errors must return 500 instead of silently falling through
    mockState.failOnReadTable = "sync_logs";
    const logErrRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(makePayload()),
      })
    );
    expect(logErrRes.status).toBe(500);
    mockState.failOnReadTable = null;

    // Idempotent replay must perform 0 writes AND include merged cloud state for fresh-device hydration
    mockState.writes = [];
    mockState.existingSyncLog = {
      summary_json: { clientSyncId: "sync-replay-with-merged", xpTotal: 40 },
    };
    const replayRes = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-replay-with-merged",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "light",
              audioEnabled: false,
              reducedMotion: false,
              displayName: "Fatkhul Barri",
            },
          },
        }),
      })
    );
    expect(replayRes.status).toBe(200);
    const replayData = await replayRes.json();
    expect(replayData.summary.idempotentReplay).toBe(true);
    expect(replayData.merged.preferences).toEqual({
      argSeparator: ",",
      osKeymap: "win",
      theme: "dark",
      audioEnabled: true,
      reducedMotion: false,
      displayName: "",
      updatedAt: "2026-12-08T10:00:00.000Z",
    });
    expect(mockState.writes).toHaveLength(0);
  });

  it("end-to-end multi-device Dexie + store sync preserves cloud prefs on fresh Device B, survives clock-skew edits, protects in-flight edits, and hydrates on replay", async () => {
    mockState.applyWritesToCloud = true;
    mockState.cloudRows.users = null;

    function createInMemoryDeviceDb() {
      let prefRow: StoredPreferenceRow | undefined;
      const adapter: SyncPersistenceAdapter & {
        preferences: {
          get(id: string): Promise<StoredPreferenceRow | undefined>;
          put(row: StoredPreferenceRow): Promise<void>;
        };
      } = {
        progress: { async bulkPut() {} },
        workbooks: { async bulkPut() {} },
        drillItems: { async bulkPut() {} },
        dojoRecords: { async bulkPut() {} },
        activityLog: { async bulkPut() {} },
        preferences: {
          async get(id: string) {
            return id === "me" ? prefRow : undefined;
          },
          async put(row: StoredPreferenceRow) {
            prefRow = { ...row };
          },
        },
      };
      return {
        adapter,
        readPrefRow: () => prefRow,
      };
    }

    const routeFetch: typeof fetch = async (input, init) => {
      const url = typeof input === "string" ? `http://localhost${input}` : input.toString();
      return postSyncMerge(new Request(url, init));
    };

    // 1. Device A (macOS) starts fresh, customizes preferences, and syncs to cloud
    const devA = createInMemoryDeviceDb();
    let prefsA: UserPreferences = await hydrateOrInitPreferences(devA.adapter.preferences, "MacIntel");
    expect(prefsA.updatedAt).toBeUndefined();
    prefsA = applyPreferencePatch(
      prefsA,
      { theme: "dark", argSeparator: ",", displayName: "Fatkhul Studio" },
      "2026-12-09T12:00:05.000Z"
    );
    await devA.adapter.preferences.put({ id: "me", ...prefsA });

    const syncA = await executeCloudSyncRequest({
      clientSyncId: "e2e-dev-a-1",
      bundle: {
        progress: {},
        workbooks: {},
        drillItems: {},
        dojoRecords: {},
        activityLog: {},
        preferences: prefsA,
      },
      getLatestPreferences: () => prefsA,
      db: devA.adapter,
      fetchImpl: routeFetch,
    });
    expect(syncA.mode).toBe("synced");
    expect(mockState.cloudRows.users).toMatchObject({
      theme: "dark",
      arg_separator: ",",
      display_name: "Fatkhul Studio",
      preferences_updated_at: "2026-12-09T12:00:05.000Z",
    });

    // 2. Fresh Device B (Windows) initializes untouched defaults & signs in -> cloud prefs win and hydrate Device B's Dexie
    const devB = createInMemoryDeviceDb();
    let prefsB = await hydrateOrInitPreferences(devB.adapter.preferences, "Win32");
    expect(prefsB.osKeymap).toBe("win");
    expect(prefsB.updatedAt).toBeUndefined();

    const syncB1 = await executeCloudSyncRequest({
      clientSyncId: "e2e-dev-b-1",
      bundle: {
        progress: {},
        workbooks: {},
        drillItems: {},
        dojoRecords: {},
        activityLog: {},
        preferences: prefsB,
      },
      getLatestPreferences: () => prefsB,
      db: devB.adapter,
      fetchImpl: routeFetch,
    });
    expect(syncB1.mode).toBe("synced");
    if (syncB1.mode === "synced" && syncB1.resolvedPreferences) {
      prefsB = syncB1.resolvedPreferences;
    }
    expect(prefsB).toEqual({
      argSeparator: ",",
      osKeymap: "mac",
      theme: "dark",
      audioEnabled: false,
      reducedMotion: false,
      displayName: "Fatkhul Studio",
      updatedAt: "2026-12-09T12:00:05.000Z",
    });
    expect(devB.readPrefRow()).toMatchObject({
      theme: "dark",
      argSeparator: ",",
      displayName: "Fatkhul Studio",
      updatedAt: "2026-12-09T12:00:05.000Z",
    });
    // Cloud was NOT overwritten by fresh Device B
    expect(mockState.cloudRows.users).toMatchObject({
      theme: "dark",
      arg_separator: ",",
      os_keymap: "mac",
      preferences_updated_at: "2026-12-09T12:00:05.000Z",
    });

    // 3. Device B edits theme back to "light" while local clock is 5s behind Device A -> monotonic bump ensures Device B wins
    prefsB = applyPreferencePatch(prefsB, { theme: "light" }, "2026-12-09T12:00:00.000Z");
    expect(prefsB.updatedAt).toBe("2026-12-09T12:00:05.001Z");
    await devB.adapter.preferences.put({ id: "me", ...prefsB });

    const syncB2 = await executeCloudSyncRequest({
      clientSyncId: "e2e-dev-b-2",
      bundle: {
        progress: {},
        workbooks: {},
        drillItems: {},
        dojoRecords: {},
        activityLog: {},
        preferences: prefsB,
      },
      getLatestPreferences: () => prefsB,
      db: devB.adapter,
      fetchImpl: routeFetch,
    });
    expect(syncB2.mode).toBe("synced");
    expect(mockState.cloudRows.users).toMatchObject({
      theme: "light",
      preferences_updated_at: "2026-12-09T12:00:05.001Z",
    });

    // 4. In-flight edit protection on Device B: user toggles audioEnabled while sync is in-flight
    const snapshotBeforeEdit = { ...prefsB };
    const syncBInFlight = await executeCloudSyncRequest({
      clientSyncId: "e2e-dev-b-3",
      bundle: {
        progress: {},
        workbooks: {},
        drillItems: {},
        dojoRecords: {},
        activityLog: {},
        preferences: snapshotBeforeEdit,
      },
      getLatestPreferences: () => prefsB,
      db: devB.adapter,
      fetchImpl: async (input, init) => {
        // Simulate user editing locally BEFORE server responds
        prefsB = applyPreferencePatch(prefsB, { audioEnabled: true }, "2026-12-09T12:00:10.000Z");
        await devB.adapter.preferences.put({ id: "me", ...prefsB });
        return routeFetch(input, init);
      },
    });
    expect(syncBInFlight.mode).toBe("synced");
    if (syncBInFlight.mode === "synced") {
      expect(syncBInFlight.resolvedPreferences?.audioEnabled).toBe(true);
      expect(syncBInFlight.resolvedPreferences?.updatedAt).toBe("2026-12-09T12:00:10.000Z");
    }
    expect(devB.readPrefRow()?.audioEnabled).toBe(true);

    // 5. Fresh Device C retries dropped response with identical clientSyncId -> idempotent replay hydrates cloud prefs
    const devC = createInMemoryDeviceDb();
    let prefsC = await hydrateOrInitPreferences(devC.adapter.preferences, "Win32");
    // Simulate first call reached server & recorded sync_log, but response was dropped before reaching Device C
    await routeFetch("/api/sync/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientSyncId: "e2e-dev-c-dropped",
        bundle: {
          progress: {},
          workbooks: {},
          drillItems: {},
          dojoRecords: {},
          activityLog: {},
          preferences: prefsC,
        },
      }),
    });
    mockState.writes = [];
    const syncCRetry = await executeCloudSyncRequest({
      clientSyncId: "e2e-dev-c-dropped",
      bundle: {
        progress: {},
        workbooks: {},
        drillItems: {},
        dojoRecords: {},
        activityLog: {},
        preferences: prefsC,
      },
      getLatestPreferences: () => prefsC,
      db: devC.adapter,
      fetchImpl: routeFetch,
    });
    expect(syncCRetry.mode).toBe("synced");
    if (syncCRetry.mode === "synced") {
      expect(syncCRetry.summary?.idempotentReplay).toBe(true);
      expect(syncCRetry.resolvedPreferences?.displayName).toBe("Fatkhul Studio");
      expect(syncCRetry.resolvedPreferences?.argSeparator).toBe(",");
      prefsC = syncCRetry.resolvedPreferences ?? prefsC;
    }
    expect(mockState.writes).toHaveLength(0);
    expect(devC.readPrefRow()).toMatchObject({
      displayName: "Fatkhul Studio",
      argSeparator: ",",
      theme: "light",
    });
  });

  it("persists and merges learnerProfile, completedLabs, placementBonus, and lab XP in public.users", async () => {
    mockState.applyWritesToCloud = true;
    mockState.cloudRows.users = {
      id: "user-uuid-1",
      email: "fatkhul@barcell.dev",
      display_name: "Fatkhul Barri",
      arg_separator: ";",
      os_keymap: "mac",
      theme: "light",
      audio_enabled: false,
      reduced_motion: false,
      selected_tier: 3,
      preferred_mode: "tutorial",
      onboarding_completed: true,
      learner_profile_updated_at: "2026-12-08T10:00:00Z",
      completed_labs: ["lab-pivot-01"],
      placement_bonus: { pivot_analytics: 80 },
    };

    const res = await postSyncMerge(
      new Request("http://localhost/api/sync/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientSyncId: "sync-profile-labs-001",
          bundle: {
            progress: {},
            workbooks: {},
            drillItems: {},
            dojoRecords: {},
            activityLog: {},
            preferences: {
              argSeparator: ";",
              osKeymap: "mac",
              theme: "light",
              audioEnabled: false,
              reducedMotion: false,
              displayName: "Fatkhul Barri",
            },
            learnerProfile: {
              onboardingCompleted: true,
              selectedTier: 5,
              preferredMode: "challenge",
              updatedAt: "2026-12-09T12:00:00Z",
            },
            completedLabs: ["lab-pq-01"],
            placementBonus: { data_cleaning: 75, pivot_analytics: 60 },
            mockExamSessions: [
              {
                localExamId: "exam-barcell-seed-1",
                seed: "BARCELL-SEED-1",
                scorePct: 89,
                starsBreakdown: { "t1-komisi-absolut-f4": 3 },
                radarSnapshot: { formulas: 92 },
                completedAt: "2026-12-10T10:00:00.000Z",
              },
            ],
          },
        }),
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.merged.learnerProfile).toEqual({
      onboardingCompleted: true,
      selectedTier: 5,
      preferredMode: "challenge",
      updatedAt: "2026-12-09T12:00:00.000Z",
    });
    expect(data.merged.completedLabs).toEqual(["lab-pivot-01", "lab-pq-01"]);
    expect(data.merged.placementBonus).toEqual({ pivot_analytics: 80, data_cleaning: 75 });
    expect(data.merged.mockExamSessions).toHaveLength(1);
    // 20 XP (2 stars) + 50 XP (2 labs) + 25 XP (passed mock exam)
    expect(data.summary.xpTotal).toBe(95);

    expect(mockState.cloudRows.users).toMatchObject({
      selected_tier: 5,
      preferred_mode: "challenge",
      onboarding_completed: true,
      learner_profile_updated_at: "2026-12-09T12:00:00.000Z",
      completed_labs: ["lab-pivot-01", "lab-pq-01"],
      placement_bonus: { pivot_analytics: 80, data_cleaning: 75 },
      xp_total: 95,
    });
    const examWrite = mockState.writes.find((w) => w.table === "mock_exam_sessions");
    expect(examWrite?.op).toBe("upsert");
  });

  it("assigns unique placeholder email and preserves registered displayName for new multi-user signups", async () => {
    mockState.applyWritesToCloud = true;
    const prevUser = mockState.user;
    try {
      mockState.user = {
        id: "anon-user-uuid-9",
        email: "",
        user_metadata: { full_name: "Rina Analis" },
      } as unknown as { id: string; email: string };
      mockState.cloudRows.user_mission_progress = [];
      mockState.cloudRows.saved_workbooks = [];
      mockState.cloudRows.daily_activity_log = [];
      mockState.cloudRows.users = {
        id: "anon-user-uuid-9",
        email: "anon-user-uuid-9@local.barcell",
        display_name: "Rina Analis",
        arg_separator: ";",
        os_keymap: "mac",
        theme: "light",
        audio_enabled: false,
        reduced_motion: false,
        preferences_updated_at: null,
      };

      const res = await postSyncMerge(
        new Request("http://localhost/api/sync/merge", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientSyncId: "sync-new-user-rina-1",
            bundle: {
              progress: {
                "t0-anatomi-sel-aritmatika": {
                  missionId: "t0-anatomi-sel-aritmatika",
                  bestStars: 3,
                  bestEfficiencyScore: 100,
                  attemptsCount: 1,
                  lastAttemptAt: "2026-12-11T10:00:00Z",
                },
              },
              workbooks: {},
              drillItems: {},
              dojoRecords: {},
              activityLog: {},
              preferences: {
                argSeparator: ";",
                osKeymap: "mac",
                theme: "dark",
                audioEnabled: false,
                reducedMotion: false,
                displayName: "Pelajar Barcell",
                updatedAt: "2026-12-11T10:01:00Z",
              },
            },
          }),
        })
      );

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.ok).toBe(true);
      expect(data.merged.preferences.displayName).toBe("Rina Analis");
      expect(data.merged.preferences.theme).toBe("dark");
      expect(mockState.cloudRows.users).toMatchObject({
        id: "anon-user-uuid-9",
        email: "anon-user-uuid-9@local.barcell",
        display_name: "Rina Analis",
        theme: "dark",
        xp_total: 30,
      });
    } finally {
      mockState.user = prevUser;
    }
  });
});
