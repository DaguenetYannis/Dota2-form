import React, { useEffect, useRef, useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AppStateProvider, useAppState } from '@/lib/app-state';
import type { HeroMetricMap } from '@/domain/entities/player-hero-evaluation';
import { PlayerSpace } from '@/features/player-space/player-space';

const aggressive: HeroMetricMap = {
  mobility: 5,
  hero_damage: 5,
  farm_dependency: 1,
  building_damage: 1,
  enabler: 1,
  save: 0,
  control: 5,
  teamfight: 5,
  initiation: 5,
};

const defensive: HeroMetricMap = {
  mobility: 1,
  hero_damage: 1,
  farm_dependency: 1,
  building_damage: 0,
  enabler: 5,
  save: 5,
  control: 2,
  teamfight: 3,
  initiation: 1,
};

describe('PlaystyleProfile', () => {
  it('renders several clusters with suggestions and saves a custom name', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="Nerros" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    expect(screen.getByRole('tab', { name: /hero pool/i })).toBeInTheDocument();
    expect(
      screen.getByRole('tab', { name: /playstyle profile/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /hero pool/i }));
    expect(
      await screen.findByRole('heading', { name: /hero pool/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /radar personnel/i })).toHaveLength(
      2,
    );
    expect(
      screen.getByRole('slider', { name: /playstyle resolution/i }),
    ).toHaveValue('2');
    expect(
      screen.getByRole('heading', { name: /^playstyle landscape$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /^playstyle landscape$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: /collective playstyle landscape/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /collective playstyle landscape/i }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /select my playstyle/i }).length,
    ).toBeGreaterThan(0);
    const personalLandscapeSection = screen
      .getByRole('heading', { name: /^playstyle landscape$/i })
      .closest('section');
    const collectiveLandscapeSection = screen
      .getByRole('heading', {
        name: /^collective playstyle landscape$/i,
      })
      .closest('section');
    expect(personalLandscapeSection).not.toBeNull();
    expect(collectiveLandscapeSection).not.toBeNull();

    await user.click(
      within(personalLandscapeSection as HTMLElement).getByRole('button', {
        name: /collapse/i,
      }),
    );
    expect(
      screen.queryByRole('img', { name: /^playstyle landscape$/i }),
    ).not.toBeInTheDocument();
    await user.click(
      within(personalLandscapeSection as HTMLElement).getByRole('button', {
        name: /expand/i,
      }),
    );
    expect(
      screen.getByRole('img', { name: /^playstyle landscape$/i }),
    ).toBeInTheDocument();

    await user.click(
      within(collectiveLandscapeSection as HTMLElement).getByRole('button', {
        name: /collapse/i,
      }),
    );
    expect(
      screen.queryByRole('img', {
        name: /^collective playstyle landscape$/i,
      }),
    ).not.toBeInTheDocument();
    await user.click(
      within(collectiveLandscapeSection as HTMLElement).getByRole('button', {
        name: /expand/i,
      }),
    );
    expect(
      screen.getByRole('img', {
        name: /^collective playstyle landscape$/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /2 playstyles, gold recommended/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /3 playstyles, silver recommended/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /4 playstyles, bronze recommended/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^4 playstyles/i }));
    await waitFor(() =>
      expect(
        screen.getAllByRole('img', { name: /radar personnel/i }),
      ).toHaveLength(4),
    );
    await user.click(
      screen.getByRole('button', { name: /select playstyle 1/i }),
    );
    expect(
      screen.getByRole('article', { name: /playstyle card 1/i }),
    ).toHaveClass('ring-2');
    expect(screen.getAllByText(/\d+%/).length).toBeGreaterThan(0);

    const firstCard = screen.getByRole('article', {
      name: /playstyle card 1/i,
    });
    await user.clear(within(firstCard).getByLabelText(/name it yourself/i));
    await user.type(
      within(firstCard).getByLabelText(/name it yourself/i),
      'My Fight Button',
    );
    await user.click(within(firstCard).getByRole('button', { name: /^save$/i }));

    expect(await within(firstCard).findByText(/enregistr/i)).toBeInTheDocument();
    expect(
      within(firstCard).getByRole('heading', { name: 'My Fight Button' }),
    ).toBeInTheDocument();
    expect(
      within(personalLandscapeSection as HTMLElement).getByRole('button', {
        name: /select my fight button/i,
      }),
    ).toBeInTheDocument();
    expect(
      within(collectiveLandscapeSection as HTMLElement).getAllByRole('button', {
        name: /select my fight button/i,
      }).length,
    ).toBeGreaterThan(0);
  }, 10_000);

  it('locks the selected computed resolution as persisted personal playstyles', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="ResolutionLocker" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /lock resolution 2/i }));

    expect(await screen.findByText(/2 playstyles locked/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /resolution 2 locked/i }),
    ).toBeDisabled();
    expect(screen.getByTestId('personal-cluster-probe')).toHaveTextContent(
      'computed:2',
    );
  });

  it('supports draft hero membership edits and saves them as manual overrides', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="ManualEditor" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();

    expect(screen.getAllByRole('img', { name: /radar personnel/i })).toHaveLength(
      2,
    );
    dragHeroBetweenCards('Axe', 1, 2);
    expect(
      within(playstyleCard(1)).queryByRole('img', { name: /Axe hero image/i }),
    ).not.toBeInTheDocument();
    expect(
      within(playstyleCard(2)).getByRole('img', { name: /Axe hero image/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /cancel\/reset changes/i }));
    expect(
      within(playstyleCard(1)).getByRole('img', { name: /Axe hero image/i }),
    ).toBeInTheDocument();

    dragHeroBetweenCards('Axe', 1, 2);
    await user.click(screen.getByRole('button', { name: /^save changes$/i }));
    expect(await screen.findByText(/memberships enregistr/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^4 playstyles/i }));
    await waitFor(() =>
      expect(
        screen.getAllByRole('img', { name: /radar personnel/i }),
      ).toHaveLength(4),
    );
    expect(screen.getAllByText(/^Computed$/i).length).toBeGreaterThan(0);
    expect(screen.getByTestId('correction-probe')).toHaveTextContent(
      'move:axe:3',
    );
  });

  it('creates, cancels, and saves a fully manual playstyle at the selected resolution', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="ManualCreator" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^3 playstyles/i }));
    await waitFor(() =>
      expect(
        screen.getAllByRole('img', { name: /radar personnel/i }),
      ).toHaveLength(3),
    );
    await user.click(screen.getByRole('button', { name: /add manual playstyle/i }));
    expect(screen.getByRole('slider', { name: /playstyle resolution/i })).toHaveValue(
      '4',
    );
    expect(screen.getAllByRole('img', { name: /radar personnel/i })).toHaveLength(
      4,
    );
    expect(screen.getByText(/drop heroes here/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^save changes$/i }));
    expect(
      await screen.findByText(/impossible de sauvegarder un playstyle vide/i),
    ).toBeInTheDocument();

    await user.click(screen.getByLabelText(/allow heroes in multiple playstyles/i));
    dragHeroBetweenCards('Axe', 1, 4);
    await user.type(
      within(playstyleCard(1)).getByLabelText(/name it yourself/i),
      'Frontline One',
    );
    await user.type(
      within(playstyleCard(2)).getByLabelText(/name it yourself/i),
      'Backline Two',
    );
    await user.type(
      within(playstyleCard(3)).getByLabelText(/name it yourself/i),
      'Utility Three',
    );
    await user.type(
      within(playstyleCard(4)).getByLabelText(/name it yourself/i),
      'Blink Initiators',
    );
    await user.click(screen.getByRole('button', { name: /^save changes$/i }));

    expect(await screen.findByText(/memberships enregistr/i)).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: /playstyle resolution/i })).toHaveValue(
      '4',
    );
    expect(screen.getAllByRole('img', { name: /radar personnel/i })).toHaveLength(
      4,
    );
    expect(
      screen.getByRole('heading', { name: 'Blink Initiators' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Manual$/i)).toBeInTheDocument();
    expect(screen.getAllByText(/^Edited$/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /^3 playstyles/i }));
    await waitFor(() =>
      expect(
        screen.getAllByRole('img', { name: /radar personnel/i }),
      ).toHaveLength(3),
    );
    expect(
      screen.queryByRole('heading', { name: 'Blink Initiators' }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^4 playstyles/i }));
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Blink Initiators' }),
      ).toBeInTheDocument(),
    );
    expect(screen.getAllByText(/^Edited$/i).length).toBeGreaterThan(0);
  });

  it('allows duplicate overlapping manual playstyles with the same label', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="ManualDuplicates" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByLabelText(/allow heroes in multiple playstyles/i));
    await user.click(screen.getByRole('button', { name: /add manual playstyle/i }));
    await user.click(screen.getByRole('button', { name: /add manual playstyle/i }));

    dragHeroBetweenCards('Axe', 1, 3);
    dragHeroBetweenCards('Axe', 1, 4);
    dragHeroBetweenCards('Bane', 2, 4);
    await user.click(
      within(playstyleCard(4)).getByRole('button', {
        name: /remove axe from playstyle 4/i,
      }),
    );
    expect(
      within(playstyleCard(4)).queryByRole('img', { name: /Axe hero image/i }),
    ).not.toBeInTheDocument();
    dragHeroBetweenCards('Axe', 1, 4);
    await user.type(
      within(playstyleCard(1)).getByLabelText(/name it yourself/i),
      'Original One',
    );
    await user.type(
      within(playstyleCard(2)).getByLabelText(/name it yourself/i),
      'Original Two',
    );
    await user.type(
      within(playstyleCard(3)).getByLabelText(/name it yourself/i),
      'Same View',
    );
    await user.type(
      within(playstyleCard(4)).getByLabelText(/name it yourself/i),
      'Same View',
    );
    await user.click(screen.getByRole('button', { name: /^save changes$/i }));

    expect(await screen.findByText(/memberships enregistr/i)).toBeInTheDocument();
    const sameViewCards = screen
      .getAllByRole('heading', { name: 'Same View' })
      .map((heading) => heading.closest('article') as HTMLElement);
    expect(sameViewCards).toHaveLength(2);
    sameViewCards.forEach((card) => {
      expect(
        within(card).getByRole('img', { name: /Axe hero image/i }),
      ).toBeInTheDocument();
    });
    expect(screen.getByTestId('correction-probe')).toHaveTextContent(
      'add-membership:axe:3',
    );
    expect(screen.getByTestId('correction-probe')).toHaveTextContent(
      'remove-membership:axe:3',
    );
  });

  it('filters collective landscape layers without removing the map frame', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="CollectiveFilters" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();

    const firstCard = playstyleCard(1);
    await user.type(
      within(firstCard).getByLabelText(/name it yourself/i),
      'Saved Filter Test',
    );
    await user.click(within(firstCard).getByRole('button', { name: /^save$/i }));
    expect(await within(firstCard).findByText(/enregistr/i)).toBeInTheDocument();

    expect(screen.getByLabelText(/^placeholder examples$/i)).not.toBeChecked();
    expect(screen.getByLabelText(/^app computed$/i)).toBeChecked();
    expect(screen.getByLabelText(/^human saved$/i)).toBeChecked();
    expect(
      screen.queryByRole('slider', { name: /collective resolution/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryAllByLabelText(/placeholder observation/i)).toHaveLength(0);
    const selectNodeCountBeforePlaceholders = screen.getAllByRole('button', {
      name: /^select /i,
    }).length;
    await user.click(screen.getByLabelText(/^placeholder examples$/i));
    expect(screen.getByLabelText(/^placeholder examples$/i)).toBeChecked();
    expect(screen.getAllByLabelText(/placeholder observation/i).length).toBeGreaterThan(
      0,
    );
    expect(
      screen.getAllByRole('button', { name: /^select /i }).length,
    ).toBe(selectNodeCountBeforePlaceholders);
    fireEvent.focus(screen.getAllByRole('button', { name: /placeholder observation/i })[0]);
    expect(await screen.findByText(/placeholder observation/i)).toBeInTheDocument();
    expect(
      within(await screen.findByRole('dialog')).getByRole('img', {
        name: /radar personnel/i,
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByLabelText(/^placeholder examples$/i));
    expect(screen.getByLabelText(/^placeholder examples$/i)).not.toBeChecked();
    expect(screen.queryAllByLabelText(/placeholder observation/i)).toHaveLength(0);
    expect(screen.getByLabelText(/^app computed$/i)).toBeChecked();
    expect(screen.getByLabelText(/^human saved$/i)).toBeChecked();
    expect(
      screen.getByRole('img', { name: /collective playstyle landscape/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByLabelText(/^app computed$/i));
    expect(screen.getByLabelText(/^app computed$/i)).not.toBeChecked();
    await user.click(screen.getByLabelText(/^human saved$/i));
    expect(screen.getByLabelText(/^human saved$/i)).not.toBeChecked();
    expect(
      screen.getByRole('img', { name: /collective playstyle landscape/i }),
    ).toBeInTheDocument();
  });

  it('lets the current player name a selected collective region', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="RegionNamer" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();

    const firstCard = playstyleCard(1);
    await user.type(
      within(firstCard).getByLabelText(/name it yourself/i),
      'Seed Region Label',
    );
    await user.click(within(firstCard).getByRole('button', { name: /^save$/i }));
    expect(await within(firstCard).findByText(/enregistr/i)).toBeInTheDocument();

    const collectiveRegionButton = screen
      .getAllByRole('button', { name: /select seed region label/i })
      .find((button) =>
        button.querySelector('title')?.textContent?.includes('observations'),
      );
    expect(collectiveRegionButton).toBeDefined();

    await user.click(collectiveRegionButton as HTMLElement);
    const input = await screen.findByLabelText(/name this collective region/i);
    await user.clear(input);
    await user.type(input, 'My Collective Anchor');
    await user.click(
      screen.getByRole('button', { name: /save region name/i }),
    );

    expect(await screen.findByText(/nom de région enregistré/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /select my collective anchor/i }),
    ).toBeInTheDocument();
  });

  it('opens cascading inspections from playstyle nodes to hero radars', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="Inspector" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();

    fireEvent.focus(within(playstyleCard(1)).getByLabelText(/inspect axe/i));
    expect(
      await screen.findByText(/personal hero evaluation/i),
    ).toBeInTheDocument();

    fireEvent.focus(
      screen.getAllByRole('button', { name: /inspect connection/i })[0],
    );
    expect(
      await screen.findByText(/difference between connected playstyles/i),
    ).toBeInTheDocument();

    fireEvent.focus(
      screen.getByRole('button', { name: /select playstyle 1/i }),
    );

    const nodePanel = await screen.findByRole('dialog');
    expect(within(nodePanel).getByText(/^Heroes$/i)).toBeInTheDocument();
    expect(
      within(nodePanel).getByRole('img', { name: /radar personnel/i }),
    ).toBeInTheDocument();

    fireEvent.focus(
      within(nodePanel).getAllByRole('button', { name: /inspect /i })[0],
    );

    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2));
    expect(screen.getByText(/personal hero evaluation/i)).toBeInTheDocument();
  });

  it('opens collective concept inspections with labels and related evidence', async () => {
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <ResolvedPlayerSpace pseudo="ConceptInspector" />
      </AppStateProvider>,
    );

    await screen.findByRole('tab', { name: /questionnaire/i });
    await user.click(screen.getByRole('tab', { name: /playstyle profile/i }));
    expect(
      await screen.findByRole('heading', { name: /your playstyles/i }),
    ).toBeInTheDocument();

    const firstCard = playstyleCard(1);
    await user.type(
      within(firstCard).getByLabelText(/name it yourself/i),
      'Concept Anchor',
    );
    await user.click(within(firstCard).getByRole('button', { name: /^save$/i }));
    expect(await within(firstCard).findByText(/enregistr/i)).toBeInTheDocument();

    const conceptButton = screen
      .getAllByRole('button', {
        name: /select concept anchor/i,
      })
      .find((button) =>
        button.querySelector('title')?.textContent?.includes('observations'),
      );
    expect(conceptButton).toBeDefined();

    fireEvent.focus(conceptButton as HTMLElement);

    const panel = await screen.findByRole('dialog');
    expect(
      within(panel).getByRole('img', { name: /radar personnel/i }),
    ).toBeInTheDocument();
    expect(within(panel).getByText(/^Heroes$/i)).toBeInTheDocument();
    expect(within(panel).getByText(/^Common labels$/i)).toBeInTheDocument();
  });
});

function ResolvedPlayerSpace({ pseudo }: { pseudo: string }) {
  const { currentPlayer, resolvePlayer, addHero, saveHeroEvaluation } =
    useAppState();
  const didResolve = useRef(false);
  const didSetup = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (didResolve.current) {
      return;
    }
    didResolve.current = true;
    void resolvePlayer(pseudo);
  }, [pseudo, resolvePlayer]);

  useEffect(() => {
    if (!currentPlayer || didSetup.current) {
      return;
    }
    didSetup.current = true;
    const player = currentPlayer;
    async function setup() {
      for (const heroId of ['axe', 'earthshaker', 'bane', 'dazzle']) {
        await addHero({
          playerId: player.id,
          heroId,
          roles: [],
          poolTier: 'comfortable',
          comfort: 3,
          confidence: 3,
          recentExperience: 3,
          blindPickConfidence: 3,
          flexPick: false,
          preferredDraftPhase: 'flexible',
          preferredPlaystyles: [],
          requiredAlliedFeatures: [],
          personalNotes: '',
        });
      }
      await saveHeroEvaluation('axe', aggressive, 3);
      await saveHeroEvaluation('earthshaker', aggressive, 3);
      await saveHeroEvaluation('bane', defensive, 3);
      await saveHeroEvaluation('dazzle', defensive, 3);
      setReady(true);
    }
    void setup();
  }, [addHero, currentPlayer, saveHeroEvaluation]);

  return ready ? (
    <>
      <PlayerSpace />
      <CorrectionProbe />
      <PersonalClusterProbe />
    </>
  ) : (
    <p>Chargement</p>
  );
}

function CorrectionProbe() {
  const { playstyleCorrections } = useAppState();
  return (
    <output data-testid="correction-probe">
      {playstyleCorrections
        .map(
          (correction) =>
            `${correction.action}:${correction.heroId ?? 'none'}:${
              correction.position ?? 'none'
            }`,
        )
        .join('|')}
    </output>
  );
}

function PersonalClusterProbe() {
  const { currentPlayer, personalPlaystyleClusters } = useAppState();
  const playerClusters = personalPlaystyleClusters.filter(
    (cluster) => cluster.playerId === currentPlayer?.id,
  );
  const computedCount = playerClusters.filter(
    (cluster) => cluster.provenance === 'computed',
  ).length;
  return (
    <output data-testid="personal-cluster-probe">
      computed:{computedCount};total:{playerClusters.length}
    </output>
  );
}

function playstyleCard(index: number): HTMLElement {
  return screen.getByRole('article', {
    name: new RegExp(`playstyle card ${index}`, 'i'),
  });
}

function dragHeroBetweenCards(heroName: string, sourceIndex: number, targetIndex: number) {
  const dataTransfer = {
    effectAllowed: '',
    setData: () => undefined,
  };
  fireEvent.dragStart(
    within(playstyleCard(sourceIndex)).getByRole('img', {
      name: new RegExp(`${heroName} hero image`, 'i'),
    }),
    { dataTransfer },
  );
  fireEvent.dragOver(playstyleCard(targetIndex), { dataTransfer });
  fireEvent.drop(playstyleCard(targetIndex), { dataTransfer });
}
