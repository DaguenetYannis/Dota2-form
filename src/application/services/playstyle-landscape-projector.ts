import type { CommunityPlaystyleRegion } from '@/domain/entities/community-playstyle-region';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import { heroMetricIds } from '@/domain/entities/player-hero-evaluation';
import { euclideanDistance } from './personal-playstyle-clusterer';

export interface ProjectedPlaystylePoint {
  id: string;
  x: number;
  y: number;
  centroid: CompleteHeroMetricMap;
}

export interface PlaystyleProjectionFrame {
  regionPoints: ProjectedPlaystylePoint[];
  projectCentroid(centroid: CompleteHeroMetricMap): { x: number; y: number };
}

const viewBoxSize = 520;
const viewBoxPadding = 70;
const exactDistanceTolerance = 1e-9;

export function buildCollectiveProjectionFrame(
  regions: CommunityPlaystyleRegion[],
): PlaystyleProjectionFrame {
  const ordered = [...regions].sort((left, right) =>
    left.id.localeCompare(right.id),
  );
  const coordinates = normalizeCoordinates(
    classicalMds(
      ordered.map((left) =>
        ordered.map((right) => euclideanDistance(left.centroid, right.centroid)),
      ),
    ),
  );
  const regionPoints = ordered.map((region, index) => ({
    id: region.id,
    x: coordinates[index]?.x ?? viewBoxSize / 2,
    y: coordinates[index]?.y ?? viewBoxSize / 2,
    centroid: { ...region.centroid },
  }));

  return {
    regionPoints,
    projectCentroid(centroid) {
      return projectOutOfSampleCentroid(regionPoints, centroid);
    },
  };
}

export function projectPersonalClustersIntoFrame(
  frame: PlaystyleProjectionFrame,
  personalClusters: PersonalPlaystyleCluster[],
): ProjectedPlaystylePoint[] {
  return [...personalClusters]
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((cluster) => ({
      id: cluster.id,
      centroid: { ...cluster.centroid },
      ...frame.projectCentroid(cluster.centroid),
    }));
}

export function projectedDistance(
  left: { x: number; y: number },
  right: { x: number; y: number },
): number {
  return Math.sqrt((left.x - right.x) ** 2 + (left.y - right.y) ** 2);
}

function projectOutOfSampleCentroid(
  anchors: ProjectedPlaystylePoint[],
  centroid: CompleteHeroMetricMap,
): { x: number; y: number } {
  if (anchors.length === 0) {
    return { x: viewBoxSize / 2, y: viewBoxSize / 2 };
  }

  const distances = anchors.map((anchor) => ({
    anchor,
    distance: euclideanDistance(anchor.centroid, centroid),
  }));
  const exact = distances.find(
    (item) => item.distance <= exactDistanceTolerance,
  );
  if (exact) {
    return { x: exact.anchor.x, y: exact.anchor.y };
  }

  const weighted = distances.map((item) => ({
    anchor: item.anchor,
    weight: 1 / item.distance ** 2,
  }));
  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  return {
    x:
      weighted.reduce((sum, item) => sum + item.anchor.x * item.weight, 0) /
      totalWeight,
    y:
      weighted.reduce((sum, item) => sum + item.anchor.y * item.weight, 0) /
      totalWeight,
  };
}

function classicalMds(distances: number[][]): { x: number; y: number }[] {
  const count = distances.length;
  if (count === 0) {
    return [];
  }
  if (count === 1) {
    return [{ x: 0, y: 0 }];
  }

  const squared = distances.map((row) => row.map((distance) => distance ** 2));
  const rowMeans = squared.map(mean);
  const columnMeans = squared[0].map((_, index) =>
    mean(squared.map((row) => row[index])),
  );
  const grandMean = mean(rowMeans);
  const matrix = squared.map((row, rowIndex) =>
    row.map(
      (value, columnIndex) =>
        -0.5 *
        (value - rowMeans[rowIndex] - columnMeans[columnIndex] + grandMean),
    ),
  );

  const first = powerIteration(matrix);
  const second = powerIteration(deflate(matrix, first.vector, first.value));
  return matrix.map((_, index) => ({
    x: coordinateFromEigenpair(first, index),
    y: coordinateFromEigenpair(second, index),
  }));
}

function normalizeCoordinates(
  coordinates: { x: number; y: number }[],
): { x: number; y: number }[] {
  if (coordinates.length === 0) {
    return [];
  }
  if (coordinates.length === 1) {
    return [{ x: viewBoxSize / 2, y: viewBoxSize / 2 }];
  }

  const xs = coordinates.map((point) => point.x);
  const ys = coordinates.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const span = Math.max(spanX, spanY, 1);
  const drawable = viewBoxSize - viewBoxPadding * 2;

  return coordinates.map((point) => ({
    x: viewBoxPadding + ((point.x - minX) / span) * drawable,
    y:
      viewBoxPadding +
      ((spanY === 0 ? 0.5 : (point.y - minY) / span) * drawable),
  }));
}

function powerIteration(matrix: number[][]): { value: number; vector: number[] } {
  const count = matrix.length;
  let vector = Array.from({ length: count }, (_, index) => index + 1);
  vector = normalizeVector(vector);

  for (let step = 0; step < 90; step += 1) {
    const next = normalizeVector(multiplyMatrixVector(matrix, vector));
    if (vectorDistance(vector, next) < 1e-8) {
      vector = next;
      break;
    }
    vector = next;
  }

  return {
    vector,
    value: dot(vector, multiplyMatrixVector(matrix, vector)),
  };
}

function coordinateFromEigenpair(
  eigenpair: { value: number; vector: number[] },
  index: number,
): number {
  return eigenpair.value > 0
    ? eigenpair.vector[index] * Math.sqrt(eigenpair.value)
    : 0;
}

function deflate(matrix: number[][], vector: number[], value: number): number[][] {
  return matrix.map((row, rowIndex) =>
    row.map(
      (entry, columnIndex) =>
        entry - value * vector[rowIndex] * vector[columnIndex],
    ),
  );
}

function multiplyMatrixVector(matrix: number[][], vector: number[]): number[] {
  return matrix.map((row) =>
    row.reduce((sum, value, index) => sum + value * vector[index], 0),
  );
}

function normalizeVector(vector: number[]): number[] {
  const norm = Math.sqrt(vector.reduce((sum, value) => sum + value ** 2, 0));
  if (norm === 0) {
    return vector.map(() => 0);
  }
  return vector.map((value) => value / norm);
}

function vectorDistance(left: number[], right: number[]): number {
  return Math.sqrt(
    left.reduce((sum, value, index) => sum + (value - right[index]) ** 2, 0),
  );
}

function dot(left: number[], right: number[]): number {
  return left.reduce((sum, value, index) => sum + value * right[index], 0);
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function assertMetricDistanceIsNineDimensional(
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
