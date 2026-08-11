import type { CompleteHeroMetricMap } from './personal-playstyle-cluster';

export interface CommunityPlaystyleArchetype {
  id: string;
  label: string;
  centroid: CompleteHeroMetricMap;
}
