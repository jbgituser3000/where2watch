-- where2watch accounts: one row per user holding the synced watchlist, services and diary.
create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  watchlist  jsonb not null default '[]'::jsonb,
  services   jsonb not null default '[]'::jsonb,
  diary      jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint watchlist_is_array check (jsonb_typeof(watchlist) = 'array'),
  constraint services_is_array  check (jsonb_typeof(services) = 'array'),
  constraint diary_is_array     check (jsonb_typeof(diary) = 'array'),
  constraint size_limit check (pg_column_size(watchlist) + pg_column_size(services) + pg_column_size(diary) < 2000000)
);

-- 2026-11-30: diary (ratings/logs) added to an existing table
alter table public.user_data add column if not exists diary jsonb not null default '[]'::jsonb;
alter table public.user_data drop constraint if exists diary_is_array;
alter table public.user_data add constraint diary_is_array check (jsonb_typeof(diary) = 'array');
alter table public.user_data drop constraint if exists size_limit;
alter table public.user_data add constraint size_limit check (pg_column_size(watchlist) + pg_column_size(services) + pg_column_size(diary) < 2000000);

-- 2026-12-08: profile favorites (foreign film, animated film, director, comfort movie, etc.)
alter table public.user_data add column if not exists favorites jsonb not null default '[]'::jsonb;
alter table public.user_data drop constraint if exists favorites_is_array;
alter table public.user_data add constraint favorites_is_array check (jsonb_typeof(favorites) = 'array');

alter table public.user_data enable row level security;

drop policy if exists "read own data"   on public.user_data;
drop policy if exists "insert own data" on public.user_data;
drop policy if exists "update own data" on public.user_data;
create policy "read own data"   on public.user_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "insert own data" on public.user_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "update own data" on public.user_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.user_data from anon;
grant select, insert, update on public.user_data to authenticated;
