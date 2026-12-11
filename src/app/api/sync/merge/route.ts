import { NextResponse } from "next/server";
import { z } from "zod";
import type { SkillAxis, SkillTierLevel, UserPreferences } from "@/lib/engine/types";
import {
  mergeLocalAndCloudState,
  parseIsoTimestampMs,
  type SyncStateBundle,
} from "@/lib/sync/merge-logic";
import {
  createServerSupabaseClient,
  isServerSupabaseConfigured,
} from "@/lib/supabase/server";

type ServerSupabaseClient = NonNullable<
  Awaited<ReturnType<typeof createServerSupabaseClient>>
>;

const optionalIsoTimestampSchema = z
  .union([
    z
      .string()
      .refine(
        (val) => parseIsoTimestampMs(val) !== null,
        "Timestamp updatedAt tidak valid"
      ),
    z.null(),
  ])
  .optional()
  .transform((val) => {
    const ms = parseIsoTimestampMs(val);
    return ms !== null ? new Date(ms).toISOString() : undefined;
  });

const syncRequestSchema = z.object({
  clientSyncId: z.string().min(4).max(128),
  bundle: z.object({
    progress: z.record(z.any()),
    workbooks: z.record(z.any()),
    drillItems: z.record(z.any()),
    dojoRecords: z.record(z.any()),
    activityLog: z.record(z.any()),
    preferences: z.object({
      argSeparator: z.enum([",", ";"]),
      osKeymap: z.enum(["win", "mac"]),
      theme: z.enum(["light", "dark", "system"]),
      audioEnabled: z.boolean(),
      reducedMotion: z.boolean(),
      displayName: z.string(),
      updatedAt: optionalIsoTimestampSchema,
    }),
    learnerProfile: z
      .object({
        onboardingCompleted: z.boolean(),
        selectedTier: z.number().int().min(0).max(5),
        preferredMode: z.enum(["tutorial", "challenge"]),
        updatedAt: optionalIsoTimestampSchema,
      })
      .optional(),
    completedLabs: z.array(z.string()).optional(),
    placementBonus: z.record(z.number().min(0).max(100)).optional(),
    mockExamSessions: z
      .array(
        z.object({
          localExamId: z.string().min(3).max(128),
          seed: z.string().min(1).max(64),
          scorePct: z.number().int().min(0).max(100),
          starsBreakdown: z.record(z.number().int().min(0).max(3)),
          radarSnapshot: z.record(z.number().min(0).max(100)),
          completedAt: z.string(),
        })
      )
      .optional(),
  }),
});

async function loadCloudBundle(
  supabase: ServerSupabaseClient,
  userId: string,
  fallbackPreferences: UserPreferences,
  authDisplayNameHint?: string
): Promise<
  | {
      ok: true;
      cloudBundle: SyncStateBundle;
      activeWorkbookIdByMission: Map<string, string>;
    }
  | { ok: false; errorMessage: string }
> {
  const [userRes, progRes, wbRes, drillRes, dojoRes, actRes, examRes] = await Promise.all([
    supabase.from("users").select("*").eq("id", userId).maybeSingle(),
    supabase.from("user_mission_progress").select("*").eq("user_id", userId),
    supabase
      .from("saved_workbooks")
      .select("*")
      .eq("user_id", userId)
      .eq("is_conflict_archive", false),
    supabase.from("spaced_repetition_items").select("*").eq("user_id", userId),
    supabase.from("dojo_records").select("*").eq("user_id", userId),
    supabase.from("daily_activity_log").select("*").eq("user_id", userId),
    supabase.from("mock_exam_sessions").select("*").eq("user_id", userId),
  ]);

  const readErr =
    userRes.error ||
    progRes.error ||
    wbRes.error ||
    drillRes.error ||
    dojoRes.error ||
    actRes.error ||
    examRes.error;
  if (readErr) {
    return { ok: false, errorMessage: readErr.message };
  }

  const activeWorkbookIdByMission = new Map<string, string>();
  for (const w of wbRes.data ?? []) {
    if (w.mission_id && w.id) {
      activeWorkbookIdByMission.set(w.mission_id, w.id);
    }
  }

  const cloudUser = userRes.data;
  const rawCloudPrefsTs =
    cloudUser?.preferences_updated_at instanceof Date
      ? cloudUser.preferences_updated_at.toISOString()
      : typeof cloudUser?.preferences_updated_at === "string"
        ? cloudUser.preferences_updated_at
        : null;
  const cloudPrefsMs = parseIsoTimestampMs(rawCloudPrefsTs);
  const cloudPrefsUpdatedAt =
    cloudPrefsMs !== null ? new Date(cloudPrefsMs).toISOString() : undefined;

  const rawCloudProfileTs =
    cloudUser?.learner_profile_updated_at instanceof Date
      ? cloudUser.learner_profile_updated_at.toISOString()
      : typeof cloudUser?.learner_profile_updated_at === "string"
        ? cloudUser.learner_profile_updated_at
        : null;
  const cloudProfileMs = parseIsoTimestampMs(rawCloudProfileTs);
  const cloudProfileUpdatedAt =
    cloudProfileMs !== null ? new Date(cloudProfileMs).toISOString() : undefined;

  const cloudCompletedLabs = Array.isArray(cloudUser?.completed_labs)
    ? cloudUser.completed_labs.filter((x: unknown): x is string => typeof x === "string")
    : [];

  const cloudPlacementBonus: Partial<Record<SkillAxis, number>> = {};
  if (
    cloudUser?.placement_bonus &&
    typeof cloudUser.placement_bonus === "object" &&
    !Array.isArray(cloudUser.placement_bonus)
  ) {
    for (const [axis, val] of Object.entries(
      cloudUser.placement_bonus as Record<string, unknown>
    )) {
      if (typeof val === "number" && Number.isFinite(val)) {
        cloudPlacementBonus[axis as SkillAxis] = Math.min(100, Math.max(0, val));
      }
    }
  }

  const cloudBundle: SyncStateBundle = {
    progress: Object.fromEntries(
      (progRes.data ?? []).map((r) => [
        r.mission_id,
        {
          missionId: r.mission_id,
          bestStars: r.best_stars,
          bestEfficiencyScore: r.best_efficiency_score,
          attemptsCount: r.attempts_count,
          firstCompletedAt: r.first_completed_at ?? undefined,
          lastAttemptAt: r.last_attempt_at,
        },
      ])
    ),
    workbooks: Object.fromEntries(
      (wbRes.data ?? []).map((w) => [
        w.mission_id,
        {
          missionId: w.mission_id,
          snapshot: w.snapshot_json,
          snapshotHash: w.snapshot_hash,
          updatedAt: w.updated_at,
        },
      ])
    ),
    drillItems: Object.fromEntries(
      (drillRes.data ?? []).map((d) => [
        d.concept_key,
        {
          conceptKey: d.concept_key,
          stability: d.stability,
          intervalDays: d.interval_days,
          nextReviewAt: d.next_review_at,
          lastQuality: d.last_quality,
          reviewCount: d.review_count,
        },
      ])
    ),
    dojoRecords: Object.fromEntries(
      (dojoRes.data ?? []).map((r) => [
        r.arena_slug,
        {
          arenaSlug: r.arena_slug,
          bestScore: r.best_score,
          bestCombo: r.best_combo,
          bestTimeMs: r.best_time_ms,
          accuracyPct: r.accuracy_pct,
          updatedAt: r.updated_at,
        },
      ])
    ),
    activityLog: Object.fromEntries(
      (actRes.data ?? []).map((a) => [
        a.date_key,
        {
          dateKey: a.date_key,
          xpEarned: a.xp_earned,
          sessionsCount: a.sessions_count,
        },
      ])
    ),
    preferences: cloudUser
      ? {
          argSeparator: cloudUser.arg_separator === "," ? "," : ";",
          osKeymap: cloudUser.os_keymap === "win" ? "win" : "mac",
          theme:
            cloudUser.theme === "dark" || cloudUser.theme === "system"
              ? cloudUser.theme
              : "light",
          audioEnabled: Boolean(cloudUser.audio_enabled),
          reducedMotion: Boolean(cloudUser.reduced_motion),
          displayName:
            typeof cloudUser.display_name === "string"
              ? cloudUser.display_name
              : authDisplayNameHint || fallbackPreferences.displayName,
          ...(cloudPrefsUpdatedAt ? { updatedAt: cloudPrefsUpdatedAt } : {}),
        }
      : fallbackPreferences,
    ...(cloudUser &&
    (typeof cloudUser.selected_tier === "number" ||
      typeof cloudUser.onboarding_completed === "boolean" ||
      cloudUser.preferred_mode === "challenge" ||
      cloudUser.preferred_mode === "tutorial" ||
      cloudProfileUpdatedAt !== undefined)
      ? {
          learnerProfile: {
            onboardingCompleted: Boolean(cloudUser.onboarding_completed),
            selectedTier: (
              typeof cloudUser.selected_tier === "number" &&
              Number.isInteger(cloudUser.selected_tier) &&
              cloudUser.selected_tier >= 0 &&
              cloudUser.selected_tier <= 5
                ? cloudUser.selected_tier
                : 0
            ) as SkillTierLevel,
            preferredMode:
              cloudUser.preferred_mode === "challenge" ? "challenge" : "tutorial",
            ...(cloudProfileUpdatedAt ? { updatedAt: cloudProfileUpdatedAt } : {}),
          },
        }
      : {}),
    ...(cloudUser ? { completedLabs: cloudCompletedLabs, placementBonus: cloudPlacementBonus } : {}),
    ...(Array.isArray(examRes.data) && examRes.data.length > 0
      ? {
          mockExamSessions: examRes.data
            .filter((e) => typeof e.local_exam_id === "string" || typeof e.id === "string")
            .map((e) => ({
              localExamId:
                typeof e.local_exam_id === "string" && e.local_exam_id.trim()
                  ? e.local_exam_id
                  : `legacy-${String(e.id)}`,
              seed: typeof e.seed === "string" ? e.seed : "BARCELL",
              scorePct: typeof e.score_pct === "number" ? e.score_pct : 0,
              starsBreakdown:
                e.stars_breakdown && typeof e.stars_breakdown === "object"
                  ? (e.stars_breakdown as Record<string, number>)
                  : {},
              radarSnapshot:
                e.radar_snapshot && typeof e.radar_snapshot === "object"
                  ? (e.radar_snapshot as Partial<Record<SkillAxis, number>>)
                  : {},
              completedAt:
                typeof e.completed_at === "string"
                  ? e.completed_at
                  : new Date(0).toISOString(),
            })),
        }
      : {}),
    processedSyncIds: [],
  };

  return { ok: true, cloudBundle, activeWorkbookIdByMission };
}

export async function POST(req: Request) {
  try {
    let json: unknown;
    try {
      json = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Payload JSON sinkronisasi tidak valid" },
        { status: 400 }
      );
    }

    const parsed = syncRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload sinkronisasi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { clientSyncId, bundle } = parsed.data;

    if (!isServerSupabaseConfigured()) {
      return NextResponse.json(
        {
          mode: "local_only",
          message: "Supabase belum dikonfigurasi di .env.local. Progres tetap tersimpan aman di Local Sandbox.",
        },
        { status: 200 }
      );
    }

    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: "Supabase client unavailable" }, { status: 503 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Login diperlukan untuk sinkronisasi cloud." }, { status: 401 });
    }

    // 1. Idempotency Gate
    const { data: existingLog, error: syncLogErr } = await supabase
      .from("sync_logs")
      .select("summary_json")
      .eq("client_sync_id", clientSyncId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (syncLogErr) {
      return NextResponse.json(
        { error: `Gagal memeriksa riwayat sinkronisasi: ${syncLogErr.message}` },
        { status: 500 }
      );
    }

    const authMeta = (user as { user_metadata?: Record<string, unknown> }).user_metadata;
    const rawAuthName =
      typeof authMeta?.full_name === "string"
        ? authMeta.full_name.trim()
        : typeof authMeta?.name === "string"
          ? authMeta.name.trim()
          : "";
    const authDisplayNameHint = rawAuthName ? rawAuthName.slice(0, 60) : undefined;

    // 2. Fetch existing personal cloud state (needed for both merge and idempotent replay hydration)
    const cloudLoad = await loadCloudBundle(supabase, user.id, bundle.preferences, authDisplayNameHint);
    if (!cloudLoad.ok) {
      return NextResponse.json(
        { error: `Gagal membaca data cloud: ${cloudLoad.errorMessage}` },
        { status: 500 }
      );
    }

    if (existingLog?.summary_json) {
      return NextResponse.json({
        ok: true,
        summary: { ...existingLog.summary_json, idempotentReplay: true },
        merged: cloudLoad.cloudBundle,
      });
    }

    const { cloudBundle, activeWorkbookIdByMission } = cloudLoad;

    const mergeResult = mergeLocalAndCloudState(
      bundle as SyncStateBundle,
      cloudBundle,
      clientSyncId
    );

    const placeholderNames = new Set(["Pelajar Barcell", "Barcell Learner"]);
    const currentMergedName = mergeResult.merged.preferences.displayName;
    const resolvedDisplayName =
      placeholderNames.has(currentMergedName.trim()) &&
      cloudBundle.preferences.displayName &&
      !placeholderNames.has(cloudBundle.preferences.displayName.trim())
        ? cloudBundle.preferences.displayName.trim()
        : currentMergedName;
    mergeResult.merged.preferences.displayName = resolvedDisplayName;

    const safeEmail =
      typeof user.email === "string" && user.email.trim().length > 0
        ? user.email.trim()
        : `${user.id}@local.barcell`;

    const assertWriteOk = (label: string, res: { error?: { message: string } | null }) => {
      if (res.error) {
        throw new Error(`Gagal menyimpan ${label}: ${res.error.message}`);
      }
    };

    // 3. Upsert personal user profile & ALL merged tables
    assertWriteOk(
      "users",
      await supabase.from("users").upsert(
        {
          id: user.id,
          email: safeEmail,
          display_name: resolvedDisplayName,
          arg_separator: mergeResult.merged.preferences.argSeparator,
          os_keymap: mergeResult.merged.preferences.osKeymap,
          theme: mergeResult.merged.preferences.theme,
          audio_enabled: mergeResult.merged.preferences.audioEnabled,
          reduced_motion: mergeResult.merged.preferences.reducedMotion,
          preferences_updated_at: mergeResult.merged.preferences.updatedAt ?? null,
          selected_tier: mergeResult.merged.learnerProfile?.selectedTier ?? 0,
          preferred_mode: mergeResult.merged.learnerProfile?.preferredMode ?? "tutorial",
          onboarding_completed: mergeResult.merged.learnerProfile?.onboardingCompleted ?? false,
          learner_profile_updated_at: mergeResult.merged.learnerProfile?.updatedAt ?? null,
          completed_labs: mergeResult.merged.completedLabs ?? [],
          placement_bonus: mergeResult.merged.placementBonus ?? {},
          xp_total: mergeResult.summary.xpTotal,
          streak_current: mergeResult.summary.streakCurrent,
          longest_streak: mergeResult.summary.longestStreak,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
    );

    const progRows = Object.values(mergeResult.merged.progress).map((p) => ({
      user_id: user.id,
      mission_id: p.missionId,
      best_stars: p.bestStars,
      best_efficiency_score: p.bestEfficiencyScore,
      attempts_count: p.attemptsCount,
      first_completed_at: p.firstCompletedAt ?? null,
      last_attempt_at: p.lastAttemptAt,
    }));
    if (progRows.length > 0) {
      assertWriteOk(
        "user_mission_progress",
        await supabase
          .from("user_mission_progress")
          .upsert(progRows, { onConflict: "user_id,mission_id" })
      );
    }

    const drillRows = Object.values(mergeResult.merged.drillItems).map((d) => ({
      user_id: user.id,
      concept_key: d.conceptKey,
      stability: d.stability,
      interval_days: d.intervalDays,
      next_review_at: d.nextReviewAt,
      last_quality: d.lastQuality,
      review_count: d.reviewCount,
    }));
    if (drillRows.length > 0) {
      assertWriteOk(
        "spaced_repetition_items",
        await supabase
          .from("spaced_repetition_items")
          .upsert(drillRows, { onConflict: "user_id,concept_key" })
      );
    }

    const dojoRows = Object.values(mergeResult.merged.dojoRecords).map((r) => ({
      user_id: user.id,
      arena_slug: r.arenaSlug,
      best_score: r.bestScore,
      best_combo: r.bestCombo,
      best_time_ms: r.bestTimeMs,
      accuracy_pct: r.accuracyPct,
      updated_at: r.updatedAt,
    }));
    if (dojoRows.length > 0) {
      assertWriteOk(
        "dojo_records",
        await supabase
          .from("dojo_records")
          .upsert(dojoRows, { onConflict: "user_id,arena_slug" })
      );
    }

    const actRows = Object.values(mergeResult.merged.activityLog).map((a) => ({
      user_id: user.id,
      date_key: a.dateKey,
      xp_earned: a.xpEarned,
      sessions_count: a.sessionsCount,
    }));
    if (actRows.length > 0) {
      assertWriteOk(
        "daily_activity_log",
        await supabase
          .from("daily_activity_log")
          .upsert(actRows, { onConflict: "user_id,date_key" })
      );
    }

    const examRows = (mergeResult.merged.mockExamSessions ?? []).map((e) => ({
      user_id: user.id,
      local_exam_id: e.localExamId,
      seed: e.seed,
      score_pct: e.scorePct,
      stars_breakdown: e.starsBreakdown,
      radar_snapshot: e.radarSnapshot,
      completed_at: e.completedAt,
    }));
    if (examRows.length > 0) {
      assertWriteOk(
        "mock_exam_sessions",
        await supabase
          .from("mock_exam_sessions")
          .upsert(examRows, { onConflict: "user_id,local_exam_id" })
      );
    }

    // Upsert active saved_workbooks (update existing active row by id, or insert new)
    for (const wb of Object.values(mergeResult.merged.workbooks)) {
      const existingId = activeWorkbookIdByMission.get(wb.missionId);
      if (existingId) {
        assertWriteOk(
          `saved_workbooks(${wb.missionId})`,
          await supabase
            .from("saved_workbooks")
            .update({
              snapshot_json: wb.snapshot,
              snapshot_hash: wb.snapshotHash,
              updated_at: wb.updatedAt,
            })
            .eq("id", existingId)
            .eq("user_id", user.id)
        );
      } else {
        assertWriteOk(
          `saved_workbooks(${wb.missionId})`,
          await supabase.from("saved_workbooks").insert({
            user_id: user.id,
            mission_id: wb.missionId,
            snapshot_json: wb.snapshot,
            snapshot_hash: wb.snapshotHash,
            is_conflict_archive: false,
            updated_at: wb.updatedAt,
          })
        );
      }
    }

    if (mergeResult.conflictArchives.length > 0) {
      assertWriteOk(
        "saved_workbooks_conflict_archives",
        await supabase.from("saved_workbooks").insert(
          mergeResult.conflictArchives.map((c) => ({
            user_id: user.id,
            mission_id: c.missionId,
            snapshot_json: c.snapshot,
            snapshot_hash: c.snapshotHash,
            is_conflict_archive: true,
            updated_at: c.updatedAt,
          }))
        )
      );
    }

    assertWriteOk(
      "sync_logs",
      await supabase.from("sync_logs").insert({
        client_sync_id: clientSyncId,
        user_id: user.id,
        summary_json: mergeResult.summary,
      })
    );

    return NextResponse.json({
      ok: true,
      summary: mergeResult.summary,
      merged: mergeResult.merged,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync gagal" },
      { status: 500 }
    );
  }
}
