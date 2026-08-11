import { describe, expect, it } from 'vitest';
import {
  heroMetricSchemaVersion,
  type DotaPosition,
  type HeroMetricMap,
  type PlayerHeroEvaluationV2,
} from '@/domain/entities/player-hero-evaluation';
import { MeanCommunityHeroMetricAggregator } from './community-hero-metric-aggregator';

describe('MeanCommunityHeroMetricAggregator', () => {
  it('filters by one position and excludes the current player', () => {
    const summary = new MeanCommunityHeroMetricAggregator().aggregate(
      'pango',
      [3],
      [
        evaluation('me', 'pango', 3, metrics({ initiation: 1 })),
        evaluation('other-a', 'pango', 3, metrics({ initiation: 5 })),
        evaluation('other-b', 'pango', 2, metrics({ initiation: 0 })),
      ],
      { excludePlayerId: 'me' },
    );

    expect(summary.sampleCount).toBe(1);
    expect(summary.centroid?.initiation).toBe(5);
    expect(summary.positions).toEqual([3]);
  });

  it('aggregates exactly the selected role set', () => {
    const summary = new MeanCommunityHeroMetricAggregator().aggregate('pango', [3, 4], [
      evaluation('other-a', 'pango', 3, metrics({ control: 5 })),
      evaluation('other-b', 'pango', 4, metrics({ control: 3 })),
      evaluation('other-c', 'pango', 5, metrics({ control: 0 })),
    ]);

    expect(summary.sampleCount).toBe(2);
    expect(summary.centroid?.control).toBe(4);
  });

  it('uses all valid positions when all positions are selected', () => {
    const summary = new MeanCommunityHeroMetricAggregator().aggregate('pango', [1, 2, 3, 4, 5], [
      evaluation('other-a', 'pango', 2, metrics({ mobility: 2 })),
      evaluation('other-b', 'pango', 5, metrics({ mobility: 4 })),
    ]);

    expect(summary.sampleCount).toBe(2);
    expect(summary.centroid?.mobility).toBe(3);
  });

  it('marks small role-specific samples as low sample', () => {
    const summary = new MeanCommunityHeroMetricAggregator().aggregate('pango', [5], [
      evaluation('other-a', 'pango', 5, metrics({ save: 4 })),
    ]);

    expect(summary.lowSample).toBe(true);
    expect(summary.perMetricSampleCounts.save).toBe(1);
  });
});

function evaluation(
  playerId: string,
  heroId: string,
  position: DotaPosition,
  metrics: HeroMetricMap,
): PlayerHeroEvaluationV2 {
  return {
    playerId,
    heroId,
    position,
    metricSchemaVersion: heroMetricSchemaVersion,
    metrics,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function metrics(overrides: Partial<HeroMetricMap>): HeroMetricMap {
  return {
    mobility: 1,
    hero_damage: 1,
    farm_dependency: 1,
    building_damage: 1,
    enabler: 1,
    save: 1,
    control: 1,
    teamfight: 1,
    initiation: 1,
    ...overrides,
  };
}
