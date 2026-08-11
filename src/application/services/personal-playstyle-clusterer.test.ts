import { describe, expect, it } from 'vitest';
import { CosinePlaystyleArchetypeMatcher } from './playstyle-archetype-matcher';
import {
  AgglomerativePersonalPlaystyleClusterer,
  explainAgglomerativeClustering,
  toCompleteMetricMap,
} from './personal-playstyle-clusterer';
import type { CommunityPlaystyleArchetype } from '@/domain/entities/community-playstyle-archetype';
import type { CompleteHeroMetricMap } from '@/domain/entities/personal-playstyle-cluster';
import {
  createEmptyHeroMetricMap,
  heroMetricSchemaVersion,
  type HeroMetricMap,
  type PlayerHeroEvaluationV2,
} from '@/domain/entities/player-hero-evaluation';

const aggressive: HeroMetricMap = {
  mobility: 5,
  hero_damage: 5,
  farm_dependency: 1,
  building_damage: 1,
  enabler: 1,
  save: 0,
  control: 5,
  teamfight: 5,
  initiation: 5,
};

const defensive: HeroMetricMap = {
  mobility: 1,
  hero_damage: 1,
  farm_dependency: 1,
  building_damage: 0,
  enabler: 5,
  save: 5,
  control: 2,
  teamfight: 3,
  initiation: 1,
};

describe('AgglomerativePersonalPlaystyleClusterer', () => {
  it('excludes incomplete hero evaluations and calculates centroids', () => {
    const clusters = new AgglomerativePersonalPlaystyleClusterer().cluster([
      evaluation('player-1', 'axe', aggressive),
      evaluation('player-1', 'bane', { ...aggressive, mobility: 3 }),
      evaluation('player-1', 'chen', {
        ...createEmptyHeroMetricMap(),
        mobility: 1,
      }),
    ]);

    expect(clusters).toHaveLength(1);
    expect(clusters[0].heroIds).toEqual(['axe', 'bane']);
    expect(clusters[0].centroid.mobility).toBe(4);
    expect(clusters[0].centroid.initiation).toBe(5);
  });

  it('is deterministic and creates multiple clusters for distinct vectors', () => {
    const input = [
      evaluation('player-1', 'bane', defensive),
      evaluation('player-1', 'axe', aggressive),
      evaluation('player-1', 'chen', defensive),
      evaluation('player-1', 'earthshaker', aggressive),
    ];
    const first = new AgglomerativePersonalPlaystyleClusterer().cluster(input);
    const second = new AgglomerativePersonalPlaystyleClusterer().cluster([
      ...input,
    ].reverse());

    expect(first).toEqual(second);
    expect(first).toHaveLength(2);
  });

  it('can split a small sample when heroes are clearly far apart', () => {
    const clusters = new AgglomerativePersonalPlaystyleClusterer().cluster([
      evaluation('player-1', 'axe', aggressive),
      evaluation('player-1', 'dazzle', defensive),
    ]);

    expect(clusters).toHaveLength(2);
    expect(clusters.map((cluster) => cluster.heroIds)).toEqual([
      ['axe'],
      ['dazzle'],
    ]);
  });

  it('rejects clustering evaluations from several players together', () => {
    expect(() =>
      new AgglomerativePersonalPlaystyleClusterer().cluster([
        evaluation('player-1', 'axe', aggressive),
        evaluation('player-2', 'bane', defensive),
      ]),
    ).toThrow(/exactly one player/i);
  });

  it('selects multiple clusters from a smooth merge-distance curve when structure is useful', () => {
    const explanation = explainAgglomerativeClustering(
      smoothStructuredHeroPool.map((metrics, index) =>
        evaluation('player-1', `hero-${index + 1}`, metrics),
      ),
    );

    expect(explanation.selectedK).toBeGreaterThan(1);
    expect(explanation.mergeDistances.at(-1)).toBeGreaterThan(
      explanation.mergeDistances[0],
    );
  });

  it('keeps genuinely homogeneous hero pools as one cluster', () => {
    const nearIdentical = Array.from({ length: 8 }, (_, index) =>
      evaluation('player-1', `same-${index + 1}`, {
        mobility: 3,
        hero_damage: 3,
        farm_dependency: 3,
        building_damage: 3,
        enabler: 3,
        save: 3,
        control: 3,
        teamfight: 3,
        initiation: 3,
      }),
    );

    expect(explainAgglomerativeClustering(nearIdentical).selectedK).toBe(1);
  });

  it('selects multiple clusters for clearly separated pools', () => {
    const clearlySeparated = [
      evaluation('player-1', 'a1', aggressive),
      evaluation('player-1', 'a2', aggressive),
      evaluation('player-1', 'a3', { ...aggressive, mobility: 4 }),
      evaluation('player-1', 'd1', defensive),
      evaluation('player-1', 'd2', defensive),
      evaluation('player-1', 'd3', { ...defensive, save: 4 }),
    ];

    expect(explainAgglomerativeClustering(clearlySeparated).selectedK).toBe(2);
  });

  it('penalizes extra cuts that create singleton or tiny clusters', () => {
    const explanation = explainAgglomerativeClustering(
      singletonTemptationPool.map((metrics, index) =>
        evaluation('player-1', `tempt-${index + 1}`, metrics),
      ),
    );
    const k2 = explanation.candidates.find((candidate) => candidate.k === 2);
    const k3 = explanation.candidates.find((candidate) => candidate.k === 3);

    expect(k2).toBeDefined();
    expect(k3).toBeDefined();
    expect(k3?.clusterSizes).toContain(1);
    expect(k3?.tinyClusterPenalty).toBeGreaterThan(
      k2?.tinyClusterPenalty ?? 0,
    );
    expect(k2?.score).toBeLessThan(k3?.score ?? Number.POSITIVE_INFINITY);
  });

  it('never converts missing metrics to zero during vectorization', () => {
    expect(() =>
      toCompleteMetricMap(
        evaluation('player-1', 'chen', {
          ...aggressive,
          save: null,
        }),
      ),
    ).toThrow(/complete hero evaluations/i);
  });

  it('preserves cluster identity and name after a small centroid change', () => {
    const clusterer = new AgglomerativePersonalPlaystyleClusterer();
    const previous = clusterer.cluster([
      evaluation('player-1', 'axe', aggressive),
      evaluation('player-1', 'earthshaker', aggressive),
    ]);
    const named = [{ ...previous[0], name: 'Go Button' }];
    const next = clusterer.cluster(
      [
        evaluation('player-1', 'axe', { ...aggressive, mobility: 4 }),
        evaluation('player-1', 'earthshaker', aggressive),
      ],
      named,
    );

    expect(next[0].id).toBe(previous[0].id);
    expect(next[0].name).toBe('Go Button');
    expect(next[0].heroIds).toEqual(['axe', 'earthshaker']);
    expect(next[0].centroid.mobility).toBe(4.5);
  });

  it('uses membership overlap in global identity matching when centroids are ambiguous', () => {
    const clusterer = new AgglomerativePersonalPlaystyleClusterer();
    const previous = [
      {
        id: 'cluster-axe',
        playerId: 'player-1',
        heroIds: ['axe'],
        centroid: aggressive as CompleteHeroMetricMap,
        name: 'Shared Label',
      },
      {
        id: 'cluster-bane',
        playerId: 'player-1',
        heroIds: ['bane'],
        centroid: aggressive as CompleteHeroMetricMap,
        name: 'Shared Label',
      },
    ];

    const next = clusterer.cluster(
      [
        evaluation('player-1', 'bane', defensive),
        evaluation('player-1', 'axe', aggressive),
      ],
      previous,
    );

    expect(next.find((cluster) => cluster.heroIds[0] === 'axe')?.id).toBe(
      'cluster-axe',
    );
    expect(next.find((cluster) => cluster.heroIds[0] === 'bane')?.id).toBe(
      'cluster-bane',
    );
    expect(next.map((cluster) => cluster.name)).toEqual([
      'Shared Label',
      'Shared Label',
    ]);
  });

  it('changing a label does not modify centroid or hero membership', () => {
    const [cluster] = new AgglomerativePersonalPlaystyleClusterer().cluster([
      evaluation('player-1', 'axe', aggressive),
    ]);
    const renamed = { ...cluster, name: 'Custom' };

    expect(renamed.centroid).toEqual(cluster.centroid);
    expect(renamed.heroIds).toEqual(cluster.heroIds);
  });
});

const smoothStructuredHeroPool: HeroMetricMap[] = [
  {
    save: 2,
    control: 5,
    enabler: 2,
    mobility: 3,
    teamfight: 5,
    initiation: 5,
    hero_damage: 3,
    building_damage: 2,
    farm_dependency: 5,
  },
  {
    save: 2,
    control: 4,
    enabler: 2,
    mobility: 4,
    teamfight: 4,
    initiation: 5,
    hero_damage: 3,
    building_damage: 2,
    farm_dependency: 4,
  },
  {
    save: 1,
    control: 3,
    enabler: 4,
    mobility: 5,
    teamfight: 3,
    initiation: 4,
    hero_damage: 5,
    building_damage: 2,
    farm_dependency: 3,
  },
  {
    save: 0,
    control: 5,
    enabler: 1,
    mobility: 3,
    teamfight: 5,
    initiation: 2,
    hero_damage: 5,
    building_damage: 5,
    farm_dependency: 4,
  },
  {
    save: 1,
    control: 3,
    enabler: 1,
    mobility: 2,
    teamfight: 5,
    initiation: 3,
    hero_damage: 5,
    building_damage: 0,
    farm_dependency: 4,
  },
  {
    save: 0,
    control: 2,
    enabler: 0,
    mobility: 3,
    teamfight: 3,
    initiation: 3,
    hero_damage: 5,
    building_damage: 4,
    farm_dependency: 4,
  },
  {
    save: 2,
    control: 5,
    enabler: 3,
    mobility: 5,
    teamfight: 5,
    initiation: 5,
    hero_damage: 3,
    building_damage: 2,
    farm_dependency: 4,
  },
  {
    save: 5,
    control: 3,
    enabler: 2,
    mobility: 5,
    teamfight: 5,
    initiation: 1,
    hero_damage: 4,
    building_damage: 3,
    farm_dependency: 5,
  },
  {
    save: 0,
    control: 2,
    enabler: 0,
    mobility: 4,
    teamfight: 3,
    initiation: 3,
    hero_damage: 4,
    building_damage: 5,
    farm_dependency: 4,
  },
  {
    save: 0,
    control: 3,
    enabler: 0,
    mobility: 4,
    teamfight: 5,
    initiation: 4,
    hero_damage: 5,
    building_damage: 2,
    farm_dependency: 5,
  },
  {
    save: 3,
    control: 3,
    enabler: 0,
    mobility: 3,
    teamfight: 3,
    initiation: 5,
    hero_damage: 5,
    building_damage: 2,
    farm_dependency: 4,
  },
  {
    save: 1,
    control: 5,
    enabler: 0,
    mobility: 5,
    teamfight: 3,
    initiation: 5,
    hero_damage: 5,
    building_damage: 1,
    farm_dependency: 3,
  },
  {
    save: 0,
    control: 4,
    enabler: 0,
    mobility: 4,
    teamfight: 5,
    initiation: 4,
    hero_damage: 5,
    building_damage: 1,
    farm_dependency: 5,
  },
  {
    save: 1,
    control: 3,
    enabler: 1,
    mobility: 2,
    teamfight: 5,
    initiation: 3,
    hero_damage: 4,
    building_damage: 1,
    farm_dependency: 3,
  },
  {
    save: 0,
    control: 3,
    enabler: 0,
    mobility: 5,
    teamfight: 3,
    initiation: 4,
    hero_damage: 4,
    building_damage: 1,
    farm_dependency: 3,
  },
  {
    save: 0,
    control: 3,
    enabler: 0,
    mobility: 3,
    teamfight: 3,
    initiation: 5,
    hero_damage: 4,
    building_damage: 4,
    farm_dependency: 5,
  },
  {
    save: 3,
    control: 4,
    enabler: 0,
    mobility: 5,
    teamfight: 4,
    initiation: 5,
    hero_damage: 4,
    building_damage: 1,
    farm_dependency: 3,
  },
  {
    save: 0,
    control: 5,
    enabler: 1,
    mobility: 2,
    teamfight: 5,
    initiation: 3,
    hero_damage: 3,
    building_damage: 1,
    farm_dependency: 3,
  },
  {
    save: 0,
    control: 3,
    enabler: 4,
    mobility: 3,
    teamfight: 2,
    initiation: 3,
    hero_damage: 5,
    building_damage: 1,
    farm_dependency: 4,
  },
  {
    save: 4,
    control: 1,
    enabler: 4,
    mobility: 2,
    teamfight: 5,
    initiation: 2,
    hero_damage: 4,
    building_damage: 1,
    farm_dependency: 4,
  },
];

const singletonTemptationPool: HeroMetricMap[] = [
  aggressive,
  { ...aggressive, mobility: 4 },
  { ...aggressive, hero_damage: 4 },
  { ...aggressive, control: 4 },
  defensive,
  { ...defensive, save: 4 },
  { ...defensive, enabler: 4 },
  { ...defensive, teamfight: 4 },
  {
    mobility: 5,
    hero_damage: 0,
    farm_dependency: 5,
    building_damage: 0,
    enabler: 5,
    save: 0,
    control: 5,
    teamfight: 0,
    initiation: 5,
  },
];

describe('CosinePlaystyleArchetypeMatcher', () => {
  it('sorts archetypes by similarity without merging duplicate labels', () => {
    const archetypes: CommunityPlaystyleArchetype[] = [
      { id: 'enabler-b', label: 'Enabler', centroid: defensive as CompleteHeroMetricMap },
      { id: 'initiator-a', label: 'Initiator', centroid: aggressive as CompleteHeroMetricMap },
      { id: 'enabler-a', label: 'Enabler', centroid: aggressive as CompleteHeroMetricMap },
    ];

    const matches = new CosinePlaystyleArchetypeMatcher(archetypes).match(
      aggressive as CompleteHeroMetricMap,
    );

    expect(matches.map((match) => match.archetype.id)).toEqual([
      'enabler-a',
      'initiator-a',
      'enabler-b',
    ]);
    expect(matches.filter((match) => match.archetype.label === 'Enabler')).toHaveLength(2);
  });
});

function evaluation(
  playerId: string,
  heroId: string,
  metrics: HeroMetricMap,
): PlayerHeroEvaluationV2 {
  return {
    playerId,
    heroId,
    position: 3,
    metricSchemaVersion: heroMetricSchemaVersion,
    metrics,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}
