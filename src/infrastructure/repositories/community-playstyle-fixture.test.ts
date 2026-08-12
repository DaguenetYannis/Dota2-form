import { describe, expect, it } from 'vitest';
import { AgglomerativeCommunityPlaystyleClusterer } from '@/application/services/community-playstyle-clusterer';
import { euclideanDistance } from '@/application/services/personal-playstyle-clusterer';
import { heroMetricIds } from '@/domain/entities/player-hero-evaluation';
import type { CompleteHeroMetricMap } from '@/domain/entities/personal-playstyle-cluster';
import {
  collectiveLabelObservationsFixture,
  collectivePersonalPlaystyleClustersFixture,
  collectivePlaystyleLabelsFixture,
  syntheticFixtureObservationMetadata,
  syntheticFixtureRegions,
} from './community-playstyle-fixture';

describe('synthetic collective playstyle fixture geometry', () => {
  const analysis = analyzeFixture();

  it('contains a deterministic broad synthetic dataset with complete centroids', () => {
    expect(collectivePersonalPlaystyleClustersFixture).toHaveLength(40);
    expect(collectivePersonalPlaystyleClustersFixture.length).toBeGreaterThanOrEqual(
      30,
    );
    expect(collectivePersonalPlaystyleClustersFixture[0].id).toBe(
      'fixture-save-guardian',
    );
    expect(collectivePersonalPlaystyleClustersFixture.at(-1)?.id).toBe(
      'fixture-outlier-low-control-damage-save',
    );
    expect(
      collectivePersonalPlaystyleClustersFixture.every(
        (cluster) =>
          cluster.id.startsWith('fixture-') &&
          cluster.playerId.startsWith('fixture-player-') &&
          cluster.sourceConfigurationId === 'synthetic-collective-fixture-v2',
      ),
    ).toBe(true);
    expect(
      collectivePersonalPlaystyleClustersFixture.every((cluster) =>
        hasCompleteCentroid(cluster.centroid),
      ),
    ).toBe(true);
    expect(syntheticFixtureRegions).toHaveLength(10);
  });

  it('matches the target clear, border, and outlier composition', () => {
    expect(analysis.kindCounts).toEqual({
      border: 7,
      clear: 30,
      outlier: 3,
    });
  });

  it('has lower clear-region dispersion than between-region separation on average', () => {
    expect(analysis.meanWithinRegionDispersion).toBeLessThan(
      analysis.meanBetweenCenterDistance * 0.45,
    );
    expect(
      [...analysis.dispersionByRegion.values()].every(
        (dispersion) => dispersion < 1.3,
      ),
    ).toBe(true);
  });

  it('includes border observations that are measurably close to multiple regions', () => {
    expect(analysis.ambiguousBorderIds).toEqual([
      'fixture-border-brawler-carry',
      'fixture-border-control-playmaker',
      'fixture-border-hunter-siege',
      'fixture-border-init-brawler',
      'fixture-border-playmaker-initiator',
      'fixture-border-save-teamfight',
      'fixture-border-siege-tempo',
    ]);
  });

  it('keeps polysemous labels separated in metric space', () => {
    expect(analysis.polysemousLabels).toEqual(
      expect.arrayContaining(['Enabler', 'Support', 'Teamfighter', 'Tempo']),
    );
  });

  it('contains competing labels within the same geometric scaffold region', () => {
    expect(analysis.competingRegionLabels.get('save-sustain')).toEqual(
      expect.arrayContaining(['Save', 'Healer', 'Support', 'Enabler']),
    );
    expect(analysis.competingRegionLabels.get('frontline-initiator')).toEqual(
      expect.arrayContaining(['Initiator', 'Frontliner', 'Teamfighter']),
    );
    expect(analysis.competingRegionLabels.get('siege-objective-core')).toEqual(
      expect.arrayContaining(['Siege Core', 'Pusher', 'Objective', 'Tempo']),
    );
  });

  it('keeps outliers identifiable without dropping or collapsing normal observations', () => {
    const clusteredIds = analysis.clusteredRegions
      .flatMap((region) => region.personalClusterIds)
      .sort((left, right) => left.localeCompare(right));

    expect(clusteredIds).toEqual(
      collectivePersonalPlaystyleClustersFixture
        .map((cluster) => cluster.id)
        .sort((left, right) => left.localeCompare(right)),
    );
    expect(analysis.clusteredRegions.length).toBeGreaterThan(1);
    expect(analysis.outlierNearestDistances.every((distance) => distance > 2)).toBe(
      true,
    );
  });
});

function analyzeFixture() {
  const metadataById = new Map(
    syntheticFixtureObservationMetadata.map((metadata) => [
      metadata.id,
      metadata,
    ]),
  );
  const regionById = new Map(
    syntheticFixtureRegions.map((region) => [region.id, region]),
  );
  const labelsById = new Map(
    collectivePlaystyleLabelsFixture.map((label) => [label.id, label.label]),
  );
  const labelsByClusterId = new Map<string, string[]>();
  collectiveLabelObservationsFixture.forEach((observation) => {
    labelsByClusterId.set(observation.personalClusterId, [
      ...(labelsByClusterId.get(observation.personalClusterId) ?? []),
      labelsById.get(observation.labelId) ?? observation.labelId,
    ]);
  });

  const kindCounts = syntheticFixtureObservationMetadata.reduce(
    (counts, metadata) => ({
      ...counts,
      [metadata.kind]: counts[metadata.kind] + 1,
    }),
    { border: 0, clear: 0, outlier: 0 },
  );
  const centerDistances = pairwise(syntheticFixtureRegions).map(([left, right]) =>
    euclideanDistance(left.center, right.center),
  );
  const dispersionByRegion = new Map(
    syntheticFixtureRegions.map((region) => {
      const clearClusters = collectivePersonalPlaystyleClustersFixture.filter(
        (cluster) => {
          const metadata = metadataById.get(cluster.id);
          return (
            metadata?.kind === 'clear' &&
            metadata.scaffoldRegionIds[0] === region.id
          );
        },
      );
      return [
        region.id,
        mean(
          clearClusters.map((cluster) =>
            euclideanDistance(cluster.centroid, region.center),
          ),
        ),
      ] as const;
    }),
  );
  const borderAmbiguity = collectivePersonalPlaystyleClustersFixture
    .filter((cluster) => metadataById.get(cluster.id)?.kind === 'border')
    .map((cluster) => {
      const nearest = nearestRegions(cluster.centroid).slice(0, 2);
      return {
        id: cluster.id,
        nearest,
        ratio: nearest[1].distance / nearest[0].distance,
      };
    });
  const ambiguousBorderIds = borderAmbiguity
    .filter((item) => item.ratio <= 1.28)
    .map((item) => item.id)
    .sort((left, right) => left.localeCompare(right));
  const regionIdsByLabel = new Map<string, Set<string>>();
  collectivePersonalPlaystyleClustersFixture.forEach((cluster) => {
    const metadata = metadataById.get(cluster.id);
    if (!metadata || metadata.kind === 'outlier') {
      return;
    }
    (labelsByClusterId.get(cluster.id) ?? []).forEach((label) => {
      const regions = regionIdsByLabel.get(label) ?? new Set<string>();
      metadata.scaffoldRegionIds.forEach((regionId) => regions.add(regionId));
      regionIdsByLabel.set(label, regions);
    });
  });
  const polysemousLabels = [...regionIdsByLabel.entries()]
    .filter(([, regionIds]) => {
      const regions = [...regionIds].map((regionId) => regionById.get(regionId));
      return pairwise(regions).some(
        ([left, right]) =>
          left &&
          right &&
          euclideanDistance(left.center, right.center) >= 3.2,
      );
    })
    .map(([label]) => label)
    .sort((left, right) => left.localeCompare(right));
  const competingRegionLabels = new Map(
    syntheticFixtureRegions.map((region) => {
      const labels = new Set<string>();
      collectivePersonalPlaystyleClustersFixture
        .filter((cluster) => {
          const metadata = metadataById.get(cluster.id);
          return (
            metadata?.kind === 'clear' &&
            metadata.scaffoldRegionIds.includes(region.id)
          );
        })
        .forEach((cluster) =>
          (labelsByClusterId.get(cluster.id) ?? []).forEach((label) =>
            labels.add(label),
          ),
        );
      return [region.id, [...labels].sort((left, right) => left.localeCompare(right))];
    }),
  );
  const outlierNearestDistances = collectivePersonalPlaystyleClustersFixture
    .filter((cluster) => metadataById.get(cluster.id)?.kind === 'outlier')
    .map((cluster) => nearestRegions(cluster.centroid)[0].distance);
  const clusteredRegions = new AgglomerativeCommunityPlaystyleClusterer().cluster(
    collectivePersonalPlaystyleClustersFixture,
  );

  return {
    ambiguousBorderIds,
    clusteredRegions,
    competingRegionLabels,
    dispersionByRegion,
    kindCounts,
    meanBetweenCenterDistance: mean(centerDistances),
    meanWithinRegionDispersion: mean([...dispersionByRegion.values()]),
    outlierNearestDistances,
    polysemousLabels,
  };

  function nearestRegions(centroid: CompleteHeroMetricMap) {
    return syntheticFixtureRegions
      .map((region) => ({
        id: region.id,
        distance: euclideanDistance(centroid, region.center),
      }))
      .sort((left, right) => {
        if (left.distance !== right.distance) {
          return left.distance - right.distance;
        }
        return left.id.localeCompare(right.id);
      });
  }
}

function hasCompleteCentroid(centroid: CompleteHeroMetricMap): boolean {
  return heroMetricIds.every(
    (metricId) =>
      typeof centroid[metricId] === 'number' &&
      Number.isFinite(centroid[metricId]),
  );
}

function pairwise<T>(items: T[]): [T, T][] {
  return items.flatMap((left, leftIndex) =>
    items.slice(leftIndex + 1).map((right) => [left, right] as [T, T]),
  );
}

function mean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
