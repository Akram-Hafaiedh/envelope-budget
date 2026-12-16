-- Step V3: what each person keeps on their account (name and light/dark choice).
-- Paste into the Supabase SQL editor and run once. Safe to run twice.

create table if not exists public.profiles (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null default '' check (char_length(display_name) <= 40),
  theme         text not null default 'system' check (theme in ('system', 'light', 'dark')),
  updated_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_owner" on public.profiles;
create policy "profiles_owner"
  on public.profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
