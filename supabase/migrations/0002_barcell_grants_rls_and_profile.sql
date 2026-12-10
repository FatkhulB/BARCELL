-- Barcell Personal Bootcamp: Data API Grants, Optimized RLS Policies, FK Indexes & Full Profile Sync
-- Safe to run idempotently on fresh or existing databases.

-- 1. Extend public.users with full learner profile, completed PowerLabs, and placement bonus
alter table public.users
  add column if not exists selected_tier smallint not null default 0 check (selected_tier between 0 and 5),
  add column if not exists preferred_mode text not null default 'tutorial' check (preferred_mode in ('tutorial', 'challenge')),
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists learner_profile_updated_at timestamptz,
  add column if not exists completed_labs jsonb not null default '[]'::jsonb,
  add column if not exists placement_bonus jsonb not null default '{}'::jsonb;

-- 2. Explicit schema & table Data API grants (opt-in access for authenticated & service_role; block anon)
grant usage on schema public to authenticated, service_role;

revoke select, insert, update, delete, truncate on
  public.users,
  public.sync_logs,
  public.user_mission_progress,
  public.mission_attempts,
  public.spaced_repetition_items,
  public.saved_workbooks,
  public.dojo_records,
  public.daily_activity_log,
  public.mock_exam_sessions
from anon, public;

grant select, insert, update, delete on
  public.users,
  public.sync_logs,
  public.user_mission_progress,
  public.mission_attempts,
  public.spaced_repetition_items,
  public.saved_workbooks,
  public.dojo_records,
  public.daily_activity_log,
  public.mock_exam_sessions
to authenticated, service_role;

-- 3. Covering indexes for foreign keys (resolves unindexed_foreign_keys & speeds sync queries)
create index if not exists sync_logs_user_id_idx
  on public.sync_logs (user_id);

create index if not exists mock_exam_sessions_user_id_completed_idx
  on public.mock_exam_sessions (user_id, completed_at desc);

create index if not exists saved_workbooks_user_mission_idx
  on public.saved_workbooks (user_id, mission_id);

-- 4. Optimized RLS policies: explicit TO authenticated + cached (select auth.uid()) initplan
drop policy if exists "barcell_own_user" on public.users;
create policy "barcell_own_user" on public.users
  for all
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "barcell_own_sync_logs" on public.sync_logs;
create policy "barcell_own_sync_logs" on public.sync_logs
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "barcell_own_progress" on public.user_mission_progress;
create policy "barcell_own_progress" on public.user_mission_progress
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "barcell_own_attempts" on public.mission_attempts;
create policy "barcell_own_attempts" on public.mission_attempts
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "barcell_own_fsrs" on public.spaced_repetition_items;
create policy "barcell_own_fsrs" on public.spaced_repetition_items
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "barcell_own_workbooks" on public.saved_workbooks;
create policy "barcell_own_workbooks" on public.saved_workbooks
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "barcell_own_dojo" on public.dojo_records;
create policy "barcell_own_dojo" on public.dojo_records
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "barcell_own_activity" on public.daily_activity_log;
create policy "barcell_own_activity" on public.daily_activity_log
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "barcell_own_mock_exams" on public.mock_exam_sessions;
create policy "barcell_own_mock_exams" on public.mock_exam_sessions
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
