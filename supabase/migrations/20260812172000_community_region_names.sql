create table if not exists public.community_region_names (
  id text primary key,
  player_id text not null references public.players(id) on delete cascade,
  region_id text not null,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_region_names_name_not_blank_check
    check (length(btrim(name)) > 0),
  constraint community_region_names_player_region_unique
    unique (player_id, region_id)
);

create index if not exists community_region_names_region_id_idx
  on public.community_region_names(region_id);

create index if not exists community_region_names_player_id_idx
  on public.community_region_names(player_id);

alter table public.community_region_names enable row level security;

-- Temporary private-MVP policy.
-- Pseudo-only access is not authentication. Anonymous browser CRUD is
-- unsuitable for public deployment and must be replaced when real
-- authentication is introduced.
create policy "temporary_private_mvp_anon_crud_community_region_names"
  on public.community_region_names
  for all
  to anon
  using (true)
  with check (true);
