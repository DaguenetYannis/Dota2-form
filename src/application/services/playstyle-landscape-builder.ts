import type {
  CommunityPlaystyleRegion,
  CommunityRegionLabelSummary,
  PlaystyleLabel,
  PlaystyleLabelObservation,
} from '@/domain/entities/community-playstyle-region';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import { euclideanDistance } from './personal-playstyle-clusterer';
import {
  buildCollectiveProjectionFrame,
  projectPersonalClustersIntoFrame,
} from './playstyle-landscape-projector';

export type CollectiveLandscapeNodeType =
  | 'community-region'
  | 'personal-playstyle';

export interface CollectiveLandscapeNode {
  id: string;
  type: CollectiveLandscapeNodeType;
  centroid: CompleteHeroMetricMap;
  x: number;
  y: number;
  label?: string;
  labelSummaries?: CommunityRegionLabelSummary[];
  observationCount?: number;
  observationProvenanceCounts?: {
    computed: number;
    human: number;
  };
  personalClusterIds?: string[];
}

export interface CollectiveLandscapeEdge {
  id: string;
  sourceId: string;
  targetId: string;
  relationship: 'geometric-similarity';
  distance: number;
  similarity: number;
}

export interface CollectivePlaystyleLandscapeModel {
  nodes: CollectiveLandscapeNode[];
  edges: CollectiveLandscapeEdge[];
}

const nearestNeighborCount = 2;
const maxEdgeDistance = 4.25;
const maxMetricDistance = Math.sqrt(9 * 5 ** 2);

export function buildCollectivePlaystyleLandscapeModel({
  regions,
  personalClusters,
  labels,
  labelObservations,
}: {
  regions: CommunityPlaystyleRegion[];
  personalClusters: PersonalPlaystyleCluster[];
  labels: PlaystyleLabel[];
  labelObservations: PlaystyleLabelObservation[];
}): CollectivePlaystyleLandscapeModel {
  const frame = buildCollectiveProjectionFrame(regions);
  const labelSummaries = summarizeLabelsByRegion(
    regions,
    labels,
    labelObservations,
  );
  const regionNodes: CollectiveLandscapeNode[] = frame.regionPoints.map(
    (point) => {
      const region = regions.find((item) => item.id === point.id);
      const summaries = labelSummaries.get(point.id) ?? [];
      return {
        id: point.id,
        type: 'community-region',
        centroid: point.centroid,
        x: point.x,
        y: point.y,
        label: summaries[0]?.label,
        labelSummaries: summaries,
        observationCount: region?.observationCount ?? 0,
        observationProvenanceCounts: region?.observationProvenanceCounts,
        personalClusterIds: region?.personalClusterIds ?? [],
      };
    },
  );
  const personalNodes: CollectiveLandscapeNode[] =
    projectPersonalClustersIntoFrame(frame, personalClusters).map((point, index) => {
      const cluster = personalClusters.find((item) => item.id === point.id);
      return {
        id: point.id,
        type: 'personal-playstyle',
        centroid: point.centroid,
        x: point.x,
        y: point.y,
        label: cluster?.name ?? `My playstyle ${index + 1}`,
        personalClusterIds: [point.id],
      };
    });

  return {
    nodes: [...regionNodes, ...personalNodes].sort((left, right) =>
      left.id.localeCompare(right.id),
    ),
    edges: selectGeometricRegionEdges(regions),
  };
}

export function neighborhoodNodeIds(
  model: CollectivePlaystyleLandscapeModel,
  selectedNodeId: string | null,
): Set<string> {
  if (!selectedNodeId) {
    return new Set();
  }

  const selected = model.nodes.find((node) => node.id === selectedNodeId);
  if (!selected) {
    return new Set();
  }

  const regionNeighbors = model.edges
    .filter(
      (edge) =>
        edge.sourceId === selectedNodeId || edge.targetId === selectedNodeId,
    )
    .flatMap((edge) => [edge.sourceId, edge.targetId]);
  const personalNeighbors =
    selected.type === 'personal-playstyle'
      ? nearestRegionsForCentroid(model, selected.centroid, 2).map(
          (node) => node.id,
        )
      : model.nodes
          .filter((node) => node.type === 'personal-playstyle')
          .filter(
            (node) =>
              nearestRegionsForCentroid(model, node.centroid, 1)[0]?.id ===
              selected.id,
          )
          .map((node) => node.id);

  return new Set([selectedNodeId, ...regionNeighbors, ...personalNeighbors]);
}

function nearestRegionsForCentroid(
  model: CollectivePlaystyleLandscapeModel,
  centroid: CompleteHeroMetricMap,
  count: number,
): CollectiveLandscapeNode[] {
  return model.nodes
    .filter((node) => node.type === 'community-region')
    .sort((left, right) => {
      const leftDistance = euclideanDistance(left.centroid, centroid);
      const rightDistance = euclideanDistance(right.centroid, centroid);
      if (leftDistance !== rightDistance) {
        return leftDistance - rightDistance;
      }
      return left.id.localeCompare(right.id);
    })
    .slice(0, count);
}

function summarizeLabelsByRegion(
  regions: CommunityPlaystyleRegion[],
  labels: PlaystyleLabel[],
  observations: PlaystyleLabelObservation[],
): Map<string, CommunityRegionLabelSummary[]> {
  const labelsById = new Map(labels.map((label) => [label.id, label.label]));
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
    const current = weightsByRegion.get(regionId) ?? new Map<string, number>();
    current.set(
      observation.labelId,
      (current.get(observation.labelId) ?? 0) + observation.weight,
    );
    weightsByRegion.set(regionId, current);
  });

  return new Map(
    [...weightsByRegion.entries()].map(([regionId, weights]) => [
      regionId,
      [...weights.entries()]
        .map(([labelId, weight]) => ({
          labelId,
          label: labelsById.get(labelId) ?? labelId,
          weight,
        }))
        .sort((left, right) => {
          if (left.weight !== right.weight) {
            return right.weight - left.weight;
          }
          return left.label.localeCompare(right.label);
        }),
    ]),
  );
}

function selectGeometricRegionEdges(
  regions: CommunityPlaystyleRegion[],
): CollectiveLandscapeEdge[] {
  if (regions.length <= 1) {
    return [];
  }

  const pairs = regions.flatMap((left, leftIndex) =>
    regions.slice(leftIndex + 1).map((right) => ({
      sourceId: left.id,
      targetId: right.id,
      distance: euclideanDistance(left.centroid, right.centroid),
    })),
  );
  const selected = new Map<string, (typeof pairs)[number]>();

  regions.forEach((region) => {
    pairs
      .filter(
        (pair) => pair.sourceId === region.id || pair.targetId === region.id,
      )
      .sort((left, right) => {
        if (left.distance !== right.distance) {
          return left.distance - right.distance;
        }
        return edgeId(left.sourceId, left.targetId).localeCompare(
          edgeId(right.sourceId, right.targetId),
        );
      })
      .slice(0, nearestNeighborCount)
      .forEach((pair) => {
        if (pair.distance <= maxEdgeDistance || regions.length <= 3) {
          selected.set(edgeId(pair.sourceId, pair.targetId), pair);
        }
      });
  });

  return [...selected.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([id, pair]) => ({
      id,
      sourceId: pair.sourceId,
      targetId: pair.targetId,
      relationship: 'geometric-similarity',
      distance: pair.distance,
      similarity: Math.max(0, 1 - pair.distance / maxMetricDistance),
    }));
}

function edgeId(left: string, right: string): string {
  return [left, right].sort().join('--');
}
