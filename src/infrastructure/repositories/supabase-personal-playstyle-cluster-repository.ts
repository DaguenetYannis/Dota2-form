import type { SupabaseClient } from '@supabase/supabase-js';
import {
  isCompleteCentroid,
  type PersonalPlaystyleCluster,
  type PlaystyleProvenance,
} from '@/domain/entities/personal-playstyle-cluster';
import type { PersonalPlaystyleClusterRepository } from '@/domain/repositories/personal-playstyle-cluster-repository';
import type { Database, Json } from '@/infrastructure/supabase/database.types';
import { SupabaseRepositoryError } from './supabase-repository-error';

export class SupabasePersonalPlaystyleClusterRepository
  implements PersonalPlaystyleClusterRepository
{
  constructor(private readonly client: SupabaseClient<Database>) {}

  async listByPlayerId(playerId: string): Promise<PersonalPlaystyleCluster[]> {
    const { data, error } = await this.client
      .from('personal_playstyle_clusters')
      .select()
      .eq('player_id', playerId)
      .order('id', { ascending: true });
    if (error) {
      throw new SupabaseRepositoryError(
        'PersonalPlaystyleClusterRepository',
        'listByPlayerId',
        error,
      );
    }
    return data.map(toPersonalPlaystyleCluster);
  }

  async save(
    cluster: PersonalPlaystyleCluster,
  ): Promise<PersonalPlaystyleCluster> {
    const { data, error } = await this.client
      .from('personal_playstyle_clusters')
      .upsert(toPersonalPlaystyleClusterRow(cluster), {
        onConflict: 'id',
      })
      .select()
      .single();
    if (error) {
      throw new SupabaseRepositoryError(
        'PersonalPlaystyleClusterRepository',
        'save',
        error,
      );
    }
    return toPersonalPlaystyleCluster(data);
  }

  async list(): Promise<PersonalPlaystyleCluster[]> {
    const { data, error } = await this.client
      .from('personal_playstyle_clusters')
      .select()
      .order('player_id', { ascending: true })
      .order('id', { ascending: true });
    if (error) {
      throw new SupabaseRepositoryError(
        'PersonalPlaystyleClusterRepository',
        'list',
        error,
      );
    }
    return data.map(toPersonalPlaystyleCluster);
  }
}

type PersonalPlaystyleClusterRow =
  Database['public']['Tables']['personal_playstyle_clusters']['Row'];

export function toPersonalPlaystyleCluster(
  row: PersonalPlaystyleClusterRow,
): PersonalPlaystyleCluster {
  const centroid = toCompleteCentroid(row.centroid);
  return {
    id: row.id,
    playerId: row.player_id,
    heroIds: [...row.hero_ids],
    centroid,
    name: row.name,
    membershipSource: toMembershipSource(row.membership_source),
    provenance: toProvenance(row.provenance),
    sourceComputedClusterId: row.source_computed_cluster_id ?? undefined,
    sourceConfigurationId: row.source_configuration_id ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toPersonalPlaystyleClusterRow(
  cluster: PersonalPlaystyleCluster,
): Database['public']['Tables']['personal_playstyle_clusters']['Insert'] {
  const now = new Date().toISOString();
  return {
    id: cluster.id,
    player_id: cluster.playerId,
    hero_ids: [...cluster.heroIds],
    centroid: cluster.centroid as unknown as Json,
    name: cluster.name,
    membership_source: cluster.membershipSource ?? null,
    provenance: cluster.provenance ?? null,
    source_computed_cluster_id: cluster.sourceComputedClusterId ?? null,
    source_configuration_id: cluster.sourceConfigurationId ?? null,
    created_at: cluster.createdAt ?? now,
    updated_at: cluster.updatedAt ?? now,
  };
}

function toCompleteCentroid(value: Json) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid personal playstyle centroid payload.');
  }
  if (!isCompleteCentroid(value)) {
    throw new Error('Invalid personal playstyle centroid metrics.');
  }
  return value;
}

function toMembershipSource(
  value: string | null,
): PersonalPlaystyleCluster['membershipSource'] {
  if (value === null) {
    return undefined;
  }
  if (value === 'computed' || value === 'manual') {
    return value;
  }
  throw new Error('Invalid personal playstyle membership source.');
}

function toProvenance(value: string | null): PlaystyleProvenance | undefined {
  if (value === null) {
    return undefined;
  }
  if (value === 'computed' || value === 'manual' || value === 'manual-edited') {
    return value;
  }
  throw new Error('Invalid personal playstyle provenance.');
}
