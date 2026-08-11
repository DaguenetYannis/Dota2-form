import type { DotaPosition } from './player-hero-evaluation';

export type PlaystyleCorrectionAction =
  | 'move'
  | 'add-membership'
  | 'remove-membership'
  | 'create-cluster'
  | 'delete-cluster';

export interface PlaystyleCorrection {
  id: string;
  playerId: string;
  heroId?: string;
  action: PlaystyleCorrectionAction;
  fromClusterId?: string;
  toClusterId?: string;
  position?: DotaPosition;
  createdAt: string;
}
