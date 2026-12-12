-- PROPERTYVERSE Supabase PostgreSQL Schema
-- Run this SQL in your Supabase project's SQL Editor.

create table if not exists public.player_profiles (
  player_id text primary key,
  display_name text not null,
  games_played integer not null default 0,
  games_won integer not null default 0,
  total_earnings bigint not null default 0,
  highest_net_worth bigint not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.game_rooms (
  room_code text primary key,
  status text not null default 'waiting',
  host_id text not null,
  state_json jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.game_results (
  id uuid primary key default gen_random_uuid(),
  room_code text not null,
  winner_player_id text,
  winner_name text,
  turns_played integer not null default 1,
  players_json jsonb not null,
  finished_at timestamptz not null default now()
);

create index if not exists idx_player_profiles_wins
  on public.player_profiles (games_won desc, total_earnings desc);

create index if not exists idx_game_results_finished_at
  on public.game_results (finished_at desc);

-- Note: Backend uses SUPABASE_SERVICE_ROLE_KEY (server-only, never exposed to frontend).
-- Enable Row Level Security so anon clients cannot mutate tables directly.
alter table public.player_profiles enable row level security;
alter table public.game_rooms enable row level security;
alter table public.game_results enable row level security;
