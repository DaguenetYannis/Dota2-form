import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import {
  heroMetricIds,
  isCompleteHeroEvaluation,
  type PlayerHeroEvaluationV2,
} from '@/domain/entities/player-hero-evaluation';

export interface PersonalPlaystyleClusterer {
  cluster(
    evaluations: PlayerHeroEvaluationV2[],
    previousClusters?: PersonalPlaystyleCluster[],
  ): PersonalPlaystyleCluster[];
}

interface HeroVector {
  playerId: string;
  heroId: string;
  metrics: CompleteHeroMetricMap;
}

interface DendrogramCluster {
  key: string;
  playerId: string;
  heroIds: string[];
  vectors: CompleteHeroMetricMap[];
  centroid: CompleteHeroMetricMap;
}

interface MergeStep {
  distance: number;
  clusters: DendrogramCluster[];
}

export interface AgglomerativeCutCandidateScore {
  k: number;
  score: number;
  compactness: number;
  normalizedCompactness: number;
  separation: number;
  normalizedSeparation: number;
  balancePenalty: number;
  tinyClusterPenalty: number;
  complexityPenalty: number;
  clusterSizes: number[];
}

export interface AgglomerativeClusterExplanation {
  selectedK: number;
  candidates: AgglomerativeCutCandidateScore[];
  mergeDistances: number[];
}

interface IdentityAssignment {
  previous: PersonalPlaystyleCluster;
  cost: number;
}

// V0 model-selection heuristics. These are provisional and should be validated
// against real completed hero pools before being treated as intrinsic playstyle
// facts.
const maxCandidateClusterCount = 6;
const maxHeroMetricDistance = Math.sqrt(heroMetricIds.length * 5 ** 2);
const compactnessWeight = 1;
const separationRewardWeight = 0.9;
const separationNoiseFloor = 0.75;
const balancePenaltyWeight = 0.18;
const tinyClusterPenaltyWeight = 0.2;
const singletonPenaltyWeight = 0.28;
const complexityPenaltyWeight = 0.08;
const similarScoreTolerance = 0.02;
const tinyClusterShare = 0.12;
const maxIdentityCentroidDistance = 3.5;
const centroidCostWeight = 0.65;
const membershipCostWeight = 0.35;
const maxIdentityCost = 0.72;

export class AgglomerativePersonalPlaystyleClusterer
  implements PersonalPlaystyleClusterer
{
  cluster(
    evaluations: PlayerHeroEvaluationV2[],
    previousClusters: PersonalPlaystyleCluster[] = [],
  ): PersonalPlaystyleCluster[] {
    const vectors = toSortedCompleteHeroVectors(evaluations);
    if (vectors.length === 0) {
      return [];
    }
    assertSinglePlayer(vectors);

    const dendrogram = buildAgglomerativeDendrogram(vectors);
    const drafts = cutDendrogram(dendrogram);

    return matchStableIdentities(drafts, previousClusters).sort((left, right) =>
      left.id.localeCompare(right.id),
    );
  }

  clusterAtResolution(
    evaluations: PlayerHeroEvaluationV2[],
    previousClusters: PersonalPlaystyleCluster[] = [],
    clusterCount: number,
  ): PersonalPlaystyleCluster[] {
    const vectors = toSortedCompleteHeroVectors(evaluations);
    if (vectors.length === 0) {
      return [];
    }
    assertSinglePlayer(vectors);

    const dendrogram = buildAgglomerativeDendrogram(vectors);
    const drafts = cutDendrogramAtClusterCount(dendrogram, clusterCount);

    return matchStableIdentities(drafts, previousClusters).sort((left, right) =>
      left.id.localeCompare(right.id),
    );
  }
}

export function toCompleteMetricMap(
  evaluation: PlayerHeroEvaluationV2,
): CompleteHeroMetricMap {
  if (!isCompleteHeroEvaluation(evaluation)) {
    throw new Error('Only complete hero evaluations can be vectorized.');
  }

  const entries = heroMetricIds.map((metricId) => [
    metricId,
    evaluation.metrics[metricId],
  ]);
  return Object.fromEntries(entries) as CompleteHeroMetricMap;
}

export function meanCentroid(
  vectors: CompleteHeroMetricMap[],
): CompleteHeroMetricMap {
  const centroid = Object.fromEntries(
    heroMetricIds.map((metricId) => [
      metricId,
      vectors.reduce((sum, vector) => sum + vector[metricId], 0) /
        vectors.length,
    ]),
  );
  return centroid as CompleteHeroMetricMap;
}

export function chooseAgglomerativeClusterCount(
  mergeDistances: number[],
  leafCount: number,
): number {
  if (leafCount <= 1 || mergeDistances.length === 0) {
    return leafCount;
  }

  return chooseBestCutCandidate(
    buildSyntheticStepsFromMergeDistances(mergeDistances, leafCount),
  ).k;
}

export function explainAgglomerativeClustering(
  evaluations: PlayerHeroEvaluationV2[],
): AgglomerativeClusterExplanation {
  const vectors = toSortedCompleteHeroVectors(evaluations);

  if (vectors.length === 0) {
    return { selectedK: 0, candidates: [], mergeDistances: [] };
  }
  assertSinglePlayer(vectors);

  const dendrogram = buildAgglomerativeDendrogram(vectors);
  const candidates = scoreCutCandidates(dendrogram);
  return {
    selectedK: chooseBestCutCandidate(dendrogram).k,
    candidates,
    mergeDistances: dendrogram.slice(1).map((step) => step.distance),
  };
}

export function euclideanDistance(
  left: CompleteHeroMetricMap,
  right: CompleteHeroMetricMap,
): number {
  return Math.sqrt(
    heroMetricIds.reduce(
      (sum, metricId) => sum + (left[metricId] - right[metricId]) ** 2,
      0,
    ),
  );
}

export function jaccardSimilarity(left: string[], right: string[]): number {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  const union = new Set([...leftSet, ...rightSet]);
  if (union.size === 0) {
    return 1;
  }
  const intersectionSize = [...leftSet].filter((heroId) =>
    rightSet.has(heroId),
  ).length;
  return intersectionSize / union.size;
}

function buildAgglomerativeDendrogram(vectors: HeroVector[]): MergeStep[] {
  let clusters = vectors.map(toSingletonCluster);
  const steps: MergeStep[] = [{ distance: 0, clusters: cloneClusters(clusters) }];

  while (clusters.length > 1) {
    const pair = findClosestClusterPair(clusters);
    const merged = mergeClusters(pair.left, pair.right);
    clusters = clusters
      .filter((cluster) => cluster.key !== pair.left.key)
      .filter((cluster) => cluster.key !== pair.right.key)
      .concat(merged)
      .sort(compareDendrogramClusters);
    steps.push({ distance: pair.distance, clusters: cloneClusters(clusters) });
  }

  return steps;
}

function cutDendrogram(steps: MergeStep[]): DendrogramCluster[] {
  const leafCount = steps[0]?.clusters.length ?? 0;
  const clusterCount = chooseBestCutCandidate(steps).k;
  return steps[leafCount - clusterCount].clusters;
}

function cutDendrogramAtClusterCount(
  steps: MergeStep[],
  clusterCount: number,
): DendrogramCluster[] {
  const leafCount = steps[0]?.clusters.length ?? 0;
  const maxK = Math.min(maxCandidateClusterCount, leafCount);
  const safeClusterCount = Math.max(1, Math.min(maxK, Math.round(clusterCount)));
  return steps[leafCount - safeClusterCount].clusters;
}

function chooseBestCutCandidate(steps: MergeStep[]): AgglomerativeCutCandidateScore {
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

function scoreCutCandidates(steps: MergeStep[]): AgglomerativeCutCandidateScore[] {
  const leafCount = steps[0]?.clusters.length ?? 0;
  const maxK = Math.min(maxCandidateClusterCount, leafCount);
  return Array.from({ length: maxK }, (_, index) => index + 1).map((k) =>
    scorePartition(k, steps[leafCount - k].clusters, leafCount, maxK),
  );
}

function scorePartition(
  k: number,
  clusters: DendrogramCluster[],
  leafCount: number,
  maxK: number,
): AgglomerativeCutCandidateScore {
  const compactness = meanClusterCompactness(clusters);
  const separation = minimumCentroidSeparation(clusters);
  const normalizedCompactness = compactness / maxHeroMetricDistance;
  const normalizedSeparation =
    Math.max(0, separation - separationNoiseFloor) / maxHeroMetricDistance;
  const balancePenalty = clusterBalancePenalty(clusters, leafCount);
  const tinyClusterPenalty = clusterTinyPenalty(clusters, leafCount);
  const complexityPenalty =
    maxK <= 1 ? 0 : ((k - 1) / (maxK - 1)) * complexityPenaltyWeight;
  const score =
    normalizedCompactness * compactnessWeight -
    normalizedSeparation * separationRewardWeight +
    balancePenalty * balancePenaltyWeight +
    tinyClusterPenalty * tinyClusterPenaltyWeight +
    complexityPenalty;

  return {
    k,
    score,
    compactness,
    normalizedCompactness,
    separation,
    normalizedSeparation,
    balancePenalty,
    tinyClusterPenalty,
    complexityPenalty,
    clusterSizes: clusters.map((cluster) => cluster.heroIds.length).sort((a, b) => a - b),
  };
}

function meanClusterCompactness(clusters: DendrogramCluster[]): number {
  const weighted = clusters.reduce(
    (sum, cluster) =>
      sum +
      cluster.vectors.reduce(
        (clusterSum, vector) =>
          clusterSum + euclideanDistance(vector, cluster.centroid),
        0,
      ),
    0,
  );
  const totalVectors = clusters.reduce(
    (sum, cluster) => sum + cluster.vectors.length,
    0,
  );
  return totalVectors === 0 ? 0 : weighted / totalVectors;
}

function minimumCentroidSeparation(clusters: DendrogramCluster[]): number {
  if (clusters.length <= 1) {
    return 0;
  }

  const distances: number[] = [];
  for (let leftIndex = 0; leftIndex < clusters.length; leftIndex += 1) {
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < clusters.length;
      rightIndex += 1
    ) {
      distances.push(
        euclideanDistance(
          clusters[leftIndex].centroid,
          clusters[rightIndex].centroid,
        ),
      );
    }
  }
  return Math.min(...distances);
}

function clusterBalancePenalty(
  clusters: DendrogramCluster[],
  leafCount: number,
): number {
  if (clusters.length <= 1 || leafCount === 0) {
    return 0;
  }

  const expectedShare = 1 / clusters.length;
  const maxDeviation = 2 * (1 - expectedShare);
  const deviation = clusters.reduce(
    (sum, cluster) =>
      sum + Math.abs(cluster.heroIds.length / leafCount - expectedShare),
    0,
  );
  return deviation / maxDeviation;
}

function clusterTinyPenalty(
  clusters: DendrogramCluster[],
  leafCount: number,
): number {
  if (clusters.length <= 1) {
    return 0;
  }

  const tinyThreshold = Math.max(2, Math.ceil(leafCount * tinyClusterShare));
  const tinyClusters = clusters.filter(
    (cluster) => cluster.heroIds.length <= tinyThreshold,
  ).length;
  const singletonClusters = clusters.filter(
    (cluster) => cluster.heroIds.length === 1,
  ).length;
  return (
    tinyClusters / clusters.length +
    (singletonClusters / clusters.length) * singletonPenaltyWeight
  );
}

function buildSyntheticStepsFromMergeDistances(
  mergeDistances: number[],
  leafCount: number,
): MergeStep[] {
  const vectors = Array.from({ length: leafCount }, (_, index) => ({
    playerId: 'synthetic-player',
    heroId: `synthetic-${index + 1}`,
    metrics: Object.fromEntries(
      heroMetricIds.map((metricId) => [
        metricId,
        index === 0 ? 0 : mergeDistances[Math.min(index - 1, mergeDistances.length - 1)] ?? 0,
      ]),
    ) as CompleteHeroMetricMap,
  }));
  return buildAgglomerativeDendrogram(vectors);
}

function toSingletonCluster(vector: HeroVector): DendrogramCluster {
  return {
    key: vector.heroId,
    playerId: vector.playerId,
    heroIds: [vector.heroId],
    vectors: [vector.metrics],
    centroid: vector.metrics,
  };
}

function toSortedCompleteHeroVectors(
  evaluations: PlayerHeroEvaluationV2[],
): HeroVector[] {
  return evaluations
    .filter(isCompleteHeroEvaluation)
    .map((evaluation) => ({
      playerId: evaluation.playerId,
      heroId: evaluation.heroId,
      metrics: toCompleteMetricMap(evaluation),
    }))
    .sort((left, right) => left.heroId.localeCompare(right.heroId));
}

function findClosestClusterPair(clusters: DendrogramCluster[]): {
  left: DendrogramCluster;
  right: DendrogramCluster;
  distance: number;
} {
  const pairs: {
    left: DendrogramCluster;
    right: DendrogramCluster;
    distance: number;
  }[] = [];

  for (let leftIndex = 0; leftIndex < clusters.length; leftIndex += 1) {
    for (
      let rightIndex = leftIndex + 1;
      rightIndex < clusters.length;
      rightIndex += 1
    ) {
      pairs.push({
        left: clusters[leftIndex],
        right: clusters[rightIndex],
        distance: averageLinkageDistance(
          clusters[leftIndex],
          clusters[rightIndex],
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
  left: DendrogramCluster,
  right: DendrogramCluster,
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

function mergeClusters(
  left: DendrogramCluster,
  right: DendrogramCluster,
): DendrogramCluster {
  const heroIds = [...left.heroIds, ...right.heroIds].sort();
  const vectors = [...left.vectors, ...right.vectors];
  return {
    key: heroIds.join('+'),
    playerId: left.playerId,
    heroIds,
    vectors,
    centroid: meanCentroid(vectors),
  };
}

function compareDendrogramClusters(
  left: DendrogramCluster,
  right: DendrogramCluster,
): number {
  return left.key.localeCompare(right.key);
}

function cloneClusters(clusters: DendrogramCluster[]): DendrogramCluster[] {
  return clusters.map((cluster) => ({
    key: cluster.key,
    playerId: cluster.playerId,
    heroIds: [...cluster.heroIds],
    vectors: cluster.vectors.map((vector) => ({ ...vector })),
    centroid: { ...cluster.centroid },
  }));
}

function matchStableIdentities(
  drafts: DendrogramCluster[],
  previousClusters: PersonalPlaystyleCluster[],
): PersonalPlaystyleCluster[] {
  const assignments = assignPreviousClustersGlobally(drafts, previousClusters);

  return drafts.map((draft) => {
    const heroIds = [...draft.heroIds].sort();
    const assignment = assignments.get(draft.key);
    return {
      id:
        assignment?.previous.id ?? createDerivedClusterId(draft.playerId, heroIds),
      playerId: draft.playerId,
      heroIds,
      centroid: draft.centroid,
      name: assignment?.previous.name ?? null,
    };
  });
}

function assignPreviousClustersGlobally(
  drafts: DendrogramCluster[],
  previousClusters: PersonalPlaystyleCluster[],
): Map<string, IdentityAssignment> {
  const candidates = drafts.flatMap((draft) =>
    previousClusters
      .map((previous) => ({
        draft,
        previous,
        cost: identityCost(draft, previous),
        centroidDistance: euclideanDistance(draft.centroid, previous.centroid),
        membershipSimilarity: jaccardSimilarity(
          draft.heroIds,
          previous.heroIds,
        ),
      }))
      .filter(
        (candidate) =>
          candidate.cost <= maxIdentityCost &&
          (candidate.centroidDistance <= maxIdentityCentroidDistance ||
            candidate.membershipSimilarity > 0),
      ),
  );

  const best = searchBestAssignment(
    candidates,
    drafts.map((draft) => draft.key),
    new Set(),
    new Map(),
  );

  return best.assignments;
}

function searchBestAssignment(
  candidates: ReturnType<typeof buildIdentityCandidates>,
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

function buildIdentityCandidates(
  drafts: DendrogramCluster[],
  previousClusters: PersonalPlaystyleCluster[],
) {
  return drafts.flatMap((draft) =>
    previousClusters.map((previous) => ({
      draft,
      previous,
      cost: identityCost(draft, previous),
    })),
  );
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
  draft: DendrogramCluster,
  previous: PersonalPlaystyleCluster,
): number {
  const centroidDistance = euclideanDistance(draft.centroid, previous.centroid);
  const normalizedCentroidDistance = Math.min(
    1,
    centroidDistance / maxIdentityCentroidDistance,
  );
  return (
    normalizedCentroidDistance * centroidCostWeight +
    (1 - jaccardSimilarity(draft.heroIds, previous.heroIds)) *
      membershipCostWeight
  );
}

function createDerivedClusterId(playerId: string, heroIds: string[]): string {
  return `personal-${playerId}-${heroIds.join('-')}`;
}

function assertSinglePlayer(vectors: HeroVector[]): void {
  const playerIds = new Set(vectors.map((vector) => vector.playerId));
  if (playerIds.size > 1) {
    throw new Error(
      'Personal playstyle clustering requires evaluations from exactly one player.',
    );
  }
}
