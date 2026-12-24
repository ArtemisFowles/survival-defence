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

/** With several players. */
export const TOGETHER = {
  /** How many times the monsters of a wave come, for one to four players. They pay the same each, shared equally. */
  crowd: [1, 1.8, 2.5, 3.2],
  /** And how many times the health each has, as heroes side by side are worth more than the same heroes apart. */
  health: [1, 1.3, 1.8, 2.3],
  /** A wave goes on appearing for this many times as long as it takes the next to start, from the other side. */
  overlap: 1.5,
};
export const MOST_PLAYERS = TOGETHER.crowd.length;

/** Extra health, on top of a wave's strength: none before `from`, rising evenly to `most` at `to`, and kept after that. */
export const EXTRA_HEALTH = { from: 5, to: 15, most: 0.6 };

/** What to multiply the health of a wave's monsters by, besides its strength. Waves count from 1. */
export function extraHealth(wave: number): number {
  const { from, to, most } = EXTRA_HEALTH;
  return 1 + most * Math.min(1, Math.max(0, (wave - from + 1) / (to - from + 1)));
}

/**
 * Strength climbs by 0.14 a wave up to wave 8, then by 0.38. A hero with no items should
 * be beaten somewhere around waves 15 to 20, however well it is played.
 */
export const WAVES: Wave[] = [
  // The first ten bring in every kind of monster.
  { monsters: { standard: 16 }, secondsBetween: 1.6, strength: 1.0 },
  { monsters: { standard: 16, hound: 8 }, secondsBetween: 1.28, strength: 1.14 },
  { monsters: { standard: 16, fast: 12 }, secondsBetween: 1.08, strength: 1.28 },
  { monsters: { standard: 8, hound: 24 }, secondsBetween: 0.92, strength: 1.42 },
  { monsters: { standard: 22, tough: 6 }, secondsBetween: 1.08, strength: 1.56 },
  { monsters: { standard: 18, fast: 12, spitter: 8 }, secondsBetween: 0.84, strength: 1.7 },
  { monsters: { fast: 32, hound: 20 }, secondsBetween: 0.7, strength: 1.84 },
  { monsters: { standard: 18, tusker: 10, tough: 4 }, secondsBetween: 0.96, strength: 1.98 },
  { monsters: { standard: 20, hound: 16, spitter: 10, tough: 6 }, secondsBetween: 0.64, strength: 2.36 },
  { monsters: { standard: 20, fast: 16, spitter: 6, golem: 2 }, secondsBetween: 0.76, strength: 2.74 },

  // More at once.
  { monsters: { standard: 24, hound: 14, tough: 2 }, secondsBetween: 0.84, strength: 3.12 },
  { monsters: { standard: 18, spitter: 14, tusker: 4 }, secondsBetween: 0.8, strength: 3.5 },
  { monsters: { standard: 18, fast: 14 }, secondsBetween: 0.92, strength: 3.88 },
  { monsters: { standard: 10, hound: 28 }, secondsBetween: 0.8, strength: 4.26 },
  { monsters: { standard: 26, tough: 6 }, secondsBetween: 0.92, strength: 4.64 },
  { monsters: { standard: 20, fast: 14, spitter: 10 }, secondsBetween: 0.72, strength: 5.02 },
  { monsters: { fast: 36, hound: 24 }, secondsBetween: 0.6, strength: 5.4 },
  { monsters: { standard: 20, tusker: 12, tough: 4 }, secondsBetween: 0.84, strength: 5.78 },
  { monsters: { standard: 24, hound: 18, spitter: 12, tough: 6 }, secondsBetween: 0.56, strength: 6.16 },
  { monsters: { standard: 24, fast: 18, spitter: 6, golem: 4 }, secondsBetween: 0.64, strength: 6.54 },

  // Heavier.
  { monsters: { standard: 26, hound: 16, tough: 2 }, secondsBetween: 0.72, strength: 6.92 },
  { monsters: { standard: 20, spitter: 16, tusker: 6 }, secondsBetween: 0.68, strength: 7.3 },
  { monsters: { standard: 20, fast: 16, tusker: 8 }, secondsBetween: 0.8, strength: 7.68 },
  { monsters: { standard: 10, hound: 32, tusker: 8 }, secondsBetween: 0.68, strength: 8.06 },
  { monsters: { standard: 28, tough: 8, golem: 2 }, secondsBetween: 0.8, strength: 8.44 },
  { monsters: { standard: 24, fast: 16, spitter: 10 }, secondsBetween: 0.64, strength: 8.82 },
  { monsters: { fast: 42, hound: 26 }, secondsBetween: 0.55, strength: 9.2 },
  { monsters: { standard: 24, tusker: 12, tough: 6 }, secondsBetween: 0.72, strength: 9.58 },
  { monsters: { standard: 26, hound: 20, spitter: 12, tough: 8 }, secondsBetween: 0.48, strength: 9.96 },
  { monsters: { standard: 26, fast: 20, spitter: 8, golem: 6 }, secondsBetween: 0.56, strength: 10.34 },

  // Mixed armies.
  { monsters: { standard: 28, hound: 18, tough: 2, spitter: 8 }, secondsBetween: 0.64, strength: 10.72 },
  { monsters: { standard: 24, spitter: 18, tusker: 6 }, secondsBetween: 0.64, strength: 11.1 },
  { monsters: { standard: 24, fast: 18, tusker: 12 }, secondsBetween: 0.72, strength: 11.48 },
  { monsters: { standard: 12, hound: 34, tusker: 12 }, secondsBetween: 0.64, strength: 11.86 },
  { monsters: { standard: 32, tough: 8, golem: 4 }, secondsBetween: 0.72, strength: 12.24 },
  { monsters: { standard: 26, fast: 18, spitter: 12 }, secondsBetween: 0.56, strength: 12.62 },
  { monsters: { fast: 46, hound: 28 }, secondsBetween: 0.5, strength: 13.0 },
  { monsters: { standard: 26, tusker: 14, tough: 6, golem: 2 }, secondsBetween: 0.64, strength: 13.38 },
  { monsters: { standard: 28, hound: 24, spitter: 14, tough: 8 }, secondsBetween: 0.44, strength: 13.76 },
  { monsters: { standard: 28, fast: 24, spitter: 8, golem: 8 }, secondsBetween: 0.52, strength: 14.14 },

  // Everything.
  { monsters: { standard: 32, hound: 20, tough: 4, spitter: 8 }, secondsBetween: 0.6, strength: 14.52 },
  { monsters: { standard: 26, spitter: 20, tusker: 6 }, secondsBetween: 0.56, strength: 14.9 },
  { monsters: { standard: 26, fast: 20, tusker: 16 }, secondsBetween: 0.64, strength: 15.28 },
  { monsters: { standard: 12, hound: 38, tusker: 16 }, secondsBetween: 0.56, strength: 15.66 },
  { monsters: { standard: 36, tough: 10, golem: 6 }, secondsBetween: 0.64, strength: 16.04 },
  { monsters: { standard: 28, fast: 20, spitter: 12 }, secondsBetween: 0.52, strength: 16.42 },
  { monsters: { fast: 52, hound: 32 }, secondsBetween: 0.5, strength: 16.8 },
  { monsters: { standard: 28, tusker: 16, tough: 6, golem: 2 }, secondsBetween: 0.6, strength: 17.18 },
  { monsters: { standard: 32, hound: 26, spitter: 16, tough: 10 }, secondsBetween: 0.4, strength: 17.56 },
  { monsters: { standard: 32, fast: 26, spitter: 10, golem: 10 }, secondsBetween: 0.48, strength: 17.94 },
];
