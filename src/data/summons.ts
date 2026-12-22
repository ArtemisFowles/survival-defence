import type { UnitStats } from './units';

/** Fighters called to hold a spot for a while. They grow with the level of the hero that called them. */
export interface Summon extends UnitStats {
  /** Fights what comes this close to the spot it was given. */
  noticeRange: number;
  lastsSeconds: number;
  healthPerHeroLevel: number;
  damagePerHeroLevel: number;
}

export const SUMMONS = {
  guard: {
    name: 'Guard',
    health: 240,
    damage: 12,
    secondsPerAttack: 1,
    speed: 130,
    radius: 18,
    attackRange: 14,
    noticeRange: 130,
    lastsSeconds: 25,
    healthPerHeroLevel: 45,
    damagePerHeroLevel: 3,
  },
  treant: {
    name: 'Treant',
    health: 170,
    damage: 13,
    secondsPerAttack: 1.3,
    speed: 100,
    radius: 17,
    attackRange: 14,
    noticeRange: 170,
    lastsSeconds: 20,
    healthPerHeroLevel: 32,
    damagePerHeroLevel: 3.5,
  },
} satisfies Record<string, Summon>;

export type SummonId = keyof typeof SUMMONS;
