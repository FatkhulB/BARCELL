import { beforeEach, describe, expect, it, vi } from "vitest";

const mockLbState = {
  configured: true,
  user: null as { id: string; email: string } | null,
  rows: [] as Array<Record<string, unknown>>,
  queryError: null as string | null,
};

function makeFakeSupabase() {
  return {
    auth: {
      async getUser() {
        return { data: { user: mockLbState.user } };
      },
    },
    from(table: string) {
      let tierEq: number | null = null;
      const chain = {
        select() {
          return chain;
        },
        eq(col: string, val: unknown) {
          if (col === "selected_tier" && typeof val === "number") {
            tierEq = val;
          }
          return chain;
        },
        order() {
          return chain;
        },
        limit() {
          return chain;
        },
        then(
          resolve: (res: {
            data: Array<Record<string, unknown>> | null;
            error: { message: string } | null;
          }) => void
        ) {
          if (mockLbState.queryError) {
            resolve({ data: null, error: { message: mockLbState.queryError } });
            return;
          }
          if (table !== "leaderboard_entries") {
            resolve({ data: [], error: null });
            return;
          }
          const filtered =
            tierEq === null
              ? mockLbState.rows
              : mockLbState.rows.filter((r) => r.selected_tier === tierEq);
          resolve({ data: filtered, error: null });
        },
      };
      return chain;
    },
  };
}

vi.mock("@/lib/supabase/server", () => ({
  isServerSupabaseConfigured: () => mockLbState.configured,
  createServerSupabaseClient: async () => (mockLbState.configured ? makeFakeSupabase() : null),
}));

import { GET as getLeaderboard } from "../leaderboard/route";

describe("GET /api/leaderboard", () => {
  beforeEach(() => {
    mockLbState.configured = true;
    mockLbState.user = null;
    mockLbState.queryError = null;
    mockLbState.rows = [
      {
        user_id: "uuid-pro-1",
        display_name: "Fatkhul Barri",
        selected_tier: 5,
        xp_total: 2800,
        level: 10,
        level_title: "Formula Crafter",
        streak_current: 7,
        longest_streak: 14,
        missions_completed: 22,
        total_stars: 63,
        completed_labs_count: 6,
        updated_at: "2026-12-10T10:00:00Z",
      },
      {
        user_id: "uuid-mid-2",
        display_name: "Dina Analitik",
        selected_tier: 3,
        xp_total: 950,
        level: 5,
        level_title: "Range Runner",
        streak_current: 12,
        longest_streak: 12,
        missions_completed: 12,
        total_stars: 34,
        completed_labs_count: 3,
        updated_at: "2026-12-10T09:00:00Z",
      },
    ];
  });

  it("returns empty unconfigured state cleanly when Supabase env is unset", async () => {
    mockLbState.configured = false;
    const res = await getLeaderboard(new Request("http://localhost/api/leaderboard"));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({
      configured: false,
      entries: [],
      currentUserEntry: null,
      totalPlayers: 0,
      signedInEmail: null,
    });
  });

  it("returns ranked non-PII entries (never exposing raw user_id) and highlights current user", async () => {
    mockLbState.user = { id: "uuid-pro-1", email: "fatkhul@barcell.dev" };
    const res = await getLeaderboard(
      new Request("http://localhost/api/leaderboard?sort=xp&limit=10")
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.configured).toBe(true);
    expect(data.totalPlayers).toBe(2);
    expect(data.signedInEmail).toBe("fatkhul@barcell.dev");
    expect(data.entries[0]).toMatchObject({
      rank: 1,
      displayName: "Fatkhul Barri",
      level: 10,
      levelTitle: "Formula Crafter",
      xpTotal: 2800,
      isCurrentUser: true,
    });
    expect(data.entries[0]).not.toHaveProperty("user_id");
    expect(data.entries[1]).toMatchObject({
      rank: 2,
      displayName: "Dina Analitik",
      isCurrentUser: false,
    });
    expect(data.currentUserEntry?.rank).toBe(1);
  });

  it("applies tier filter and streak sort order accurately", async () => {
    const streakRes = await getLeaderboard(
      new Request("http://localhost/api/leaderboard?sort=streak")
    );
    const streakData = await streakRes.json();
    expect(streakData.entries[0].displayName).toBe("Dina Analitik");

    const tierRes = await getLeaderboard(
      new Request("http://localhost/api/leaderboard?tier=3")
    );
    const tierData = await tierRes.json();
    expect(tierData.totalPlayers).toBe(1);
    expect(tierData.entries[0].displayName).toBe("Dina Analitik");
  });

  it("identifies anonymous / email-less multi-user accounts cleanly by user_id", async () => {
    mockLbState.user = { id: "uuid-mid-2", email: "", is_anonymous: true } as unknown as {
      id: string;
      email: string;
    };
    const res = await getLeaderboard(new Request("http://localhost/api/leaderboard"));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.signedInUserId).toBe("uuid-mid-2");
    expect(data.isAnonymous).toBe(true);
    expect(data.currentUserEntry?.displayName).toBe("Dina Analitik");
    expect(data.currentUserEntry?.isCurrentUser).toBe(true);
  });
});
