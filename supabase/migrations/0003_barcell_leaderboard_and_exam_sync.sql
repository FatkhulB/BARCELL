-- Barcell Multi-User Top Leaderboard (Level, Tier & EXP) + Mock Exam Sync Support
-- Safe to run idempotently. Zero PII exposed on leaderboard_entries.

-- 1. Support idempotent Mock Exam syncing from client
alter table public.mock_exam_sessions
  add column if not exists local_exam_id text;

create unique index if not exists mock_exam_sessions_user_local_uniq
  on public.mock_exam_sessions (user_id, local_exam_id);

-- 2. Private schema for deterministic Level math & SECURITY DEFINER leaderboard sync triggers
create schema if not exists private;
revoke all on schema private from anon, authenticated, public;

create or replace function private.compute_barcell_level(xp integer)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  lvl integer := 1;
  threshold integer;
begin
  if xp is null or xp <= 0 then
    return 1;
  end if;
  while lvl < 99 loop
    threshold := round((100 * power(lvl::numeric, 1.5)))::integer;
    if threshold > xp then
      exit;
    end if;
    lvl := lvl + 1;
  end loop;
  return lvl;
end;
$$;

create or replace function private.barcell_level_title(lvl integer)
returns text
language plpgsql
immutable
set search_path = ''
as $$
begin
  if lvl >= 30 then
    return 'Barcell Architect';
  elsif lvl >= 20 then
    return 'Data Alchemist';
  elsif lvl >= 15 then
    return 'Pivot Pro';
  elsif lvl >= 10 then
    return 'Formula Crafter';
  elsif lvl >= 5 then
    return 'Range Runner';
  end if;
  return 'Cell Rookie';
end;
$$;

-- 3. Public non-PII Leaderboard projection table (no email or private prefs)
create table if not exists public.leaderboard_entries (
  user_id uuid primary key references public.users(id) on delete cascade,
  display_name text not null default 'Barcell Learner',
  selected_tier smallint not null default 0 check (selected_tier between 0 and 5),
  xp_total integer not null default 0,
  level integer not null default 1 check (level between 1 and 99),
  level_title text not null default 'Cell Rookie',
  streak_current integer not null default 0,
  longest_streak integer not null default 0,
  missions_completed integer not null default 0,
  total_stars integer not null default 0,
  completed_labs_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists leaderboard_entries_xp_rank_idx
  on public.leaderboard_entries (xp_total desc, total_stars desc, streak_current desc, updated_at asc);

create index if not exists leaderboard_entries_tier_xp_idx
  on public.leaderboard_entries (selected_tier, xp_total desc, total_stars desc, updated_at asc);

-- Read-only Data API access on leaderboard_entries; writes happen exclusively via triggers or service_role
revoke all on public.leaderboard_entries from anon, authenticated, public;
grant select on public.leaderboard_entries to anon, authenticated;
grant select, insert, update, delete on public.leaderboard_entries to service_role;

alter table public.leaderboard_entries enable row level security;

drop policy if exists "barcell_leaderboard_public_read" on public.leaderboard_entries;
create policy "barcell_leaderboard_public_read" on public.leaderboard_entries
  for select
  to anon, authenticated
  using (true);

-- 4. Atomic refresh helper & triggers keeping leaderboard_entries synchronized
create or replace function private.refresh_leaderboard_entry(target_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.leaderboard_entries (
    user_id, display_name, selected_tier, xp_total, level, level_title,
    streak_current, longest_streak, missions_completed, total_stars, completed_labs_count, updated_at
  )
  select
    u.id,
    coalesce(nullif(btrim(u.display_name), ''), 'Barcell Learner'),
    greatest(0, least(5, coalesce(u.selected_tier, 0))),
    greatest(0, coalesce(u.xp_total, 0)),
    lvl.v,
    private.barcell_level_title(lvl.v),
    greatest(0, coalesce(u.streak_current, 0)),
    greatest(0, coalesce(u.longest_streak, 0)),
    coalesce(mp.c, 0),
    coalesce(mp.s, 0),
    case when jsonb_typeof(u.completed_labs) = 'array' then jsonb_array_length(u.completed_labs) else 0 end,
    now()
  from public.users u
  cross join lateral (select private.compute_barcell_level(greatest(0, coalesce(u.xp_total, 0))) as v) lvl
  left join lateral (
    select count(*) filter (where best_stars >= 1)::integer as c, coalesce(sum(best_stars), 0)::integer as s
    from public.user_mission_progress where user_id = u.id
  ) mp on true
  where u.id = target_user_id
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    selected_tier = excluded.selected_tier,
    xp_total = excluded.xp_total,
    level = excluded.level,
    level_title = excluded.level_title,
    streak_current = excluded.streak_current,
    longest_streak = excluded.longest_streak,
    missions_completed = excluded.missions_completed,
    total_stars = excluded.total_stars,
    completed_labs_count = excluded.completed_labs_count,
    updated_at = now();
$$;

create or replace function private.trg_refresh_leaderboard_from_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_leaderboard_entry(new.id);
  return null;
end;
$$;

drop trigger if exists barcell_users_refresh_leaderboard on public.users;
create trigger barcell_users_refresh_leaderboard
  after insert or update of display_name, selected_tier, xp_total, streak_current, longest_streak, completed_labs
  on public.users
  for each row
  execute function private.trg_refresh_leaderboard_from_user();

create or replace function private.trg_refresh_leaderboard_progress_ins()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare uid uuid;
begin
  for uid in select distinct user_id from new_rows loop
    perform private.refresh_leaderboard_entry(uid);
  end loop;
  return null;
end;
$$;

create or replace function private.trg_refresh_leaderboard_progress_upd()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare uid uuid;
begin
  for uid in select distinct user_id from new_rows loop
    perform private.refresh_leaderboard_entry(uid);
  end loop;
  return null;
end;
$$;

create or replace function private.trg_refresh_leaderboard_progress_del()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare uid uuid;
begin
  for uid in select distinct user_id from old_rows loop
    perform private.refresh_leaderboard_entry(uid);
  end loop;
  return null;
end;
$$;

drop trigger if exists barcell_progress_refresh_leaderboard_ins on public.user_mission_progress;
create trigger barcell_progress_refresh_leaderboard_ins
  after insert on public.user_mission_progress
  referencing new table as new_rows
  for each statement
  execute function private.trg_refresh_leaderboard_progress_ins();

drop trigger if exists barcell_progress_refresh_leaderboard_upd on public.user_mission_progress;
create trigger barcell_progress_refresh_leaderboard_upd
  after update on public.user_mission_progress
  referencing new table as new_rows
  for each statement
  execute function private.trg_refresh_leaderboard_progress_upd();

drop trigger if exists barcell_progress_refresh_leaderboard_del on public.user_mission_progress;
create trigger barcell_progress_refresh_leaderboard_del
  after delete on public.user_mission_progress
  referencing old table as old_rows
  for each statement
  execute function private.trg_refresh_leaderboard_progress_del();

-- 5. Backfill any existing users cleanly
select private.refresh_leaderboard_entry(id) from public.users;
