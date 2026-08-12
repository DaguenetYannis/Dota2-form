import type {
  CommunityPlaystyleRegion,
  CommunityRegionLabelSummary,
  PlaystyleLabel,
  PlaystyleLabelObservation,
} from '@/domain/entities/community-playstyle-region';
import type { CommunityRegionName } from '@/domain/entities/community-region-name';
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
  observationSourceCounts?: {
    placeholder: number;
    appComputed: number;
    human: number;
  };
  zoneRadius?: number;
  zoneOpacity?: number;
  personalClusterIds?: string[];
  labelSource?: 'player-region-name' | 'community-region-name' | 'cluster-label';
}

export interface CollectiveLandscapeObservationPoint {
  id: string;
  centroid: CompleteHeroMetricMap;
  x: number;
  y: number;
  source: 'placeholder' | 'appComputed' | 'human';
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
  observations: CollectiveLandscapeObservationPoint[];
}

const nearestNeighborCount = 2;
const maxEdgeDistance = 4.25;
const maxMetricDistance = Math.sqrt(9 * 5 ** 2);
const minRegionZoneRadius = 30;
const maxRegionZoneRadius = 86;
const regionZonePadding = 22;
const collinearYSpanRatio = 0.16;
const minHorizontalSpanForReadabilitySpread = 160;
const readabilityLaneGap = 30;
const readabilityLocalGap = 14;
const maxReadabilityOffset = 86;
const observationScatterRadius = 13;
const readabilityBoundsPadding = 46;
const readabilityViewBoxSize = 520;

export function buildCollectivePlaystyleLandscapeModel({
  regions,
  frameRegions = regions,
  personalClusters,
  observationClusters = [],
  labels,
  labelObservations,
  regionNames = [],
  currentPlayerId,
}: {
  regions: CommunityPlaystyleRegion[];
  frameRegions?: CommunityPlaystyleRegion[];
  personalClusters: PersonalPlaystyleCluster[];
  observationClusters?: PersonalPlaystyleCluster[];
  labels: PlaystyleLabel[];
  labelObservations: PlaystyleLabelObservation[];
  regionNames?: CommunityRegionName[];
  currentPlayerId?: string;
}): CollectivePlaystyleLandscapeModel {
  const effectiveFrameRegions =
    frameRegions.length > 0
      ? frameRegions
      : personalClusters.map((cluster) => ({
          id: cluster.id,
          centroid: cluster.centroid,
          personalClusterIds: [cluster.id],
          observationCount: 1,
        }));
  const frame = buildCollectiveProjectionFrame(effectiveFrameRegions);
  const labelSummaries = summarizeLabelsByRegion(
    regions,
    labels,
    labelObservations,
  );
  const rawRegionPoints = regions.map((region) => {
    const framePoint = frame.regionPoints.find((point) => point.id === region.id);
    return (
      framePoint ?? {
        id: region.id,
        centroid: region.centroid,
        ...frame.projectCentroid(region.centroid),
      }
    );
  });
  const rawPersonalPoints = projectPersonalClustersIntoFrame(
    frame,
    personalClusters,
  );
  const rawObservationPoints =
    projectPersonalClustersIntoFrame(frame, observationClusters).map((point) => ({
      id: point.id,
      centroid: point.centroid,
      x: point.x,
      y: point.y,
      source: observationSource(point.id, observationClusters),
    }));
  const readableLayout = applyCollinearReadabilitySpread({
    structuralPoints: [...rawRegionPoints, ...rawPersonalPoints],
    observationPoints: rawObservationPoints,
  });
  const readableStructuralPointsById = new Map(
    readableLayout.structuralPoints.map((point) => [point.id, point]),
  );
  const projectedObservations = readableLayout.observationPoints;
  const projectedObservationsById = new Map(
    projectedObservations.map((point) => [point.id, point]),
  );
  const regionNodes: CollectiveLandscapeNode[] = regions.map(
    (region) => {
      const point =
        readableStructuralPointsById.get(region.id) ?? {
          id: region.id,
          centroid: region.centroid,
          ...frame.projectCentroid(region.centroid),
        };
      const summaries = labelSummaries.get(point.id) ?? [];
      const displayName = resolveCommunityRegionDisplayName({
        region,
        summaries,
        regionNames,
        currentPlayerId,
      });
      const zone = regionZone(region, point, projectedObservationsById);
      return {
        id: region.id,
        type: 'community-region',
        centroid: region.centroid,
        x: point.x,
        y: point.y,
        label: displayName.label,
        labelSource: displayName.source,
        labelSummaries: summaries,
        observationCount: region.observationCount,
        observationProvenanceCounts: region.observationProvenanceCounts,
        observationSourceCounts: region.observationSourceCounts,
        personalClusterIds: region.personalClusterIds,
        zoneRadius: zone.radius,
        zoneOpacity: zone.opacity,
      };
    },
  );
  const personalNodes: CollectiveLandscapeNode[] =
    rawPersonalPoints.map((rawPoint, index) => {
      const point = readableStructuralPointsById.get(rawPoint.id) ?? rawPoint;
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
    observations: projectedObservations.sort((left, right) =>
      left.id.localeCompare(right.id),
    ),
  };
}

function applyCollinearReadabilitySpread<
  TPoint extends { id: string; x: number; y: number },
  TObservation extends { id: string; x: number; y: number },
>({
  structuralPoints,
  observationPoints,
}: {
  structuralPoints: TPoint[];
  observationPoints: TObservation[];
}): { structuralPoints: TPoint[]; observationPoints: TObservation[] } {
  if (!shouldSpreadCollinearLayout(structuralPoints)) {
    return { structuralPoints, observationPoints };
  }

  const ordered = [...structuralPoints].sort((left, right) => {
    if (left.x !== right.x) {
      return left.x - right.x;
    }
    return left.id.localeCompare(right.id);
  });
  const offsetsById = new Map(
    ordered.map((point, index) => {
      const neighborsBefore = ordered
        .slice(0, index)
        .filter((other) => Math.abs(other.x - point.x) <= 44).length;
      const rankOffset = laneOffset(index) * readabilityLaneGap;
      const localOffset = laneOffset(neighborsBefore) * readabilityLocalGap;
      return [
        point.id,
        Math.max(
          -maxReadabilityOffset,
          Math.min(maxReadabilityOffset, rankOffset + localOffset),
        ),
      ];
    }),
  );

  const spreadStructuralPoints = structuralPoints.map((point) => ({
    ...point,
    y: clampReadabilityCoordinate(point.y + (offsetsById.get(point.id) ?? 0)),
  }));
  const spreadStructuralById = new Map(
    spreadStructuralPoints.map((point) => [point.id, point]),
  );

  return {
    structuralPoints: spreadStructuralPoints,
    observationPoints: observationPoints.map((point) => {
      const nearest = nearestPoint(point, structuralPoints);
      const nearestSpread = nearest ? spreadStructuralById.get(nearest.id) : null;
      const inheritedOffset =
        nearest && nearestSpread ? nearestSpread.y - nearest.y : 0;
      const scatter = deterministicScatter(point.id);
      return {
        ...point,
        x: clampReadabilityCoordinate(point.x + scatter.x),
        y: clampReadabilityCoordinate(point.y + inheritedOffset + scatter.y),
      };
    }),
  };
}

function shouldSpreadCollinearLayout(
  points: { x: number; y: number }[],
): boolean {
  if (points.length < 3) {
    return false;
  }

  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);

  return (
    spanX >= minHorizontalSpanForReadabilitySpread &&
    spanY / Math.max(spanX, 1) <= collinearYSpanRatio
  );
}

function laneOffset(index: number): number {
  if (index === 0) {
    return 0;
  }
  const magnitude = Math.ceil(index / 2);
  return index % 2 === 0 ? magnitude : -magnitude;
}

function nearestPoint<TPoint extends { id: string; x: number; y: number }>(
  point: { x: number; y: number },
  candidates: TPoint[],
): TPoint | null {
  return (
    candidates
      .map((candidate) => ({
        candidate,
        distance: Math.sqrt(
          (candidate.x - point.x) ** 2 + (candidate.y - point.y) ** 2,
        ),
      }))
      .sort((left, right) => {
        if (left.distance !== right.distance) {
          return left.distance - right.distance;
        }
        return left.candidate.id.localeCompare(right.candidate.id);
      })[0]?.candidate ?? null
  );
}

function deterministicScatter(id: string): { x: number; y: number } {
  const hash = stableHash(id);
  const angle = (hash % 360) * (Math.PI / 180);
  const radius =
    observationScatterRadius * (0.45 + ((Math.floor(hash / 360) % 100) / 100) * 0.55);
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
  };
}

function stableHash(value: string): number {
  return [...value].reduce(
    (hash, character) =>
      (hash * 31 + character.charCodeAt(0)) >>> 0,
    2166136261,
  );
}

function clampReadabilityCoordinate(value: number): number {
  return Math.max(
    readabilityBoundsPadding,
    Math.min(readabilityViewBoxSize - readabilityBoundsPadding, value),
  );
}

function resolveCommunityRegionDisplayName({
  region,
  summaries,
  regionNames,
  currentPlayerId,
}: {
  region: CommunityPlaystyleRegion;
  summaries: CommunityRegionLabelSummary[];
  regionNames: CommunityRegionName[];
  currentPlayerId?: string;
}): {
  label?: string;
  source?: CollectiveLandscapeNode['labelSource'];
} {
  const ownName = currentPlayerId
    ? regionNames.find(
        (name) =>
          name.playerId === currentPlayerId &&
          name.regionId === region.id &&
          name.name.trim(),
      )
    : undefined;
  if (ownName) {
    return {
      label: ownName.name,
      source: 'player-region-name',
    };
  }

  const communityName = mostCommonRegionName(
    regionNames.filter((name) => name.regionId === region.id),
  );
  if (communityName) {
    return {
      label: communityName,
      source: 'community-region-name',
    };
  }

  return summaries[0]
    ? {
        label: summaries[0].label,
        source: 'cluster-label',
      }
    : {};
}

function mostCommonRegionName(names: CommunityRegionName[]): string | undefined {
  const counts = new Map<string, number>();
  names.forEach((name) => {
    const normalized = name.name.trim();
    if (!normalized) {
      return;
    }
    counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  });

  return [...counts.entries()]
    .sort((left, right) => {
      if (left[1] !== right[1]) {
        return right[1] - left[1];
      }
      return left[0].localeCompare(right[0]);
    })[0]?.[0];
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
        if (pair.distance <= maxEdgeDistance) {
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

function regionZone(
  region: CommunityPlaystyleRegion,
  center: { x: number; y: number },
  observationsById: Map<string, { x: number; y: number }>,
): { radius: number; opacity: number } {
  const memberPoints = region.personalClusterIds
    .map((id) => observationsById.get(id))
    .filter((point): point is { x: number; y: number } => Boolean(point));
  const dispersion =
    memberPoints.length === 0
      ? 0
      : memberPoints.reduce(
          (sum, point) =>
            sum + Math.sqrt((point.x - center.x) ** 2 + (point.y - center.y) ** 2),
          0,
        ) / memberPoints.length;
  const supportOpacity = Math.min(0.18, 0.055 + region.observationCount * 0.018);
  return {
    radius: Math.max(
      minRegionZoneRadius,
      Math.min(maxRegionZoneRadius, dispersion + regionZonePadding),
    ),
    opacity: supportOpacity,
  };
}

function observationSource(
  id: string,
  observationClusters: PersonalPlaystyleCluster[],
): CollectiveLandscapeObservationPoint['source'] {
  const cluster = observationClusters.find((item) => item.id === id);
  if (cluster?.sourceConfigurationId === 'synthetic-collective-fixture-v2') {
    return 'placeholder';
  }
  if (
    cluster?.provenance === 'manual' ||
    cluster?.provenance === 'manual-edited' ||
    cluster?.membershipSource === 'manual'
  ) {
    return 'human';
  }
  return 'appComputed';
}
