-- INDI CITY: 🛠 admins, blocked players and 📢 the game's defaults (ONLINE.md "Admin account", "Defaults").
-- Applied to the Supabase project by GitHub (.github/workflows/supabase.yml) on every push to main.
-- Safe to run again: every object is made with "if not exists" / "or replace", every rule is dropped first.
--
-- An admin is an account whose app_metadata.role is "admin". Only the project owner (SQL editor,
-- dashboard) or another admin (admin_set_admin below) can set it: a player can't change their own
-- app_metadata. The game shows the admin tools from the mark in the player's sign-in; the rules
-- here are what actually decide.

-- ---------------------------------------------------------------- who is an admin, who is blocked
-- An admin's sign-in (JWT) says role = admin AND the account still says so now: an admin who was
-- removed loses the admin rules straight away, not when their sign-in runs out.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin'
     and exists (select 1 from auth.users u
                 where u.id = (select auth.uid()) and coalesce(u.raw_app_meta_data ->> 'role', '') = 'admin');
$$;

-- 🚫 blocked players: they can still sign in and play, but can't save to the cloud or share
create table if not exists public.blocked (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason  text check (char_length(reason) <= 500),
  by      uuid default auth.uid() references auth.users (id) on delete set null,
  at      timestamptz not null default now()
);
alter table public.blocked enable row level security;

create or replace function public.is_blocked() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocked b where b.user_id = (select auth.uid()));
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_blocked() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_blocked() to authenticated;

drop policy if exists "a player sees if they are blocked" on public.blocked;
create policy "a player sees if they are blocked" on public.blocked
  for select to authenticated using ((select auth.uid()) = user_id or (select public.is_admin()));
drop policy if exists "admins block players" on public.blocked;
create policy "admins block players" on public.blocked
  for insert to authenticated with check ((select public.is_admin()) and user_id <> (select auth.uid()));
drop policy if exists "admins change a block" on public.blocked;
create policy "admins change a block" on public.blocked
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()) and user_id <> (select auth.uid()));
drop policy if exists "admins unblock players" on public.blocked;
create policy "admins unblock players" on public.blocked
  for delete to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------- cloud saves: admins can look, the blocked can't write
-- (the "own row" rules of 20261218120000_saves_and_sharing.sql, now also "not blocked";
--  a blocked player can still read and delete their own save)
drop policy if exists "a player makes their own save" on public.saves;
create policy "a player makes their own save" on public.saves
  for insert to authenticated with check ((select auth.uid()) = user_id and not (select public.is_blocked()));
drop policy if exists "a player changes their own save" on public.saves;
create policy "a player changes their own save" on public.saves
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and not (select public.is_blocked()));
drop policy if exists "admins read every save" on public.saves;
create policy "admins read every save" on public.saves
  for select to authenticated using ((select public.is_admin()));

drop policy if exists "a player adds their own files" on storage.objects;
create policy "a player adds their own files" on storage.objects
  for insert to authenticated with check (bucket_id = 'saves' and (storage.foldername(name))[1] = (select auth.uid())::text and not (select public.is_blocked()));
drop policy if exists "a player replaces their own files" on storage.objects;
create policy "a player replaces their own files" on storage.objects
  for update to authenticated using (bucket_id = 'saves' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'saves' and (storage.foldername(name))[1] = (select auth.uid())::text and not (select public.is_blocked()));
drop policy if exists "admins read every saved file" on storage.objects;
create policy "admins read every saved file" on storage.objects
  for select to authenticated using (bucket_id = 'saves' and (select public.is_admin()));

-- ---------------------------------------------------------------- the shared gallery: the blocked can't share, admins can remove
drop policy if exists "a player shares as themselves" on public.shared;
create policy "a player shares as themselves" on public.shared
  for insert to authenticated with check ((select auth.uid()) = owner and not (select public.is_blocked()));
drop policy if exists "a player changes what they shared" on public.shared;
create policy "a player changes what they shared" on public.shared
  for update to authenticated using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner and not (select public.is_blocked()));
drop policy if exists "admins remove anything shared" on public.shared;
create policy "admins remove anything shared" on public.shared
  for delete to authenticated using ((select public.is_admin()));

drop policy if exists "a player adds shared files in their folder" on storage.objects;
create policy "a player adds shared files in their folder" on storage.objects
  for insert to authenticated with check (bucket_id = 'shared' and (storage.foldername(name))[1] = (select auth.uid())::text and not (select public.is_blocked()));
drop policy if exists "admins remove shared files" on storage.objects;
create policy "admins remove shared files" on storage.objects
  for delete to authenticated using (bucket_id = 'shared' and (select public.is_admin()));

-- ---------------------------------------------------------------- 📜 what admins did
create table if not exists public.admin_log (
  id     bigint generated always as identity primary key,
  at     timestamptz not null default now(),
  by     uuid default auth.uid() references auth.users (id) on delete set null,
  what   text not null,
  target uuid,
  detail text
);
alter table public.admin_log enable row level security;
drop policy if exists "admins read the admin log" on public.admin_log;
create policy "admins read the admin log" on public.admin_log
  for select to authenticated using ((select public.is_admin()));
-- (written only by the functions and triggers below: no insert rule for anyone)

create or replace function public.blocked_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    insert into public.admin_log (by, what, target) values (auth.uid(), 'unblock', old.user_id);
    return old;
  end if;
  insert into public.admin_log (by, what, target, detail) values (auth.uid(), 'block', new.user_id, new.reason);
  return new;
end $$;
drop trigger if exists blocked_log on public.blocked;
create trigger blocked_log after insert or update or delete on public.blocked for each row execute function public.blocked_log();

create or replace function public.shared_log() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from old.owner then
    insert into public.admin_log (by, what, target, detail) values (auth.uid(), 'remove shared', old.owner, old.kind || ': ' || old.name);
  end if;
  return old;
end $$;
drop trigger if exists shared_log on public.shared;
create trigger shared_log after delete on public.shared for each row execute function public.shared_log();
revoke execute on function public.blocked_log() from public, anon, authenticated;
revoke execute on function public.shared_log() from public, anon, authenticated;

-- ---------------------------------------------------------------- 👥 the players (admins only)
create or replace function public.admin_players()
returns table (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, is_admin boolean,
               blocked boolean, blocked_reason text, save_size integer, save_updated_at timestamptz, save_files integer, game text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_admin() then
    raise exception 'Only admins can see the players' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, u.created_at, u.last_sign_in_at,
           coalesce(u.raw_app_meta_data ->> 'role', '') = 'admin',
           b.user_id is not null, b.reason,
           s.size, s.updated_at, coalesce(jsonb_array_length(case when jsonb_typeof(s.files) = 'array' then s.files end), 0), s.game
    from auth.users u
    left join public.blocked b on b.user_id = u.id
    left join public.saves s on s.user_id = u.id
    order by u.created_at desc;
end $$;

-- ⭐ make someone an admin, or not: never the last admin
create or replace function public.admin_set_admin(target uuid, make boolean)
returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  was boolean;
  admins integer;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change who is an admin' using errcode = '42501';
  end if;
  if target is null or make is null then
    raise exception 'Say who, and whether to make them an admin' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('indi-city: admins'));     -- two admins removing each other at once
  select coalesce(u.raw_app_meta_data ->> 'role', '') = 'admin' into was from auth.users u where u.id = target for update;
  if not found then
    raise exception 'There is no such player' using errcode = 'P0002';
  end if;
  if was = make then
    return make;
  end if;
  if not make then
    select count(*) into admins from auth.users u where coalesce(u.raw_app_meta_data ->> 'role', '') = 'admin';
    if admins <= 1 then
      raise exception 'This is the last admin: make someone else an admin first' using errcode = 'P0001';
    end if;
  end if;
  update auth.users u
     set raw_app_meta_data = case when make then coalesce(u.raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
                                  else coalesce(u.raw_app_meta_data, '{}'::jsonb) - 'role' end
   where u.id = target;
  insert into public.admin_log (by, what, target) values (auth.uid(), case when make then 'make admin' else 'remove admin' end, target);
  return make;
end $$;

-- ---------------------------------------------------------------- 📢 the game's defaults
-- An admin's setup (cast characters, citizens, looks, outfits, hair, inventories, actions, the
-- world …) rolled out to every player. The JSON and its files are in the "defaults" bucket, named
-- by their SHA-256; "data" says what is in it (a hash per entry), so a player's game can tell
-- what changed. One version at a time is active; older ones stay for ⏪ rolling back.
create table if not exists public.defaults (
  version bigint generated always as identity primary key,
  data    jsonb not null default '{}'::jsonb,
  files   jsonb not null default '[]'::jsonb,                 -- paths in the "defaults" bucket
  parts   text[] not null default '{}',                       -- which categories (cast, citizens, looks …)
  notes   text check (char_length(notes) <= 1000),
  by      uuid default auth.uid() references auth.users (id) on delete set null,
  at      timestamptz not null default now(),
  active  boolean not null default false,
  constraint defaults_size check (pg_column_size(data) < 5 * 1024 * 1024)
);
create unique index if not exists defaults_one_active on public.defaults ((true)) where active;
alter table public.defaults enable row level security;

drop policy if exists "players read the defaults" on public.defaults;
create policy "players read the defaults" on public.defaults
  for select to authenticated using (true);
drop policy if exists "admins add defaults" on public.defaults;
create policy "admins add defaults" on public.defaults
  for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "admins change defaults" on public.defaults;
create policy "admins change defaults" on public.defaults
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
-- (no delete: the history stays)

-- ⏪ which version is active (null: none, the game's own defaults)
create or replace function public.admin_activate_default(v bigint)
returns bigint
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can roll out defaults' using errcode = '42501';
  end if;
  if v is not null and not exists (select 1 from public.defaults d where d.version = v) then
    raise exception 'There is no such version' using errcode = 'P0002';
  end if;
  lock table public.defaults in share row exclusive mode;
  update public.defaults d set active = false where d.active and d.version is distinct from v;
  if v is not null then
    update public.defaults d set active = true where d.version = v;
  end if;
  insert into public.admin_log (by, what, detail) values (auth.uid(), 'activate default', coalesce(v::text, 'none'));
  return v;
end $$;

-- 📢 a new version, active at once
create or replace function public.admin_publish_default(data jsonb, files jsonb, parts text[], notes text)
returns bigint
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_variable
declare
  v bigint;
begin
  if not public.is_admin() then
    raise exception 'Only admins can roll out defaults' using errcode = '42501';
  end if;
  lock table public.defaults in share row exclusive mode;
  update public.defaults d set active = false where d.active;
  insert into public.defaults (data, files, parts, notes, by, active)
  values (coalesce(data, '{}'::jsonb), coalesce(files, '[]'::jsonb), coalesce(parts, '{}'), notes, auth.uid(), true)
  returning version into v;
  insert into public.admin_log (by, what, detail) values (auth.uid(), 'publish default', v::text || ': ' || array_to_string(coalesce(parts, '{}'), ', '));
  return v;
end $$;

revoke execute on function public.admin_players() from public, anon;
revoke execute on function public.admin_set_admin(uuid, boolean) from public, anon;
revoke execute on function public.admin_activate_default(bigint) from public, anon;
revoke execute on function public.admin_publish_default(jsonb, jsonb, text[], text) from public, anon;
grant execute on function public.admin_players() to authenticated;
grant execute on function public.admin_set_admin(uuid, boolean) to authenticated;
grant execute on function public.admin_activate_default(bigint) to authenticated;
grant execute on function public.admin_publish_default(jsonb, jsonb, text[], text) to authenticated;

-- the bucket: readable by every signed-in player (that is what it is for), written only by admins
insert into storage.buckets (id, name, public, file_size_limit)
values ('defaults', 'defaults', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "players read the default files" on storage.objects;
create policy "players read the default files" on storage.objects
  for select to authenticated using (bucket_id = 'defaults');
drop policy if exists "admins add default files" on storage.objects;
create policy "admins add default files" on storage.objects
  for insert to authenticated with check (bucket_id = 'defaults' and (select public.is_admin()));
drop policy if exists "admins replace default files" on storage.objects;
create policy "admins replace default files" on storage.objects
  for update to authenticated using (bucket_id = 'defaults' and (select public.is_admin())) with check (bucket_id = 'defaults' and (select public.is_admin()));
drop policy if exists "admins remove default files" on storage.objects;
create policy "admins remove default files" on storage.objects
  for delete to authenticated using (bucket_id = 'defaults' and (select public.is_admin()));
