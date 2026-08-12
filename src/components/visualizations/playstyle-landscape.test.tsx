import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CompleteHeroMetricMap } from '@/domain/entities/personal-playstyle-cluster';
import type {
  CollectiveLandscapeEdge,
  CollectiveLandscapeNode,
} from '@/application/services/playstyle-landscape-builder';
import {
  buildPlaystyleLandscapeLayout,
  CollectivePlaystyleLandscape,
  PlaystyleLandscape,
  type PlaystyleLandscapeCluster,
  type PlaystyleLandscapeNode,
} from './playstyle-landscape';

describe('PlaystyleLandscape', () => {
  it('returns deterministic 2D positions for identical input', () => {
    const clusters = [
      cluster('bravo', 'Bravo', metrics({ save: 1, control: 2 })),
      cluster('alpha', 'Alpha', metrics({ save: 4, control: 5 })),
      cluster('charlie', 'Charlie', metrics({ save: 2, control: 4 })),
    ];

    expect(buildPlaystyleLandscapeLayout(clusters)).toEqual(
      buildPlaystyleLandscapeLayout(clusters),
    );
  });

  it('renders every personal cluster as a selectable node', () => {
    render(
      <PlaystyleLandscape
        clusters={[
          cluster('alpha', 'Playstyle 1', metrics({ save: 1 })),
          cluster('bravo', 'Playstyle 2', metrics({ save: 2 })),
          cluster('charlie', 'Playstyle 3', metrics({ save: 3 })),
        ]}
        selectedClusterId={null}
        onSelectCluster={vi.fn()}
      />,
    );

    expect(screen.getByRole('img', { name: /playstyle landscape/i }))
      .toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /select playstyle 1/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /select playstyle 2/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /select playstyle 3/i }),
    ).toBeInTheDocument();
  });

  it('places very similar centroids closer than clearly different centroids', () => {
    const layout = buildPlaystyleLandscapeLayout([
      cluster('alpha', 'Alpha', metrics({ save: 1, control: 1 })),
      cluster('bravo', 'Bravo', metrics({ save: 1.2, control: 1.1 })),
      cluster('charlie', 'Charlie', metrics({ save: 5, control: 5 })),
    ]);
    const alpha = node(layout.nodes, 'alpha');
    const bravo = node(layout.nodes, 'bravo');
    const charlie = node(layout.nodes, 'charlie');

    expect(screenDistance(alpha, bravo)).toBeLessThan(
      screenDistance(alpha, charlie),
    );
    expect(screenDistance(alpha, bravo)).toBeLessThan(
      screenDistance(bravo, charlie),
    );
  });

  it('selects a node when clicked', async () => {
    const user = userEvent.setup();
    const handleSelect = vi.fn();
    render(
      <PlaystyleLandscape
        clusters={[
          cluster('alpha', 'Playstyle 1', metrics({ save: 1 })),
          cluster('bravo', 'Playstyle 2', metrics({ save: 5 })),
        ]}
        selectedClusterId={null}
        onSelectCluster={handleSelect}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: /select playstyle 2/i }),
    );

    expect(handleSelect).toHaveBeenCalledWith('bravo');
  });

  it('collapses and expands without losing selected node state', async () => {
    const user = userEvent.setup();
    render(<CollapsiblePersonalLandscapeFixture />);

    await user.click(
      screen.getByRole('button', { name: /select playstyle 2/i }),
    );
    expect(
      screen.getByRole('button', { name: /select playstyle 2/i }),
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /collapse/i }));
    expect(
      screen.queryByRole('img', { name: /^playstyle landscape$/i }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /expand/i }));
    expect(
      screen.getByRole('button', { name: /select playstyle 2/i }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders one-cluster and two-cluster cases safely', () => {
    const oneCluster = buildPlaystyleLandscapeLayout([
      cluster('alpha', 'Playstyle 1', metrics({ save: 1 })),
    ]);
    expect(oneCluster.nodes).toHaveLength(1);
    expect(oneCluster.edges).toHaveLength(0);
    expect(oneCluster.nodes[0]).toMatchObject({ x: 210, y: 210 });

    const twoClusters = buildPlaystyleLandscapeLayout([
      cluster('alpha', 'Playstyle 1', metrics({ save: 1 })),
      cluster('bravo', 'Playstyle 2', metrics({ save: 5 })),
    ]);
    expect(twoClusters.nodes).toHaveLength(2);
    expect(twoClusters.edges).toHaveLength(1);
  });
});

describe('CollectivePlaystyleLandscape', () => {
  it('renders community regions and personal playstyles as separate nodes', () => {
    render(
      <CollectivePlaystyleLandscape
        nodes={[
          collectiveNode('region-a', 'community-region', 'Enabler', 90, 120),
          collectiveNode('region-b', 'community-region', 'Enabler', 300, 120),
          collectiveNode('mine-a', 'personal-playstyle', 'My playstyle 1', 180, 220),
        ]}
        edges={[edge('region-a', 'region-b')]}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('img', { name: /collective playstyle landscape/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /select enabler/i }))
      .toHaveLength(2);
    expect(
      screen.getByRole('button', { name: /select my playstyle 1/i }),
    ).toBeInTheDocument();
  });

  it('selects collective nodes for neighborhood highlighting', async () => {
    const user = userEvent.setup();
    const handleSelect = vi.fn();
    render(
      <CollectivePlaystyleLandscape
        nodes={[
          collectiveNode('region-a', 'community-region', 'Save', 90, 120),
          collectiveNode('region-b', 'community-region', 'Initiator', 300, 120),
        ]}
        edges={[edge('region-a', 'region-b')]}
        selectedNodeId={null}
        onSelectNode={handleSelect}
      />,
    );

    await user.click(screen.getByRole('button', { name: /select save/i }));

    expect(handleSelect).toHaveBeenCalledWith('region-a');
  });

  it('renders placeholder observations as background dots', () => {
    const inspect = vi.fn();
    render(
      <CollectivePlaystyleLandscape
        nodes={[collectiveNode('region-a', 'community-region', 'Save', 90, 120)]}
        edges={[]}
        observations={[
          {
            id: 'fixture-save-dot',
            centroid: metrics({ save: 5 }),
            x: 96,
            y: 124,
            source: 'placeholder',
          },
        ]}
        selectedNodeId={null}
        onSelectNode={vi.fn()}
        inspection={{
          closeFrom: vi.fn(),
          inspect,
          triggerProps: (level, item) => ({
            onFocus: () => inspect(level, item, { x: 0, y: 0 }),
            onKeyDown: vi.fn(),
            onMouseEnter: vi.fn(),
            onMouseLeave: vi.fn(),
          }),
        }}
      />,
    );

    const dot = screen.getByRole('button', {
      name: /placeholder observation fixture-save-dot/i,
    });
    expect(dot).toBeInTheDocument();

    fireEvent.focus(dot);

    expect(inspect).toHaveBeenCalledWith(
      0,
      {
        id: 'collective-observation-fixture-save-dot',
        type: 'collective-observation',
        observationId: 'fixture-save-dot',
      },
      { x: 0, y: 0 },
    );
  });

  it('collapses and expands collective landscape without losing selection', async () => {
    const user = userEvent.setup();
    render(<CollapsibleCollectiveLandscapeFixture />);

    await user.click(screen.getByRole('button', { name: /select save/i }));
    expect(screen.getByRole('button', { name: /select save/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: /collapse/i }));
    expect(
      screen.queryByRole('img', { name: /^collective playstyle landscape$/i }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /expand/i }));
    expect(screen.getByRole('button', { name: /select save/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

function cluster(
  id: string,
  label: string,
  centroid: CompleteHeroMetricMap,
): PlaystyleLandscapeCluster {
  return {
    id,
    label,
    heroIds: [`${label.toLowerCase()}-hero`],
    heroNames: [`${label} Hero`],
    centroid,
  };
}

function metrics(
  overrides: Partial<CompleteHeroMetricMap>,
): CompleteHeroMetricMap {
  return {
    save: 0,
    control: 0,
    enabler: 0,
    mobility: 0,
    teamfight: 0,
    initiation: 0,
    hero_damage: 0,
    building_damage: 0,
    farm_dependency: 0,
    ...overrides,
  };
}

function node(nodes: PlaystyleLandscapeNode[], id: string) {
  const found = nodes.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Missing node ${id}`);
  }
  return found;
}

function screenDistance(
  left: PlaystyleLandscapeNode,
  right: PlaystyleLandscapeNode,
): number {
  return Math.sqrt((left.x - right.x) ** 2 + (left.y - right.y) ** 2);
}

function collectiveNode(
  id: string,
  type: CollectiveLandscapeNode['type'],
  label: string,
  x: number,
  y: number,
): CollectiveLandscapeNode {
  return {
    id,
    type,
    label,
    x,
    y,
    centroid: metrics({ save: id === 'region-a' ? 5 : 0 }),
    observationCount: type === 'community-region' ? 3 : undefined,
  };
}

function edge(sourceId: string, targetId: string): CollectiveLandscapeEdge {
  return {
    id: `${sourceId}--${targetId}`,
    sourceId,
    targetId,
    relationship: 'geometric-similarity',
    distance: 1,
    similarity: 0.9,
  };
}

function CollapsiblePersonalLandscapeFixture() {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  return (
    <PlaystyleLandscape
      clusters={[
        cluster('alpha', 'Playstyle 1', metrics({ save: 1 })),
        cluster('bravo', 'Playstyle 2', metrics({ save: 5 })),
      ]}
      collapsed={collapsed}
      selectedClusterId={selectedClusterId}
      onSelectCluster={setSelectedClusterId}
      onToggleCollapsed={() => setCollapsed((current) => !current)}
    />
  );
}

function CollapsibleCollectiveLandscapeFixture() {
  const [collapsed, setCollapsed] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  return (
    <CollectivePlaystyleLandscape
      nodes={[
        collectiveNode('region-a', 'community-region', 'Save', 90, 120),
        collectiveNode('region-b', 'community-region', 'Initiator', 300, 120),
      ]}
      edges={[edge('region-a', 'region-b')]}
      collapsed={collapsed}
      selectedNodeId={selectedNodeId}
      onSelectNode={setSelectedNodeId}
      onToggleCollapsed={() => setCollapsed((current) => !current)}
    />
  );
}
