import type { CommunityRegionName } from '@/domain/entities/community-region-name';
import type { CommunityRegionNameRepository } from '@/domain/repositories/community-region-name-repository';

export interface SaveCommunityRegionNameInput {
  playerId: string;
  regionId: string;
  name: string;
}

export class ListCommunityRegionNames {
  constructor(private readonly repository: CommunityRegionNameRepository) {}

  async execute(): Promise<CommunityRegionName[]> {
    return this.repository.list();
  }
}

export class SaveCommunityRegionName {
  constructor(
    private readonly repository: CommunityRegionNameRepository,
    private readonly clock: () => string,
  ) {}

  async execute(input: SaveCommunityRegionNameInput): Promise<CommunityRegionName> {
    const name = input.name.trim();
    if (!name) {
      throw new Error('Community region name cannot be empty.');
    }
    const now = this.clock();
    return this.repository.save({
      id: communityRegionNameId(input.playerId, input.regionId),
      playerId: input.playerId,
      regionId: input.regionId,
      name,
      createdAt: now,
      updatedAt: now,
    });
  }
}

export function communityRegionNameId(playerId: string, regionId: string): string {
  return `community-region-name-${playerId}-${regionId}`;
}
