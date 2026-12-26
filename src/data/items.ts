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
  /** Fraction of ability damage returned as health. Only abilities give this; items use `spellLeech`. */
  abilityLeech?: number;
  /** The same from an item: in full from the first monster struck at once, half from the second, a third from the third. Only the best item counts. */
  spellLeech?: number;
  /** Added to every strike of an ability that does damage, however quickly they come. Ability power does not raise it. */
  spellDamage?: number;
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
  /** And this fraction of the blow itself, as it was before armour softened it. Does not grow with ability power. */
  thornsShare?: number;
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
/** For this long after buying something it can be given back for all that was paid. */
export const RETURN_SECONDS = 10;
/** However much a hero carries, abilities never recover faster than this allows. */
export const MOST_COOLDOWN_REDUCTION = 0.5;
/** Attacks a second that count in full. Beyond that each more adds less, and never past the most there can be. */
export const ATTACKS_A_SECOND = { inFull: 3, most: 6 };
/** How many times its usual damage a critical hit does. */
export const CRITICAL_DAMAGE = 2;

/** What a boss may leave each hero, by primary attribute. `close` is only for those who fight close up. All cost about 150. */
export const SPOILS = {
  strength: ['ironBlade', 'quickGloves', 'oxBelt'],
  agility: ['ironBlade', 'quickGloves', 'hunterBand'],
  intellect: ['glassCharm', 'moonDew', 'hourglass'],
  close: ['ringMail'],
} as const;

/** The third boss leaves one of these instead, and the fourth what the middle shop makes of one. */
export const RICH_SPOILS = {
  strength: ['giantHammer', 'stoneHeart', 'thirstingBlade'],
  agility: ['hawkCloak', 'splitter', 'thirstingBlade'],
  intellect: ['deepRobe', 'sageBand', 'kindledOrb'],
  close: ['thornMail', 'towerShield', 'reapingAxe'],
} as const;

export const ITEMS = {
  healingPotion: { name: 'Healing potion', gold: 40, potion: { health: 150 } },
  manaPotion: { name: 'Mana potion', gold: 35, potion: { mana: 100 } },

  ironBlade: { name: 'Iron blade', gold: 150, stats: { damage: 6 } },
  thickHide: { name: 'Thick hide', gold: 140, stats: { health: 70 } },
  quickGloves: { name: 'Quick gloves', gold: 150, stats: { attackSpeed: 0.11 } },
  lightBoots: { name: 'Light boots', gold: 120, stats: { speed: 19 } },
  oxBelt: { name: 'Ox belt', gold: 150, stats: { strength: 5 } },
  hunterBand: { name: 'Hunter band', gold: 150, stats: { agility: 5 } },
  glassCharm: { name: 'Glass charm', gold: 150, stats: { intellect: 6 } },
  warmMoss: { name: 'Warm moss', gold: 160, stats: { healthPerSecond: 1.1 } },
  moonDew: { name: 'Moon dew', gold: 150, stats: { manaPerSecond: 1.1 } },
  ringMail: { name: 'Ring mail', gold: 150, stats: { armour: 15 } },
  hourglass: { name: 'Hourglass', gold: 160, stats: { cooldownReduction: 0.06 } },

  keenLens: { name: 'Keen lens', gold: 160, stats: { critChance: 0.08 } },

  splitter: {
    name: 'Splitter',
    gold: 150,
    parts: ['ironBlade', 'quickGloves'],
    stats: { damage: 12, attackSpeed: 0.19 },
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
    stats: { strength: 6, health: 90, healthPerSecond: 3 },
  },
  deepRobe: {
    name: 'Deep robe',
    gold: 160,
    parts: ['glassCharm', 'thickHide'],
    stats: { intellect: 12, health: 85, manaPerSecond: 1.5, abilityPower: 0.15 },
  },
  galeStriders: {
    name: 'Gale striders',
    gold: 110,
    parts: ['lightBoots', 'quickGloves'],
    stats: { speed: 34, attackSpeed: 0.19 },
  },
  giantHammer: {
    name: 'Giant hammer',
    gold: 150,
    parts: ['ironBlade', 'oxBelt'],
    stats: { strength: 9, damage: 9 },
  },
  hawkCloak: {
    name: 'Hawk cloak',
    gold: 150,
    parts: ['hunterBand', 'quickGloves'],
    stats: { agility: 11, attackSpeed: 0.15 },
  },
  threefoldRing: {
    name: 'Threefold ring',
    gold: 120,
    parts: ['oxBelt', 'hunterBand', 'glassCharm'],
    stats: { strength: 8, agility: 8, intellect: 8 },
  },
  frostEdge: {
    name: 'Frost edge',
    gold: 140,
    parts: ['ironBlade', 'glassCharm'],
    stats: { intellect: 8, damage: 8 },
    onHit: { slow: { toSpeed: 0.81, seconds: 2 } },
  },
  stormRod: {
    name: 'Storm rod',
    gold: 150,
    parts: ['quickGloves', 'glassCharm'],
    stats: { intellect: 8, attackSpeed: 0.15 },
    onHit: { lightning: { chance: 0.2, damage: 34, targets: 3, hop: 130 } },
  },
  hexKnife: {
    name: 'Hex knife',
    gold: 150,
    parts: ['ironBlade', 'hunterBand'],
    stats: { agility: 7, damage: 8 },
    onHit: { vulnerable: { chance: 0.2, more: 0.11, seconds: 4 } },
  },
  // Its partner is the Sage band: one makes spells stronger, the other makes them come sooner, and both give mana back.
  kindledOrb: {
    name: 'Kindled orb',
    gold: 150,
    parts: ['glassCharm', 'moonDew'],
    stats: { intellect: 9, manaPerSecond: 2.3, abilityPower: 0.3 },
  },
  sageBand: {
    name: 'Sage band',
    gold: 150,
    parts: ['hourglass', 'glassCharm'],
    stats: { intellect: 11, manaPerSecond: 2.3, cooldownReduction: 0.11 },
  },
  // To abilities what the Thirsting blade is to attacks. It gives abilities as much damage as the blade gives attacks.
  moonSickle: {
    name: 'Moon sickle',
    gold: 150,
    parts: ['moonDew', 'ironBlade'],
    stats: { manaPerSecond: 1.5, spellDamage: 12, spellLeech: 0.15 },
  },

  towerShield: {
    name: 'Tower shield',
    gold: 160,
    parts: ['ringMail', 'thickHide'],
    stats: { health: 105, armour: 34 },
  },
  thornMail: {
    name: 'Thorn mail',
    gold: 150,
    parts: ['ringMail', 'oxBelt'],
    stats: { strength: 7, armour: 23, thorns: 4, thornsShare: 0.3 },
  },

  // Cleave and critical hits are never on one item, as together they are too much. Neither is an on-hit effect.
  reapingAxe: {
    name: 'Reaping axe',
    gold: 150,
    parts: ['ironBlade', 'oxBelt'],
    stats: { strength: 6, damage: 8, cleave: 0.19 },
  },
  tigerFang: {
    name: 'Tiger fang',
    gold: 150,
    parts: ['keenLens', 'hunterBand'],
    stats: { agility: 8, critChance: 0.09 },
  },

  // --- Tomes: gold still counts for something once every slot is full ---
  // A point costs about 30 gold in a basic item, 34 in a grand one, and 80 here, so that slots are filled first.
  tomeOfStrength: { name: 'Tome of strength', gold: 320, tome: { strength: 4 } },
  tomeOfAgility: { name: 'Tome of agility', gold: 320, tome: { agility: 4 } },
  tomeOfIntellect: { name: 'Tome of intellect', gold: 320, tome: { intellect: 4 } },
  // The same price a point, to save pressing the button so often.
  greatTomeOfStrength: { name: 'Great tome of strength', gold: 1600, tome: { strength: 20 } },
  greatTomeOfAgility: { name: 'Great tome of agility', gold: 1600, tome: { agility: 20 } },
  greatTomeOfIntellect: { name: 'Great tome of intellect', gold: 1600, tome: { intellect: 20 } },

  // --- The middle shop: every basic combined item made about three times as strong ---
  // Each is made from the plain one, so it needs no further slot and nothing is lost by selling.
  strongHealingPotion: { name: 'Strong healing potion', stock: 'middle', gold: 100, potion: { health: 500 } },
  strongManaPotion: { name: 'Strong mana potion', stock: 'middle', gold: 90, potion: { mana: 330 } },

  warHammer: {
    name: 'War hammer',
    stock: 'middle',
    gold: 1000,
    parts: ['giantHammer'],
    stats: { strength: 27, damage: 27 },
  },
  kestrelCloak: {
    name: 'Kestrel cloak',
    stock: 'middle',
    gold: 1000,
    parts: ['hawkCloak'],
    stats: { agility: 32, attackSpeed: 0.45 },
  },
  runedRobe: {
    name: 'Runed robe',
    stock: 'middle',
    gold: 1000,
    parts: ['deepRobe'],
    stats: { intellect: 35, health: 250, manaPerSecond: 3.8, abilityPower: 0.3 },
  },
  twinCleaver: {
    name: 'Twin cleaver',
    stock: 'middle',
    gold: 1000,
    parts: ['splitter'],
    stats: { damage: 34, attackSpeed: 0.53 },
  },
  bloodletter: {
    name: 'Bloodletter',
    stock: 'middle',
    gold: 1000,
    parts: ['thirstingBlade'],
    stats: { damage: 34, healthPerSecond: 3.8 },
    onHit: { leech: 0.18 },
  },
  ironHeart: {
    name: 'Iron heart',
    stock: 'middle',
    gold: 1000,
    parts: ['stoneHeart'],
    stats: { strength: 19, health: 285, healthPerSecond: 9.8 },
  },
  wardenShield: {
    name: 'Warden shield',
    stock: 'middle',
    gold: 1000,
    parts: ['towerShield'],
    stats: { health: 340, armour: 60 },
  },
  barbedMail: {
    name: 'Barbed mail',
    stock: 'middle',
    gold: 1000,
    parts: ['thornMail'],
    stats: { strength: 21, armour: 45, thorns: 12, thornsShare: 0.7 },
  },
  blazingOrb: {
    name: 'Blazing orb',
    stock: 'middle',
    gold: 1000,
    parts: ['kindledOrb'],
    stats: { intellect: 29, manaPerSecond: 6, abilityPower: 0.68 },
  },
  seerBand: {
    name: 'Seer band',
    stock: 'middle',
    gold: 1000,
    parts: ['sageBand'],
    stats: { intellect: 32, manaPerSecond: 6, cooldownReduction: 0.15 },
  },
  crimsonSickle: {
    name: 'Crimson sickle',
    stock: 'middle',
    gold: 1000,
    parts: ['moonSickle'],
    stats: { manaPerSecond: 4, spellDamage: 34, spellLeech: 0.17 },
  },
  harvestAxe: {
    name: 'Harvest axe',
    stock: 'middle',
    gold: 1000,
    parts: ['reapingAxe'],
    stats: { strength: 18, damage: 23, cleave: 0.24 },
  },
  sabreFang: {
    name: 'Sabre fang',
    stock: 'middle',
    gold: 1000,
    parts: ['tigerFang'],
    stats: { agility: 23, critChance: 0.15 },
  },
  squallStriders: {
    name: 'Squall striders',
    stock: 'middle',
    gold: 1000,
    parts: ['galeStriders'],
    stats: { speed: 50, attackSpeed: 0.45 },
  },
  triuneRing: {
    name: 'Triune ring',
    stock: 'middle',
    gold: 1000,
    parts: ['threefoldRing'],
    stats: { strength: 24, agility: 24, intellect: 24 },
  },
  rimeEdge: {
    name: 'Rime edge',
    stock: 'middle',
    gold: 1000,
    parts: ['frostEdge'],
    stats: { intellect: 24, damage: 24 },
    onHit: { slow: { toSpeed: 0.71, seconds: 2.5 } },
  },
  tempestRod: {
    name: 'Tempest rod',
    stock: 'middle',
    gold: 1000,
    parts: ['stormRod'],
    stats: { intellect: 24, attackSpeed: 0.45 },
    onHit: { lightning: { chance: 0.25, damage: 105, targets: 4, hop: 145 } },
  },
  baneKnife: {
    name: 'Bane knife',
    stock: 'middle',
    gold: 1000,
    parts: ['hexKnife'],
    stats: { agility: 21, damage: 24 },
    onHit: { vulnerable: { chance: 0.27, more: 0.2, seconds: 5 } },
  },

  // --- The grand shop: about ten times as strong as the basic shop, for twelve times the gold ---
  // A combined item is made from the middle shop's version, one plain thing from here, and a fee.
  // Speed, armour, leech, slows and cooldowns cannot sensibly be ten times as strong, so
  // items with those have more of something else.
  greatHealingPotion: { name: 'Great healing potion', stock: 'grand', gold: 200, potion: { health: 1500 } },
  greatManaPotion: { name: 'Great mana potion', stock: 'grand', gold: 175, potion: { mana: 1000 } },

  warforgedBlade: { name: 'Warforged blade', stock: 'grand', gold: 1800, stats: { damage: 60 } },
  titanHide: { name: 'Titan hide', stock: 'grand', gold: 1680, stats: { health: 675 } },
  tempestGloves: { name: 'Tempest gloves', stock: 'grand', gold: 1800, stats: { attackSpeed: 1.13 } },
  skywardBoots: { name: 'Skyward boots', stock: 'grand', gold: 1440, stats: { speed: 45, agility: 26 } },
  colossusBelt: { name: 'Colossus belt', stock: 'grand', gold: 1800, stats: { strength: 53 } },
  falconBand: { name: 'Falcon band', stock: 'grand', gold: 1800, stats: { agility: 53 } },
  starCharm: { name: 'Star charm', stock: 'grand', gold: 1800, stats: { intellect: 60 } },
  worldMoss: { name: 'World moss', stock: 'grand', gold: 1920, stats: { healthPerSecond: 11 } },
  moonWell: { name: 'Moon well', stock: 'grand', gold: 1800, stats: { manaPerSecond: 9 } },
  dragonMail: { name: 'Dragon mail', stock: 'grand', gold: 1800, stats: { armour: 53, health: 190 } },
  greatHourglass: { name: 'Great hourglass', stock: 'grand', gold: 1920, stats: { intellect: 34, cooldownReduction: 0.15 } },

  allSeeingLens: { name: 'All-seeing lens', stock: 'grand', gold: 1920, stats: { agility: 30, critChance: 0.19 } },

  worldSplitter: {
    name: 'World splitter',
    stock: 'grand',
    gold: 2150,
    parts: ['twinCleaver', 'warforgedBlade'],
    stats: { damage: 95, attackSpeed: 1.35 },
  },
  vampireBlade: {
    name: 'Vampire blade',
    stock: 'grand',
    gold: 2150,
    parts: ['bloodletter', 'warforgedBlade'],
    stats: { damage: 128, healthPerSecond: 11 },
    onHit: { leech: 0.3 },
  },
  mountainHeart: {
    name: 'Mountain heart',
    stock: 'grand',
    gold: 2360,
    parts: ['ironHeart', 'worldMoss'],
    stats: { strength: 60, health: 900, healthPerSecond: 30 },
  },
  archmageRobe: {
    name: 'Archmage robe',
    stock: 'grand',
    gold: 2270,
    parts: ['runedRobe', 'titanHide'],
    stats: { intellect: 83, health: 925, manaPerSecond: 7.5, abilityPower: 0.6 },
  },
  cycloneStriders: {
    name: 'Cyclone striders',
    stock: 'grand',
    gold: 1380,
    parts: ['squallStriders', 'tempestGloves'],
    stats: { agility: 45, speed: 68, attackSpeed: 1.88 },
  },
  titanHammer: {
    name: 'Titan hammer',
    stock: 'grand',
    gold: 2150,
    parts: ['warHammer', 'colossusBelt'],
    stats: { strength: 90, damage: 90 },
  },
  eagleMantle: {
    name: 'Eagle mantle',
    stock: 'grand',
    gold: 2150,
    parts: ['kestrelCloak', 'falconBand'],
    stats: { agility: 105, attackSpeed: 1.5 },
  },
  crownOfThree: {
    name: 'Crown of three',
    stock: 'grand',
    gold: 3470,
    parts: ['triuneRing', 'colossusBelt'],
    stats: { strength: 83, agility: 83, intellect: 83 },
  },
  winterEdge: {
    name: 'Winter edge',
    stock: 'grand',
    gold: 2040,
    parts: ['rimeEdge', 'warforgedBlade'],
    stats: { intellect: 85, damage: 85 },
    onHit: { slow: { toSpeed: 0.62, seconds: 3 } },
  },
  thunderRod: {
    name: 'Thunder rod',
    stock: 'grand',
    gold: 2150,
    parts: ['tempestRod', 'starCharm'],
    stats: { intellect: 85, attackSpeed: 1.5 },
    onHit: { lightning: { chance: 0.3, damage: 338, targets: 5, hop: 160 } },
  },
  doomKnife: {
    name: 'Doom knife',
    stock: 'grand',
    gold: 2150,
    parts: ['baneKnife', 'falconBand'],
    stats: { agility: 75, damage: 83 },
    onHit: { vulnerable: { chance: 0.35, more: 0.3, seconds: 6 } },
  },
  sunheartOrb: {
    name: 'Sunheart orb',
    stock: 'grand',
    gold: 2150,
    parts: ['blazingOrb', 'starCharm'],
    stats: { intellect: 90, manaPerSecond: 12, abilityPower: 1.2 },
  },
  timelessCrown: {
    name: 'Timeless crown',
    stock: 'grand',
    gold: 2260,
    parts: ['seerBand', 'starCharm'],
    stats: { intellect: 95, manaPerSecond: 12, cooldownReduction: 0.23 },
  },
  eclipseSickle: {
    name: 'Eclipse sickle',
    stock: 'grand',
    gold: 2150,
    parts: ['crimsonSickle', 'moonWell'],
    stats: { manaPerSecond: 14, spellDamage: 128, spellLeech: 0.2 },
  },
  castleShield: {
    name: 'Castle shield',
    stock: 'grand',
    gold: 2270,
    parts: ['wardenShield', 'titanHide'],
    stats: { health: 1200, armour: 120 },
  },
  mailOfSpikes: {
    name: 'Mail of spikes',
    stock: 'grand',
    gold: 2150,
    parts: ['barbedMail', 'colossusBelt'],
    stats: { strength: 75, armour: 90, thorns: 35, thornsShare: 1.3 },
  },
  greatScythe: {
    name: 'Great scythe',
    stock: 'grand',
    gold: 2150,
    parts: ['harvestAxe', 'colossusBelt'],
    stats: { strength: 72, damage: 68, cleave: 0.3 },
  },
  direFang: {
    name: 'Dire fang',
    stock: 'grand',
    gold: 2260,
    parts: ['sabreFang', 'falconBand'],
    stats: { agility: 94, critChance: 0.23 },
  },
} satisfies Record<string, Item>;

export type ItemId = keyof typeof ITEMS;
