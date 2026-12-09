import { NextResponse } from "next/server";
import { z } from "zod";
import { mergeLocalAndCloudState, type SyncStateBundle } from "@/lib/sync/merge-logic";
import {
  createServerSupabaseClient,
  isServerSupabaseConfigured,
} from "@/lib/supabase/server";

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
    }),
  }),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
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
    const { data: existingLog } = await supabase
      .from("sync_logs")
      .select("summary_json")
      .eq("client_sync_id", clientSyncId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existingLog?.summary_json) {
      return NextResponse.json({
        ok: true,
        summary: { ...existingLog.summary_json, idempotentReplay: true },
      });
    }

    // 2. Fetch existing personal cloud state
    const [progRes, wbRes, drillRes, dojoRes, actRes] = await Promise.all([
      supabase.from("user_mission_progress").select("*").eq("user_id", user.id),
      supabase
        .from("saved_workbooks")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_conflict_archive", false),
      supabase.from("spaced_repetition_items").select("*").eq("user_id", user.id),
      supabase.from("dojo_records").select("*").eq("user_id", user.id),
      supabase.from("daily_activity_log").select("*").eq("user_id", user.id),
    ]);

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
      preferences: bundle.preferences,
      processedSyncIds: [],
    };

    const mergeResult = mergeLocalAndCloudState(
      bundle as SyncStateBundle,
      cloudBundle,
      clientSyncId
    );

    // 3. Upsert personal user profile & merged tables
    await supabase.from("users").upsert({
      id: user.id,
      email: user.email ?? "",
      display_name: mergeResult.merged.preferences.displayName,
      arg_separator: mergeResult.merged.preferences.argSeparator,
      os_keymap: mergeResult.merged.preferences.osKeymap,
      theme: mergeResult.merged.preferences.theme,
      audio_enabled: mergeResult.merged.preferences.audioEnabled,
      reduced_motion: mergeResult.merged.preferences.reducedMotion,
      xp_total: mergeResult.summary.xpTotal,
      streak_current: mergeResult.summary.streakCurrent,
      longest_streak: mergeResult.summary.longestStreak,
      updated_at: new Date().toISOString(),
    });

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
      await supabase.from("user_mission_progress").upsert(progRows);
    }

    const actRows = Object.values(mergeResult.merged.activityLog).map((a) => ({
      user_id: user.id,
      date_key: a.dateKey,
      xp_earned: a.xpEarned,
      sessions_count: a.sessionsCount,
    }));
    if (actRows.length > 0) {
      await supabase.from("daily_activity_log").upsert(actRows);
    }

    if (mergeResult.conflictArchives.length > 0) {
      await supabase.from("saved_workbooks").insert(
        mergeResult.conflictArchives.map((c) => ({
          user_id: user.id,
          mission_id: c.missionId,
          snapshot_json: c.snapshot,
          snapshot_hash: c.snapshotHash,
          is_conflict_archive: true,
          updated_at: c.updatedAt,
        }))
      );
    }

    await supabase.from("sync_logs").insert({
      client_sync_id: clientSyncId,
      user_id: user.id,
      summary_json: mergeResult.summary,
    });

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
