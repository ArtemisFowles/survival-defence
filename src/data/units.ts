import type { AbilityId } from './abilities';
import type { AttributeId, Attributes } from './attributes';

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

/**
 * A hero's health, damage, attack speed and mana here are what it has before its
 * attributes are added. See attributes.ts for what each point adds.
 */
export interface HeroType extends UnitStats {
  /** Each point of this one also adds damage. */
  primary: AttributeId;
  /** At level 1. */
  attributes: Attributes;
  attributesPerLevel: Attributes;
  /** An idle or attack-moving hero picks fights within this distance. */
  noticeRange: number;
  mana: number;
  manaPerSecond: number;
  /** Pixels per second of its arrows. Without it, attacks land at once. */
  arrowSpeed?: number;
  /** One line for the choice screen. */
  text: string;
  /** On Q, E, F and R. */
  abilities: [AbilityId, AbilityId, AbilityId, AbilityId];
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
  bulwark: {
    name: 'Bulwark',
    text: 'Tough and close-up. Wades into a crowd and holds it there.',
    primary: 'strength',
    attributes: { strength: 20, agility: 10, intellect: 10 },
    attributesPerLevel: { strength: 4, agility: 1.5, intellect: 2 },
    health: 100,
    damage: 5,
    secondsPerAttack: 1.1,
    speed: 180,
    radius: 18,
    attackRange: 14,
    noticeRange: 130,
    mana: 40,
    manaPerSecond: 0.5,
    abilities: ['sweep', 'stomp', 'guard', 'quake'],
  },
  longshot: {
    name: 'Longshot',
    text: 'Fragile and far-reaching. Thins a crowd out before it arrives.',
    primary: 'agility',
    attributes: { strength: 12, agility: 18, intellect: 14 },
    attributesPerLevel: { strength: 2, agility: 3, intellect: 2.5 },
    health: 50,
    damage: 1,
    secondsPerAttack: 1.06,
    speed: 185,
    radius: 16,
    attackRange: 230,
    noticeRange: 280,
    mana: 38,
    manaPerSecond: 0.5,
    arrowSpeed: 620,
    abilities: ['blast', 'frost', 'mend', 'storm'],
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
