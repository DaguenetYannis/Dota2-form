import { describe, expect, it } from 'vitest';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import type { PlayerHeroEvaluationV2 } from '@/domain/entities/player-hero-evaluation';
import {
  markManualMembership,
  moveHeroMembership,
  removeHeroMembership,
} from './personal-playstyle-membership-editor';

describe('personal playstyle membership editing', () => {
  it('moves a hero between clusters in exclusive mode', () => {
    const result = moveHeroMembership({
      clusters: [cluster('a', ['axe', 'bane']), cluster('b', ['dazzle'])],
      heroId: 'axe',
      sourceClusterId: 'a',
      targetClusterId: 'b',
      mode: 'exclusive',
      evaluations,
    });

    expect(heroIds(result.clusters, 'a')).toEqual(['bane']);
    expect(heroIds(result.clusters, 'b')).toEqual(['axe', 'dazzle']);
  });

  it('copies a hero in multi-membership mode without removing the source membership', () => {
    const result = moveHeroMembership({
      clusters: [cluster('a', ['axe', 'bane']), cluster('b', ['dazzle'])],
      heroId: 'axe',
      sourceClusterId: 'a',
      targetClusterId: 'b',
      mode: 'multi',
      evaluations,
    });

    expect(heroIds(result.clusters, 'a')).toEqual(['axe', 'bane']);
    expect(heroIds(result.clusters, 'b')).toEqual(['axe', 'dazzle']);
  });

  it('prevents duplicate membership within the same cluster', () => {
    const result = moveHeroMembership({
      clusters: [cluster('a', ['axe', 'bane']), cluster('b', ['axe', 'dazzle'])],
      heroId: 'axe',
      sourceClusterId: 'a',
      targetClusterId: 'b',
      mode: 'multi',
      evaluations,
    });

    expect(heroIds(result.clusters, 'b')).toEqual(['axe', 'dazzle']);
  });

  it('removes one membership without removing the hero from other clusters', () => {
    const result = removeHeroMembership({
      clusters: [cluster('a', ['axe', 'bane']), cluster('b', ['axe', 'dazzle'])],
      heroId: 'axe',
      clusterId: 'a',
      evaluations,
    });

    expect(heroIds(result.clusters, 'a')).toEqual(['bane']);
    expect(heroIds(result.clusters, 'b')).toEqual(['axe', 'dazzle']);
  });

  it('recomputes centroids after a move', () => {
    const result = moveHeroMembership({
      clusters: [cluster('a', ['axe', 'bane']), cluster('b', ['dazzle'])],
      heroId: 'axe',
      sourceClusterId: 'a',
      targetClusterId: 'b',
      mode: 'exclusive',
      evaluations,
    });

    expect(find(result.clusters, 'a').centroid.hero_damage).toBe(1);
    expect(find(result.clusters, 'b').centroid.hero_damage).toBe(4);
  });

  it('lets a multi-member hero contribute fully to each centroid', () => {
    const result = moveHeroMembership({
      clusters: [cluster('a', ['axe', 'bane']), cluster('b', ['dazzle'])],
      heroId: 'axe',
      sourceClusterId: 'a',
      targetClusterId: 'b',
      mode: 'multi',
      evaluations,
    });

    expect(find(result.clusters, 'a').centroid.hero_damage).toBe(3);
    expect(find(result.clusters, 'b').centroid.hero_damage).toBe(4);
  });

  it('does not modify hero evaluation values', () => {
    const original = evaluations.map((evaluation) => ({
      heroId: evaluation.heroId,
      metrics: { ...evaluation.metrics },
    }));

    moveHeroMembership({
      clusters: [cluster('a', ['axe', 'bane']), cluster('b', ['dazzle'])],
      heroId: 'axe',
      sourceClusterId: 'a',
      targetClusterId: 'b',
      mode: 'exclusive',
      evaluations,
    });

    expect(
      evaluations.map((evaluation) => ({
        heroId: evaluation.heroId,
        metrics: { ...evaluation.metrics },
      })),
    ).toEqual(original);
  });

  it('preserves saved names and marks saved manual memberships explicitly', () => {
    const [manual] = markManualMembership([
      { ...cluster('a', ['axe']), name: 'My Axe Thing', provenance: 'manual' },
    ]);

    expect(manual.name).toBe('My Axe Thing');
    expect(manual.membershipSource).toBe('manual');
    expect(manual.provenance).toBe('manual');
  });

  it('marks modified computed clusters as manual-edited', () => {
    const [edited] = markManualMembership([
      { ...cluster('a', ['axe']), name: 'My Axe Thing', provenance: 'computed' },
    ]);

    expect(edited.provenance).toBe('manual-edited');
    expect(edited.sourceComputedClusterId).toBe('a');
  });

  it('prevents empty playstyles', () => {
    const result = moveHeroMembership({
      clusters: [cluster('a', ['axe']), cluster('b', ['dazzle'])],
      heroId: 'axe',
      sourceClusterId: 'a',
      targetClusterId: 'b',
      mode: 'exclusive',
      evaluations,
    });

    expect(result.changed).toBe(false);
    expect(result.error).toMatch(/garder au moins un héros/i);
    expect(heroIds(result.clusters, 'a')).toEqual(['axe']);
  });
});

const evaluations: PlayerHeroEvaluationV2[] = [
  evaluation('axe', metrics({ hero_damage: 5, initiation: 5 })),
  evaluation('bane', metrics({ hero_damage: 1, save: 5 })),
  evaluation('dazzle', metrics({ hero_damage: 3, save: 5 })),
];

function evaluation(
  heroId: string,
  metrics: CompleteHeroMetricMap,
): PlayerHeroEvaluationV2 {
  return {
    playerId: 'player',
    heroId,
    position: 3,
    metricSchemaVersion: 2,
    metrics: metrics as PlayerHeroEvaluationV2['metrics'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function cluster(
  id: string,
  heroIds: string[],
): PersonalPlaystyleCluster {
  return {
    id,
    playerId: 'player',
    heroIds,
    centroid: metrics({}),
    name: null,
  };
}

function heroIds(clusters: PersonalPlaystyleCluster[], id: string): string[] {
  return find(clusters, id).heroIds;
}

function find(
  clusters: PersonalPlaystyleCluster[],
  id: string,
): PersonalPlaystyleCluster {
  const found = clusters.find((cluster) => cluster.id === id);
  if (!found) {
    throw new Error(`Missing cluster ${id}`);
  }
  return found;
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
