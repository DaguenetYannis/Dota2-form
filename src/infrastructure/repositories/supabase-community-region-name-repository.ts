import type { SupabaseClient } from '@supabase/supabase-js';
import type { CommunityRegionName } from '@/domain/entities/community-region-name';
import type { CommunityRegionNameRepository } from '@/domain/repositories/community-region-name-repository';
import type { Database } from '@/infrastructure/supabase/database.types';
import { SupabaseRepositoryError } from './supabase-repository-error';

export class SupabaseCommunityRegionNameRepository
  implements CommunityRegionNameRepository
{
  constructor(private readonly client: SupabaseClient<Database>) {}

  async list(): Promise<CommunityRegionName[]> {
    const { data, error } = await this.client
      .from('community_region_names')
      .select()
      .order('region_id', { ascending: true })
      .order('name', { ascending: true });
    if (error) {
      throw new SupabaseRepositoryError(
        'CommunityRegionNameRepository',
        'list',
        error,
      );
    }
    return data.map(toCommunityRegionName);
  }

  async listByPlayerId(playerId: string): Promise<CommunityRegionName[]> {
    const { data, error } = await this.client
      .from('community_region_names')
      .select()
      .eq('player_id', playerId)
      .order('region_id', { ascending: true });
    if (error) {
      throw new SupabaseRepositoryError(
        'CommunityRegionNameRepository',
        'listByPlayerId',
        error,
      );
    }
    return data.map(toCommunityRegionName);
  }

  async save(name: CommunityRegionName): Promise<CommunityRegionName> {
    const { data, error } = await this.client
      .from('community_region_names')
      .upsert(toCommunityRegionNameRow(name), {
        onConflict: 'player_id,region_id',
      })
      .select()
      .single();
    if (error) {
      throw new SupabaseRepositoryError(
        'CommunityRegionNameRepository',
        'save',
        error,
      );
    }
    return toCommunityRegionName(data);
  }
}

type CommunityRegionNameRow =
  Database['public']['Tables']['community_region_names']['Row'];

export function toCommunityRegionName(
  row: CommunityRegionNameRow,
): CommunityRegionName {
  return {
    id: row.id,
    playerId: row.player_id,
    regionId: row.region_id,
    name: row.name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toCommunityRegionNameRow(
  name: CommunityRegionName,
): Database['public']['Tables']['community_region_names']['Insert'] {
  const now = new Date().toISOString();
  return {
    id: name.id,
    player_id: name.playerId,
    region_id: name.regionId,
    name: name.name.trim(),
    created_at: name.createdAt ?? now,
    updated_at: name.updatedAt ?? now,
  };
}
