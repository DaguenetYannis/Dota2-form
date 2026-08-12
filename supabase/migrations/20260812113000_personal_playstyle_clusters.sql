create table if not exists public.personal_playstyle_clusters (
  id text primary key,
  player_id text not null references public.players(id) on delete cascade,
  hero_ids text[] not null,
  centroid jsonb not null,
  name text,
  membership_source text,
  provenance text,
  source_computed_cluster_id text,
  source_configuration_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint personal_playstyle_clusters_centroid_object_check
    check (jsonb_typeof(centroid) = 'object'),
  constraint personal_playstyle_clusters_membership_source_check
    check (membership_source is null or membership_source in ('computed', 'manual')),
  constraint personal_playstyle_clusters_provenance_check
    check (provenance is null or provenance in ('computed', 'manual', 'manual-edited'))
);

create index if not exists personal_playstyle_clusters_player_id_idx
  on public.personal_playstyle_clusters(player_id);

alter table public.personal_playstyle_clusters enable row level security;

-- Temporary private-MVP policy.
-- Pseudo-only access is not authentication. Anonymous browser CRUD is
-- unsuitable for public deployment and must be replaced when real
-- authentication is introduced.
create policy "temporary_private_mvp_anon_crud_personal_playstyle_clusters"
  on public.personal_playstyle_clusters
  for all
  to anon
  using (true)
  with check (true);
