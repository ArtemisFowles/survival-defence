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
}

export interface MonsterType extends UnitStats {
  /** Turns to fight a hero who comes within this distance. */
  noticeRange: number;
  /** Gives up when the hero gets further away than this. */
  loseRange: number;
  /** Gives up when dragged this far from where the chase began. */
  chaseLimit: number;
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
    loseRange: 170,
    chaseLimit: 200,
  },
} satisfies Record<string, MonsterType>;

export type HeroTypeId = keyof typeof HEROES;
export type MonsterTypeId = keyof typeof MONSTERS;
