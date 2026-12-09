import { beforeEach, describe, expect, it, vi } from "vitest";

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
  cloudRows: {
    users: null as Record<string, unknown> | null,
    user_mission_progress: [] as Array<Record<string, unknown>>,
    saved_workbooks: [] as Array<Record<string, unknown>>,
    spaced_repetition_items: [] as Array<Record<string, unknown>>,
    dojo_records: [] as Array<Record<string, unknown>>,
    daily_activity_log: [] as Array<Record<string, unknown>>,
  },
  failOnTable: null as string | null,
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
              if (table === "sync_logs") {
                return { data: mockState.existingSyncLog, error: null };
              }
              if (table === "users") {
                return { data: mockState.cloudRows.users, error: null };
              }
              return { data: null, error: null };
            },
            then(resolve: (value: { data: unknown; error: null }) => void) {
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
          return { error: null };
        },
        async insert(payload: unknown) {
          mockState.writes.push({ table, op: "insert", payload });
          if (mockState.failOnTable === table) {
            return { error: { message: `simulated ${table} insert failure` } };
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
    mockState.failOnTable = null;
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
  });
});
