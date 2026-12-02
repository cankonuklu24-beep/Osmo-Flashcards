-- =============================================================================
-- Osmo database setup (Supabase / Postgres)
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It is safe to run again; it only creates what's missing.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Profiles: one row per account, created automatically on sign-up.
-- role decides who can moderate: 'member' (default), 'moderator', 'admin'.
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator', 'admin')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop policy if exists "profiles are readable" on public.profiles;
create policy "profiles are readable" on public.profiles for select using (true);
-- No update policy: roles can only be changed from the Supabase dashboard.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_moderator()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role in ('moderator', 'admin')
  );
$$;

-- ---------------------------------------------------------------------------
-- Progress sync: each user's whole local workspace as one JSON document.
-- ---------------------------------------------------------------------------
create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.user_workspaces enable row level security;

drop policy if exists "own workspace" on public.user_workspaces;
create policy "own workspace" on public.user_workspaces
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Community decks. New/edited decks are 'pending' until a moderator publishes
-- them. Decks with 3+ reports are hidden automatically until a moderator looks.
-- ---------------------------------------------------------------------------
create table if not exists public.community_decks (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  owner_name text not null default '' check (char_length(owner_name) <= 60),
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 180),
  direction text not null check (char_length(direction) <= 12),
  level text not null check (char_length(level) <= 20),
  cover_url text,
  cards jsonb not null check (jsonb_typeof(cards) = 'array' and jsonb_array_length(cards) between 1 and 500),
  status text not null default 'pending' check (status in ('pending', 'published', 'rejected', 'hidden')),
  report_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists community_decks_status_idx on public.community_decks (status, created_at desc);
alter table public.community_decks enable row level security;

drop policy if exists "read published, own, or as moderator" on public.community_decks;
create policy "read published, own, or as moderator" on public.community_decks
  for select using (status = 'published' or owner_id = auth.uid() or public.is_moderator());

drop policy if exists "owners submit for review" on public.community_decks;
create policy "owners submit for review" on public.community_decks
  for insert with check (owner_id = auth.uid() and status = 'pending' and report_count = 0);

drop policy if exists "owners edit (goes back to review)" on public.community_decks;
create policy "owners edit (goes back to review)" on public.community_decks
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid() and status = 'pending');

drop policy if exists "moderators manage" on public.community_decks;
create policy "moderators manage" on public.community_decks
  for update using (public.is_moderator());

drop policy if exists "owners or moderators delete" on public.community_decks;
create policy "owners or moderators delete" on public.community_decks
  for delete using (owner_id = auth.uid() or public.is_moderator());

-- Regular users can't reset their own report count; keep updated_at fresh.
create or replace function public.protect_community_deck()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_moderator() then
    new.report_count := old.report_count;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists community_decks_protect on public.community_decks;
create trigger community_decks_protect
  before update on public.community_decks
  for each row execute function public.protect_community_deck();

-- ---------------------------------------------------------------------------
-- Reports: one per person per deck. Only moderators can read them.
-- ---------------------------------------------------------------------------
create table if not exists public.deck_reports (
  id bigint generated always as identity primary key,
  deck_id text not null references public.community_decks on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (deck_id, reporter_id)
);
alter table public.deck_reports enable row level security;

drop policy if exists "signed-in users report" on public.deck_reports;
create policy "signed-in users report" on public.deck_reports
  for insert with check (reporter_id = auth.uid());

drop policy if exists "moderators read reports" on public.deck_reports;
create policy "moderators read reports" on public.deck_reports
  for select using (public.is_moderator());

create or replace function public.count_deck_report()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.community_decks
     set report_count = report_count + 1,
         status = case when report_count + 1 >= 3 and status = 'published' then 'hidden' else status end
   where id = new.deck_id;
  return new;
end;
$$;

drop trigger if exists deck_reports_count on public.deck_reports;
create trigger deck_reports_count
  after insert on public.deck_reports
  for each row execute function public.count_deck_report();

-- ---------------------------------------------------------------------------
-- Storage for deck cover images: public to read, each user writes only to
-- their own folder, JPEG only, max 1 MB (the app shrinks images before upload).
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('deck-covers', 'deck-covers', true, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

drop policy if exists "covers are public" on storage.objects;
create policy "covers are public" on storage.objects
  for select using (bucket_id = 'deck-covers');

drop policy if exists "upload own covers" on storage.objects;
create policy "upload own covers" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'deck-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "replace own covers" on storage.objects;
create policy "replace own covers" on storage.objects
  for update to authenticated
  using (bucket_id = 'deck-covers' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "delete own covers" on storage.objects;
create policy "delete own covers" on storage.objects
  for delete to authenticated
  using (bucket_id = 'deck-covers' and (storage.foldername(name))[1] = auth.uid()::text);
