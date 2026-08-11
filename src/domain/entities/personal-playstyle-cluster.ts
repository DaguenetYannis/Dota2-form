import { heroMetricIds, type HeroMetricId } from './player-hero-evaluation';

export type CompleteHeroMetricMap = Record<HeroMetricId, number>;
export type PlaystyleProvenance = 'computed' | 'manual' | 'manual-edited';

export interface PersonalPlaystyleCluster {
  id: string;
  playerId: string;
  heroIds: string[];
  centroid: CompleteHeroMetricMap;
  name: string | null;
  membershipSource?: 'computed' | 'manual';
  provenance?: PlaystyleProvenance;
  sourceComputedClusterId?: string;
  sourceConfigurationId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export function isCompleteCentroid(
  centroid: Partial<Record<HeroMetricId, number>>,
): centroid is CompleteHeroMetricMap {
  return heroMetricIds.every(
    (metricId) =>
      typeof centroid[metricId] === 'number' &&
      Number.isFinite(centroid[metricId]),
  );
}
