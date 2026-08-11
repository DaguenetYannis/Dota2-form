import { describe, expect, it } from 'vitest';
import type {
  CommunityPlaystyleRegion,
  PlaystyleLabel,
  PlaystyleLabelObservation,
} from '@/domain/entities/community-playstyle-region';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import {
  createSavedPlaystyleLabelObservations,
  suggestNamesFromCollectiveRegions,
  suggestPlaystyleNames,
} from './collective-playstyle-suggestions';

describe('collective playstyle name suggestions', () => {
  const labels: PlaystyleLabel[] = [
    { id: 'label-save', label: 'Save' },
    { id: 'label-healer', label: 'Healer' },
    { id: 'label-one-off', label: 'Flash Save' },
    { id: 'label-enabler', label: 'Enabler' },
  ];

  it('ranks nearby strongly supported labels highly', () => {
    const suggestions = suggestNamesFromCollectiveRegions({
      centroid: metrics({ save: 5, enabler: 4 }),
      regions: [
        region('region-save', ['a1', 'a2', 'a3'], metrics({ save: 5, enabler: 4 })),
        region('region-far', ['b1', 'b2'], metrics({ initiation: 5 })),
      ],
      labels,
      labelObservations: [
        observation('a1', 'label-save'),
        observation('a2', 'label-save'),
        observation('a3', 'label-save'),
        observation('b1', 'label-enabler'),
        observation('b2', 'label-enabler'),
      ],
    });

    expect(suggestions[0]).toMatchObject({
      label: 'Save',
      source: 'collective',
    });
  });

  it('does not let a close one-off label automatically dominate supported nearby evidence', () => {
    const suggestions = suggestNamesFromCollectiveRegions({
      centroid: metrics({ save: 5, enabler: 4 }),
      regions: [
        region('region-supported', ['a1', 'a2', 'a3'], metrics({ save: 4.7, enabler: 4 })),
        region('region-one-off', ['b1'], metrics({ save: 5, enabler: 4.1 })),
      ],
      labels,
      labelObservations: [
        observation('a1', 'label-save'),
        observation('a2', 'label-save'),
        observation('a3', 'label-save'),
        observation('b1', 'label-one-off'),
      ],
    });

    expect(suggestions.map((suggestion) => suggestion.label).slice(0, 2)).toEqual([
      'Save',
      'Flash Save',
    ]);
  });

  it('weights distant regions less than nearby regions', () => {
    const suggestions = suggestNamesFromCollectiveRegions({
      centroid: metrics({ save: 5 }),
      regions: [
        region('region-near', ['a1', 'a2', 'a3'], metrics({ save: 4.8 })),
        region('region-far', ['b1', 'b2', 'b3'], metrics({ initiation: 5 })),
      ],
      labels,
      labelObservations: [
        observation('a1', 'label-save'),
        observation('a2', 'label-save'),
        observation('a3', 'label-save'),
        observation('b1', 'label-enabler'),
        observation('b2', 'label-enabler'),
        observation('b3', 'label-enabler'),
      ],
    });

    expect(suggestions[0].label).toBe('Save');
    expect(suggestions[0].scorePercent).toBeGreaterThan(
      suggestions.find((suggestion) => suggestion.label === 'Enabler')!
        .scorePercent,
    );
  });

  it('combines the same label from several nearby distinct regions', () => {
    const suggestions = suggestNamesFromCollectiveRegions({
      centroid: metrics({ enabler: 5, save: 2 }),
      regions: [
        region('region-enabler-a', ['a1', 'a2'], metrics({ enabler: 5, save: 2 })),
        region('region-enabler-b', ['b1', 'b2'], metrics({ enabler: 5, hero_damage: 2 })),
      ],
      labels,
      labelObservations: [
        observation('a1', 'label-enabler'),
        observation('a2', 'label-enabler'),
        observation('b1', 'label-enabler'),
        observation('b2', 'label-enabler'),
      ],
    });

    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].label).toBe('Enabler');
    expect(suggestions[0].regionContributions.map((item) => item.regionId).sort())
      .toEqual(['region-enabler-a', 'region-enabler-b']);
  });

  it('keeps same-label regions statistically distinct in the evidence', () => {
    const suggestions = suggestNamesFromCollectiveRegions({
      centroid: metrics({ enabler: 5 }),
      regions: [
        region('region-enabler-save', ['a1'], metrics({ enabler: 5, save: 5 })),
        region(
          'region-enabler-mobile',
          ['b1'],
          metrics({ enabler: 5, mobility: 5 }),
        ),
      ],
      labels,
      labelObservations: [
        observation('a1', 'label-enabler'),
        observation('b1', 'label-enabler'),
      ],
    });

    expect(suggestions[0].label).toBe('Enabler');
    expect(suggestions[0].regionContributions).toHaveLength(2);
  });

  it('creates label observations only from saved named playstyles', () => {
    const saved = personalCluster('saved-a', metrics({ save: 5 }), 'My Save');
    const unsaved = personalCluster('unsaved-a', metrics({ save: 4 }), null);

    const { labels: savedLabels, observations } =
      createSavedPlaystyleLabelObservations([saved, unsaved]);

    expect(savedLabels).toEqual([
      { id: 'saved-label-my-save', label: 'My Save' },
    ]);
    expect(observations).toEqual([
      {
        id: 'saved-label-observation-saved-a',
        personalClusterId: 'saved-a',
        labelId: 'saved-label-my-save',
        weight: 1,
      },
    ]);
  });

  it('falls back to fixture archetype suggestions when collective data is insufficient', () => {
    const suggestions = suggestPlaystyleNames({
      cluster: personalCluster('target', metrics({ initiation: 5, control: 5 }), null),
      regions: [],
      labels,
      labelObservations: [],
      fixtureArchetypes: [
        {
          id: 'fixture-init',
          label: 'Initiator',
          centroid: metrics({ initiation: 5, control: 5 }),
        },
      ],
    });

    expect(suggestions).toEqual([
      {
        label: 'Initiator',
        scorePercent: 100,
        source: 'fixture-archetype',
        regionContributions: [],
      },
    ]);
  });

  it('changing labels does not change personal or region centroids', () => {
    const targetRegion = region('region-save', ['a1'], metrics({ save: 5 }));
    const targetCluster = personalCluster('a1', metrics({ save: 5 }), 'Save');
    const originalRegionCentroid = { ...targetRegion.centroid };
    const originalClusterCentroid = { ...targetCluster.centroid };

    createSavedPlaystyleLabelObservations([
      { ...targetCluster, name: 'Guardian' },
    ]);

    expect(targetRegion.centroid).toEqual(originalRegionCentroid);
    expect(targetCluster.centroid).toEqual(originalClusterCentroid);
    expect(targetCluster.heroIds).toEqual(['a1']);
  });
});

function region(
  id: string,
  personalClusterIds: string[],
  centroid: CompleteHeroMetricMap,
): CommunityPlaystyleRegion {
  return {
    id,
    centroid,
    personalClusterIds,
    observationCount: personalClusterIds.length,
  };
}

function observation(
  personalClusterId: string,
  labelId: string,
): PlaystyleLabelObservation {
  return {
    id: `obs-${personalClusterId}-${labelId}`,
    personalClusterId,
    labelId,
    weight: 1,
  };
}

function personalCluster(
  id: string,
  centroid: CompleteHeroMetricMap,
  name: string | null,
): PersonalPlaystyleCluster {
  return {
    id,
    playerId: 'player',
    heroIds: [id],
    centroid,
    name,
  };
}

function metrics(
  overrides: Partial<CompleteHeroMetricMap>,
): CompleteHeroMetricMap {
  return {
    mobility: 0,
    hero_damage: 0,
    farm_dependency: 0,
    building_damage: 0,
    enabler: 0,
    save: 0,
    control: 0,
    teamfight: 0,
    initiation: 0,
    ...overrides,
  };
}
