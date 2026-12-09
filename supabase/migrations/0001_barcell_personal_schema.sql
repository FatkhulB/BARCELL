-- Barcell Personal Bootcamp & Cloud Sync Schema (Opsi B)
-- Zero commercial billing / subscription / B2B tables.
-- Safe to run idempotently in your personal Supabase SQL Editor on fresh or existing databases.

create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null default 'Fatkhul Barri',
  arg_separator text not null default ';' check (arg_separator in (',', ';')),
  os_keymap text not null default 'mac' check (os_keymap in ('win', 'mac')),
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  audio_enabled boolean not null default false,
  reduced_motion boolean not null default false,
  preferences_updated_at timestamptz,
  xp_total integer not null default 0,
  streak_current integer not null default 0,
  longest_streak integer not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.users
  add column if not exists preferences_updated_at timestamptz;

create table if not exists public.sync_logs (
  client_sync_id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  summary_json jsonb not null,
  processed_at timestamptz not null default now()
);

create table if not exists public.user_mission_progress (
  user_id uuid not null references public.users(id) on delete cascade,
  mission_id text not null,
  best_stars smallint not null default 0 check (best_stars between 0 and 3),
  best_efficiency_score integer not null default 0,
  attempts_count integer not null default 0,
  first_completed_at timestamptz,
  last_attempt_at timestamptz not null default now(),
  primary key (user_id, mission_id)
);

create table if not exists public.mission_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  local_attempt_id text not null,
  mission_id text not null,
  submitted_formulas jsonb not null default '{}'::jsonb,
  ast_diagnostics jsonb not null default '[]'::jsonb,
  stars_earned smallint not null default 0,
  duration_ms integer not null default 0,
  hints_used smallint not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, local_attempt_id)
);

create table if not exists public.spaced_repetition_items (
  user_id uuid not null references public.users(id) on delete cascade,
  concept_key text not null,
  stability real not null default 1,
  interval_days integer not null default 1,
  next_review_at timestamptz not null default now(),
  last_quality text not null default 'slow_correct',
  review_count integer not null default 0,
  primary key (user_id, concept_key)
);

create table if not exists public.saved_workbooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  mission_id text not null,
  snapshot_json jsonb not null,
  snapshot_hash text not null,
  is_conflict_archive boolean not null default false,
  updated_at timestamptz not null default now()
);

create unique index if not exists saved_workbooks_active_uniq
  on public.saved_workbooks (user_id, mission_id)
  where (is_conflict_archive = false);

create table if not exists public.dojo_records (
  user_id uuid not null references public.users(id) on delete cascade,
  arena_slug text not null,
  best_score integer not null default 0,
  best_combo integer not null default 0,
  best_time_ms integer not null default 0,
  accuracy_pct integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, arena_slug)
);

create table if not exists public.daily_activity_log (
  user_id uuid not null references public.users(id) on delete cascade,
  date_key text not null,
  xp_earned integer not null default 0,
  sessions_count integer not null default 0,
  primary key (user_id, date_key)
);

create table if not exists public.mock_exam_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  seed text not null,
  score_pct integer not null,
  stars_breakdown jsonb not null,
  radar_snapshot jsonb not null,
  completed_at timestamptz not null default now()
);

-- === ROW-LEVEL SECURITY (Strict personal isolation: auth.uid() = user_id) ===
alter table public.users enable row level security;
alter table public.sync_logs enable row level security;
alter table public.user_mission_progress enable row level security;
alter table public.mission_attempts enable row level security;
alter table public.spaced_repetition_items enable row level security;
alter table public.saved_workbooks enable row level security;
alter table public.dojo_records enable row level security;
alter table public.daily_activity_log enable row level security;
alter table public.mock_exam_sessions enable row level security;

drop policy if exists "barcell_own_user" on public.users;
create policy "barcell_own_user" on public.users
  for all using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "barcell_own_sync_logs" on public.sync_logs;
create policy "barcell_own_sync_logs" on public.sync_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "barcell_own_progress" on public.user_mission_progress;
create policy "barcell_own_progress" on public.user_mission_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "barcell_own_attempts" on public.mission_attempts;
create policy "barcell_own_attempts" on public.mission_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "barcell_own_fsrs" on public.spaced_repetition_items;
create policy "barcell_own_fsrs" on public.spaced_repetition_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "barcell_own_workbooks" on public.saved_workbooks;
create policy "barcell_own_workbooks" on public.saved_workbooks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "barcell_own_dojo" on public.dojo_records;
create policy "barcell_own_dojo" on public.dojo_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "barcell_own_activity" on public.daily_activity_log;
create policy "barcell_own_activity" on public.daily_activity_log
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "barcell_own_mock_exams" on public.mock_exam_sessions;
create policy "barcell_own_mock_exams" on public.mock_exam_sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
