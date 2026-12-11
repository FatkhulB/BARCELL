-- Barcell Multi-User Progress Save & Update Defaults
-- Ensures new signups get neutral default display names and safe non-empty email placeholders.

alter table public.users
  alter column display_name set default 'Pelajar Barcell';

update public.users
set email = id::text || '@local.barcell'
where btrim(coalesce(email, '')) = '';
