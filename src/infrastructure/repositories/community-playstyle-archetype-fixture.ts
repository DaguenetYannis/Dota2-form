import type { CommunityPlaystyleArchetype } from '@/domain/entities/community-playstyle-archetype';

export const communityPlaystyleArchetypeFixture: CommunityPlaystyleArchetype[] =
  [
    {
      id: 'initiator-a',
      label: 'Initiator',
      centroid: {
        mobility: 4,
        hero_damage: 3,
        farm_dependency: 2,
        building_damage: 1,
        enabler: 2,
        save: 0,
        control: 5,
        teamfight: 5,
        initiation: 5,
      },
    },
    {
      id: 'enabler-a',
      label: 'Enabler',
      centroid: {
        mobility: 2,
        hero_damage: 2,
        farm_dependency: 1,
        building_damage: 1,
        enabler: 5,
        save: 3,
        control: 4,
        teamfight: 4,
        initiation: 2,
      },
    },
    {
      id: 'enabler-b',
      label: 'Enabler',
      centroid: {
        mobility: 3,
        hero_damage: 1,
        farm_dependency: 1,
        building_damage: 0,
        enabler: 5,
        save: 5,
        control: 2,
        teamfight: 3,
        initiation: 1,
      },
    },
    {
      id: 'siege-core-a',
      label: 'Siege Core',
      centroid: {
        mobility: 2,
        hero_damage: 4,
        farm_dependency: 5,
        building_damage: 5,
        enabler: 1,
        save: 0,
        control: 1,
        teamfight: 2,
        initiation: 1,
      },
    },
  ];
