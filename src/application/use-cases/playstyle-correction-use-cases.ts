import type { Clock } from '@/application/services/clock';
import type { IdGenerator } from '@/application/services/id-generator';
import type {
  PlaystyleCorrection,
  PlaystyleCorrectionAction,
} from '@/domain/entities/playstyle-correction';
import type { DotaPosition } from '@/domain/entities/player-hero-evaluation';
import type { PlaystyleCorrectionRepository } from '@/domain/repositories/playstyle-correction-repository';

export interface RecordPlaystyleCorrectionInput {
  playerId: string;
  heroId?: string;
  action: PlaystyleCorrectionAction;
  fromClusterId?: string;
  toClusterId?: string;
  position?: DotaPosition;
}

export class RecordPlaystyleCorrection {
  constructor(
    private readonly corrections: PlaystyleCorrectionRepository,
    private readonly createId: IdGenerator,
    private readonly clock: Clock,
  ) {}

  execute(input: RecordPlaystyleCorrectionInput): Promise<PlaystyleCorrection> {
    return this.corrections.save({
      id: this.createId(),
      playerId: input.playerId,
      heroId: input.heroId,
      action: input.action,
      fromClusterId: input.fromClusterId,
      toClusterId: input.toClusterId,
      position: input.position,
      createdAt: this.clock(),
    });
  }
}

export class ListPlaystyleCorrections {
  constructor(private readonly corrections: PlaystyleCorrectionRepository) {}

  execute(playerId: string): Promise<PlaystyleCorrection[]> {
    return this.corrections.listByPlayerId(playerId);
  }
}
