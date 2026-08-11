import type { PlaystyleCorrection } from '@/domain/entities/playstyle-correction';

export interface PlaystyleCorrectionRepository {
  save(correction: PlaystyleCorrection): Promise<PlaystyleCorrection>;
  listByPlayerId(playerId: string): Promise<PlaystyleCorrection[]>;
  list(): Promise<PlaystyleCorrection[]>;
}
