import { describe, expect, it } from 'vitest';
import type { CompleteHeroMetricMap, PersonalPlaystyleCluster } from '@/domain/entities/personal-playstyle-cluster';
import {
  mergeCollectivePersonalClusters,
  personalPlaystyleClustersForCollective,
} from './collective-playstyle-data';

describe('collective playstyle data preparation', () => {
  it('includes saved named personal playstyles in collective input', () => {
    const saved = cluster('saved-a', 'My Save');
    expect(personalPlaystyleClustersForCollective([saved])).toEqual([saved]);
  });

  it('includes unnamed persisted personal playstyles in collective geometry', () => {
    const saved = cluster('saved-a', 'My Save');
    const unsaved = cluster('generated-a', null);

    expect(personalPlaystyleClustersForCollective([saved, unsaved])).toEqual([
      unsaved,
      saved,
    ]);
  });

  it('merges saved playstyles alongside fixture fallback data', () => {
    const fixture = cluster('fixture-a', null);
    const saved = cluster('saved-a', 'My Save');

    expect(mergeCollectivePersonalClusters([fixture], [saved])).toEqual([
      fixture,
      saved,
    ]);
  });

  it('preserves distinct observations even when IDs match', () => {
    const computed = cluster('same-point', null);
    const human = {
      ...cluster('same-point', 'My Save'),
      provenance: 'manual' as const,
    };

    expect(mergeCollectivePersonalClusters([computed], [human])).toEqual([
      computed,
      human,
    ]);
  });

  it('saving a name does not modify centroid or hero membership', () => {
    const original = cluster('saved-a', null);
    const saved = { ...original, name: 'My Save' };

    mergeCollectivePersonalClusters([], [saved]);

    expect(saved.centroid).toEqual(original.centroid);
    expect(saved.heroIds).toEqual(original.heroIds);
  });
});

function cluster(id: string, name: string | null): PersonalPlaystyleCluster {
  return {
    id,
    playerId: 'player',
    heroIds: ['axe', 'dazzle'],
    centroid: metrics({ save: 5 }),
    name,
  };
}

function metrics(
  overrides: Partial<CompleteHeroMetricMap>,
): CompleteHeroMetricMap {
  return {
    mobility: 0,
    hero_damage: 0,
    farm_dependency: 0,
    building_damage: 0,
    enabler: 0,
    save: 0,
    control: 0,
    teamfight: 0,
    initiation: 0,
    ...overrides,
  };
}
