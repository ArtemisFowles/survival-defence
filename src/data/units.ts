// Balance numbers for every unit. Distances are map pixels, times are seconds.

export interface UnitStats {
  name: string;
  health: number;
  damage: number;
  secondsPerAttack: number;
  /** Pixels per second. */
  speed: number;
  /** Body size, used for spacing, clicking and drawing. */
  radius: number;
  /** Gap between the two bodies at which an attack can land. */
  attackRange: number;
}

export interface HeroType extends UnitStats {
  /** An idle or attack-moving hero picks fights within this distance. */
  noticeRange: number;
  healthPerLevel: number;
  damagePerLevel: number;
}

export interface MonsterType extends UnitStats {
  /** Starts chasing a hero who comes within this distance. */
  noticeRange: number;
  /** Stops chasing once the hero has been out of notice range for this long without a break. */
  giveUpSeconds: number;
  /** Rewards for killing it. */
  gold: number;
  experience: number;
}

export const HEROES = {
  melee: {
    name: 'Hero',
    health: 300,
    damage: 25,
    secondsPerAttack: 1.0,
    speed: 180,
    radius: 18,
    attackRange: 14,
    noticeRange: 130,
    healthPerLevel: 40,
    damagePerLevel: 5,
  },
} satisfies Record<string, HeroType>;

export const MONSTERS = {
  standard: {
    name: 'Monster',
    health: 80,
    damage: 8,
    secondsPerAttack: 1.2,
    speed: 70,
    radius: 14,
    attackRange: 10,
    noticeRange: 110,
    giveUpSeconds: 30,
    gold: 10,
    experience: 10,
  },
  fast: {
    name: 'Fast monster',
    health: 45,
    damage: 5,
    secondsPerAttack: 0.9,
    speed: 120,
    radius: 11,
    attackRange: 10,
    noticeRange: 110,
    giveUpSeconds: 30,
    gold: 8,
    experience: 8,
  },
  tough: {
    name: 'Tough monster',
    health: 240,
    damage: 18,
    secondsPerAttack: 1.8,
    speed: 45,
    radius: 21,
    attackRange: 12,
    noticeRange: 110,
    giveUpSeconds: 30,
    gold: 25,
    experience: 25,
  },
} satisfies Record<string, MonsterType>;

export type HeroTypeId = keyof typeof HEROES;
export type MonsterTypeId = keyof typeof MONSTERS;
