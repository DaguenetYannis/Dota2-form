import { describe, expect, it } from 'vitest';
import type { CommunityPlaystyleRegion } from '@/domain/entities/community-playstyle-region';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import { buildCollectivePlaystyleLandscapeModel } from './playstyle-landscape-builder';
import {
  AgglomerativeCommunityPlaystyleClusterer,
  explainCommunityPlaystyleClustering,
} from './community-playstyle-clusterer';

describe('AgglomerativeCommunityPlaystyleClusterer', () => {
  it('builds multiple community regions from personal centroids across players', () => {
    const regions = new AgglomerativeCommunityPlaystyleClusterer().cluster([
      cluster('p1', 'save-1', metrics({ save: 5, enabler: 4 })),
      cluster('p2', 'save-2', metrics({ save: 4.8, enabler: 4.2 })),
      cluster('p3', 'init-1', metrics({ initiation: 5, control: 5 })),
      cluster('p4', 'init-2', metrics({ initiation: 4.8, control: 4.9 })),
      cluster('p5', 'siege-1', metrics({ building_damage: 5, farm_dependency: 5 })),
      cluster('p6', 'siege-2', metrics({ building_damage: 4.8, farm_dependency: 4.9 })),
    ]);

    expect(regions.length).toBeGreaterThan(1);
    expect(
      regions.flatMap((region) => region.personalClusterIds).sort(),
    ).toEqual(['init-1', 'init-2', 'save-1', 'save-2', 'siege-1', 'siege-2']);
  });

  it('is independent of input order', () => {
    const input = [
      cluster('p1', 'a1', metrics({ save: 5 })),
      cluster('p2', 'a2', metrics({ save: 4.9 })),
      cluster('p3', 'b1', metrics({ initiation: 5 })),
      cluster('p4', 'b2', metrics({ initiation: 4.9 })),
    ];
    const clusterer = new AgglomerativeCommunityPlaystyleClusterer();

    expect(clusterer.cluster(input)).toEqual(clusterer.cluster([...input].reverse()));
  });

  it('does not modify personal cluster centroids', () => {
    const input = [
      cluster('p1', 'a1', metrics({ save: 5 })),
      cluster('p2', 'a2', metrics({ save: 4.9 })),
    ];
    const original = input.map((item) => ({ ...item.centroid }));

    new AgglomerativeCommunityPlaystyleClusterer().cluster(input);

    expect(input.map((item) => item.centroid)).toEqual(original);
  });

  it('keeps identical human and computed observations distinct in aggregation', () => {
    const regions = new AgglomerativeCommunityPlaystyleClusterer().cluster([
      {
        ...cluster('p1', 'computed-a', metrics({ save: 5 })),
        membershipSource: 'computed',
        provenance: 'computed',
      },
      {
        ...cluster('p1', 'human-a', metrics({ save: 5 })),
        membershipSource: 'manual',
        provenance: 'manual',
      },
    ]);

    expect(regions).toHaveLength(1);
    expect(regions[0].personalClusterIds).toEqual(['computed-a', 'human-a']);
    expect(regions[0].observationCount).toBe(2);
    expect(regions[0].observationProvenanceCounts).toEqual({
      computed: 1,
      human: 1,
    });
    expect(regions[0].observationSourceCounts).toEqual({
      placeholder: 0,
      appComputed: 1,
      human: 1,
    });
  });

  it('tracks placeholder fixture observations separately from app-computed ones', () => {
    const regions = new AgglomerativeCommunityPlaystyleClusterer().cluster([
      {
        ...cluster('fixture-player-1', 'fixture-a', metrics({ save: 5 })),
        sourceConfigurationId: 'synthetic-collective-fixture-v2',
      },
      {
        ...cluster('p1', 'computed-a', metrics({ save: 5 })),
        membershipSource: 'computed',
        provenance: 'computed',
      },
    ]);

    expect(regions).toHaveLength(1);
    expect(regions[0].observationProvenanceCounts).toEqual({
      computed: 2,
      human: 0,
    });
    expect(regions[0].observationSourceCounts).toEqual({
      placeholder: 1,
      appComputed: 1,
      human: 0,
    });
  });

  it('preserves stable region IDs through small observation changes', () => {
    const clusterer = new AgglomerativeCommunityPlaystyleClusterer();
    const first = clusterer.cluster([
      cluster('p1', 'left-1', metrics({ save: 5 })),
      cluster('p2', 'left-2', metrics({ save: 4.8 })),
      cluster('p3', 'right-1', metrics({ initiation: 5 })),
      cluster('p4', 'right-2', metrics({ initiation: 4.8 })),
    ]);
    const namedPrevious = first.map((region, index) => ({
      ...region,
      id: `stable-${index + 1}`,
    }));

    const second = clusterer.cluster(
      [
        cluster('p4', 'right-2', metrics({ initiation: 4.75 })),
        cluster('p3', 'right-1', metrics({ initiation: 4.95 })),
        cluster('p2', 'left-2', metrics({ save: 4.75 })),
        cluster('p1', 'left-1', metrics({ save: 4.95 })),
      ],
      namedPrevious,
    );

    expect(second.map((region) => region.id).sort()).toEqual([
      'stable-1',
      'stable-2',
    ]);
  });

  it('does not let labels affect centroid, membership, IDs, or geometric edges', () => {
    const regions: CommunityPlaystyleRegion[] = [
      {
        id: 'region-a',
        centroid: metrics({ save: 5 }),
        personalClusterIds: ['a1', 'a2'],
        observationCount: 2,
      },
      {
        id: 'region-b',
        centroid: metrics({ initiation: 5 }),
        personalClusterIds: ['b1', 'b2'],
        observationCount: 2,
      },
    ];
    const labels = [
      { id: 'label-save', label: 'Save' },
      { id: 'label-renamed', label: 'Guardian' },
    ];
    const first = buildCollectivePlaystyleLandscapeModel({
      regions,
      personalClusters: [],
      labels,
      labelObservations: [
        observation('a1', 'label-save'),
        observation('a2', 'label-save'),
      ],
    });
    const renamed = buildCollectivePlaystyleLandscapeModel({
      regions,
      personalClusters: [],
      labels,
      labelObservations: [
        observation('a1', 'label-renamed'),
        observation('a2', 'label-renamed'),
      ],
    });

    expect(stripSemanticLabels(renamed)).toEqual(stripSemanticLabels(first));
    expect(renamed.nodes.find((node) => node.id === 'region-a')?.label).toBe(
      'Guardian',
    );
  });

  it('keeps two geometrically distinct regions even when they share a label', () => {
    const regions: CommunityPlaystyleRegion[] = [
      {
        id: 'region-enabler-save',
        centroid: metrics({ save: 5, enabler: 5 }),
        personalClusterIds: ['a1'],
        observationCount: 1,
      },
      {
        id: 'region-enabler-mobile',
        centroid: metrics({ mobility: 5, hero_damage: 5, enabler: 5 }),
        personalClusterIds: ['b1'],
        observationCount: 1,
      },
    ];
    const model = buildCollectivePlaystyleLandscapeModel({
      regions,
      personalClusters: [],
      labels: [{ id: 'label-enabler', label: 'Enabler' }],
      labelObservations: [
        observation('a1', 'label-enabler'),
        observation('b1', 'label-enabler'),
      ],
    });

    expect(model.nodes).toHaveLength(2);
    expect(model.nodes.map((node) => node.label)).toEqual([
      'Enabler',
      'Enabler',
    ]);
    expect(model.nodes.map((node) => node.id).sort()).toEqual([
      'region-enabler-mobile',
      'region-enabler-save',
    ]);
  });

  it('explains collective region count with separate collective constants', () => {
    const explanation = explainCommunityPlaystyleClustering([
      cluster('p1', 'a1', metrics({ save: 5 })),
      cluster('p2', 'a2', metrics({ save: 4.9 })),
      cluster('p3', 'b1', metrics({ initiation: 5 })),
      cluster('p4', 'b2', metrics({ initiation: 4.9 })),
    ]);

    expect(explanation.selectedK).toBeGreaterThan(1);
    expect(explanation.candidates.map((candidate) => candidate.k)).toEqual([
      1, 2, 3, 4,
    ]);
  });
});

function cluster(
  playerId: string,
  id: string,
  centroid: CompleteHeroMetricMap,
): PersonalPlaystyleCluster {
  return {
    id,
    playerId,
    heroIds: [id],
    centroid,
    name: null,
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

function observation(personalClusterId: string, labelId: string) {
  return {
    id: `obs-${personalClusterId}-${labelId}`,
    personalClusterId,
    labelId,
    weight: 1,
  };
}

function stripSemanticLabels(
  model: ReturnType<typeof buildCollectivePlaystyleLandscapeModel>,
) {
  return {
    edges: model.edges,
    nodes: model.nodes.map(({ label, labelSummaries, ...node }) => node),
  };
}
