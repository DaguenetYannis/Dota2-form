import {
  heroMetricSchemaVersion,
  type DotaPosition,
  type HeroMetricMap,
  type PlayerHeroEvaluationV2,
} from '@/domain/entities/player-hero-evaluation';

const now = '2026-01-01T00:00:00.000Z';

export const communityHeroEvaluationFixture: PlayerHeroEvaluationV2[] = [
  evaluation('community-a', 'axe', 3, metrics({
    mobility: 3,
    hero_damage: 3,
    farm_dependency: 2,
    building_damage: 1,
    enabler: 2,
    save: 0,
    control: 5,
    teamfight: 5,
    initiation: 5,
  })),
  evaluation('community-b', 'axe', 3, metrics({
    mobility: 4,
    hero_damage: 4,
    farm_dependency: 2,
    building_damage: 1,
    enabler: 2,
    save: 0,
    control: 5,
    teamfight: 4,
    initiation: 5,
  })),
  evaluation('community-c', 'axe', 3, metrics({
    mobility: 3,
    hero_damage: 3,
    farm_dependency: 3,
    building_damage: 2,
    enabler: 3,
    save: 1,
    control: 4,
    teamfight: 5,
    initiation: 5,
  })),
  evaluation('community-d', 'axe', 4, metrics({
    mobility: 3,
    hero_damage: 2,
    farm_dependency: 1,
    building_damage: 0,
    enabler: 4,
    save: 1,
    control: 5,
    teamfight: 4,
    initiation: 4,
  })),
  evaluation('community-e', 'axe', 4, metrics({
    mobility: 2,
    hero_damage: 2,
    farm_dependency: 1,
    building_damage: 0,
    enabler: 4,
    save: 1,
    control: 5,
    teamfight: 5,
    initiation: 4,
  })),
  evaluation('community-f', 'axe', 5, metrics({
    mobility: 2,
    hero_damage: 1,
    farm_dependency: 0,
    building_damage: 0,
    enabler: 3,
    save: 1,
    control: 4,
    teamfight: 4,
    initiation: 3,
  })),
  evaluation('community-g', 'bane', 5, metrics({
    mobility: 1,
    hero_damage: 1,
    farm_dependency: 0,
    building_damage: 0,
    enabler: 5,
    save: 4,
    control: 5,
    teamfight: 3,
    initiation: 1,
  })),
];

function evaluation(
  playerId: string,
  heroId: string,
  position: DotaPosition,
  metrics: HeroMetricMap,
): PlayerHeroEvaluationV2 {
  return {
    playerId,
    heroId,
    position,
    metricSchemaVersion: heroMetricSchemaVersion,
    metrics,
    createdAt: now,
    updatedAt: now,
  };
}

function metrics(overrides: HeroMetricMap): HeroMetricMap {
  return overrides;
}
