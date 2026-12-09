-- where2watch social: public profiles (opt-in), follows, friends feed.
-- Run in the Supabase SQL editor after schema.sql. Safe to re-run.
--
-- Privacy model: nothing is public until a user picks a username AND turns "public" on.
-- A public profile exposes only username, avatar, bio, favorites and diary (plus email
-- only if the user turns show_email on), never watchlist or services. Those are served by security-definer functions below,
-- so user_data itself stays readable only by its owner.

create table if not exists public.profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  username   text not null unique,
  is_public  boolean not null default false,
  bio        text not null default '',
  show_email boolean not null default false,
  avatar_url text,
  created_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  constraint bio_length check (char_length(bio) <= 200),
  constraint avatar_from_our_storage check (
    avatar_url is null or avatar_url like 'https://hoosfjsgztarjfxdgnkt.supabase.co/storage/v1/object/public/avatars/%'
  )
);

-- added 2026-12-08: let people choose to show their email on their public profile
alter table public.profiles add column if not exists show_email boolean not null default false;

alter table public.profiles enable row level security;
drop policy if exists "profiles read public or own" on public.profiles;
drop policy if exists "profiles insert own"         on public.profiles;
drop policy if exists "profiles update own"         on public.profiles;
drop policy if exists "profiles delete own"         on public.profiles;
create policy "profiles read public or own" on public.profiles for select to anon, authenticated
  using (is_public or (select auth.uid()) = user_id);
create policy "profiles insert own" on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "profiles update own" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "profiles delete own" on public.profiles for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.profiles from anon;
grant select on public.profiles to anon;
grant select, insert, update, delete on public.profiles to authenticated;

create table if not exists public.follows (
  follower   uuid not null references auth.users (id) on delete cascade,
  followee   uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  constraint no_self_follow check (follower <> followee)
);
create index if not exists follows_followee_idx on public.follows (followee);

alter table public.follows enable row level security;
drop policy if exists "follows read own"   on public.follows;
drop policy if exists "follows insert own" on public.follows;
drop policy if exists "follows delete own" on public.follows;
create policy "follows read own" on public.follows for select to authenticated
  using ((select auth.uid()) in (follower, followee));
-- you can only follow profiles that are public
create policy "follows insert own" on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower and exists (select 1 from public.profiles p where p.user_id = followee and p.is_public));
create policy "follows delete own" on public.follows for delete to authenticated using ((select auth.uid()) = follower);
revoke all on public.follows from anon;
grant select, insert, delete on public.follows to authenticated;

-- One public profile by username: profile + favorites + diary + follow counts.
-- Returns null if the username doesn't exist or isn't public (unless it's your own).
create or replace function public.get_profile(p_username text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id',     p.user_id,
    'username',    p.username,
    'bio',         p.bio,
    'avatar_url',  p.avatar_url,
    'is_public',   p.is_public,
    'email',       case when p.show_email then (select u.email from auth.users u where u.id = p.user_id) end,
    'favorites',   coalesce(d.favorites, '[]'::jsonb),
    'diary',       coalesce(d.diary, '[]'::jsonb),
    'followers',   (select count(*) from public.follows f where f.followee = p.user_id),
    'following',   (select count(*) from public.follows f join public.profiles q on q.user_id = f.followee and q.is_public where f.follower = p.user_id),
    'i_follow',    exists (select 1 from public.follows f where f.follower = auth.uid() and f.followee = p.user_id)
  )
  from public.profiles p
  left join public.user_data d on d.user_id = p.user_id
  where p.username = lower(p_username)
    and (p.is_public or p.user_id = auth.uid())
$$;

-- Diary entries from public profiles you follow, newest first
create or replace function public.friends_feed(p_limit int default 60)
returns table (username text, avatar_url text, entry jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, p.avatar_url, e.entry
  from public.follows f
  join public.profiles p on p.user_id = f.followee and p.is_public
  join public.user_data d on d.user_id = f.followee
  cross join lateral jsonb_array_elements(d.diary) as e(entry)
  where f.follower = auth.uid()
  order by e.entry->>'watched' desc, e.entry->>'created' desc
  limit least(greatest(p_limit, 1), 200)
$$;

-- Public profiles you follow
create or replace function public.my_following()
returns table (username text, avatar_url text, bio text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, p.avatar_url, p.bio
  from public.follows f
  join public.profiles p on p.user_id = f.followee and p.is_public
  where f.follower = auth.uid()
  order by f.created_at desc
$$;

revoke all on function public.get_profile(text)   from public;
revoke all on function public.friends_feed(int)   from public;
revoke all on function public.my_following()      from public;
grant execute on function public.get_profile(text) to anon, authenticated;
grant execute on function public.friends_feed(int) to authenticated;
grant execute on function public.my_following()    to authenticated;
