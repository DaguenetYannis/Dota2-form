import type { CommunityPlaystyleArchetype } from '@/domain/entities/community-playstyle-archetype';
import type { CompleteHeroMetricMap } from '@/domain/entities/personal-playstyle-cluster';
import { heroMetricIds } from '@/domain/entities/player-hero-evaluation';

export interface PlaystyleArchetypeMatch {
  archetype: CommunityPlaystyleArchetype;
  similarity: number;
  similarityPercent: number;
}

export class CosinePlaystyleArchetypeMatcher {
  constructor(private readonly archetypes: CommunityPlaystyleArchetype[]) {}

  match(centroid: CompleteHeroMetricMap): PlaystyleArchetypeMatch[] {
    return this.archetypes
      .map((archetype) => {
        const similarity = cosineSimilarity(centroid, archetype.centroid);
        return {
          archetype,
          similarity,
          similarityPercent: Math.round(similarity * 100),
        };
      })
      .sort((left, right) => {
        if (right.similarity !== left.similarity) {
          return right.similarity - left.similarity;
        }
        return left.archetype.id.localeCompare(right.archetype.id);
      });
  }
}

export function cosineSimilarity(
  left: CompleteHeroMetricMap,
  right: CompleteHeroMetricMap,
): number {
  const dot = heroMetricIds.reduce(
    (sum, metricId) => sum + left[metricId] * right[metricId],
    0,
  );
  const leftNorm = Math.sqrt(
    heroMetricIds.reduce((sum, metricId) => sum + left[metricId] ** 2, 0),
  );
  const rightNorm = Math.sqrt(
    heroMetricIds.reduce((sum, metricId) => sum + right[metricId] ** 2, 0),
  );

  if (leftNorm === 0 || rightNorm === 0) {
    return 0;
  }

  return Math.max(0, Math.min(1, dot / (leftNorm * rightNorm)));
}
