import type { CompleteHeroMetricMap } from './personal-playstyle-cluster';

export interface CommunityPlaystyleRegion {
  id: string;
  centroid: CompleteHeroMetricMap;
  personalClusterIds: string[];
  observationCount: number;
  observationProvenanceCounts?: {
    computed: number;
    human: number;
  };
  observationSourceCounts?: {
    placeholder: number;
    appComputed: number;
    human: number;
  };
}

export interface PlaystyleLabel {
  id: string;
  label: string;
}

export interface PlaystyleLabelObservation {
  id: string;
  regionId?: string;
  personalClusterId: string;
  labelId: string;
  weight: number;
}

export interface CommunityRegionLabelSummary {
  labelId: string;
  label: string;
  weight: number;
}
