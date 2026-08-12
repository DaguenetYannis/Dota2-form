import type { CommunityRegionName } from '@/domain/entities/community-region-name';
import type { CommunityRegionNameRepository } from '@/domain/repositories/community-region-name-repository';

export class InMemoryCommunityRegionNameRepository
  implements CommunityRegionNameRepository
{
  private readonly names = new Map<string, CommunityRegionName>();

  async list(): Promise<CommunityRegionName[]> {
    return [...this.names.values()].sort((left, right) =>
      left.id.localeCompare(right.id),
    );
  }

  async listByPlayerId(playerId: string): Promise<CommunityRegionName[]> {
    return [...this.names.values()]
      .filter((name) => name.playerId === playerId)
      .sort((left, right) => left.id.localeCompare(right.id));
  }

  async save(name: CommunityRegionName): Promise<CommunityRegionName> {
    const current = this.names.get(name.id);
    const saved = {
      ...name,
      createdAt: current?.createdAt ?? name.createdAt,
      updatedAt: name.updatedAt,
    };
    this.names.set(name.id, saved);
    return saved;
  }
}
