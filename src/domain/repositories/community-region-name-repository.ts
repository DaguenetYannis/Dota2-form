import type { CommunityRegionName } from '@/domain/entities/community-region-name';

export interface CommunityRegionNameRepository {
  list(): Promise<CommunityRegionName[]>;
  listByPlayerId(playerId: string): Promise<CommunityRegionName[]>;
  save(name: CommunityRegionName): Promise<CommunityRegionName>;
}
