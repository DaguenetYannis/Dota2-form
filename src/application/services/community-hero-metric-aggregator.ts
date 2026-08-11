import {
  heroMetricIds,
  isDotaPosition,
  isCompleteHeroEvaluation,
  type DotaPosition,
  type HeroMetricId,
  type PlayerHeroEvaluationV2,
} from '@/domain/entities/player-hero-evaluation';
import type { CompleteHeroMetricMap } from '@/domain/entities/personal-playstyle-cluster';
import { heroMetricCopy } from '@/lib/hero-metrics';

export interface CommunityHeroMetricSummary {
  heroId: string;
  positions: DotaPosition[];
  centroid: CompleteHeroMetricMap | null;
  sampleCount: number;
  perMetricSampleCounts: Record<HeroMetricId, number>;
  lowSample: boolean;
}

export interface CommunityHeroMetricAggregator {
  aggregate(
    heroId: string,
    positions: DotaPosition[],
    evaluations: PlayerHeroEvaluationV2[],
    options?: { excludePlayerId?: string },
  ): CommunityHeroMetricSummary;
}

const lowSampleThreshold = 3;

export class MeanCommunityHeroMetricAggregator
  implements CommunityHeroMetricAggregator
{
  aggregate(
    heroId: string,
    positions: DotaPosition[],
    evaluations: PlayerHeroEvaluationV2[],
    options: { excludePlayerId?: string } = {},
  ): CommunityHeroMetricSummary {
    const selectedPositions = [...new Set(positions)].sort(
      (left, right) => left - right,
    );
    const matching = evaluations
      .filter((evaluation) => evaluation.heroId === heroId)
      .filter(hasConcretePosition)
      .filter((evaluation) => selectedPositions.includes(evaluation.position))
      .filter((evaluation) => evaluation.playerId !== options.excludePlayerId);

    const sums = Object.fromEntries(
      heroMetricIds.map((metricId) => [metricId, 0]),
    ) as Record<HeroMetricId, number>;
    const counts = Object.fromEntries(
      heroMetricIds.map((metricId) => [metricId, 0]),
    ) as Record<HeroMetricId, number>;

    matching.forEach((evaluation) => {
      heroMetricIds.forEach((metricId) => {
        const value = evaluation.metrics[metricId];
        if (value !== null) {
          sums[metricId] += value;
          counts[metricId] += 1;
        }
      });
    });

    const completeSamples = matching.filter(isCompleteHeroEvaluation);
    const hasCompleteCentroid = heroMetricIds.every(
      (metricId) => counts[metricId] > 0,
    );

    return {
      heroId,
      positions: selectedPositions,
      centroid: hasCompleteCentroid
        ? (Object.fromEntries(
            heroMetricIds.map((metricId) => [
              metricId,
              sums[metricId] / counts[metricId],
            ]),
          ) as CompleteHeroMetricMap)
        : null,
      sampleCount: completeSamples.length,
      perMetricSampleCounts: counts,
      lowSample:
        completeSamples.length > 0 && completeSamples.length < lowSampleThreshold,
    };
  }
}

function hasConcretePosition(
  evaluation: PlayerHeroEvaluationV2,
): evaluation is PlayerHeroEvaluationV2 & { position: DotaPosition } {
  return isDotaPosition(evaluation.position);
}

export function communitySummaryToRadarSeries(
  summary: CommunityHeroMetricSummary,
  heroName: string,
): {
  heroId: string;
  heroName: string;
  points: { metricId: HeroMetricId; label: string; value: number }[];
} | null {
  if (!summary.centroid) {
    return null;
  }

  return {
    heroId: `community-${summary.heroId}-${summary.positions.join('-')}`,
    heroName,
    points: heroMetricIds.map((metricId) => ({
      metricId,
      label: heroMetricCopy[metricId].label,
      value: summary.centroid?.[metricId] ?? 0,
    })),
  };
}
