alter table public.player_hero_evaluations
  add column if not exists position smallint;

alter table public.player_hero_evaluations
  drop constraint if exists player_hero_evaluations_position_check;

alter table public.player_hero_evaluations
  add constraint player_hero_evaluations_position_check
  check (position is null or position between 1 and 5);

alter table public.player_hero_evaluations
  drop constraint if exists player_hero_evaluations_pkey;

alter table public.player_hero_evaluations
  drop constraint if exists player_hero_evaluations_unique_player_hero_position_version;

alter table public.player_hero_evaluations
  add constraint player_hero_evaluations_unique_player_hero_position_version
  unique nulls not distinct (player_id, hero_id, position, metric_schema_version);

create index if not exists player_hero_evaluations_player_position_version_idx
  on public.player_hero_evaluations(player_id, position, metric_schema_version);
