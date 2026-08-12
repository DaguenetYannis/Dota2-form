import type { PlaystyleLabel, PlaystyleLabelObservation } from '@/domain/entities/community-playstyle-region';
import type { PersonalPlaystyleCluster } from '@/domain/entities/personal-playstyle-cluster';

export function personalPlaystyleClustersForCollective(
  clusters: PersonalPlaystyleCluster[],
): PersonalPlaystyleCluster[] {
  return [...clusters].sort((left, right) => left.id.localeCompare(right.id));
}

export function mergeCollectivePersonalClusters(
  baseClusters: PersonalPlaystyleCluster[],
  savedClusters: PersonalPlaystyleCluster[],
): PersonalPlaystyleCluster[] {
  return [...baseClusters, ...savedClusters].sort((left, right) =>
    left.id.localeCompare(right.id),
  );
}

export function mergePlaystyleLabels(
  baseLabels: PlaystyleLabel[],
  savedLabels: PlaystyleLabel[],
): PlaystyleLabel[] {
  return [...baseLabels, ...savedLabels]
    .filter(
      (label, index, labels) =>
        labels.findIndex((candidate) => candidate.id === label.id) === index,
    )
    .sort((left, right) => left.id.localeCompare(right.id));
}

export function mergePlaystyleLabelObservations(
  baseObservations: PlaystyleLabelObservation[],
  savedObservations: PlaystyleLabelObservation[],
): PlaystyleLabelObservation[] {
  return [...baseObservations, ...savedObservations].sort((left, right) =>
    left.id.localeCompare(right.id),
  );
}
