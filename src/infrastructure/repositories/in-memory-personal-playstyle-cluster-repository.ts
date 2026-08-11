import type { PersonalPlaystyleCluster } from '@/domain/entities/personal-playstyle-cluster';
import type { PersonalPlaystyleClusterRepository } from '@/domain/repositories/personal-playstyle-cluster-repository';

export class InMemoryPersonalPlaystyleClusterRepository
  implements PersonalPlaystyleClusterRepository
{
  private readonly clusters = new Map<string, PersonalPlaystyleCluster>();

  async listByPlayerId(playerId: string): Promise<PersonalPlaystyleCluster[]> {
    return Array.from(this.clusters.values()).filter(
      (cluster) => cluster.playerId === playerId,
    );
  }

  async save(
    cluster: PersonalPlaystyleCluster,
  ): Promise<PersonalPlaystyleCluster> {
    this.clusters.set(cluster.id, {
      ...cluster,
      heroIds: [...cluster.heroIds],
      centroid: { ...cluster.centroid },
    });
    return cluster;
  }

  async list(): Promise<PersonalPlaystyleCluster[]> {
    return Array.from(this.clusters.values());
  }
}
