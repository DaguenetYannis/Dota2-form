update public.player_hero_evaluations as evaluation
set position = substring(player_profile.main_role from '^position_([1-5])$')::smallint
from public.players as player_profile
where evaluation.player_id = player_profile.id
  and evaluation.position is null
  and player_profile.main_role ~ '^position_[1-5]$';
