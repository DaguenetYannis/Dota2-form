import type {
  CommunityPlaystyleRegion,
  PlaystyleLabel,
  PlaystyleLabelObservation,
} from '@/domain/entities/community-playstyle-region';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import type { CommunityPlaystyleArchetype } from '@/domain/entities/community-playstyle-archetype';
import { euclideanDistance } from './personal-playstyle-clusterer';
import { CosinePlaystyleArchetypeMatcher } from './playstyle-archetype-matcher';

export interface PlaystyleNameSuggestion {
  label: string;
  scorePercent: number;
  source: 'collective' | 'fixture-archetype';
  regionContributions: PlaystyleNameSuggestionContribution[];
}

export interface PlaystyleNameSuggestionContribution {
  regionId: string;
  regionSimilarity: number;
  labelSupportWithinRegion: number;
  observationConfidence: number;
  contributionScore: number;
}

const maxMetricDistance = Math.sqrt(9 * 5 ** 2);
const maxNearbyRegionCount = 4;
const minimumCollectiveObservationWeight = 3;
const minimumCollectiveSuggestionCount = 1;

export function suggestPlaystyleNames({
  cluster,
  regions,
  labels,
  labelObservations,
  fixtureArchetypes,
}: {
  cluster: PersonalPlaystyleCluster;
  regions: CommunityPlaystyleRegion[];
  labels: PlaystyleLabel[];
  labelObservations: PlaystyleLabelObservation[];
  fixtureArchetypes: CommunityPlaystyleArchetype[];
}): PlaystyleNameSuggestion[] {
  const collective = suggestNamesFromCollectiveRegions({
    centroid: cluster.centroid,
    regions,
    labels,
    labelObservations,
  });

  if (collective.length >= minimumCollectiveSuggestionCount) {
    return collective;
  }

  return new CosinePlaystyleArchetypeMatcher(fixtureArchetypes)
    .match(cluster.centroid)
    .slice(0, 3)
    .map((match) => ({
      label: match.archetype.label,
      scorePercent: match.similarityPercent,
      source: 'fixture-archetype',
      regionContributions: [],
    }));
}

export function suggestNamesFromCollectiveRegions({
  centroid,
  regions,
  labels,
  labelObservations,
}: {
  centroid: CompleteHeroMetricMap;
  regions: CommunityPlaystyleRegion[];
  labels: PlaystyleLabel[];
  labelObservations: PlaystyleLabelObservation[];
}): PlaystyleNameSuggestion[] {
  const labelsById = new Map(labels.map((label) => [label.id, label.label]));
  const regionWeights = summarizeObservationWeightsByRegion(
    regions,
    labelObservations,
  );
  const nearbyRegions = [...regions]
    .sort((left, right) => {
      const leftDistance = euclideanDistance(centroid, left.centroid);
      const rightDistance = euclideanDistance(centroid, right.centroid);
      if (leftDistance !== rightDistance) {
        return leftDistance - rightDistance;
      }
      return left.id.localeCompare(right.id);
    })
    .slice(0, maxNearbyRegionCount);

  const suggestions = new Map<
    string,
    { label: string; score: number; contributions: PlaystyleNameSuggestionContribution[] }
  >();

  nearbyRegions.forEach((region) => {
    const weights = regionWeights.get(region.id);
    if (!weights) {
      return;
    }
    const totalWeight = [...weights.values()].reduce(
      (sum, weight) => sum + weight,
      0,
    );
    if (totalWeight <= 0) {
      return;
    }
    const distance = euclideanDistance(centroid, region.centroid);
    const regionSimilarity = Math.max(0, 1 - distance / maxMetricDistance);
    const observationConfidence = Math.min(
      1,
      totalWeight / minimumCollectiveObservationWeight,
    );

    weights.forEach((labelWeight, labelId) => {
      const label = labelsById.get(labelId) ?? labelId;
      const labelSupportWithinRegion = labelWeight / totalWeight;
      const contributionScore =
        regionSimilarity * labelSupportWithinRegion * observationConfidence;
      const current = suggestions.get(label) ?? {
        label,
        score: 0,
        contributions: [],
      };
      current.score += contributionScore;
      current.contributions.push({
        regionId: region.id,
        regionSimilarity,
        labelSupportWithinRegion,
        observationConfidence,
        contributionScore,
      });
      suggestions.set(label, current);
    });
  });

  return [...suggestions.values()]
    .sort((left, right) => {
      if (left.score !== right.score) {
        return right.score - left.score;
      }
      return left.label.localeCompare(right.label);
    })
    .slice(0, 3)
    .map((suggestion) => ({
      label: suggestion.label,
      scorePercent: Math.round(Math.min(1, suggestion.score) * 100),
      source: 'collective',
      regionContributions: suggestion.contributions.sort((left, right) => {
        if (left.contributionScore !== right.contributionScore) {
          return right.contributionScore - left.contributionScore;
        }
        return left.regionId.localeCompare(right.regionId);
      }),
    }));
}

export function createSavedPlaystyleLabelObservations(
  savedClusters: PersonalPlaystyleCluster[],
): { labels: PlaystyleLabel[]; observations: PlaystyleLabelObservation[] } {
  const uniqueNames = [
    ...new Set(
      savedClusters
        .map((cluster) => cluster.name?.trim())
        .filter((name): name is string => Boolean(name)),
    ),
  ].sort((left, right) => left.localeCompare(right));
  const labels = uniqueNames.map((label) => ({
    id: savedLabelId(label),
    label,
  }));
  const observations = savedClusters
    .filter((cluster) => cluster.name?.trim())
    .map((cluster) => ({
      id: `saved-label-observation-${cluster.id}`,
      personalClusterId: cluster.id,
      labelId: savedLabelId(cluster.name ?? ''),
      weight: 1,
    }));
  return { labels, observations };
}

function summarizeObservationWeightsByRegion(
  regions: CommunityPlaystyleRegion[],
  observations: PlaystyleLabelObservation[],
): Map<string, Map<string, number>> {
  const regionByPersonalClusterId = new Map(
    regions.flatMap((region) =>
      region.personalClusterIds.map((personalClusterId) => [
        personalClusterId,
        region.id,
      ]),
    ),
  );
  const weightsByRegion = new Map<string, Map<string, number>>();

  observations.forEach((observation) => {
    const regionId =
      observation.regionId ??
      regionByPersonalClusterId.get(observation.personalClusterId);
    if (!regionId) {
      return;
    }
    const weights = weightsByRegion.get(regionId) ?? new Map<string, number>();
    weights.set(
      observation.labelId,
      (weights.get(observation.labelId) ?? 0) + observation.weight,
    );
    weightsByRegion.set(regionId, weights);
  });

  return weightsByRegion;
}

function savedLabelId(label: string): string {
  return `saved-label-${label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}
