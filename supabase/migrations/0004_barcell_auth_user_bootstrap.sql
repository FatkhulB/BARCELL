-- Barcell Auth User Bootstrap Trigger & Backfill (Safe Idempotent Migration)
-- Automatically initializes public.users (and public.leaderboard_entries via trg_refresh_leaderboard_from_user)
-- whenever a Supabase Auth account is created, without exposing any raw email PII on the leaderboard.

create schema if not exists private;
revoke all on schema private from anon, authenticated, public;

create or replace function private.barcell_safe_display_name(raw_meta jsonb, raw_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(
    coalesce(
      nullif(btrim(raw_meta->>'full_name'), ''),
      nullif(btrim(raw_meta->>'name'), ''),
      nullif(
        btrim(initcap(regexp_replace(split_part(coalesce(raw_email, ''), '@', 1), '[0-9._-]+', ' ', 'g'))),
        ''
      ),
      'Barcell Learner'
    ),
    60
  );
$$;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.email), ''), new.id::text || '@local.barcell'),
    private.barcell_safe_display_name(new.raw_user_meta_data, new.email)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_auth_user();

-- Backfill existing auth.users rows that have not yet run /api/sync/merge
insert into public.users (id, email, display_name)
select
  au.id,
  coalesce(nullif(btrim(au.email), ''), au.id::text || '@local.barcell'),
  private.barcell_safe_display_name(au.raw_user_meta_data, au.email)
from auth.users au
left join public.users pu on pu.id = au.id
where pu.id is null
on conflict (id) do nothing;
