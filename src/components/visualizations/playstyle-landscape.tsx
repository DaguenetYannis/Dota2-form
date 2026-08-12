import type { CompleteHeroMetricMap } from '@/domain/entities/personal-playstyle-cluster';
import type { HeroMetricId } from '@/domain/entities/player-hero-evaluation';
import { heroMetricIds } from '@/domain/entities/player-hero-evaluation';
import type { InspectionPathApi } from '@/components/inspection-path';
import type {
  CollectiveLandscapeEdge,
  CollectiveLandscapeNode,
  CollectiveLandscapeObservationPoint,
} from '@/application/services/playstyle-landscape-builder';
import { neighborhoodNodeIds } from '@/application/services/playstyle-landscape-builder';

export interface PlaystyleLandscapeCluster {
  id: string;
  label: string;
  heroIds: string[];
  heroNames: string[];
  centroid: CompleteHeroMetricMap;
}

export interface PlaystyleLandscapeNode {
  id: string;
  label: string;
  heroNames: string[];
  x: number;
  y: number;
}

export interface PlaystyleLandscapeEdge {
  id: string;
  sourceId: string;
  targetId: string;
  strength: number;
}

export interface PlaystyleLandscapeLayout {
  nodes: PlaystyleLandscapeNode[];
  edges: PlaystyleLandscapeEdge[];
}

const viewBoxSize = 420;
const viewBoxPadding = 58;
const nodeRadius = 18;
const edgeDistanceQuantile = 0.55;
const collectiveViewBoxSize = 520;
const regionRadius = 13;
const personalRadius = 18;
const localObservationDistance = 4.2;

export type PlaystyleLandscapeInspection =
  | {
      id: string;
      type: 'personal-node';
      clusterId: string;
    }
  | {
      id: string;
      type: 'personal-edge';
      edgeId: string;
      sourceId: string;
      targetId: string;
    }
  | {
      id: string;
      type: 'collective-node';
      nodeId: string;
    }
  | {
      id: string;
      type: 'collective-observation';
      observationId: string;
    }
  | {
      id: string;
      type: 'collective-edge';
      edgeId: string;
      sourceId: string;
      targetId: string;
    };

export function PlaystyleLandscape({
  clusters,
  collapsed = false,
  onToggleCollapsed,
  selectedClusterId,
  onSelectCluster,
  inspection,
}: {
  clusters: PlaystyleLandscapeCluster[];
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  selectedClusterId: string | null;
  onSelectCluster: (clusterId: string) => void;
  inspection?: InspectionPathApi<PlaystyleLandscapeInspection>;
}) {
  const layout = buildPlaystyleLandscapeLayout(clusters);

  return (
    <section className="grid gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-panel)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">
            Playstyle Landscape
          </h3>
          <p className="text-sm text-[var(--text-secondary)]">
            A shared map of your current playstyle clusters.
          </p>
        </div>
        {onToggleCollapsed ? (
          <button
            aria-expanded={!collapsed}
            className="rounded border border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]"
            type="button"
            onClick={onToggleCollapsed}
          >
            {collapsed ? 'Expand' : 'Collapse'}
          </button>
        ) : null}
      </div>
      <div hidden={collapsed}>
        <svg
          aria-label="Playstyle landscape"
          className="h-auto w-full"
          role="img"
          viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        >
        <rect
          fill="rgb(10 15 25 / 0.42)"
          height={viewBoxSize}
          rx="8"
          width={viewBoxSize}
          x="0"
          y="0"
        />
        {layout.edges.map((edge) => {
          const source = layout.nodes.find((node) => node.id === edge.sourceId);
          const target = layout.nodes.find((node) => node.id === edge.targetId);
          if (!source || !target) {
            return null;
          }
          return (
            <g
              key={edge.id}
              aria-label={`Inspect connection ${source.label} to ${target.label}`}
              role="button"
              tabIndex={0}
              {...inspection?.triggerProps(0, {
                id: `personal-edge-${edge.id}`,
                type: 'personal-edge',
                edgeId: edge.id,
                sourceId: edge.sourceId,
                targetId: edge.targetId,
              })}
            >
              <line
                stroke="transparent"
                strokeWidth="14"
                x1={source.x}
                x2={target.x}
                y1={source.y}
                y2={target.y}
              />
              <line
                pointerEvents="none"
                stroke="rgba(216,180,90,0.45)"
                strokeWidth={1 + edge.strength * 4}
                x1={source.x}
                x2={target.x}
                y1={source.y}
                y2={target.y}
              />
            </g>
          );
        })}
        {layout.nodes.map((node) => {
          const selected = node.id === selectedClusterId;
          return (
            <g key={node.id}>
              <g
                aria-label={`Select ${node.label}`}
                aria-pressed={selected}
                role="button"
                tabIndex={0}
                {...inspection?.triggerProps(0, {
                  id: `personal-node-${node.id}`,
                  type: 'personal-node',
                  clusterId: node.id,
                })}
                onClick={() => onSelectCluster(node.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectCluster(node.id);
                  }
                }}
              >
                <circle
                  cx={node.x}
                  cy={node.y}
                  fill={selected ? '#d8b45a' : '#f07f68'}
                  r={selected ? nodeRadius + 3 : nodeRadius}
                  stroke={selected ? '#fff4c2' : 'rgba(255,255,255,0.72)'}
                  strokeWidth={selected ? 3 : 1.5}
                />
                <title>
                  {node.label}
                  {node.heroNames.length > 0
                    ? `: ${node.heroNames.join(', ')}`
                    : ''}
                </title>
              </g>
              <text
                fill="rgba(245,239,231,0.92)"
                fontSize="12"
                fontWeight={selected ? 700 : 600}
                textAnchor="middle"
                x={node.x}
                y={node.y + nodeRadius + 18}
              >
                {node.label}
              </text>
            </g>
          );
        })}
        </svg>
      </div>
    </section>
  );
}

export function CollectivePlaystyleLandscape({
  nodes,
  edges,
  observations = [],
  collapsed = false,
  onToggleCollapsed,
  selectedNodeId,
  onSelectNode,
  inspection,
}: {
  nodes: CollectiveLandscapeNode[];
  edges: CollectiveLandscapeEdge[];
  observations?: CollectiveLandscapeObservationPoint[];
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  inspection?: InspectionPathApi<PlaystyleLandscapeInspection>;
}) {
  const neighborhood = neighborhoodNodeIds(
    { nodes, edges, observations },
    selectedNodeId,
  );
  const hasSelection = Boolean(selectedNodeId);
  const selectedNode = selectedNodeId
    ? nodes.find((node) => node.id === selectedNodeId) ?? null
    : null;

  return (
    <section className="grid gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-panel)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[var(--text-primary)]">
            Collective Playstyle Landscape
          </h3>
          <p className="text-sm text-[var(--text-secondary)]">
            Your playstyles among collective evidence and nearby concepts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border border-[rgba(255,255,255,0.7)] bg-[rgba(216,180,90,0.65)]" />
              Mixed region
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border border-[rgba(255,255,255,0.7)] bg-[rgba(156,168,184,0.35)]" />
              Placeholder examples
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border border-[rgba(255,255,255,0.7)] bg-[rgba(185,192,201,0.62)]" />
              App
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full border border-[rgba(255,255,255,0.7)] bg-[rgba(95,180,170,0.72)]" />
              Human
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-3 w-3 rounded-full bg-[#f07f68]" />
              Mine
            </span>
          </div>
          {onToggleCollapsed ? (
            <button
              aria-expanded={!collapsed}
              className="rounded border border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]"
              type="button"
              onClick={onToggleCollapsed}
            >
              {collapsed ? 'Expand' : 'Collapse'}
            </button>
          ) : null}
        </div>
      </div>
      <div hidden={collapsed}>
        <svg
          aria-label="Collective playstyle landscape"
          className="h-auto w-full"
          role="img"
          viewBox={`0 0 ${collectiveViewBoxSize} ${collectiveViewBoxSize}`}
        >
        <rect
          fill="rgb(10 15 25 / 0.42)"
          height={collectiveViewBoxSize}
          rx="8"
          width={collectiveViewBoxSize}
          x="0"
          y="0"
        />
        {nodes
          .filter((node) => node.type === 'community-region')
          .map((node) => {
            const emphasized = !hasSelection || neighborhood.has(node.id);
            return (
              <circle
                key={`zone-${node.id}`}
                aria-hidden="true"
                cx={node.x}
                cy={node.y}
                fill={collectiveRegionFill(node)}
                opacity={(node.zoneOpacity ?? 0.08) * (emphasized ? 1 : 0.35)}
                r={node.zoneRadius ?? 34}
                stroke={collectiveRegionFill(node)}
                strokeOpacity={emphasized ? 0.18 : 0.06}
                strokeWidth="2"
              />
            );
          })}
        {observations.map((observation) => (
          <g
            key={observation.id}
            aria-label={`${observation.source} observation ${observation.id}`}
            opacity={observationOpacity(observation, selectedNode)}
            role="button"
            tabIndex={0}
            {...inspection?.triggerProps(0, {
              id: `collective-observation-${observation.id}`,
              type: 'collective-observation',
              observationId: observation.id,
            })}
          >
            <circle
              cx={observation.x}
              cy={observation.y}
              fill="transparent"
              r="10"
            />
            <circle
              cx={observation.x}
              cy={observation.y}
              fill={collectiveObservationFill(observation)}
              pointerEvents="none"
              r="3"
            />
          </g>
        ))}
        {edges.map((edge) => {
          const source = nodes.find((node) => node.id === edge.sourceId);
          const target = nodes.find((node) => node.id === edge.targetId);
          if (!source || !target) {
            return null;
          }
          const emphasized =
            !hasSelection ||
            (neighborhood.has(source.id) && neighborhood.has(target.id));
          return (
            <g
              key={edge.id}
              aria-label={`Inspect connection ${source.label ?? source.id} to ${
                target.label ?? target.id
              }`}
              opacity={emphasized ? 1 : 0.16}
              role="button"
              tabIndex={0}
              {...inspection?.triggerProps(0, {
                id: `collective-edge-${edge.id}`,
                type: 'collective-edge',
                edgeId: edge.id,
                sourceId: edge.sourceId,
                targetId: edge.targetId,
              })}
            >
              <line
                stroke="transparent"
                strokeWidth="14"
                x1={source.x}
                x2={target.x}
                y1={source.y}
                y2={target.y}
              />
              <line
                pointerEvents="none"
                stroke="rgba(185,192,201,0.22)"
                strokeLinecap="round"
                strokeOpacity={0.14 + edge.similarity * 0.46}
                strokeWidth={0.7 + edge.similarity * 2.2}
                x1={source.x}
                x2={target.x}
                y1={source.y}
                y2={target.y}
              />
            </g>
          );
        })}
        {nodes.map((node) => {
          const selected = node.id === selectedNodeId;
          const emphasized = !hasSelection || neighborhood.has(node.id);
          const isPersonal = node.type === 'personal-playstyle';
          const radius = isPersonal ? personalRadius : regionRadius;
          return (
            <g key={node.id} opacity={emphasized ? 1 : 0.25}>
              <g
                aria-label={`Select ${node.label ?? node.id}`}
                aria-pressed={selected}
                role="button"
                tabIndex={0}
                {...inspection?.triggerProps(0, {
                  id: `collective-node-${node.id}`,
                  type: 'collective-node',
                  nodeId: node.id,
                })}
                onClick={() => onSelectNode(node.id)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectNode(node.id);
                  }
                }}
              >
                <circle
                  cx={node.x}
                  cy={node.y}
                  fill={
                    isPersonal ? '#f07f68' : collectiveRegionFill(node)
                  }
                  r={selected ? radius + 4 : radius}
                  stroke={
                    selected
                      ? '#fff4c2'
                      : isPersonal
                        ? 'rgba(255,255,255,0.92)'
                        : 'rgba(255,255,255,0.68)'
                  }
                  strokeWidth={selected ? 3.5 : isPersonal ? 3 : 1.5}
                />
                {isPersonal ? (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    fill="none"
                    r={selected ? radius + 10 : radius + 6}
                    stroke="rgba(240,127,104,0.42)"
                    strokeWidth="2.5"
                  />
                ) : null}
                <title>
                  {node.label ?? node.id}
                  {node.type === 'community-region' && node.observationCount
                    ? `: ${node.observationCount} observations${provenanceTitle(
                        node,
                      )}`
                    : ''}
                </title>
              </g>
              {node.label ? (
                <text
                  fill="rgba(245,239,231,0.92)"
                  fontSize={isPersonal ? 12 : 11}
                  fontWeight={isPersonal ? 700 : 600}
                  textAnchor="middle"
                  x={node.x}
                  y={node.y + radius + 18}
                >
                  {node.label}
                </text>
              ) : null}
            </g>
          );
        })}
        </svg>
      </div>
    </section>
  );
}

function collectiveRegionFill(node: CollectiveLandscapeNode): string {
  const sourceCounts = node.observationSourceCounts;
  if (sourceCounts) {
    const visibleSources = [
      sourceCounts.placeholder > 0,
      sourceCounts.appComputed > 0,
      sourceCounts.human > 0,
    ].filter(Boolean).length;
    if (visibleSources > 1) {
      return 'rgba(216,180,90,0.62)';
    }
    if (sourceCounts.human > 0) {
      return 'rgba(95,180,170,0.72)';
    }
    if (sourceCounts.appComputed > 0) {
      return 'rgba(185,192,201,0.62)';
    }
    return 'rgba(156,168,184,0.35)';
  }
  const counts = node.observationProvenanceCounts;
  if (!counts || (counts.computed > 0 && counts.human > 0)) {
    return 'rgba(216,180,90,0.62)';
  }
  if (counts.human > 0) {
    return 'rgba(95,180,170,0.72)';
  }
  return 'rgba(185,192,201,0.62)';
}

function collectiveObservationFill(
  observation: CollectiveLandscapeObservationPoint,
): string {
  if (observation.source === 'human') {
    return 'rgba(95,180,170,0.62)';
  }
  if (observation.source === 'appComputed') {
    return 'rgba(185,192,201,0.52)';
  }
  return 'rgba(156,168,184,0.42)';
}

function observationOpacity(
  observation: CollectiveLandscapeObservationPoint,
  selectedNode: CollectiveLandscapeNode | null,
): number {
  if (!selectedNode) {
    return 0.42;
  }
  return centroidDistance(observation.centroid, selectedNode.centroid) <=
    localObservationDistance
    ? 0.46
    : 0.12;
}

function provenanceTitle(node: CollectiveLandscapeNode): string {
  const counts = node.observationProvenanceCounts;
  if (!counts) {
    return '';
  }
  return ` (${counts.computed} computed, ${counts.human} human)`;
}

export function buildPlaystyleLandscapeLayout(
  clusters: PlaystyleLandscapeCluster[],
): PlaystyleLandscapeLayout {
  const ordered = [...clusters].sort((left, right) =>
    left.id.localeCompare(right.id),
  );
  const coordinates = classicalMds(
    ordered.map((left) =>
      ordered.map((right) => centroidDistance(left.centroid, right.centroid)),
    ),
  );
  const normalized = normalizeCoordinates(coordinates);
  const nodes = ordered.map((cluster, index) => ({
    id: cluster.id,
    label: cluster.label,
    heroNames: cluster.heroNames,
    x: normalized[index].x,
    y: normalized[index].y,
  }));

  return {
    nodes,
    edges: selectLandscapeEdges(ordered),
  };
}

export function centroidDistance(
  left: CompleteHeroMetricMap,
  right: CompleteHeroMetricMap,
): number {
  return Math.sqrt(
    heroMetricIds.reduce(
      (sum: number, metricId: HeroMetricId) =>
        sum + (left[metricId] - right[metricId]) ** 2,
      0,
    ),
  );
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
  const deflated = deflate(matrix, first.vector, first.value);
  const second = powerIteration(deflated);

  return matrix.map((_, index) => ({
    x: coordinateFromEigenpair(first, index),
    y: coordinateFromEigenpair(second, index),
  }));
}

function powerIteration(matrix: number[][]): { value: number; vector: number[] } {
  const count = matrix.length;
  let vector = Array.from({ length: count }, (_, index) => index + 1);
  vector = normalizeVector(vector);

  for (let step = 0; step < 80; step += 1) {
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

function normalizeCoordinates(
  coordinates: { x: number; y: number }[],
): { x: number; y: number }[] {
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

function selectLandscapeEdges(
  clusters: PlaystyleLandscapeCluster[],
): PlaystyleLandscapeEdge[] {
  if (clusters.length <= 1) {
    return [];
  }

  const pairs = clusters.flatMap((left, leftIndex) =>
    clusters.slice(leftIndex + 1).map((right) => ({
      sourceId: left.id,
      targetId: right.id,
      distance: centroidDistance(left.centroid, right.centroid),
    })),
  );
  const maxDistance = Math.max(...pairs.map((pair) => pair.distance), 1);
  const cutoff = sortedQuantile(
    pairs.map((pair) => pair.distance),
    edgeDistanceQuantile,
  );
  const nearestEdges = new Set<string>();

  clusters.forEach((cluster) => {
    const nearest = pairs
      .filter(
        (pair) => pair.sourceId === cluster.id || pair.targetId === cluster.id,
      )
      .sort((left, right) => {
        if (left.distance !== right.distance) {
          return left.distance - right.distance;
        }
        return edgeId(left.sourceId, left.targetId).localeCompare(
          edgeId(right.sourceId, right.targetId),
        );
      })[0];
    if (nearest) {
      nearestEdges.add(edgeId(nearest.sourceId, nearest.targetId));
    }
  });

  return pairs
    .filter(
      (pair) =>
        pair.distance <= cutoff ||
        nearestEdges.has(edgeId(pair.sourceId, pair.targetId)),
    )
    .sort((left, right) =>
      edgeId(left.sourceId, left.targetId).localeCompare(
        edgeId(right.sourceId, right.targetId),
      ),
    )
    .map((pair) => ({
      id: edgeId(pair.sourceId, pair.targetId),
      sourceId: pair.sourceId,
      targetId: pair.targetId,
      strength: 1 - pair.distance / maxDistance,
    }));
}

function edgeId(left: string, right: string): string {
  return [left, right].sort().join('--');
}

function sortedQuantile(values: number[], quantile: number): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor((sorted.length - 1) * quantile)];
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
