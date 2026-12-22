import type { MonsterTypeId } from './units';

export interface Wave {
  monsters: Partial<Record<MonsterTypeId, number>>;
  /** Time between one monster and the next. */
  secondsBetween: number;
  /** Multiplies the health and damage of every monster in the wave. */
  strength: number;
}

export const WAVE_TIMING = {
  firstWaveAfterSeconds: 10,
  /** Quiet time between the last monster of a wave appearing and the next wave. */
  breakSeconds: 20,
};

export const WAVES: Wave[] = [
  { monsters: { standard: 8 }, secondsBetween: 4, strength: 1 },
  { monsters: { standard: 11 }, secondsBetween: 3.2, strength: 1.05 },
  { monsters: { standard: 8, fast: 6 }, secondsBetween: 2.7, strength: 1.15 },
  { monsters: { standard: 8, fast: 10 }, secondsBetween: 2.2, strength: 1.3 },
  { monsters: { standard: 12, tough: 3 }, secondsBetween: 2.6, strength: 1.45 },
  { monsters: { standard: 10, fast: 8, tough: 3 }, secondsBetween: 1.9, strength: 1.6 },
  { monsters: { standard: 6, fast: 30 }, secondsBetween: 1.1, strength: 1.8 },
  { monsters: { standard: 14, tough: 7 }, secondsBetween: 1.9, strength: 1.75 },
  { monsters: { standard: 14, fast: 12, tough: 5 }, secondsBetween: 1.4, strength: 1.95 },
  { monsters: { standard: 14, fast: 12, tough: 9 }, secondsBetween: 1.3, strength: 2.2 },
];
