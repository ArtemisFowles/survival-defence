import type { MonsterTypeId } from './units';

export interface Wave {
  monsters: Partial<Record<MonsterTypeId, number>>;
  /** Time between one monster and the next. */
  secondsBetween: number;
  /** Multiplies the health and damage of every monster in the wave. */
  strength: number;
  /** Multiplies the gold and experience of each. */
  reward: number;
  /** Quiet time after it, if not the usual. */
  breakSeconds?: number;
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
  /** A boss comes alone all the same, and has this many times the health instead. It pays `crowd` times as much. */
  bossHealth: [1, 1.9, 2.7, 3.4],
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

/** Waves come in sets of ten: nine kinds of monster, one kind to a wave, and then a boss alone. */
export const SET = 10;

/** Which set of ten a wave belongs to, from 0. Each set has its own colours. */
export const setOf = (wave: number): number => Math.max(0, Math.floor((wave - 1) / SET));

/** In the order they come, with how many there are in the first set and how many seconds they take to appear. */
const KINDS: [type: MonsterTypeId, count: number, seconds: number][] = [
  ['standard', 20, 28],
  ['hound', 28, 30],
  ['skeleton', 28, 30],
  ['tusker', 12, 28],
  ['spitter', 28, 30],
  ['wraith', 32, 34],
  ['beetle', 20, 32],
  ['tough', 17, 34],
  ['golem', 8, 34],
];
/** How many times as many come in each set. */
const MORE = [1, 1.15, 1.3, 1.45, 1.6];

/** Strength climbs by 0.14 a wave up to wave 8, then by 0.38. */
const strengthOf = (wave: number) => round(1 + 0.14 * Math.min(7, wave - 1) + 0.38 * Math.max(0, wave - 8));

/**
 * From the second set on each monster is tougher still, in place of ever larger crowds:
 * a quarter by wave 20, twice by wave 35 and nearly three times by the end. Bosses do not have this, and those between the
 * first and the last are held back a little, as the first already takes a hero half the way to bring down.
 */
function tougher(wave: number): number {
  const along = Math.max(0, wave - SET) / 40;
  return 1 + 2 * along * Math.sqrt(along);
}

/** What each monster pays climbs steadily, as there are not many more of them. */
const rewardOf = (wave: number) => round(1 + 0.05 * (wave - 1));

const round = (n: number) => Math.round(n * 100) / 100;

/** About as long as from any other wave to the next, so that nobody gains by leading a boss about. Less once it is gone, see `step.ts`. */
const BOSS_BREAK = 50;

/** One of its own for every tenth wave. */
export const BOSSES: MonsterTypeId[] = ['overlord', 'frostgiant', 'broodmother', 'reaper', 'dragon'];

/** A hero with no items should be beaten somewhere around waves 15 to 20, however well it is played. */
export const WAVES: Wave[] = Array.from({ length: SET * MORE.length }, (_, i) => {
  const wave = i + 1;
  const reward = rewardOf(wave);
  const kind = KINDS[i % SET];
  if (!kind) {
    const boss = BOSSES[setOf(wave)]!;
    const last = boss === 'dragon';
    const strength = round(strengthOf(wave) * (last || setOf(wave) === 0 ? 1 : 0.8));
    return { monsters: { [boss]: 1 }, secondsBetween: 1, strength, reward, breakSeconds: BOSS_BREAK };
  }
  const [type, first, seconds] = kind;
  const count = Math.round(first * MORE[setOf(wave)]!);
  return { monsters: { [type]: count }, secondsBetween: round(seconds / count), strength: round(strengthOf(wave) * tougher(wave)), reward };
});
