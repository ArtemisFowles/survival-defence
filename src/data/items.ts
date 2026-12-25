import type { Attributes } from './attributes';
import type { Stock } from './level';

// Everything the shops sell. A combined item is bought for the price of its parts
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
  /** Fraction of attack damage returned as health. Only abilities give this; items use `onHit`. */
  lifeSteal?: number;
  /** 0.1 means abilities are ready again in 10% less time. Each source adds less the more there is, see `cooldownReduced()`. */
  cooldownReduction?: number;
  /** 0.1 means one attack in ten does `CRITICAL_DAMAGE` times as much. */
  critChance?: number;
  /** 0.25 means monsters beside the target take 25% of each blow. For close fighters only, and only the best such item counts. */
  cleave?: number;
  /** 0.2 means abilities deal 20% more damage. */
  abilityPower?: number;
  /** Softens attacks. Each point lets the hero stand 1% more of them: with 100, they do half damage. */
  armour?: number;
  /** Damage dealt back to whoever lands an attack on the hero. Grows with ability power. */
  thorns?: number;
}

/** Something extra that a hero's attacks do. Only one item's works at a time. */
export interface OnHit {
  /** Fraction of the damage returned as health. */
  leech?: number;
  /** Fraction of its speed a struck monster keeps. */
  slow?: { toSpeed: number; seconds: number };
  /** A chance for a bolt to jump on to others. Its damage grows with ability power. */
  lightning?: { chance: number; damage: number; targets: number; hop: number };
  /** A chance to make a monster take more damage from everything. 0.2 means 20% more. */
  vulnerable?: { chance: number; more: number; seconds: number };
}

export interface Item {
  name: string;
  /** Which shop has it: the basic one unless it says otherwise. */
  stock?: Stock;
  /** For a combined item, the fee on top of its parts. */
  gold: number;
  parts?: string[];
  stats?: ItemStats;
  onHit?: OnHit;
  /** Drunk when used. Several share one slot. */
  potion?: { health?: number; mana?: number };
  /** Read as soon as it is bought: adds to the hero for good, and takes no slot. */
  tome?: Partial<Attributes>;
}

export const ITEM_SLOTS = 6;
export const POTIONS_PER_SLOT = 5;
/** Fraction of the full price returned on selling. */
export const SELL_FRACTION = 0.5;
/** However much a hero carries, abilities never recover faster than this allows. */
export const MOST_COOLDOWN_REDUCTION = 0.5;
/** How many times its usual damage a critical hit does. */
export const CRITICAL_DAMAGE = 2;

/** What a boss may leave each hero, by primary attribute. `close` is only for those who fight close up. All cost about 150. */
export const SPOILS = {
  strength: ['ironBlade', 'quickGloves', 'oxBelt'],
  agility: ['ironBlade', 'quickGloves', 'hunterBand'],
  intellect: ['glassCharm', 'moonDew', 'hourglass'],
  close: ['ringMail'],
} as const;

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
  moonDew: { name: 'Moon dew', gold: 150, stats: { manaPerSecond: 1.5 } },
  ringMail: { name: 'Ring mail', gold: 150, stats: { armour: 20 } },
  hourglass: { name: 'Hourglass', gold: 160, stats: { cooldownReduction: 0.08 } },

  keenLens: { name: 'Keen lens', gold: 160, stats: { critChance: 0.1 } },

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
    stats: { damage: 12, healthPerSecond: 1.5 },
    onHit: { leech: 0.15 },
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
    stats: { intellect: 16, health: 110, manaPerSecond: 2, abilityPower: 0.2 },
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
  frostEdge: {
    name: 'Frost edge',
    gold: 140,
    parts: ['ironBlade', 'glassCharm'],
    stats: { intellect: 10, damage: 10 },
    onHit: { slow: { toSpeed: 0.75, seconds: 2 } },
  },
  stormRod: {
    name: 'Storm rod',
    gold: 150,
    parts: ['quickGloves', 'glassCharm'],
    stats: { intellect: 10, attackSpeed: 0.2 },
    onHit: { lightning: { chance: 0.2, damage: 45, targets: 3, hop: 130 } },
  },
  hexKnife: {
    name: 'Hex knife',
    gold: 150,
    parts: ['ironBlade', 'hunterBand'],
    stats: { agility: 9, damage: 10 },
    onHit: { vulnerable: { chance: 0.2, more: 0.15, seconds: 4 } },
  },
  // Its partner is the Sage band: one makes spells stronger, the other makes them come sooner, and both give mana back.
  kindledOrb: {
    name: 'Kindled orb',
    gold: 150,
    parts: ['glassCharm', 'moonDew'],
    stats: { intellect: 12, manaPerSecond: 3, abilityPower: 0.4 },
  },
  sageBand: {
    name: 'Sage band',
    gold: 150,
    parts: ['hourglass', 'glassCharm'],
    stats: { intellect: 14, manaPerSecond: 3, cooldownReduction: 0.15 },
  },

  towerShield: {
    name: 'Tower shield',
    gold: 160,
    parts: ['ringMail', 'thickHide'],
    stats: { health: 140, armour: 45 },
  },
  thornMail: {
    name: 'Thorn mail',
    gold: 150,
    parts: ['ringMail', 'oxBelt'],
    stats: { strength: 9, armour: 30, thorns: 12 },
  },

  reapingAxe: {
    name: 'Reaping axe',
    gold: 150,
    parts: ['ironBlade', 'keenLens'],
    stats: { damage: 14, critChance: 0.1, cleave: 0.25 },
  },

  // --- Tomes: gold still counts for something once every slot is full ---
  // A point costs about 21 gold in a basic item, 26 in a grand one, and 64 here, so that slots are filled first.
  tomeOfStrength: { name: 'Tome of strength', gold: 320, tome: { strength: 5 } },
  tomeOfAgility: { name: 'Tome of agility', gold: 320, tome: { agility: 5 } },
  tomeOfIntellect: { name: 'Tome of intellect', gold: 320, tome: { intellect: 5 } },
  // The same price a point, to save pressing the button so often.
  greatTomeOfStrength: { name: 'Great tome of strength', gold: 1600, tome: { strength: 25 } },
  greatTomeOfAgility: { name: 'Great tome of agility', gold: 1600, tome: { agility: 25 } },
  greatTomeOfIntellect: { name: 'Great tome of intellect', gold: 1600, tome: { intellect: 25 } },

  // --- The middle shop: a few of the basic combined items made about three times as strong ---
  // Each is made from the plain one, so it needs no further slot and nothing is lost by selling.
  warHammer: {
    name: 'War hammer',
    stock: 'middle',
    gold: 1000,
    parts: ['giantHammer'],
    stats: { strength: 36, damage: 36 },
  },
  kestrelCloak: {
    name: 'Kestrel cloak',
    stock: 'middle',
    gold: 1000,
    parts: ['hawkCloak'],
    stats: { agility: 42, attackSpeed: 0.6 },
  },
  runedRobe: {
    name: 'Runed robe',
    stock: 'middle',
    gold: 1000,
    parts: ['deepRobe'],
    stats: { intellect: 46, health: 330, manaPerSecond: 5, abilityPower: 0.4 },
  },
  twinCleaver: {
    name: 'Twin cleaver',
    stock: 'middle',
    gold: 1000,
    parts: ['splitter'],
    stats: { damage: 45, attackSpeed: 0.7 },
  },
  bloodletter: {
    name: 'Bloodletter',
    stock: 'middle',
    gold: 1000,
    parts: ['thirstingBlade'],
    stats: { damage: 45, healthPerSecond: 5 },
    onHit: { leech: 0.24 },
  },
  ironHeart: {
    name: 'Iron heart',
    stock: 'middle',
    gold: 1000,
    parts: ['stoneHeart'],
    stats: { strength: 25, health: 380, healthPerSecond: 13 },
  },
  wardenShield: {
    name: 'Warden shield',
    stock: 'middle',
    gold: 1000,
    parts: ['towerShield'],
    stats: { health: 450, armour: 80 },
  },
  barbedMail: {
    name: 'Barbed mail',
    stock: 'middle',
    gold: 1000,
    parts: ['thornMail'],
    stats: { strength: 28, armour: 60, thorns: 38 },
  },
  blazingOrb: {
    name: 'Blazing orb',
    stock: 'middle',
    gold: 1000,
    parts: ['kindledOrb'],
    stats: { intellect: 38, manaPerSecond: 8, abilityPower: 0.9 },
  },
  seerBand: {
    name: 'Seer band',
    stock: 'middle',
    gold: 1000,
    parts: ['sageBand'],
    stats: { intellect: 42, manaPerSecond: 8, cooldownReduction: 0.2 },
  },
  harvestAxe: {
    name: 'Harvest axe',
    stock: 'middle',
    gold: 1000,
    parts: ['reapingAxe'],
    stats: { damage: 42, critChance: 0.15, cleave: 0.32 },
  },

  // --- The grand shop: about ten times as strong as the basic shop, for twelve times the gold ---
  // Speed, armour, leech, slows and cooldowns cannot sensibly be ten times as strong, so
  // items with those have more of something else.
  greatHealingPotion: { name: 'Great healing potion', stock: 'grand', gold: 480, potion: { health: 1500 } },
  greatManaPotion: { name: 'Great mana potion', stock: 'grand', gold: 420, potion: { mana: 1000 } },

  warforgedBlade: { name: 'Warforged blade', stock: 'grand', gold: 1800, stats: { damage: 80 } },
  titanHide: { name: 'Titan hide', stock: 'grand', gold: 1680, stats: { health: 900 } },
  tempestGloves: { name: 'Tempest gloves', stock: 'grand', gold: 1800, stats: { attackSpeed: 1.5 } },
  skywardBoots: { name: 'Skyward boots', stock: 'grand', gold: 1440, stats: { speed: 60, agility: 35 } },
  colossusBelt: { name: 'Colossus belt', stock: 'grand', gold: 1800, stats: { strength: 70 } },
  falconBand: { name: 'Falcon band', stock: 'grand', gold: 1800, stats: { agility: 70 } },
  starCharm: { name: 'Star charm', stock: 'grand', gold: 1800, stats: { intellect: 80 } },
  worldMoss: { name: 'World moss', stock: 'grand', gold: 1920, stats: { healthPerSecond: 15 } },
  moonWell: { name: 'Moon well', stock: 'grand', gold: 1800, stats: { manaPerSecond: 12 } },
  dragonMail: { name: 'Dragon mail', stock: 'grand', gold: 1800, stats: { armour: 70, health: 250 } },
  greatHourglass: { name: 'Great hourglass', stock: 'grand', gold: 1920, stats: { intellect: 45, cooldownReduction: 0.2 } },

  allSeeingLens: { name: 'All-seeing lens', stock: 'grand', gold: 1920, stats: { agility: 40, critChance: 0.25 } },

  worldSplitter: {
    name: 'World splitter',
    stock: 'grand',
    gold: 1800,
    parts: ['warforgedBlade', 'tempestGloves'],
    stats: { damage: 110, attackSpeed: 1.8 },
  },
  vampireBlade: {
    name: 'Vampire blade',
    stock: 'grand',
    gold: 1680,
    parts: ['warforgedBlade', 'worldMoss'],
    stats: { damage: 170, healthPerSecond: 15 },
    onHit: { leech: 0.4 },
  },
  mountainHeart: {
    name: 'Mountain heart',
    stock: 'grand',
    gold: 2160,
    parts: ['titanHide', 'worldMoss'],
    stats: { strength: 80, health: 1200, healthPerSecond: 40 },
  },
  archmageRobe: {
    name: 'Archmage robe',
    stock: 'grand',
    gold: 1920,
    parts: ['starCharm', 'titanHide'],
    stats: { intellect: 110, health: 1100, manaPerSecond: 10, abilityPower: 0.8 },
  },
  cycloneStriders: {
    name: 'Cyclone striders',
    stock: 'grand',
    gold: 1320,
    parts: ['skywardBoots', 'tempestGloves'],
    stats: { agility: 60, speed: 90, attackSpeed: 2.5 },
  },
  titanHammer: {
    name: 'Titan hammer',
    stock: 'grand',
    gold: 1800,
    parts: ['warforgedBlade', 'colossusBelt'],
    stats: { strength: 120, damage: 120 },
  },
  eagleMantle: {
    name: 'Eagle mantle',
    stock: 'grand',
    gold: 1800,
    parts: ['falconBand', 'tempestGloves'],
    stats: { agility: 140, attackSpeed: 2 },
  },
  crownOfThree: {
    name: 'Crown of three',
    stock: 'grand',
    gold: 1440,
    parts: ['colossusBelt', 'falconBand', 'starCharm'],
    stats: { strength: 110, agility: 110, intellect: 110 },
  },
  winterEdge: {
    name: 'Winter edge',
    stock: 'grand',
    gold: 1680,
    parts: ['warforgedBlade', 'starCharm'],
    stats: { intellect: 110, damage: 110 },
    onHit: { slow: { toSpeed: 0.5, seconds: 3 } },
  },
  thunderRod: {
    name: 'Thunder rod',
    stock: 'grand',
    gold: 1800,
    parts: ['tempestGloves', 'starCharm'],
    stats: { intellect: 100, attackSpeed: 2 },
    onHit: { lightning: { chance: 0.3, damage: 450, targets: 5, hop: 160 } },
  },
  doomKnife: {
    name: 'Doom knife',
    stock: 'grand',
    gold: 1800,
    parts: ['warforgedBlade', 'falconBand'],
    stats: { agility: 100, damage: 110 },
    onHit: { vulnerable: { chance: 0.35, more: 0.4, seconds: 6 } },
  },
  sunheartOrb: {
    name: 'Sunheart orb',
    stock: 'grand',
    gold: 1800,
    parts: ['starCharm', 'moonWell'],
    stats: { intellect: 110, manaPerSecond: 16, abilityPower: 1.6 },
  },
  timelessCrown: {
    name: 'Timeless crown',
    stock: 'grand',
    gold: 1800,
    parts: ['greatHourglass', 'starCharm'],
    stats: { intellect: 120, manaPerSecond: 16, cooldownReduction: 0.3 },
  },
  castleShield: {
    name: 'Castle shield',
    stock: 'grand',
    gold: 1920,
    parts: ['dragonMail', 'titanHide'],
    stats: { health: 1600, armour: 160 },
  },
  mailOfSpikes: {
    name: 'Mail of spikes',
    stock: 'grand',
    gold: 1800,
    parts: ['dragonMail', 'colossusBelt'],
    stats: { strength: 100, armour: 120, thorns: 120 },
  },
  greatScythe: {
    name: 'Great scythe',
    stock: 'grand',
    gold: 1800,
    parts: ['warforgedBlade', 'allSeeingLens'],
    stats: { damage: 130, agility: 40, critChance: 0.25, cleave: 0.4 },
  },
} satisfies Record<string, Item>;

export type ItemId = keyof typeof ITEMS;
