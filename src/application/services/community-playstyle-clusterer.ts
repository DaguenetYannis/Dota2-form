import type { CommunityPlaystyleRegion } from '@/domain/entities/community-playstyle-region';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import {
  euclideanDistance,
  jaccardSimilarity,
  meanCentroid,
} from './personal-playstyle-clusterer';

export interface CommunityPlaystyleClusterer {
  cluster(
    personalClusters: PersonalPlaystyleCluster[],
    previousRegions?: CommunityPlaystyleRegion[],
  ): CommunityPlaystyleRegion[];
  clusterAtResolution(
    personalClusters: PersonalPlaystyleCluster[],
    previousRegions: CommunityPlaystyleRegion[],
    regionCount: number,
  ): CommunityPlaystyleRegion[];
}

interface CollectiveVector {
  personalClusterId: string;
  centroid: CompleteHeroMetricMap;
  provenance: 'computed' | 'human';
  source: 'placeholder' | 'appComputed' | 'human';
}

interface DendrogramRegion {
  key: string;
  personalClusterIds: string[];
  vectors: CompleteHeroMetricMap[];
  centroid: CompleteHeroMetricMap;
  observationProvenanceCounts: {
    computed: number;
    human: number;
  };
  observationSourceCounts: {
    placeholder: number;
    appComputed: number;
    human: number;
  };
}

interface MergeStep {
  distance: number;
  regions: DendrogramRegion[];
}

export interface CollectiveCutCandidateScore {
  k: number;
  score: number;
  compactness: number;
  normalizedCompactness: number;
  separation: number;
  normalizedSeparation: number;
  balancePenalty: number;
  tinyRegionPenalty: number;
  complexityPenalty: number;
  regionSizes: number[];
}

interface IdentityAssignment {
  previous: CommunityPlaystyleRegion;
  cost: number;
}

const maxCandidateRegionCount = 8;
const maxMetricDistance = Math.sqrt(9 * 5 ** 2);
const compactnessWeight = 1;
const separationRewardWeight = 1.05;
const separationNoiseFloor = 0.65;
const balancePenaltyWeight = 0.12;
const tinyRegionPenaltyWeight = 0.16;
const singletonPenaltyWeight = 0.22;
const complexityPenaltyWeight = 0.06;
const similarScoreTolerance = 0.018;
const tinyRegionShare = 0.08;
const maxIdentityCentroidDistance = 2.8;
const centroidCostWeight = 0.7;
const membershipCostWeight = 0.3;
const maxIdentityCost = 0.68;

export class AgglomerativeCommunityPlaystyleClusterer
  implements CommunityPlaystyleClusterer
{
  cluster(
    personalClusters: PersonalPlaystyleCluster[],
    previousRegions: CommunityPlaystyleRegion[] = [],
  ): CommunityPlaystyleRegion[] {
    const vectors = toSortedCollectiveVectors(personalClusters);
    if (vectors.length === 0) {
      return [];
    }

    const dendrogram = buildAgglomerativeDendrogram(vectors);
    const drafts = cutDendrogram(dendrogram);
    return matchStableRegionIdentities(drafts, previousRegions).sort(
      (left, right) => left.id.localeCompare(right.id),
    );
  }

  clusterAtResolution(
    personalClusters: PersonalPlaystyleCluster[],
    previousRegions: CommunityPlaystyleRegion[] = [],
    regionCount: number,
  ): CommunityPlaystyleRegion[] {
    const vectors = toSortedCollectiveVectors(personalClusters);
    if (vectors.length === 0) {
      return [];
    }

    const dendrogram = buildAgglomerativeDendrogram(vectors);
    const drafts = cutDendrogramAtRegionCount(dendrogram, regionCount);
    return matchStableRegionIdentities(drafts, previousRegions).sort(
      (left, right) => left.id.localeCompare(right.id),
    );
  }
}

export function explainCommunityPlaystyleClustering(
  personalClusters: PersonalPlaystyleCluster[],
): { selectedK: number; candidates: CollectiveCutCandidateScore[] } {
  const vectors = toSortedCollectiveVectors(personalClusters);
  if (vectors.length === 0) {
    return { selectedK: 0, candidates: [] };
  }

  const dendrogram = buildAgglomerativeDendrogram(vectors);
  const candidates = scoreCutCandidates(dendrogram);
  return {
    selectedK: chooseBestCutCandidate(dendrogram).k,
    candidates,
  };
}

function buildAgglomerativeDendrogram(
  vectors: CollectiveVector[],
): MergeStep[] {
  let regions = vectors.map(toSingletonRegion);
  const steps: MergeStep[] = [{ distance: 0, regions: cloneRegions(regions) }];

  while (regions.length > 1) {
    const pair = findClosestRegionPair(regions);
    const merged = mergeRegions(pair.left, pair.right);
    regions = regions
      .filter((region) => region.key !== pair.left.key)
      .filter((region) => region.key !== pair.right.key)
      .concat(merged)
      .sort(compareDendrogramRegions);
    steps.push({ distance: pair.distance, regions: cloneRegions(regions) });
  }

  return steps;
}

function cutDendrogram(steps: MergeStep[]): DendrogramRegion[] {
  const leafCount = steps[0]?.regions.length ?? 0;
  const regionCount = chooseBestCutCandidate(steps).k;
  return steps[leafCount - regionCount].regions;
}

function cutDendrogramAtRegionCount(
  steps: MergeStep[],
  regionCount: number,
): DendrogramRegion[] {
  const leafCount = steps[0]?.regions.length ?? 0;
  const maxK = Math.min(maxCandidateRegionCount, leafCount);
  const safeRegionCount = Math.max(1, Math.min(maxK, Math.round(regionCount)));
  return steps[leafCount - safeRegionCount].regions;
}

function chooseBestCutCandidate(
  steps: MergeStep[],
): CollectiveCutCandidateScore {
  const candidates = scoreCutCandidates(steps);
  const bestScore = Math.min(...candidates.map((candidate) => candidate.score));
  return candidates
    .filter((candidate) => candidate.score <= bestScore + similarScoreTolerance)
    .sort((left, right) => {
      if (left.k !== right.k) {
        return left.k - right.k;
      }
      return left.score - right.score;
    })[0];
}

function scoreCutCandidates(steps: MergeStep[]): CollectiveCutCandidateScore[] {
  const leafCount = steps[0]?.regions.length ?? 0;
  const maxK = Math.min(maxCandidateRegionCount, leafCount);
  return Array.from({ length: maxK }, (_, index) => index + 1).map((k) =>
    scorePartition(k, steps[leafCount - k].regions, leafCount, maxK),
  );
}

function scorePartition(
  k: number,
  regions: DendrogramRegion[],
  leafCount: number,
  maxK: number,
): CollectiveCutCandidateScore {
  const compactness = meanRegionCompactness(regions);
  const separation = minimumCentroidSeparation(regions);
  const normalizedCompactness = compactness / maxMetricDistance;
  const normalizedSeparation =
    Math.max(0, separation - separationNoiseFloor) / maxMetricDistance;
  const balancePenalty = regionBalancePenalty(regions, leafCount);
  const tinyRegionPenalty = regionTinyPenalty(regions, leafCount);
  const complexityPenalty =
    maxK <= 1 ? 0 : ((k - 1) / (maxK - 1)) * complexityPenaltyWeight;
  const score =
    normalizedCompactness * compactnessWeight -
    normalizedSeparation * separationRewardWeight +
    balancePenalty * balancePenaltyWeight +
    tinyRegionPenalty * tinyRegionPenaltyWeight +
    complexityPenalty;

  return {
    k,
    score,
    compactness,
    normalizedCompactness,
    separation,
    normalizedSeparation,
    balancePenalty,
    tinyRegionPenalty,
    complexityPenalty,
    regionSizes: regions
      .map((region) => region.personalClusterIds.length)
      .sort((left, right) => left - right),
  };
}

function meanRegionCompactness(regions: DendrogramRegion[]): number {
  const totalVectors = regions.reduce(
    (sum, region) => sum + region.vectors.length,
    0,
  );
  if (totalVectors === 0) {
    return 0;
  }

  return (
    regions.reduce(
      (sum, region) =>
        sum +
        region.vectors.reduce(
          (regionSum, vector) =>
            regionSum + euclideanDistance(vector, region.centroid),
          0,
        ),
      0,
    ) / totalVectors
  );
}

function minimumCentroidSeparation(regions: DendrogramRegion[]): number {
  if (regions.length <= 1) {
    return 0;
  }

  const distances: number[] = [];
  for (let leftIndex = 0; leftIndex < regions.length; leftIndex += 1) {
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < regions.length;
      rightIndex += 1
    ) {
      distances.push(
        euclideanDistance(
          regions[leftIndex].centroid,
          regions[rightIndex].centroid,
        ),
      );
    }
  }
  return Math.min(...distances);
}

function regionBalancePenalty(
  regions: DendrogramRegion[],
  leafCount: number,
): number {
  if (regions.length <= 1 || leafCount === 0) {
    return 0;
  }

  const expectedShare = 1 / regions.length;
  const maxDeviation = 2 * (1 - expectedShare);
  const deviation = regions.reduce(
    (sum, region) =>
      sum + Math.abs(region.personalClusterIds.length / leafCount - expectedShare),
    0,
  );
  return deviation / maxDeviation;
}

function regionTinyPenalty(
  regions: DendrogramRegion[],
  leafCount: number,
): number {
  if (regions.length <= 1) {
    return 0;
  }

  const tinyThreshold = Math.max(2, Math.ceil(leafCount * tinyRegionShare));
  const tinyRegions = regions.filter(
    (region) => region.personalClusterIds.length <= tinyThreshold,
  ).length;
  const singletonRegions = regions.filter(
    (region) => region.personalClusterIds.length === 1,
  ).length;
  return (
    tinyRegions / regions.length +
    (singletonRegions / regions.length) * singletonPenaltyWeight
  );
}

function toSortedCollectiveVectors(
  personalClusters: PersonalPlaystyleCluster[],
): CollectiveVector[] {
  return personalClusters
    .map((cluster) => ({
      personalClusterId: cluster.id,
      centroid: { ...cluster.centroid },
      provenance: isHumanAuthoredCluster(cluster)
        ? ('human' as const)
        : ('computed' as const),
      source: observationSource(cluster),
    }))
    .sort((left, right) =>
      left.personalClusterId.localeCompare(right.personalClusterId),
    );
}

function toSingletonRegion(vector: CollectiveVector): DendrogramRegion {
  return {
    key: vector.personalClusterId,
    personalClusterIds: [vector.personalClusterId],
    vectors: [vector.centroid],
    centroid: vector.centroid,
    observationProvenanceCounts: {
      computed: vector.provenance === 'computed' ? 1 : 0,
      human: vector.provenance === 'human' ? 1 : 0,
    },
    observationSourceCounts: {
      placeholder: vector.source === 'placeholder' ? 1 : 0,
      appComputed: vector.source === 'appComputed' ? 1 : 0,
      human: vector.source === 'human' ? 1 : 0,
    },
  };
}

function findClosestRegionPair(regions: DendrogramRegion[]): {
  left: DendrogramRegion;
  right: DendrogramRegion;
  distance: number;
} {
  const pairs: {
    left: DendrogramRegion;
    right: DendrogramRegion;
    distance: number;
  }[] = [];

  for (let leftIndex = 0; leftIndex < regions.length; leftIndex += 1) {
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < regions.length;
      rightIndex += 1
    ) {
      pairs.push({
        left: regions[leftIndex],
        right: regions[rightIndex],
        distance: averageLinkageDistance(
          regions[leftIndex],
          regions[rightIndex],
        ),
      });
    }
  }

  return pairs.sort((left, right) => {
    if (left.distance !== right.distance) {
      return left.distance - right.distance;
    }
    return `${left.left.key}+${left.right.key}`.localeCompare(
      `${right.left.key}+${right.right.key}`,
    );
  })[0];
}

function averageLinkageDistance(
  left: DendrogramRegion,
  right: DendrogramRegion,
): number {
  const distances = left.vectors.flatMap((leftVector) =>
    right.vectors.map((rightVector) =>
      euclideanDistance(leftVector, rightVector),
    ),
  );
  return (
    distances.reduce((sum, distance) => sum + distance, 0) / distances.length
  );
}

function mergeRegions(
  left: DendrogramRegion,
  right: DendrogramRegion,
): DendrogramRegion {
  const personalClusterIds = [
    ...left.personalClusterIds,
    ...right.personalClusterIds,
  ].sort();
  const vectors = [...left.vectors, ...right.vectors];
  return {
    key: personalClusterIds.join('+'),
    personalClusterIds,
    vectors,
    centroid: meanCentroid(vectors),
    observationProvenanceCounts: {
      computed:
        left.observationProvenanceCounts.computed +
        right.observationProvenanceCounts.computed,
      human:
        left.observationProvenanceCounts.human +
        right.observationProvenanceCounts.human,
    },
    observationSourceCounts: {
      placeholder:
        left.observationSourceCounts.placeholder +
        right.observationSourceCounts.placeholder,
      appComputed:
        left.observationSourceCounts.appComputed +
        right.observationSourceCounts.appComputed,
      human:
        left.observationSourceCounts.human +
        right.observationSourceCounts.human,
    },
  };
}

function matchStableRegionIdentities(
  drafts: DendrogramRegion[],
  previousRegions: CommunityPlaystyleRegion[],
): CommunityPlaystyleRegion[] {
  const assignments = assignPreviousRegionsGlobally(drafts, previousRegions);

  return drafts.map((draft) => {
    const assignment = assignments.get(draft.key);
    return {
      id:
        assignment?.previous.id ??
        createDerivedRegionId(draft.personalClusterIds),
      centroid: { ...draft.centroid },
      personalClusterIds: [...draft.personalClusterIds].sort(),
      observationCount: draft.personalClusterIds.length,
      observationProvenanceCounts: {
        ...draft.observationProvenanceCounts,
      },
      observationSourceCounts: {
        ...draft.observationSourceCounts,
      },
    };
  });
}

function assignPreviousRegionsGlobally(
  drafts: DendrogramRegion[],
  previousRegions: CommunityPlaystyleRegion[],
): Map<string, IdentityAssignment> {
  const candidates = drafts.flatMap((draft) =>
    previousRegions
      .map((previous) => ({
        draft,
        previous,
        cost: identityCost(draft, previous),
        centroidDistance: euclideanDistance(draft.centroid, previous.centroid),
        membershipSimilarity: jaccardSimilarity(
          draft.personalClusterIds,
          previous.personalClusterIds,
        ),
      }))
      .filter(
        (candidate) =>
          candidate.cost <= maxIdentityCost &&
          (candidate.centroidDistance <= maxIdentityCentroidDistance ||
            candidate.membershipSimilarity > 0),
      ),
  );

  return searchBestAssignment(
    candidates,
    drafts.map((draft) => draft.key),
    new Set(),
    new Map(),
  ).assignments;
}

function searchBestAssignment(
  candidates: {
    draft: DendrogramRegion;
    previous: CommunityPlaystyleRegion;
    cost: number;
  }[],
  draftKeys: string[],
  usedPreviousIds: Set<string>,
  assignments: Map<string, IdentityAssignment>,
): { assignments: Map<string, IdentityAssignment>; totalCost: number } {
  const nextDraftKey = draftKeys.find((key) => !assignments.has(key));
  if (!nextDraftKey) {
    return { assignments, totalCost: totalAssignmentCost(assignments) };
  }

  const options = candidates.filter(
    (candidate) =>
      candidate.draft.key === nextDraftKey &&
      !usedPreviousIds.has(candidate.previous.id),
  );
  let best = searchBestAssignment(
    candidates,
    draftKeys.filter((key) => key !== nextDraftKey),
    usedPreviousIds,
    new Map(assignments),
  );

  for (const option of options) {
    const nextUsed = new Set(usedPreviousIds);
    nextUsed.add(option.previous.id);
    const nextAssignments = new Map(assignments);
    nextAssignments.set(nextDraftKey, {
      previous: option.previous,
      cost: option.cost,
    });
    const result = searchBestAssignment(
      candidates,
      draftKeys.filter((key) => key !== nextDraftKey),
      nextUsed,
      nextAssignments,
    );
    if (
      result.assignments.size > best.assignments.size ||
      (result.assignments.size === best.assignments.size &&
        result.totalCost < best.totalCost)
    ) {
      best = result;
    }
  }

  return best;
}

function totalAssignmentCost(
  assignments: Map<string, IdentityAssignment>,
): number {
  return [...assignments.values()].reduce(
    (sum, assignment) => sum + assignment.cost,
    0,
  );
}

function identityCost(
  draft: DendrogramRegion,
  previous: CommunityPlaystyleRegion,
): number {
  const centroidDistance = euclideanDistance(draft.centroid, previous.centroid);
  const normalizedCentroidDistance = Math.min(
    1,
    centroidDistance / maxIdentityCentroidDistance,
  );
  return (
    normalizedCentroidDistance * centroidCostWeight +
    (1 - jaccardSimilarity(draft.personalClusterIds, previous.personalClusterIds)) *
      membershipCostWeight
  );
}

function createDerivedRegionId(personalClusterIds: string[]): string {
  return `community-region-${personalClusterIds.join('-')}`;
}

function compareDendrogramRegions(
  left: DendrogramRegion,
  right: DendrogramRegion,
): number {
  return left.key.localeCompare(right.key);
}

function cloneRegions(regions: DendrogramRegion[]): DendrogramRegion[] {
  return regions.map((region) => ({
    key: region.key,
    personalClusterIds: [...region.personalClusterIds],
    vectors: region.vectors.map((vector) => ({ ...vector })),
    centroid: { ...region.centroid },
    observationProvenanceCounts: { ...region.observationProvenanceCounts },
    observationSourceCounts: { ...region.observationSourceCounts },
  }));
}

function isHumanAuthoredCluster(cluster: PersonalPlaystyleCluster): boolean {
  return (
    cluster.provenance === 'manual' ||
    cluster.provenance === 'manual-edited' ||
    cluster.membershipSource === 'manual'
  );
}

function observationSource(
  cluster: PersonalPlaystyleCluster,
): CollectiveVector['source'] {
  if (cluster.sourceConfigurationId === 'synthetic-collective-fixture-v2') {
    return 'placeholder';
  }
  return isHumanAuthoredCluster(cluster) ? 'human' : 'appComputed';
}
