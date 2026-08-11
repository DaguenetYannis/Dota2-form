import type { PersonalPlaystyleCluster } from '@/domain/entities/personal-playstyle-cluster';

export interface PersonalPlaystyleClusterRepository {
  listByPlayerId(playerId: string): Promise<PersonalPlaystyleCluster[]>;
  save(cluster: PersonalPlaystyleCluster): Promise<PersonalPlaystyleCluster>;
  list(): Promise<PersonalPlaystyleCluster[]>;
}
