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

/**
 * Strength climbs by 0.14 a wave up to wave 8, then by 0.38. A hero with no items should
 * be beaten somewhere around waves 15 to 20, however well it is played.
 */
export const WAVES: Wave[] = [
  // The first ten bring in every kind of monster.
  { monsters: { standard: 8 }, secondsBetween: 4.0, strength: 1.0 },
  { monsters: { standard: 8, hound: 4 }, secondsBetween: 3.2, strength: 1.14 },
  { monsters: { standard: 8, fast: 6 }, secondsBetween: 2.7, strength: 1.28 },
  { monsters: { standard: 4, hound: 12 }, secondsBetween: 2.3, strength: 1.42 },
  { monsters: { standard: 11, tough: 3 }, secondsBetween: 2.7, strength: 1.56 },
  { monsters: { standard: 9, fast: 6, spitter: 4 }, secondsBetween: 2.1, strength: 1.7 },
  { monsters: { fast: 16, hound: 10 }, secondsBetween: 1.3, strength: 1.84 },
  { monsters: { standard: 9, tusker: 5, tough: 2 }, secondsBetween: 2.4, strength: 1.98 },
  { monsters: { standard: 10, hound: 8, spitter: 5, tough: 3 }, secondsBetween: 1.6, strength: 2.36 },
  { monsters: { standard: 10, fast: 8, spitter: 3, golem: 1 }, secondsBetween: 1.9, strength: 2.74 },

  // More at once.
  { monsters: { standard: 12, hound: 7, tough: 1 }, secondsBetween: 2.1, strength: 3.12 },
  { monsters: { standard: 9, spitter: 7, tusker: 2 }, secondsBetween: 2.0, strength: 3.5 },
  { monsters: { standard: 9, fast: 7 }, secondsBetween: 2.3, strength: 3.88 },
  { monsters: { standard: 5, hound: 14 }, secondsBetween: 2.0, strength: 4.26 },
  { monsters: { standard: 13, tough: 3 }, secondsBetween: 2.3, strength: 4.64 },
  { monsters: { standard: 10, fast: 7, spitter: 5 }, secondsBetween: 1.8, strength: 5.02 },
  { monsters: { fast: 18, hound: 12 }, secondsBetween: 1.1, strength: 5.4 },
  { monsters: { standard: 10, tusker: 6, tough: 2 }, secondsBetween: 2.1, strength: 5.78 },
  { monsters: { standard: 12, hound: 9, spitter: 6, tough: 3 }, secondsBetween: 1.4, strength: 6.16 },
  { monsters: { standard: 12, fast: 9, spitter: 3, golem: 2 }, secondsBetween: 1.6, strength: 6.54 },

  // Heavier.
  { monsters: { standard: 13, hound: 8, tough: 1 }, secondsBetween: 1.8, strength: 6.92 },
  { monsters: { standard: 10, spitter: 8, tusker: 3 }, secondsBetween: 1.7, strength: 7.3 },
  { monsters: { standard: 10, fast: 8, tusker: 4 }, secondsBetween: 2.0, strength: 7.68 },
  { monsters: { standard: 5, hound: 16, tusker: 4 }, secondsBetween: 1.7, strength: 8.06 },
  { monsters: { standard: 14, tough: 4, golem: 1 }, secondsBetween: 2.0, strength: 8.44 },
  { monsters: { standard: 12, fast: 8, spitter: 5 }, secondsBetween: 1.6, strength: 8.82 },
  { monsters: { fast: 21, hound: 13 }, secondsBetween: 1.0, strength: 9.2 },
  { monsters: { standard: 12, tusker: 6, tough: 3 }, secondsBetween: 1.8, strength: 9.58 },
  { monsters: { standard: 13, hound: 10, spitter: 6, tough: 4 }, secondsBetween: 1.2, strength: 9.96 },
  { monsters: { standard: 13, fast: 10, spitter: 4, golem: 3 }, secondsBetween: 1.4, strength: 10.34 },

  // Mixed armies.
  { monsters: { standard: 14, hound: 9, tough: 1, spitter: 4 }, secondsBetween: 1.6, strength: 10.72 },
  { monsters: { standard: 12, spitter: 9, tusker: 3 }, secondsBetween: 1.6, strength: 11.1 },
  { monsters: { standard: 12, fast: 9, tusker: 6 }, secondsBetween: 1.8, strength: 11.48 },
  { monsters: { standard: 6, hound: 17, tusker: 6 }, secondsBetween: 1.6, strength: 11.86 },
  { monsters: { standard: 16, tough: 4, golem: 2 }, secondsBetween: 1.8, strength: 12.24 },
  { monsters: { standard: 13, fast: 9, spitter: 6 }, secondsBetween: 1.4, strength: 12.62 },
  { monsters: { fast: 23, hound: 14 }, secondsBetween: 0.9, strength: 13.0 },
  { monsters: { standard: 13, tusker: 7, tough: 3, golem: 1 }, secondsBetween: 1.6, strength: 13.38 },
  { monsters: { standard: 14, hound: 12, spitter: 7, tough: 4 }, secondsBetween: 1.1, strength: 13.76 },
  { monsters: { standard: 14, fast: 12, spitter: 4, golem: 4 }, secondsBetween: 1.3, strength: 14.14 },

  // Everything.
  { monsters: { standard: 16, hound: 10, tough: 2, spitter: 4 }, secondsBetween: 1.5, strength: 14.52 },
  { monsters: { standard: 13, spitter: 10, tusker: 3 }, secondsBetween: 1.4, strength: 14.9 },
  { monsters: { standard: 13, fast: 10, tusker: 8 }, secondsBetween: 1.6, strength: 15.28 },
  { monsters: { standard: 6, hound: 19, tusker: 8 }, secondsBetween: 1.4, strength: 15.66 },
  { monsters: { standard: 18, tough: 5, golem: 3 }, secondsBetween: 1.6, strength: 16.04 },
  { monsters: { standard: 14, fast: 10, spitter: 6 }, secondsBetween: 1.3, strength: 16.42 },
  { monsters: { fast: 26, hound: 16 }, secondsBetween: 0.9, strength: 16.8 },
  { monsters: { standard: 14, tusker: 8, tough: 3, golem: 1 }, secondsBetween: 1.5, strength: 17.18 },
  { monsters: { standard: 16, hound: 13, spitter: 8, tough: 5 }, secondsBetween: 1.0, strength: 17.56 },
  { monsters: { standard: 16, fast: 13, spitter: 5, golem: 5 }, secondsBetween: 1.2, strength: 17.94 },
];
