-- where2watch member numbers: #1 is the first account ever made, #2 the second, and so on.
-- Run in the Supabase SQL editor after social.sql. Safe to re-run.
--
-- Numbers are handed out once, in signup order, and never change or get reused
-- (deleting an account doesn't move anyone up). They live in public.members; the
-- copy on profiles is filled by a trigger, so nobody can set their own number.

create table if not exists public.members (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  member_no int  not null unique
);
create sequence if not exists public.member_no_seq owned by public.members.member_no;

alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;

-- backfill everyone who signed up before this ran, oldest first
insert into public.members (user_id, member_no)
select u.id, (select coalesce(max(member_no), 0) from public.members) + row_number() over (order by u.created_at, u.id)
from auth.users u
where not exists (select 1 from public.members m where m.user_id = u.id)
order by u.created_at, u.id;
select setval('public.member_no_seq', greatest((select coalesce(max(member_no), 0) from public.members), 1), (select count(*) > 0 from public.members));

-- new signups get the next number
create or replace function public.assign_member_no()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.members (user_id, member_no)
  values (new.id, nextval('public.member_no_seq'))
  on conflict (user_id) do nothing;
  return new;
end
$$;
drop trigger if exists on_auth_user_created_member_no on auth.users;
create trigger on_auth_user_created_member_no after insert on auth.users
  for each row execute function public.assign_member_no();

-- profiles carry the number (readable wherever the profile is), always copied from members
alter table public.profiles add column if not exists member_no int;

create or replace function public.profiles_member_no()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.member_no := (select m.member_no from public.members m where m.user_id = new.user_id);
  return new;
end
$$;
drop trigger if exists profiles_member_no on public.profiles;
create trigger profiles_member_no before insert or update on public.profiles
  for each row execute function public.profiles_member_no();

update public.profiles p set member_no = m.member_no from public.members m where m.user_id = p.user_id;

-- get_profile / friends_feed / my_following now include member_no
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
    'member_no',   p.member_no,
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

drop function if exists public.friends_feed(int);
create function public.friends_feed(p_limit int default 60)
returns table (username text, avatar_url text, member_no int, entry jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, p.avatar_url, p.member_no, e.entry
  from public.follows f
  join public.profiles p on p.user_id = f.followee and p.is_public
  join public.user_data d on d.user_id = f.followee
  cross join lateral jsonb_array_elements(d.diary) as e(entry)
  where f.follower = auth.uid()
  order by e.entry->>'watched' desc, e.entry->>'created' desc
  limit least(greatest(p_limit, 1), 200)
$$;

drop function if exists public.my_following();
create function public.my_following()
returns table (username text, avatar_url text, bio text, member_no int)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, p.avatar_url, p.bio, p.member_no
  from public.follows f
  join public.profiles p on p.user_id = f.followee and p.is_public
  where f.follower = auth.uid()
  order by f.created_at desc
$$;

revoke all on function public.get_profile(text)    from public;
revoke all on function public.friends_feed(int)    from public;
revoke all on function public.my_following()       from public;
revoke all on function public.assign_member_no()   from public, anon, authenticated;
revoke all on function public.profiles_member_no() from public, anon, authenticated;
grant execute on function public.get_profile(text) to anon, authenticated;
grant execute on function public.friends_feed(int) to authenticated;
grant execute on function public.my_following()    to authenticated;

-- check the order: who got which number
select m.member_no, p.username, u.email, u.created_at
from public.members m
join auth.users u on u.id = m.user_id
left join public.profiles p on p.user_id = m.user_id
order by m.member_no;
