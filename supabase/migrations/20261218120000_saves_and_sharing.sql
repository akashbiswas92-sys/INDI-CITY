-- INDI CITY: players' cloud saves and the shared gallery (ONLINE.md).
-- Applied to the Supabase project by GitHub (.github/workflows/supabase.yml) on every push to main.

-- ---------------------------------------------------------------- cloud saves
-- One save per player: the game's settings and creations (outfits, actions,
-- keyframe animations, citizens …) as JSON. Big things (loaded 3D models,
-- photos) go to the private "saves" bucket under the player's own folder.
create table if not exists public.saves (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  files      jsonb not null default '[]'::jsonb,           -- paths in the "saves" bucket this save uses
  size       integer not null default 0,
  game       text,                                          -- the game version that saved it
  updated_at timestamptz not null default now(),
  constraint saves_size check (pg_column_size(data) < 20 * 1024 * 1024)
);
alter table public.saves enable row level security;

drop policy if exists "a player reads their own save" on public.saves;
create policy "a player reads their own save" on public.saves
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "a player makes their own save" on public.saves;
create policy "a player makes their own save" on public.saves
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "a player changes their own save" on public.saves;
create policy "a player changes their own save" on public.saves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "a player deletes their own save" on public.saves;
create policy "a player deletes their own save" on public.saves
  for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.saves_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists saves_touch on public.saves;
create trigger saves_touch before update on public.saves for each row execute function public.saves_touch();

-- the private bucket: saves/<user id>/…
insert into storage.buckets (id, name, public, file_size_limit)
values ('saves', 'saves', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "a player reads their own files" on storage.objects;
create policy "a player reads their own files" on storage.objects
  for select to authenticated using (bucket_id = 'saves' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "a player adds their own files" on storage.objects;
create policy "a player adds their own files" on storage.objects
  for insert to authenticated with check (bucket_id = 'saves' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "a player replaces their own files" on storage.objects;
create policy "a player replaces their own files" on storage.objects
  for update to authenticated using (bucket_id = 'saves' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "a player deletes their own files" on storage.objects;
create policy "a player deletes their own files" on storage.objects
  for delete to authenticated using (bucket_id = 'saves' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------- the shared gallery (for the next step)
-- A creation a player chose to share: everyone signed in can see and take a
-- copy; only its owner can change or remove it.
create table if not exists public.shared (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('outfit', 'action', 'keyframes', 'citizen', 'model', 'look', 'world')),
  name       text not null check (char_length(name) between 1 and 80),
  about      text check (char_length(about) <= 500),
  data       jsonb not null default '{}'::jsonb,
  file       text,                                          -- a path in the "shared" bucket (a 3D model)
  takes      integer not null default 0,
  created_at timestamptz not null default now(),
  constraint shared_size check (pg_column_size(data) < 5 * 1024 * 1024)
);
create index if not exists shared_kind_new on public.shared (kind, created_at desc);
alter table public.shared enable row level security;

drop policy if exists "players see what's shared" on public.shared;
create policy "players see what's shared" on public.shared
  for select to authenticated using (true);
drop policy if exists "a player shares as themselves" on public.shared;
create policy "a player shares as themselves" on public.shared
  for insert to authenticated with check ((select auth.uid()) = owner);
drop policy if exists "a player changes what they shared" on public.shared;
create policy "a player changes what they shared" on public.shared
  for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
drop policy if exists "a player removes what they shared" on public.shared;
create policy "a player removes what they shared" on public.shared
  for delete to authenticated using ((select auth.uid()) = owner);

insert into storage.buckets (id, name, public, file_size_limit)
values ('shared', 'shared', false, 52428800)
on conflict (id) do update set file_size_limit = excluded.file_size_limit;

drop policy if exists "players read shared files" on storage.objects;
create policy "players read shared files" on storage.objects
  for select to authenticated using (bucket_id = 'shared');
drop policy if exists "a player adds shared files in their folder" on storage.objects;
create policy "a player adds shared files in their folder" on storage.objects
  for insert to authenticated with check (bucket_id = 'shared' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "a player removes their shared files" on storage.objects;
create policy "a player removes their shared files" on storage.objects
  for delete to authenticated using (bucket_id = 'shared' and (storage.foldername(name))[1] = (select auth.uid())::text);
