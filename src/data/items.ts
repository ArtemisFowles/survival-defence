import type { Attributes } from './attributes';

// Everything the shop sells. A combined item is bought for the price of its parts
// plus its own fee, less any parts the hero already carries.

export interface ItemStats extends Partial<Attributes> {
  health?: number;
  mana?: number;
  damage?: number;
  /** Pixels per second. */
  speed?: number;
  /** 0.15 means 15% more attacks. */
  attackSpeed?: number;
  healthPerSecond?: number;
  manaPerSecond?: number;
  /** Fraction of attack damage returned as health. */
  lifeSteal?: number;
  /** 0.2 means abilities deal 20% more damage. */
  abilityPower?: number;
}

export interface Item {
  name: string;
  /** For a combined item, the fee on top of its parts. */
  gold: number;
  parts?: string[];
  stats?: ItemStats;
  /** Drunk when used. Several share one slot. */
  potion?: { health?: number; mana?: number };
}

export const ITEM_SLOTS = 6;
export const POTIONS_PER_SLOT = 5;
/** Fraction of the full price returned on selling. */
export const SELL_FRACTION = 0.5;

export const ITEMS = {
  healingPotion: { name: 'Healing potion', gold: 40, potion: { health: 150 } },
  manaPotion: { name: 'Mana potion', gold: 35, potion: { mana: 100 } },

  ironBlade: { name: 'Iron blade', gold: 150, stats: { damage: 8 } },
  thickHide: { name: 'Thick hide', gold: 140, stats: { health: 90 } },
  quickGloves: { name: 'Quick gloves', gold: 150, stats: { attackSpeed: 0.15 } },
  lightBoots: { name: 'Light boots', gold: 120, stats: { speed: 25 } },
  oxBelt: { name: 'Ox belt', gold: 150, stats: { strength: 7 } },
  hunterBand: { name: 'Hunter band', gold: 150, stats: { agility: 7 } },
  glassCharm: { name: 'Glass charm', gold: 150, stats: { intellect: 8 } },
  warmMoss: { name: 'Warm moss', gold: 160, stats: { healthPerSecond: 1.5 } },

  splitter: {
    name: 'Splitter',
    gold: 150,
    parts: ['ironBlade', 'quickGloves'],
    stats: { damage: 16, attackSpeed: 0.25 },
  },
  thirstingBlade: {
    name: 'Thirsting blade',
    gold: 140,
    parts: ['ironBlade', 'warmMoss'],
    stats: { damage: 12, healthPerSecond: 1.5, lifeSteal: 0.15 },
  },
  stoneHeart: {
    name: 'Stone heart',
    gold: 180,
    parts: ['thickHide', 'warmMoss'],
    stats: { strength: 8, health: 120, healthPerSecond: 4 },
  },
  deepRobe: {
    name: 'Deep robe',
    gold: 160,
    parts: ['glassCharm', 'thickHide'],
    stats: { intellect: 16, health: 110, manaPerSecond: 1, abilityPower: 0.2 },
  },
  galeStriders: {
    name: 'Gale striders',
    gold: 110,
    parts: ['lightBoots', 'quickGloves'],
    stats: { speed: 45, attackSpeed: 0.25 },
  },
  giantHammer: {
    name: 'Giant hammer',
    gold: 150,
    parts: ['ironBlade', 'oxBelt'],
    stats: { strength: 12, damage: 12 },
  },
  hawkCloak: {
    name: 'Hawk cloak',
    gold: 150,
    parts: ['hunterBand', 'quickGloves'],
    stats: { agility: 14, attackSpeed: 0.2 },
  },
  threefoldRing: {
    name: 'Threefold ring',
    gold: 120,
    parts: ['oxBelt', 'hunterBand', 'glassCharm'],
    stats: { strength: 11, agility: 11, intellect: 11 },
  },
} satisfies Record<string, Item>;

export type ItemId = keyof typeof ITEMS;
