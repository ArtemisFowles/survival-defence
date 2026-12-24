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
  /** Each point of this one also adds damage and ability power. */
  primary: AttributeId;
  /** At level 1. */
  attributes: Attributes;
  attributesPerLevel: Attributes;
  /** An idle or attack-moving hero picks fights within this distance. */
  noticeRange: number;
  mana: number;
  manaPerSecond: number;
  /** Uses fury in place of mana: none to start with, and some gained with each blow. */
  fury?: { most: number; perAttack: number };
  /** Pixels per second of its arrows. Without it, attacks land at once. */
  arrowSpeed?: number;
  /** One line for the choice screen. */
  text: string;
  /** On Q, E, F and R. For most: damage, something useful, a passive or a third spell, and the ultimate. */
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
  /** Pixels per second of what it spits. Without it, attacks land at once. */
  spitSpeed?: number;
  /** Multipliers on its speed as it closes in on a new target, and on its first blow. */
  charge?: { speed: number; damage: number };
  /** Too heavy to be dragged about. */
  heavy?: true;
}

export const HEROES = {
  bulwark: {
    name: 'Bulwark',
    text: 'Tough and close-up. Wades into a crowd and holds it there.',
    primary: 'strength',
    attributes: { strength: 20, agility: 10, intellect: 10 },
    attributesPerLevel: { strength: 4, agility: 1.5, intellect: 2 },
    health: 100,
    damage: 14,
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
    text: 'Fragile and far-reaching. Hits hardest from as far away as possible.',
    primary: 'agility',
    attributes: { strength: 12, agility: 18, intellect: 14 },
    attributesPerLevel: { strength: 2, agility: 3, intellect: 2.5 },
    health: 50,
    damage: 5,
    secondsPerAttack: 1.06,
    speed: 185,
    radius: 16,
    attackRange: 230,
    noticeRange: 280,
    mana: 38,
    manaPerSecond: 0.5,
    arrowSpeed: 620,
    abilities: ['volley', 'frost', 'farshot', 'storm'],
  },
  berserker: {
    name: 'Berserker',
    text: 'Every blow feeds his fury. Spends it spinning through the crowd.',
    primary: 'strength',
    attributes: { strength: 21, agility: 8, intellect: 8 },
    attributesPerLevel: { strength: 4.2, agility: 1.2, intellect: 1.5 },
    health: 90,
    damage: 15,
    secondsPerAttack: 1.5,
    speed: 182,
    radius: 18,
    attackRange: 20,
    noticeRange: 130,
    mana: 0,
    manaPerSecond: 0,
    fury: { most: 100, perAttack: 8 },
    abilities: ['chains', 'whirlwind', 'bloodrage', 'leap'],
  },
  nightblade: {
    name: 'Nightblade',
    text: 'Quick twin daggers. Darts through a crowd, and is hard to hit.',
    primary: 'agility',
    attributes: { strength: 14, agility: 18, intellect: 10 },
    attributesPerLevel: { strength: 2.6, agility: 3.4, intellect: 1.6 },
    health: 90,
    damage: 5,
    secondsPerAttack: 0.82,
    speed: 200,
    radius: 16,
    attackRange: 12,
    noticeRange: 130,
    mana: 40,
    manaPerSecond: 0.7,
    abilities: ['flicker', 'knives', 'evasion', 'cuts'],
  },
  stormcaller: {
    name: 'Stormcaller',
    text: 'Lightning that strikes many at once. Must keep its distance.',
    primary: 'intellect',
    attributes: { strength: 11, agility: 11, intellect: 20 },
    attributesPerLevel: { strength: 2, agility: 1.5, intellect: 3.5 },
    health: 50,
    damage: 4,
    secondsPerAttack: 1.25,
    speed: 180,
    radius: 16,
    attackRange: 210,
    noticeRange: 260,
    mana: 40,
    manaPerSecond: 0.6,
    arrowSpeed: 520,
    abilities: ['fork', 'field', 'blink', 'ball'],
  },
  wildkeeper: {
    name: 'Wildkeeper',
    text: 'Heals, and lets the forest do the fighting.',
    primary: 'intellect',
    attributes: { strength: 14, agility: 10, intellect: 19 },
    attributesPerLevel: { strength: 2.4, agility: 1.3, intellect: 3.2 },
    health: 50,
    damage: 4,
    secondsPerAttack: 1.25,
    speed: 180,
    radius: 16,
    attackRange: 190,
    noticeRange: 240,
    mana: 40,
    manaPerSecond: 0.6,
    arrowSpeed: 460,
    abilities: ['tangle', 'regrowth', 'treants', 'roots'],
  },
  wyrmsworn: {
    name: 'Wyrmsworn',
    text: 'Dares a crowd to come closer. For a while, becomes the dragon.',
    primary: 'strength',
    attributes: { strength: 22, agility: 8, intellect: 10 },
    attributesPerLevel: { strength: 4, agility: 1.3, intellect: 1.8 },
    health: 100,
    damage: 4,
    secondsPerAttack: 1.25,
    speed: 178,
    radius: 18,
    attackRange: 16,
    noticeRange: 130,
    mana: 40,
    manaPerSecond: 0.6,
    abilities: ['cinder', 'challenge', 'scales', 'dragon'],
  },
  tidebreaker: {
    name: 'Tidebreaker',
    text: 'Swings a ship\'s anchor. Every blow lands on several.',
    primary: 'strength',
    attributes: { strength: 21, agility: 8, intellect: 10 },
    attributesPerLevel: { strength: 4.2, agility: 1.2, intellect: 1.8 },
    health: 90,
    damage: 12,
    secondsPerAttack: 1.6,
    speed: 176,
    radius: 18,
    attackRange: 24,
    noticeRange: 130,
    mana: 40,
    manaPerSecond: 0.6,
    abilities: ['anchor', 'undertow', 'swing', 'maelstrom'],
  },
  duskhunter: {
    name: 'Duskhunter',
    text: 'Marks the prey, then looses several arrows at once.',
    primary: 'agility',
    attributes: { strength: 11, agility: 19, intellect: 12 },
    attributesPerLevel: { strength: 1.9, agility: 3.2, intellect: 2 },
    health: 50,
    damage: 0,
    secondsPerAttack: 1.4,
    speed: 188,
    radius: 16,
    attackRange: 220,
    noticeRange: 270,
    mana: 40,
    manaPerSecond: 0.6,
    arrowSpeed: 640,
    abilities: ['heartseeker', 'mark', 'split', 'bloodmoon'],
  },
  windlancer: {
    name: 'Windlancer',
    text: 'A long spear that strikes faster and faster.',
    primary: 'agility',
    attributes: { strength: 15, agility: 17, intellect: 10 },
    attributesPerLevel: { strength: 2.8, agility: 3.2, intellect: 1.6 },
    health: 90,
    damage: 1,
    secondsPerAttack: 1,
    speed: 195,
    radius: 16,
    attackRange: 34,
    noticeRange: 140,
    mana: 40,
    manaPerSecond: 0.7,
    abilities: ['skewer', 'tailwind', 'frenzy', 'stormride'],
  },
  frostweaver: {
    name: 'Frostweaver',
    text: 'Spells that grow stronger the faster they follow each other.',
    primary: 'intellect',
    attributes: { strength: 11, agility: 9, intellect: 21 },
    attributesPerLevel: { strength: 2, agility: 1.2, intellect: 3.6 },
    health: 50,
    damage: 4,
    secondsPerAttack: 1.3,
    speed: 178,
    radius: 16,
    attackRange: 200,
    noticeRange: 250,
    mana: 40,
    manaPerSecond: 0.6,
    arrowSpeed: 480,
    abilities: ['icelance', 'deepfreeze', 'gathering', 'glacier'],
  },
  soulbinder: {
    name: 'Soulbinder',
    text: 'Drags monsters together, bursts them, and lives off what is left.',
    primary: 'intellect',
    attributes: { strength: 13, agility: 9, intellect: 19 },
    attributesPerLevel: { strength: 2.3, agility: 1.2, intellect: 3.4 },
    health: 50,
    damage: 4,
    secondsPerAttack: 1.3,
    speed: 180,
    radius: 16,
    attackRange: 190,
    noticeRange: 240,
    mana: 40,
    manaPerSecond: 0.6,
    arrowSpeed: 440,
    abilities: ['soulburst', 'gravity', 'feast', 'unbound'],
  },
} satisfies Record<string, HeroType>;

// Gold can be a fraction. It is kept exactly and shown rounded down.
export const MONSTERS = {
  standard: {
    name: 'Monster',
    health: 40,
    damage: 4,
    secondsPerAttack: 1.2,
    speed: 70,
    radius: 14,
    attackRange: 10,
    noticeRange: 110,
    giveUpSeconds: 30,
    gold: 3.75,
    experience: 5,
  },
  fast: {
    name: 'Fast monster',
    health: 23,
    damage: 2.5,
    secondsPerAttack: 0.9,
    speed: 120,
    radius: 11,
    attackRange: 10,
    noticeRange: 110,
    giveUpSeconds: 30,
    gold: 3,
    experience: 4,
  },
  tough: {
    name: 'Tough monster',
    health: 120,
    damage: 9,
    secondsPerAttack: 1.8,
    speed: 45,
    radius: 21,
    attackRange: 12,
    noticeRange: 110,
    giveUpSeconds: 30,
    gold: 9.75,
    experience: 13,
  },
  hound: {
    name: 'Hound',
    health: 28,
    damage: 3.5,
    secondsPerAttack: 0.8,
    speed: 135,
    radius: 13,
    attackRange: 10,
    noticeRange: 140,
    giveUpSeconds: 30,
    gold: 3.75,
    experience: 5,
  },
  tusker: {
    name: 'Tusker',
    health: 95,
    damage: 7,
    secondsPerAttack: 1.6,
    speed: 60,
    radius: 20,
    attackRange: 12,
    noticeRange: 200,
    giveUpSeconds: 30,
    gold: 7.5,
    experience: 10,
    charge: { speed: 3, damage: 2 },
  },
  spitter: {
    name: 'Spitter',
    health: 35,
    damage: 4.5,
    secondsPerAttack: 1.8,
    speed: 62,
    radius: 15,
    attackRange: 150,
    noticeRange: 200,
    giveUpSeconds: 30,
    gold: 4.5,
    experience: 6,
    spitSpeed: 300,
  },
  golem: {
    name: 'Golem',
    health: 650,
    damage: 20,
    secondsPerAttack: 2.2,
    speed: 36,
    radius: 30,
    attackRange: 16,
    noticeRange: 130,
    giveUpSeconds: 30,
    gold: 45,
    experience: 50,
    heavy: true,
  },
} satisfies Record<string, MonsterType>;

export type HeroTypeId = keyof typeof HEROES;
export type MonsterTypeId = keyof typeof MONSTERS;
