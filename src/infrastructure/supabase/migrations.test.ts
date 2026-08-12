import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Supabase migrations', () => {
  it('backfills unknown hero evaluation positions from each player main role only once', () => {
    const sql = readFileSync(
      join(
        process.cwd(),
        'supabase/migrations/20260811190000_backfill_evaluation_positions_from_main_role.sql',
      ),
      'utf8',
    );

    expect(sql).toContain('update public.player_hero_evaluations');
    expect(sql).toContain('from public.players');
    expect(sql).toContain('evaluation.player_id = player_profile.id');
    expect(sql).toContain('evaluation.position is null');
    expect(sql).toContain("'^position_([1-5])$'");
    expect(sql).toContain("'^position_[1-5]$'");
  });

  it('creates persisted personal playstyle clusters for saved names', () => {
    const sql = readFileSync(
      join(
        process.cwd(),
        'supabase/migrations/20260812113000_personal_playstyle_clusters.sql',
      ),
      'utf8',
    );

    expect(sql).toContain(
      'create table if not exists public.personal_playstyle_clusters',
    );
    expect(sql).toContain('id text primary key');
    expect(sql).toContain(
      'player_id text not null references public.players(id) on delete cascade',
    );
    expect(sql).toContain('hero_ids text[] not null');
    expect(sql).toContain('centroid jsonb not null');
    expect(sql).toContain("jsonb_typeof(centroid) = 'object'");
    expect(sql).toContain(
      "membership_source is null or membership_source in ('computed', 'manual')",
    );
    expect(sql).toContain(
      "provenance is null or provenance in ('computed', 'manual', 'manual-edited')",
    );
    expect(sql).toContain(
      'alter table public.personal_playstyle_clusters enable row level security',
    );
    expect(sql).toContain(
      'temporary_private_mvp_anon_crud_personal_playstyle_clusters',
    );
  });

  it('creates persisted per-player collective region names', () => {
    const sql = readFileSync(
      join(
        process.cwd(),
        'supabase/migrations/20260812172000_community_region_names.sql',
      ),
      'utf8',
    );

    expect(sql).toContain(
      'create table if not exists public.community_region_names',
    );
    expect(sql).toContain(
      'player_id text not null references public.players(id) on delete cascade',
    );
    expect(sql).toContain('region_id text not null');
    expect(sql).toContain('name text not null');
    expect(sql).toContain('unique (player_id, region_id)');
    expect(sql).toContain('community_region_names_name_not_blank_check');
    expect(sql).toContain(
      'alter table public.community_region_names enable row level security',
    );
    expect(sql).toContain(
      'temporary_private_mvp_anon_crud_community_region_names',
    );
  });
});
