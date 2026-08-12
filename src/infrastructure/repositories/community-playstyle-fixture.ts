import type {
  PlaystyleLabel,
  PlaystyleLabelObservation,
} from '@/domain/entities/community-playstyle-region';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';

export type SyntheticFixtureObservationKind = 'clear' | 'border' | 'outlier';

export interface SyntheticFixtureRegion {
  id: string;
  label: string;
  center: CompleteHeroMetricMap;
}

export interface SyntheticFixtureObservationMetadata {
  id: string;
  kind: SyntheticFixtureObservationKind;
  scaffoldRegionIds: string[];
}

export const syntheticFixtureRegions: SyntheticFixtureRegion[] = [
  region('save-sustain', 'Save / defensive support', {
    save: 4.8,
    enabler: 4.4,
    control: 2.4,
    teamfight: 3.1,
    initiation: 1.1,
    hero_damage: 1.4,
    mobility: 2.1,
    building_damage: 0.8,
    farm_dependency: 1.1,
  }),
  region('control-support', 'Control support', {
    save: 2.0,
    enabler: 3.6,
    control: 4.8,
    teamfight: 3.2,
    initiation: 2.2,
    hero_damage: 2.1,
    mobility: 2.4,
    building_damage: 0.8,
    farm_dependency: 1.2,
  }),
  region('mobile-playmaker', 'Mobile playmaker', {
    save: 1.0,
    enabler: 4.1,
    control: 4.2,
    teamfight: 3.0,
    initiation: 3.7,
    hero_damage: 3.8,
    mobility: 4.9,
    building_damage: 1.1,
    farm_dependency: 2.4,
  }),
  region('frontline-initiator', 'Frontline initiator', {
    save: 0.7,
    enabler: 2.3,
    control: 4.4,
    teamfight: 4.7,
    initiation: 4.9,
    hero_damage: 3.1,
    mobility: 2.9,
    building_damage: 1.6,
    farm_dependency: 2.2,
  }),
  region('brawler-fighter', 'Brawler / fighter', {
    save: 0.8,
    enabler: 2.0,
    control: 2.8,
    teamfight: 3.9,
    initiation: 3.2,
    hero_damage: 4.4,
    mobility: 3.2,
    building_damage: 2.1,
    farm_dependency: 3.1,
  }),
  region('hunter-pickoff', 'Hunter / pickoff', {
    save: 0.5,
    enabler: 1.6,
    control: 3.1,
    teamfight: 2.0,
    initiation: 2.7,
    hero_damage: 4.6,
    mobility: 4.8,
    building_damage: 2.2,
    farm_dependency: 3.0,
  }),
  region('teamfight-caster', 'Teamfight caster', {
    save: 1.5,
    enabler: 3.1,
    control: 4.0,
    teamfight: 4.9,
    initiation: 2.6,
    hero_damage: 3.7,
    mobility: 2.2,
    building_damage: 1.8,
    farm_dependency: 2.7,
  }),
  region('greedy-scaling-core', 'Greedy scaling core', {
    save: 0.3,
    enabler: 0.8,
    control: 1.6,
    teamfight: 3.0,
    initiation: 1.4,
    hero_damage: 4.8,
    mobility: 2.8,
    building_damage: 3.7,
    farm_dependency: 4.9,
  }),
  region('siege-objective-core', 'Siege / objective core', {
    save: 0.4,
    enabler: 1.4,
    control: 2.2,
    teamfight: 3.2,
    initiation: 1.7,
    hero_damage: 4.1,
    mobility: 2.7,
    building_damage: 4.9,
    farm_dependency: 3.9,
  }),
  region('tempo-utility-core', 'Tempo / utility core', {
    save: 1.2,
    enabler: 3.4,
    control: 3.4,
    teamfight: 4.0,
    initiation: 2.9,
    hero_damage: 3.6,
    mobility: 2.9,
    building_damage: 3.0,
    farm_dependency: 2.6,
  }),
];

export const syntheticFixtureObservationMetadata: SyntheticFixtureObservationMetadata[] =
  [];

export const collectivePlaystyleLabelsFixture: PlaystyleLabel[] = [
  { id: 'label-save', label: 'Save' },
  { id: 'label-sustain', label: 'Sustain' },
  { id: 'label-healer', label: 'Healer' },
  { id: 'label-support', label: 'Support' },
  { id: 'label-enabler', label: 'Enabler' },
  { id: 'label-controller', label: 'Controller' },
  { id: 'label-disabler', label: 'Disabler' },
  { id: 'label-playmaker', label: 'Playmaker' },
  { id: 'label-roamer', label: 'Roamer' },
  { id: 'label-initiator', label: 'Initiator' },
  { id: 'label-frontliner', label: 'Frontliner' },
  { id: 'label-teamfighter', label: 'Teamfighter' },
  { id: 'label-disruptor', label: 'Disruptor' },
  { id: 'label-brawler', label: 'Brawler' },
  { id: 'label-fighter', label: 'Fighter' },
  { id: 'label-hunter', label: 'Hunter' },
  { id: 'label-pickoff', label: 'Pickoff' },
  { id: 'label-assassin', label: 'Assassin' },
  { id: 'label-caster', label: 'Caster' },
  { id: 'label-carry', label: 'Carry' },
  { id: 'label-scaler', label: 'Scaler' },
  { id: 'label-farmer', label: 'Farmer' },
  { id: 'label-siege-core', label: 'Siege Core' },
  { id: 'label-pusher', label: 'Pusher' },
  { id: 'label-objective', label: 'Objective' },
  { id: 'label-tempo', label: 'Tempo' },
  { id: 'label-utility-core', label: 'Utility Core' },
];

const clearSpecs = [
  spec('save-guardian', 'save-sustain', ['oracle', 'dazzle', 'shadow_demon'], {
    save: 5,
    enabler: 4.6,
    control: 2.2,
    teamfight: 3.2,
    initiation: 0.8,
    hero_damage: 1.2,
    mobility: 2.0,
    building_damage: 0.6,
    farm_dependency: 1.0,
  }, labels(['save', 4], ['healer', 3], ['support', 2])),
  spec('save-tempo-sustain', 'save-sustain', ['io', 'chen', 'omniknight'], {
    save: 4.7,
    enabler: 4.9,
    control: 2.0,
    teamfight: 3.5,
    initiation: 1.0,
    hero_damage: 1.0,
    mobility: 2.6,
    building_damage: 1.2,
    farm_dependency: 1.4,
  }, labels(['enabler', 3], ['save', 3], ['support', 2])),
  spec('save-team-shell', 'save-sustain', ['abaddon', 'treant', 'undying'], {
    save: 4.5,
    enabler: 4.0,
    control: 2.8,
    teamfight: 4.0,
    initiation: 1.4,
    hero_damage: 1.8,
    mobility: 1.8,
    building_damage: 0.7,
    farm_dependency: 1.0,
  }, labels(['support', 3], ['save', 3], ['teamfighter', 1])),

  spec('control-lockdown', 'control-support', ['lion', 'bane', 'shadow_shaman'], {
    save: 1.7,
    enabler: 3.5,
    control: 5,
    teamfight: 3.0,
    initiation: 2.3,
    hero_damage: 2.0,
    mobility: 2.0,
    building_damage: 1.0,
    farm_dependency: 1.0,
  }, labels(['controller', 4], ['disabler', 3], ['support', 2])),
  spec('control-zone', 'control-support', ['disruptor', 'jakiro', 'warlock'], {
    save: 2.0,
    enabler: 3.6,
    control: 4.6,
    teamfight: 4.0,
    initiation: 2.0,
    hero_damage: 2.5,
    mobility: 1.8,
    building_damage: 1.1,
    farm_dependency: 1.3,
  }, labels(['controller', 3], ['teamfighter', 2], ['support', 2])),
  spec('control-trickster', 'control-support', ['rubick', 'dark_willow', 'hoodwink'], {
    save: 1.6,
    enabler: 4.0,
    control: 4.8,
    teamfight: 3.1,
    initiation: 2.6,
    hero_damage: 2.8,
    mobility: 3.0,
    building_damage: 0.8,
    farm_dependency: 1.5,
  }, labels(['disabler', 3], ['playmaker', 2], ['support', 1])),

  spec('mobile-roamer', 'mobile-playmaker', ['earth_spirit', 'tusk', 'spirit_breaker'], {
    save: 0.8,
    enabler: 4.3,
    control: 4.2,
    teamfight: 3.0,
    initiation: 4.0,
    hero_damage: 3.4,
    mobility: 5,
    building_damage: 0.8,
    farm_dependency: 2.0,
  }, labels(['playmaker', 4], ['roamer', 3], ['enabler', 2])),
  spec('mobile-damage', 'mobile-playmaker', ['puck', 'void_spirit', 'queenofpain'], {
    save: 0.7,
    enabler: 3.6,
    control: 3.8,
    teamfight: 3.4,
    initiation: 3.6,
    hero_damage: 4.7,
    mobility: 5,
    building_damage: 1.0,
    farm_dependency: 2.8,
  }, labels(['playmaker', 3], ['hunter', 2], ['enabler', 2])),
  spec('mobile-chaos', 'mobile-playmaker', ['clockwerk', 'tiny', 'mirana'], {
    save: 1.0,
    enabler: 4.2,
    control: 4.0,
    teamfight: 2.8,
    initiation: 4.1,
    hero_damage: 3.7,
    mobility: 4.6,
    building_damage: 1.5,
    farm_dependency: 2.2,
  }, labels(['initiator', 2], ['playmaker', 3], ['roamer', 2])),

  spec('frontline-hard-go', 'frontline-initiator', ['axe', 'centaur', 'tidehunter'], {
    save: 0.5,
    enabler: 2.0,
    control: 4.6,
    teamfight: 5,
    initiation: 5,
    hero_damage: 2.8,
    mobility: 2.6,
    building_damage: 1.2,
    farm_dependency: 2.0,
  }, labels(['initiator', 4], ['frontliner', 3], ['teamfighter', 2])),
  spec('frontline-control', 'frontline-initiator', ['magnus', 'sand_king', 'slardar'], {
    save: 0.4,
    enabler: 2.5,
    control: 4.8,
    teamfight: 4.7,
    initiation: 5,
    hero_damage: 3.1,
    mobility: 3.0,
    building_damage: 1.4,
    farm_dependency: 2.0,
  }, labels(['initiator', 4], ['disruptor', 2], ['frontliner', 2])),
  spec('frontline-tempo', 'frontline-initiator', ['mars', 'doom_bringer', 'kunkka'], {
    save: 0.8,
    enabler: 2.6,
    control: 4.2,
    teamfight: 4.6,
    initiation: 4.8,
    hero_damage: 3.5,
    mobility: 2.8,
    building_damage: 2.0,
    farm_dependency: 2.5,
  }, labels(['frontliner', 3], ['initiator', 3], ['tempo', 1])),

  spec('brawler-durable', 'brawler-fighter', ['bristleback', 'timbersaw', 'primal_beast'], {
    save: 0.7,
    enabler: 1.8,
    control: 2.6,
    teamfight: 4.0,
    initiation: 3.3,
    hero_damage: 4.5,
    mobility: 3.0,
    building_damage: 2.0,
    farm_dependency: 3.0,
  }, labels(['brawler', 4], ['fighter', 3], ['frontliner', 1])),
  spec('brawler-night', 'brawler-fighter', ['night_stalker', 'legion_commander', 'dawnbreaker'], {
    save: 0.9,
    enabler: 2.2,
    control: 3.0,
    teamfight: 3.5,
    initiation: 3.7,
    hero_damage: 4.4,
    mobility: 3.5,
    building_damage: 1.9,
    farm_dependency: 2.8,
  }, labels(['fighter', 3], ['tempo', 2], ['hunter', 1])),
  spec('brawler-duelist', 'brawler-fighter', ['ursa', 'lifestealer', 'huskar'], {
    save: 0.5,
    enabler: 1.4,
    control: 2.1,
    teamfight: 3.2,
    initiation: 2.7,
    hero_damage: 5,
    mobility: 3.0,
    building_damage: 2.2,
    farm_dependency: 3.5,
  }, labels(['brawler', 3], ['carry', 2], ['fighter', 3])),

  spec('hunter-stealth', 'hunter-pickoff', ['riki', 'bounty_hunter', 'nyx_assassin'], {
    save: 0.3,
    enabler: 1.8,
    control: 3.4,
    teamfight: 1.8,
    initiation: 2.8,
    hero_damage: 4.4,
    mobility: 5,
    building_damage: 1.6,
    farm_dependency: 2.5,
  }, labels(['hunter', 4], ['pickoff', 3], ['roamer', 2])),
  spec('hunter-scaling', 'hunter-pickoff', ['slark', 'bloodseeker', 'clinkz'], {
    save: 0.2,
    enabler: 1.3,
    control: 2.5,
    teamfight: 2.0,
    initiation: 2.6,
    hero_damage: 4.9,
    mobility: 4.8,
    building_damage: 2.6,
    farm_dependency: 3.4,
  }, labels(['hunter', 3], ['assassin', 3], ['carry', 1])),
  spec('hunter-spirit', 'hunter-pickoff', ['storm_spirit', 'ember_spirit', 'void_spirit'], {
    save: 0.4,
    enabler: 1.9,
    control: 3.0,
    teamfight: 2.4,
    initiation: 3.1,
    hero_damage: 4.8,
    mobility: 5,
    building_damage: 1.8,
    farm_dependency: 3.2,
  }, labels(['pickoff', 3], ['playmaker', 2], ['hunter', 3])),

  spec('teamfight-ult', 'teamfight-caster', ['enigma', 'warlock', 'phoenix'], {
    save: 1.8,
    enabler: 3.2,
    control: 4.2,
    teamfight: 5,
    initiation: 2.5,
    hero_damage: 3.5,
    mobility: 1.8,
    building_damage: 1.4,
    farm_dependency: 2.6,
  }, labels(['teamfighter', 4], ['caster', 3], ['controller', 2])),
  spec('teamfight-damage', 'teamfight-caster', ['leshrac', 'death_prophet', 'razor'], {
    save: 1.0,
    enabler: 2.8,
    control: 3.4,
    teamfight: 4.8,
    initiation: 2.4,
    hero_damage: 4.4,
    mobility: 2.3,
    building_damage: 2.8,
    farm_dependency: 3.1,
  }, labels(['teamfighter', 3], ['tempo', 2], ['caster', 2])),
  spec('teamfight-control', 'teamfight-caster', ['dark_seer', 'elder_titan', 'puck'], {
    save: 1.5,
    enabler: 3.4,
    control: 4.4,
    teamfight: 4.9,
    initiation: 2.9,
    hero_damage: 3.4,
    mobility: 2.6,
    building_damage: 1.6,
    farm_dependency: 2.4,
  }, labels(['teamfighter', 4], ['disruptor', 2], ['enabler', 1])),

  spec('carry-hard-greed', 'greedy-scaling-core', ['antimage', 'medusa', 'spectre'], {
    save: 0.2,
    enabler: 0.5,
    control: 1.2,
    teamfight: 3.0,
    initiation: 1.0,
    hero_damage: 5,
    mobility: 2.7,
    building_damage: 3.4,
    farm_dependency: 5,
  }, labels(['carry', 4], ['scaler', 4], ['farmer', 3])),
  spec('carry-tower-scaling', 'greedy-scaling-core', ['terrorblade', 'luna', 'drow_ranger'], {
    save: 0.2,
    enabler: 0.7,
    control: 1.5,
    teamfight: 3.2,
    initiation: 1.0,
    hero_damage: 4.8,
    mobility: 2.4,
    building_damage: 4.4,
    farm_dependency: 4.8,
  }, labels(['carry', 3], ['siege-core', 1], ['scaler', 3])),
  spec('carry-fight-scaling', 'greedy-scaling-core', ['faceless_void', 'sven', 'morphling'], {
    save: 0.3,
    enabler: 1.0,
    control: 1.8,
    teamfight: 3.8,
    initiation: 1.8,
    hero_damage: 5,
    mobility: 3.2,
    building_damage: 3.1,
    farm_dependency: 4.7,
  }, labels(['carry', 4], ['teamfighter', 1], ['scaler', 3])),

  spec('siege-deathball', 'siege-objective-core', ['death_prophet', 'dragon_knight', 'leshrac'], {
    save: 0.4,
    enabler: 1.4,
    control: 2.4,
    teamfight: 3.8,
    initiation: 1.8,
    hero_damage: 4.1,
    mobility: 2.2,
    building_damage: 5,
    farm_dependency: 3.6,
  }, labels(['siege-core', 4], ['objective', 3], ['tempo', 2])),
  spec('siege-summons', 'siege-objective-core', ['lycan', 'beastmaster', 'broodmother'], {
    save: 0.2,
    enabler: 1.6,
    control: 2.2,
    teamfight: 2.4,
    initiation: 1.4,
    hero_damage: 3.5,
    mobility: 3.0,
    building_damage: 5,
    farm_dependency: 3.8,
  }, labels(['pusher', 4], ['objective', 3], ['tempo', 2])),
  spec('siege-split', 'siege-objective-core', ['furion', 'lone_druid', 'visage'], {
    save: 0.3,
    enabler: 1.2,
    control: 1.8,
    teamfight: 2.8,
    initiation: 1.3,
    hero_damage: 3.9,
    mobility: 3.4,
    building_damage: 5,
    farm_dependency: 4.2,
  }, labels(['pusher', 3], ['siege-core', 3], ['objective', 3])),

  spec('tempo-lane-pressure', 'tempo-utility-core', ['viper', 'razor', 'necrophos'], {
    save: 1.0,
    enabler: 3.0,
    control: 3.0,
    teamfight: 3.8,
    initiation: 2.4,
    hero_damage: 4.0,
    mobility: 2.5,
    building_damage: 2.8,
    farm_dependency: 2.5,
  }, labels(['tempo', 4], ['utility-core', 2], ['teamfighter', 1])),
  spec('tempo-aura-core', 'tempo-utility-core', ['underlord', 'dark_seer', 'brewmaster'], {
    save: 1.5,
    enabler: 3.8,
    control: 3.7,
    teamfight: 4.3,
    initiation: 2.9,
    hero_damage: 3.2,
    mobility: 2.6,
    building_damage: 2.8,
    farm_dependency: 2.4,
  }, labels(['utility-core', 4], ['enabler', 2], ['teamfighter', 2])),
  spec('tempo-flex-core', 'tempo-utility-core', ['pangolier', 'dawnbreaker', 'mars'], {
    save: 1.2,
    enabler: 3.5,
    control: 3.4,
    teamfight: 4.1,
    initiation: 3.5,
    hero_damage: 3.7,
    mobility: 3.4,
    building_damage: 2.7,
    farm_dependency: 2.7,
  }, labels(['tempo', 3], ['initiator', 1], ['utility-core', 3])),
];

const borderSpecs = [
  borderSpec('border-save-teamfight', ['save-sustain', 'teamfight-caster'], ['phoenix', 'dazzle', 'warlock'], 0.48, {
    save: 3.3,
    enabler: 3.8,
    control: 3.4,
    teamfight: 4.5,
    initiation: 1.9,
    hero_damage: 2.6,
    mobility: 2.1,
    building_damage: 1.1,
    farm_dependency: 1.8,
  }, labels(['save', 2], ['teamfighter', 3], ['support', 2])),
  borderSpec('border-control-playmaker', ['control-support', 'mobile-playmaker'], ['rubick', 'earth_spirit', 'dark_willow'], 0.52, {
    save: 1.5,
    enabler: 4.0,
    control: 4.6,
    teamfight: 3.1,
    initiation: 3.0,
    hero_damage: 3.1,
    mobility: 3.7,
    building_damage: 0.9,
    farm_dependency: 1.8,
  }, labels(['controller', 2], ['playmaker', 3], ['enabler', 2])),
  borderSpec('border-playmaker-initiator', ['mobile-playmaker', 'frontline-initiator'], ['tusk', 'clockwerk', 'spirit_breaker'], 0.48, {
    save: 0.7,
    enabler: 3.3,
    control: 4.4,
    teamfight: 3.8,
    initiation: 4.5,
    hero_damage: 3.4,
    mobility: 3.9,
    building_damage: 1.1,
    farm_dependency: 2.1,
  }, labels(['playmaker', 2], ['initiator', 3], ['roamer', 2])),
  borderSpec('border-init-brawler', ['frontline-initiator', 'brawler-fighter'], ['primal_beast', 'mars', 'legion_commander'], 0.51, {
    save: 0.6,
    enabler: 2.2,
    control: 3.7,
    teamfight: 4.3,
    initiation: 4.2,
    hero_damage: 4.1,
    mobility: 3.0,
    building_damage: 1.9,
    farm_dependency: 2.6,
  }, labels(['initiator', 2], ['brawler', 3], ['frontliner', 2])),
  borderSpec('border-brawler-carry', ['brawler-fighter', 'greedy-scaling-core'], ['ursa', 'lifestealer', 'chaos_knight'], 0.47, {
    save: 0.5,
    enabler: 1.4,
    control: 2.0,
    teamfight: 3.5,
    initiation: 2.5,
    hero_damage: 4.8,
    mobility: 3.0,
    building_damage: 2.8,
    farm_dependency: 4.1,
  }, labels(['carry', 3], ['brawler', 3], ['fighter', 1])),
  borderSpec('border-hunter-siege', ['hunter-pickoff', 'siege-objective-core'], ['clinkz', 'weaver', 'furion'], 0.50, {
    save: 0.3,
    enabler: 1.3,
    control: 2.5,
    teamfight: 2.1,
    initiation: 2.2,
    hero_damage: 4.4,
    mobility: 4.3,
    building_damage: 3.8,
    farm_dependency: 3.5,
  }, labels(['hunter', 3], ['siege-core', 2], ['pusher', 2])),
  borderSpec('border-siege-tempo', ['siege-objective-core', 'tempo-utility-core'], ['death_prophet', 'beastmaster', 'underlord'], 0.46, {
    save: 0.8,
    enabler: 2.5,
    control: 2.9,
    teamfight: 3.6,
    initiation: 2.3,
    hero_damage: 3.8,
    mobility: 2.8,
    building_damage: 4.1,
    farm_dependency: 3.0,
  }, labels(['tempo', 3], ['objective', 2], ['utility-core', 2])),
];

const outlierSpecs = [
  outlierSpec('outlier-roaming-save-core', ['io', 'dawnbreaker', 'spirit_breaker'], {
    save: 4.1,
    enabler: 4.2,
    control: 2.7,
    teamfight: 3.2,
    initiation: 3.7,
    hero_damage: 2.6,
    mobility: 4.6,
    building_damage: 2.2,
    farm_dependency: 2.3,
  }, labels(['enabler', 2], ['save', 2], ['roamer', 2])),
  outlierSpec('outlier-greedy-controller', ['arc_warden', 'naga_siren', 'shadow_shaman'], {
    save: 0.6,
    enabler: 2.0,
    control: 4.6,
    teamfight: 2.7,
    initiation: 1.6,
    hero_damage: 3.8,
    mobility: 2.4,
    building_damage: 4.5,
    farm_dependency: 4.8,
  }, labels(['controller', 2], ['farmer', 2], ['pusher', 2])),
  outlierSpec('outlier-low-control-damage-save', ['necrolyte', 'huskar', 'omniknight'], {
    save: 3.5,
    enabler: 2.5,
    control: 1.1,
    teamfight: 3.6,
    initiation: 1.2,
    hero_damage: 4.2,
    mobility: 1.6,
    building_damage: 1.5,
    farm_dependency: 3.0,
  }, labels(['healer', 2], ['fighter', 2], ['sustain', 1])),
];

const allSpecs = [...clearSpecs, ...borderSpecs, ...outlierSpecs];

export const collectivePersonalPlaystyleClustersFixture: PersonalPlaystyleCluster[] =
  allSpecs.map((clusterSpec, index) => {
    const cluster = fixtureCluster(
      `fixture-player-${String(index + 1).padStart(2, '0')}`,
      clusterSpec.id,
      clusterSpec.heroIds,
      clusterSpec.centroid,
    );
    syntheticFixtureObservationMetadata.push({
      id: cluster.id,
      kind: clusterSpec.kind,
      scaffoldRegionIds: clusterSpec.scaffoldRegionIds,
    });
    return cluster;
  });

export const collectiveLabelObservationsFixture: PlaystyleLabelObservation[] =
  allSpecs.flatMap((clusterSpec) =>
    clusterSpec.labels.map(([labelSuffix, weight]) =>
      observation(clusterSpec.id, `label-${labelSuffix}`, weight),
    ),
  );

interface ClusterSpec {
  id: string;
  kind: SyntheticFixtureObservationKind;
  scaffoldRegionIds: string[];
  heroIds: string[];
  centroid: CompleteHeroMetricMap;
  labels: [string, number][];
}

function region(
  id: string,
  label: string,
  center: CompleteHeroMetricMap,
): SyntheticFixtureRegion {
  return { id, label, center };
}

function spec(
  id: string,
  scaffoldRegionId: string,
  heroIds: string[],
  centroid: CompleteHeroMetricMap,
  clusterLabels: [string, number][],
): ClusterSpec {
  return {
    id,
    kind: 'clear',
    scaffoldRegionIds: [scaffoldRegionId],
    heroIds,
    centroid,
    labels: clusterLabels,
  };
}

function borderSpec(
  id: string,
  scaffoldRegionIds: [string, string],
  heroIds: string[],
  alpha: number,
  centroid: CompleteHeroMetricMap,
  clusterLabels: [string, number][],
): ClusterSpec {
  void alpha;
  return {
    id,
    kind: 'border',
    scaffoldRegionIds,
    heroIds,
    centroid,
    labels: clusterLabels,
  };
}

function outlierSpec(
  id: string,
  heroIds: string[],
  centroid: CompleteHeroMetricMap,
  clusterLabels: [string, number][],
): ClusterSpec {
  return {
    id,
    kind: 'outlier',
    scaffoldRegionIds: [],
    heroIds,
    centroid,
    labels: clusterLabels,
  };
}

function labels(...items: [string, number][]): [string, number][] {
  return items;
}

function fixtureCluster(
  playerId: string,
  id: string,
  heroIds: string[],
  centroid: CompleteHeroMetricMap,
): PersonalPlaystyleCluster {
  return {
    id: `fixture-${id}`,
    playerId,
    heroIds,
    centroid,
    name: null,
    membershipSource: 'computed',
    provenance: 'computed',
    sourceConfigurationId: 'synthetic-collective-fixture-v2',
  };
}

function observation(
  fixtureClusterId: string,
  labelId: string,
  weight: number,
): PlaystyleLabelObservation {
  return {
    id: `obs-${fixtureClusterId}-${labelId}`,
    personalClusterId: `fixture-${fixtureClusterId}`,
    labelId,
    weight,
  };
}
