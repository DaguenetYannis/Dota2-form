import type { PersonalPlaystyleCluster } from '@/domain/entities/personal-playstyle-cluster';
import type { PersonalPlaystyleClusterRepository } from '@/domain/repositories/personal-playstyle-cluster-repository';

export class ListSavedPersonalPlaystyleClusters {
  constructor(private readonly clusters: PersonalPlaystyleClusterRepository) {}

  execute(playerId: string): Promise<PersonalPlaystyleCluster[]> {
    return this.clusters.listByPlayerId(playerId);
  }
}

export class SavePersonalPlaystyleClusterName {
  constructor(private readonly clusters: PersonalPlaystyleClusterRepository) {}

  async execute(
    cluster: PersonalPlaystyleCluster,
    name: string,
  ): Promise<PersonalPlaystyleCluster> {
    return this.clusters.save({
      ...cluster,
      heroIds: [...cluster.heroIds],
      centroid: { ...cluster.centroid },
      name: name.trim() || null,
    });
  }
}
