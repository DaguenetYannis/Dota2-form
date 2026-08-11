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
});
