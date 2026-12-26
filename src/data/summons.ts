import type { UnitStats } from './units';

/** Fighters called to hold a spot for a while. */
export interface Summon extends UnitStats {
  /** Fights what comes this close to the spot it was given. */
  noticeRange: number;
  lastsSeconds: number;
  /**
   * How it keeps up: with the monsters, whose wave multiplies its health and damage
   * as it does theirs, or with the level of the hero that called it.
   */
  grows: 'withMonsters' | { healthPerHeroLevel: number; damagePerHeroLevel: number };
  /** The shares it gets of its hero's attack damage, health and extra attack speed when called, items and all. */
  takesAfterHero?: { damage: number; health: number; attackSpeed: number };
  /** Turns every monster this close on itself, whomever that was after, when called and every so often from then on. */
  taunt?: { radius: number; everySeconds: number };
  /** Leaves its place to go after whoever shoots at it from out of its reach. */
  huntsShooters?: true;
}

export const SUMMONS = {
  guard: {
    name: 'Guard',
    health: 200, // Always 50 blows from a standard monster of the same wave.
    damage: 10,
    secondsPerAttack: 1,
    speed: 130,
    radius: 18,
    attackRange: 14,
    noticeRange: 130,
    lastsSeconds: 25,
    grows: 'withMonsters',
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
    grows: { healthPerHeroLevel: 32, damagePerHeroLevel: 3.5 },
    // Damage, speed and number multiply each other, so late in the game a little more of each is a great deal.
    takesAfterHero: { damage: 0.3, health: 0.5, attackSpeed: 0.3 },
    taunt: { radius: 180, everySeconds: 2.5 },
    huntsShooters: true,
  },
} satisfies Record<string, Summon>;

export type SummonId = keyof typeof SUMMONS;
