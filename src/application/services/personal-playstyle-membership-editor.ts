import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
  PlaystyleProvenance,
} from '@/domain/entities/personal-playstyle-cluster';
import type { PlayerHeroEvaluationV2 } from '@/domain/entities/player-hero-evaluation';
import {
  meanCentroid,
  toCompleteMetricMap,
} from './personal-playstyle-clusterer';
import { isCompleteHeroEvaluation } from '@/domain/entities/player-hero-evaluation';

export type MembershipEditMode = 'exclusive' | 'multi';

export interface MembershipEditResult {
  clusters: PersonalPlaystyleCluster[];
  changed: boolean;
  error: string | null;
}

export function moveHeroMembership({
  clusters,
  heroId,
  sourceClusterId,
  targetClusterId,
  mode,
  evaluations,
}: {
  clusters: PersonalPlaystyleCluster[];
  heroId: string;
  sourceClusterId: string;
  targetClusterId: string;
  mode: MembershipEditMode;
  evaluations: PlayerHeroEvaluationV2[];
}): MembershipEditResult {
  if (sourceClusterId === targetClusterId) {
    return { clusters, changed: false, error: null };
  }

  const next = cloneClusters(clusters);
  const source = next.find((cluster) => cluster.id === sourceClusterId);
  const target = next.find((cluster) => cluster.id === targetClusterId);
  if (!source || !target) {
    return { clusters, changed: false, error: 'Playstyle introuvable.' };
  }

  if (mode === 'exclusive') {
    const clustersLosingHero = next.filter((cluster) =>
      cluster.heroIds.includes(heroId),
    );
    if (
      clustersLosingHero.some(
        (cluster) =>
          cluster.id !== targetClusterId && cluster.heroIds.length === 1,
      )
    ) {
      return {
        clusters,
        changed: false,
        error: 'Un playstyle doit garder au moins un héros.',
      };
    }
    next.forEach((cluster) => {
      cluster.heroIds = cluster.heroIds.filter((id) => id !== heroId);
    });
  } else if (source.heroIds.length === 0) {
    return {
      clusters,
      changed: false,
      error: 'Un playstyle doit garder au moins un héros.',
    };
  }

  target.heroIds = uniqueSorted([...target.heroIds, heroId]);
  return {
    clusters: recomputeClusterCentroids(next, evaluations),
    changed: true,
    error: null,
  };
}

export function removeHeroMembership({
  clusters,
  heroId,
  clusterId,
  evaluations,
}: {
  clusters: PersonalPlaystyleCluster[];
  heroId: string;
  clusterId: string;
  evaluations: PlayerHeroEvaluationV2[];
}): MembershipEditResult {
  const next = cloneClusters(clusters);
  const cluster = next.find((item) => item.id === clusterId);
  if (!cluster || !cluster.heroIds.includes(heroId)) {
    return { clusters, changed: false, error: null };
  }
  if (cluster.heroIds.length === 1) {
    return {
      clusters,
      changed: false,
      error: 'Un playstyle doit garder au moins un héros.',
    };
  }

  cluster.heroIds = cluster.heroIds.filter((id) => id !== heroId);
  return {
    clusters: recomputeClusterCentroids(next, evaluations),
    changed: true,
    error: null,
  };
}

export function recomputeClusterCentroids(
  clusters: PersonalPlaystyleCluster[],
  evaluations: PlayerHeroEvaluationV2[],
): PersonalPlaystyleCluster[] {
  const metricsByHeroId = new Map(
    evaluations
      .filter(isCompleteHeroEvaluation)
      .map((evaluation) => [evaluation.heroId, toCompleteMetricMap(evaluation)]),
  );

  return clusters.map((cluster) => {
    const vectors = cluster.heroIds
      .map((heroId) => metricsByHeroId.get(heroId))
      .filter((metrics): metrics is CompleteHeroMetricMap => Boolean(metrics));
    return {
      ...cluster,
      heroIds: uniqueSorted(cluster.heroIds),
      centroid: vectors.length > 0 ? meanCentroid(vectors) : cluster.centroid,
    };
  });
}

export function markManualMembership(
  clusters: PersonalPlaystyleCluster[],
): PersonalPlaystyleCluster[] {
  const now = new Date().toISOString();
  return clusters.map((cluster) => ({
    ...cluster,
    heroIds: uniqueSorted(cluster.heroIds),
    centroid: { ...cluster.centroid },
    membershipSource: 'manual',
    provenance: manualSaveProvenance(cluster),
    sourceComputedClusterId:
      cluster.sourceComputedClusterId ??
      (cluster.provenance === 'manual' ? undefined : cluster.id),
    createdAt: cluster.createdAt ?? now,
    updatedAt: now,
  }));
}

export function createEmptyManualPlaystyleCluster({
  id,
  playerId,
  centroid,
}: {
  id: string;
  playerId: string;
  centroid: CompleteHeroMetricMap;
}): PersonalPlaystyleCluster {
  const now = new Date().toISOString();
  return {
    id,
    playerId,
    heroIds: [],
    centroid,
    name: null,
    membershipSource: 'manual',
    provenance: 'manual',
    createdAt: now,
    updatedAt: now,
  };
}

export function cloneClusters(
  clusters: PersonalPlaystyleCluster[],
): PersonalPlaystyleCluster[] {
  return clusters.map((cluster) => ({
    ...cluster,
    heroIds: [...cluster.heroIds],
    centroid: { ...cluster.centroid },
  }));
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function manualSaveProvenance(
  cluster: PersonalPlaystyleCluster,
): PlaystyleProvenance {
  return cluster.provenance === 'manual' ? 'manual' : 'manual-edited';
}
