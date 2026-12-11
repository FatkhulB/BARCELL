import { NextResponse } from "next/server";
import type { SkillTierLevel } from "@/lib/engine/types";
import {
  rankLeaderboardEntries,
  type LeaderboardSortKey,
  type RawLeaderboardEntry,
} from "@/lib/leaderboard/ranking";
import {
  createServerSupabaseClient,
  isServerSupabaseConfigured,
} from "@/lib/supabase/server";

interface LeaderboardDbRow {
  user_id: string;
  display_name: string;
  selected_tier: number;
  xp_total: number;
  level: number;
  level_title: string;
  streak_current: number;
  longest_streak: number;
  missions_completed: number;
  total_stars: number;
  completed_labs_count: number;
  updated_at: string;
}

function clampTier(val: unknown): SkillTierLevel {
  if (typeof val === "number" && Number.isInteger(val) && val >= 0 && val <= 5) {
    return val as SkillTierLevel;
  }
  return 0;
}

function parseTierParam(raw: string | null): SkillTierLevel | "all" {
  if (raw === null || raw === "all" || raw === "") return "all";
  const parsed = Number(raw);
  if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 5) {
    return parsed as SkillTierLevel;
  }
  return "all";
}

function parseSortParam(raw: string | null): LeaderboardSortKey {
  if (raw === "streak" || raw === "stars") return raw;
  return "xp";
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const tierFilter = parseTierParam(url.searchParams.get("tier"));
    const sortBy = parseSortParam(url.searchParams.get("sort"));
    const rawLimit = Number(url.searchParams.get("limit") ?? "50");
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(100, Math.round(rawLimit)) : 50;

    if (!isServerSupabaseConfigured()) {
      return NextResponse.json({
        configured: false,
        entries: [],
        currentUserEntry: null,
        totalPlayers: 0,
        signedInEmail: null,
      });
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({
        configured: false,
        entries: [],
        currentUserEntry: null,
        totalPlayers: 0,
        signedInEmail: null,
      });
    }

    let currentUserId: string | null = null;
    let signedInEmail: string | null = null;
    let isAnonymous = false;
    try {
      const { data: authData } = await supabase.auth.getUser();
      currentUserId = authData.user?.id ?? null;
      signedInEmail = authData.user?.email ?? null;
      isAnonymous = Boolean((authData.user as { is_anonymous?: boolean } | null)?.is_anonymous);
    } catch {
      currentUserId = null;
      signedInEmail = null;
      isAnonymous = false;
    }

    let query = supabase
      .from("leaderboard_entries")
      .select(
        "user_id, display_name, selected_tier, xp_total, level, level_title, streak_current, longest_streak, missions_completed, total_stars, completed_labs_count, updated_at"
      );

    if (tierFilter !== "all") {
      query = query.eq("selected_tier", tierFilter);
    }

    const orderColumn =
      sortBy === "streak"
        ? "streak_current"
        : sortBy === "stars"
          ? "total_stars"
          : "xp_total";

    const { data, error } = await query
      .order(orderColumn, { ascending: false })
      .order("xp_total", { ascending: false })
      .order("updated_at", { ascending: true })
      .limit(200);

    if (error) {
      return NextResponse.json(
        { error: `Gagal memuat leaderboard: ${error.message}` },
        { status: 500 }
      );
    }

    const mappedRows: RawLeaderboardEntry[] = ((data ?? []) as LeaderboardDbRow[]).map(
      (row) => ({
        displayName:
          typeof row.display_name === "string" && row.display_name.trim().length > 0
            ? row.display_name
            : "Barcell Learner",
        selectedTier: clampTier(row.selected_tier),
        xpTotal: typeof row.xp_total === "number" ? row.xp_total : 0,
        level: typeof row.level === "number" ? row.level : 1,
        levelTitle: typeof row.level_title === "string" ? row.level_title : "Cell Rookie",
        streakCurrent: typeof row.streak_current === "number" ? row.streak_current : 0,
        longestStreak: typeof row.longest_streak === "number" ? row.longest_streak : 0,
        missionsCompleted:
          typeof row.missions_completed === "number" ? row.missions_completed : 0,
        totalStars: typeof row.total_stars === "number" ? row.total_stars : 0,
        completedLabsCount:
          typeof row.completed_labs_count === "number" ? row.completed_labs_count : 0,
        updatedAt:
          typeof row.updated_at === "string"
            ? row.updated_at
            : new Date(0).toISOString(),
        isCurrentUser: Boolean(currentUserId && row.user_id === currentUserId),
      })
    );

    const rankedAll = rankLeaderboardEntries(mappedRows, { tierFilter, sortBy });
    const currentUserEntry = rankedAll.find((r) => r.isCurrentUser) ?? null;

    return NextResponse.json({
      configured: true,
      entries: rankedAll.slice(0, limit),
      currentUserEntry,
      totalPlayers: rankedAll.length,
      signedInEmail,
      signedInUserId: currentUserId,
      isAnonymous,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat leaderboard" },
      { status: 500 }
    );
  }
}
