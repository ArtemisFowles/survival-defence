import type { UnitStats } from './units';

// The helper stands somewhere safe and casts from there, at any distance, with its
// own mana. It has no levels: its spells grow with its hero's level instead.

export interface HelperSpell {
  name: string;
  text: string;
  mana: number;
  cooldownSeconds: number;
  /** Needs a place to be chosen. Otherwise it is cast on the hero. */
  aimed: boolean;
  /** Area covered, for spells that touch monsters. */
  radius?: number;
  heal?: { base: number; perHeroLevel: number };
  slow?: { toSpeed: number; seconds: number };
  /** Calls a guard. Monsters within `radius` turn on it. */
  guard?: true;
  /** Brings the hero back to the goal. */
  recall?: true;
}

export const HELPER: {
  name: string;
  mana: number;
  manaPerSecond: number;
  spells: [HelperSpell, HelperSpell, HelperSpell, HelperSpell];
} = {
  name: 'Helper',
  mana: 150,
  manaPerSecond: 1.5,
  spells: [
    {
      name: 'Soothe',
      text: 'Heals your hero, wherever it is.',
      mana: 45,
      cooldownSeconds: 15,
      aimed: false,
      heal: { base: 90, perHeroLevel: 20 },
    },
    {
      name: 'Call guard',
      text: 'Calls a guard to hold a spot. Monsters nearby turn on it.',
      mana: 65,
      cooldownSeconds: 30,
      aimed: true,
      radius: 130,
      guard: true,
    },
    {
      name: 'Mire',
      text: 'Slows every monster in an area.',
      mana: 45,
      cooldownSeconds: 18,
      aimed: true,
      radius: 160,
      slow: { toSpeed: 0.45, seconds: 5 },
    },
    {
      name: 'Recall',
      text: 'Brings your hero straight home to the goal.',
      mana: 50,
      cooldownSeconds: 40,
      aimed: false,
      recall: true,
    },
  ],
};

export const GUARD: UnitStats & {
  noticeRange: number;
  lastsSeconds: number;
  healthPerHeroLevel: number;
  damagePerHeroLevel: number;
} = {
  name: 'Guard',
  health: 240,
  damage: 12,
  secondsPerAttack: 1,
  speed: 130,
  radius: 18,
  attackRange: 14,
  /** Fights what comes this close to the spot it was given. */
  noticeRange: 130,
  lastsSeconds: 25,
  healthPerHeroLevel: 45,
  damagePerHeroLevel: 3,
};
