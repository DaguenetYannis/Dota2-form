import { describe, expect, it } from 'vitest';
import type { CommunityPlaystyleRegion } from '@/domain/entities/community-playstyle-region';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import { euclideanDistance } from './personal-playstyle-clusterer';
import {
  buildCollectiveProjectionFrame,
  projectedDistance,
} from './playstyle-landscape-projector';
import {
  buildCollectivePlaystyleLandscapeModel,
  neighborhoodNodeIds,
} from './playstyle-landscape-builder';

describe('collective playstyle landscape building', () => {
  it('produces deterministic coordinates for identical collective input', () => {
    const regions = fixtureRegions();

    expect(buildCollectiveProjectionFrame(regions).regionPoints).toEqual(
      buildCollectiveProjectionFrame(regions).regionPoints,
    );
  });

  it('projects similar regions closer than strongly dissimilar regions', () => {
    const frame = buildCollectiveProjectionFrame([
      region('region-a', metrics({ save: 5 })),
      region('region-b', metrics({ save: 4.8 })),
      region('region-c', metrics({ initiation: 5, building_damage: 5 })),
    ]);
    const a = point(frame.regionPoints, 'region-a');
    const b = point(frame.regionPoints, 'region-b');
    const c = point(frame.regionPoints, 'region-c');

    expect(projectedDistance(a, b)).toBeLessThan(projectedDistance(a, c));
  });

  it('keeps geometric similarity based on 9D centroids, not 2D screen distance', () => {
    const model = buildCollectivePlaystyleLandscapeModel({
      regions: fixtureRegions(),
      personalClusters: [],
      labels: [],
      labelObservations: [],
    });
    const edge = model.edges[0];
    const source = model.nodes.find((node) => node.id === edge.sourceId);
    const target = model.nodes.find((node) => node.id === edge.targetId);

    expect(source).toBeDefined();
    expect(target).toBeDefined();
    expect(edge.distance).toBe(
      euclideanDistance(source!.centroid, target!.centroid),
    );
    expect(edge.distance).not.toBe(projectedDistance(source!, target!));
  });

  it('projects personal clusters into the collective map without replacing them', () => {
    const personal = [
      personalCluster('mine-a', metrics({ save: 4.5, enabler: 3.8 })),
      personalCluster('mine-b', metrics({ initiation: 4.5, control: 4.5 })),
    ];
    const model = buildCollectivePlaystyleLandscapeModel({
      regions: fixtureRegions(),
      personalClusters: personal,
      labels: [],
      labelObservations: [],
    });

    expect(
      model.nodes.filter((node) => node.type === 'personal-playstyle'),
    ).toHaveLength(2);
    expect(model.nodes.some((node) => node.id === 'mine-a')).toBe(true);
    expect(model.nodes.some((node) => node.id === 'region-save')).toBe(true);
  });

  it('limits nearest-neighbor geometric edges', () => {
    const model = buildCollectivePlaystyleLandscapeModel({
      regions: fixtureRegions(),
      personalClusters: [],
      labels: [],
      labelObservations: [],
    });
    const fullyConnectedEdgeCount = (fixtureRegions().length * (fixtureRegions().length - 1)) / 2;

    expect(model.edges.length).toBeGreaterThan(0);
    expect(model.edges.length).toBeLessThan(fullyConnectedEdgeCount);
    expect(
      model.edges.every((edge) => edge.relationship === 'geometric-similarity'),
    ).toBe(true);
  });

  it('selecting a node exposes its geometric neighborhood', () => {
    const model = buildCollectivePlaystyleLandscapeModel({
      regions: fixtureRegions(),
      personalClusters: [personalCluster('mine-a', metrics({ save: 4.8 }))],
      labels: [],
      labelObservations: [],
    });
    const neighborhood = neighborhoodNodeIds(model, 'mine-a');

    expect(neighborhood.has('mine-a')).toBe(true);
    expect([...neighborhood].some((id) => id.startsWith('region-'))).toBe(true);
  });

  it('one and two region cases project and build safely', () => {
    const one = buildCollectivePlaystyleLandscapeModel({
      regions: [region('region-one', metrics({ save: 5 }))],
      personalClusters: [],
      labels: [],
      labelObservations: [],
    });
    expect(one.nodes).toHaveLength(1);
    expect(one.edges).toHaveLength(0);

    const two = buildCollectivePlaystyleLandscapeModel({
      regions: [
        region('region-one', metrics({ save: 5 })),
        region('region-two', metrics({ initiation: 5 })),
      ],
      personalClusters: [],
      labels: [],
      labelObservations: [],
    });
    expect(two.nodes).toHaveLength(2);
    expect(two.edges).toHaveLength(1);
  });
});

function fixtureRegions(): CommunityPlaystyleRegion[] {
  return [
    region('region-save', metrics({ save: 5, enabler: 4 })),
    region('region-save-neighbor', metrics({ save: 4.7, enabler: 4 })),
    region('region-init', metrics({ initiation: 5, control: 5 })),
    region('region-siege', metrics({ building_damage: 5, farm_dependency: 5 })),
  ];
}

function region(
  id: string,
  centroid: CompleteHeroMetricMap,
): CommunityPlaystyleRegion {
  return {
    id,
    centroid,
    personalClusterIds: [`${id}-observation`],
    observationCount: 1,
  };
}

function personalCluster(
  id: string,
  centroid: CompleteHeroMetricMap,
): PersonalPlaystyleCluster {
  return {
    id,
    playerId: 'current-player',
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

function point(points: { id: string; x: number; y: number }[], id: string) {
  const found = points.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Missing point ${id}`);
  }
  return found;
}
