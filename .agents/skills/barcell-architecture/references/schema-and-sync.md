# Barcell Personal Schema, Local-First Sync & Execution Bounds Reference

Authoritative source: [`PRD.md §10`–`§12`](../../../../PRD.md).

## 1. Drizzle ORM Personal Table Map (`PostgreSQL` / Supabase)

Zero commercial (`subscriptions`, `billing_events`) or B2B (`organizations`, `cohorts`) tables exist in Barcell.

| Table | Primary Key / Unique | Critical Columns & Constraints |
|---|---|---|
| `users` | `id (uuid PK)` | `email (unique)`, `display_name`, `arg_separator (','\|';')`, `os_keymap ('win'\|'mac')`, `theme ('light'\|'dark'\|'system')`, `audio_enabled (bool default false)`, `reduced_motion (bool default false)`, `preferences_updated_at (timestamptz nullable)`, `xp_total (int default 0)`, `streak_current (int default 0)`, `longest_streak (int default 0)`, `updated_at` |
| `sync_logs` | `client_sync_id (uuid PK)` | `user_id (FK)`, `summary_json (jsonb)`, `processed_at` |
| `user_mission_progress` | `PK(user_id, mission_id)` | `best_stars (smallint 0..3)`, `best_efficiency_score (int)`, `attempts_count (int)`, `first_completed_at`, `last_attempt_at` |
| `mission_attempts` | `id (uuid PK)`, `unique(user_id, local_attempt_id)` | `user_id (FK)`, `local_attempt_id`, `mission_id`, `submitted_formulas (jsonb)`, `ast_diagnostics (jsonb)`, `stars_earned (smallint)`, `duration_ms (int)`, `hints_used (smallint)`, `created_at` |
| `spaced_repetition_items` | `PK(user_id, concept_key)` | `stability (float)`, `interval_days (int)`, `next_review_at`, `last_quality` |
| `saved_workbooks` | `id (uuid PK)` | `user_id (FK)`, `mission_id`, `snapshot_json (jsonb)`, `snapshot_hash`, `is_conflict_archive (bool default false)`, `updated_at` |
| `dojo_records` | `PK(user_id, arena_slug)` | `best_score (int)`, `best_combo (int)`, `best_time_ms (int)`, `accuracy_pct (int)`, `updated_at` |
| `mock_exam_sessions` | `id (uuid PK)` | `user_id (FK)`, `seed (text)`, `score_pct (int)`, `stars_breakdown (jsonb)`, `radar_snapshot (jsonb)`, `completed_at` |

## 2. Local-First `IndexedDB` Stores (`barcell_sandbox_v1`)

Dexie database `barcell_sandbox_v1`:
- `progress`: keyed by `missionId` (`bestStars`, `bestEfficiencyScore`, `attemptsCount`, `firstCompletedAt`, `lastAttemptAt`)
- `attempts`: keyed by `localAttemptId` (`missionId`, `starsEarned`, `durationMs`, `hintsUsed`, `createdAt`)
- `workbooks`: keyed by `missionId` (`snapshot`, `snapshotHash`, `updatedAt`)
- `drillItems`: keyed by `conceptKey` (`stability`, `intervalDays`, `nextReviewAt`, `lastQuality`, `reviewCount`)
- `activityLog`: keyed by `dateKey` (`YYYY-MM-DD`, `xpEarned`, `sessionsCount`)
- `dojoRecords`: keyed by `arenaSlug` (`bestScore`, `bestCombo`, `bestTimeMs`, `accuracyPct`, `updatedAt`)
- `preferences`: singleton `'me'` (`argSeparator`, `osKeymap`, `theme`, `audioEnabled`, `reducedMotion`, `displayName`, `updatedAt?`)

## 3. Idempotent Guest-to-Cloud Merge (`POST /api/sync/merge`)

1. Check `sync_logs` for `client_sync_id`; if already present, return cached `summary_json` + current authoritative cloud `merged` bundle immediately (`HTTP 200`, 0 writes) so fresh devices retrying dropped responses still hydrate.
2. Merge deterministically:
   - **Progress:** `best_stars = max(cloud.best_stars, local.best_stars)`, `attempts_count = max(cloud.attempts_count, local.attempts_count)`.
   - **XP & Streak:** Deduplicate attempts by `local_attempt_id`, compute XP from max stars per mission (`10 * best_stars`, `2×` Boss) + unique activity log entries, compute current & longest streaks from union of dates with `xpEarned >= 15`.
   - **Workbooks:** If `local.updatedAt > cloud.updatedAt` and `snapshotHash` differs, preserve old cloud workbook with `is_conflict_archive = true` and promote local workbook.
   - **Dojo Records:** Keep `max(bestScore)`, `max(bestCombo)`, `min(bestTimeMs)`.
   - **Preferences:** Timestamp-based last-write-wins via `preferences.updatedAt` / `users.preferences_updated_at`; untouched fresh-device defaults (no `updatedAt`) never clobber cloud preferences.
3. Persist `client_sync_id` in `sync_logs` and return merge summary.

## 4. Supabase RLS Policy Template

```sql
ALTER TABLE user_mission_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "barcell_own_progress" ON user_mission_progress
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
```

Apply the identical `auth.uid() = user_id` policy to every table in `supabase/migrations/0001_barcell_personal_schema.sql`.
