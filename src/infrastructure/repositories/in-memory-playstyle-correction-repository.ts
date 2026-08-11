import type { PlaystyleCorrection } from '@/domain/entities/playstyle-correction';
import type { PlaystyleCorrectionRepository } from '@/domain/repositories/playstyle-correction-repository';

export class InMemoryPlaystyleCorrectionRepository
  implements PlaystyleCorrectionRepository
{
  private readonly corrections = new Map<string, PlaystyleCorrection>();

  async save(correction: PlaystyleCorrection): Promise<PlaystyleCorrection> {
    const saved = { ...correction };
    this.corrections.set(saved.id, saved);
    return { ...saved };
  }

  async listByPlayerId(playerId: string): Promise<PlaystyleCorrection[]> {
    return [...this.corrections.values()]
      .filter((correction) => correction.playerId === playerId)
      .map((correction) => ({ ...correction }))
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  }

  async list(): Promise<PlaystyleCorrection[]> {
    return [...this.corrections.values()]
      .map((correction) => ({ ...correction }))
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  }
}
