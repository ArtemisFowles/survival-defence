import type { ItemStats } from './items';
import type { SummonId } from './summons';

// Every ability, described entirely by its numbers. A list has one entry per rank.
// An ability does everything it has a field for, so new ones can be mixed from these.

export interface Ability {
  name: string;
  text: string;
  mana: number;
  cooldownSeconds: number;
  /** Hero level needed for each rank. Its length is the number of ranks. */
  levelNeeded: number[];
  /**
   * Cast at a chosen place up to this far away. Without it, cast on the spot. The
   * hero walks into range first, except for lines and dashes, which only need a direction.
   */
  castRange?: number;

  // --- What it touches ---
  /** Monsters this close to the centre. */
  radius?: number;
  /** Monsters in a strip this wide, from the hero to the end of the cast range or dash. */
  line?: { width: number };
  /** Jumps from monster to monster, starting with the one nearest the chosen place. */
  chain?: { targets: number[]; hop: number };

  // --- What it does to them ---
  damage?: number[];
  stunSeconds?: number[];
  slow?: { toSpeed: number; seconds: number[] };
  /** Drags them to the hero, unless a wall is in the way. */
  pull?: true;
  /**
   * Repeats its damage and slow instead of dealing them once, where it was cast or
   * around the hero as it moves. A stun still comes once, at the start.
   */
  pulses?: { count: number; everySeconds: number; follows?: true };

  // --- What it does for the hero ---
  /** Moves the hero to the chosen place. After a leap, the rest happens on landing. */
  dash?: 'leap' | 'through' | 'blink';
  shield?: { amount: number[]; seconds: number };
  heal?: number[];
  /** Adds these for a while, just as an item would. */
  buff?: { seconds: number[]; stats: ItemStats[] };
  /** Monsters lose sight of the hero until it attacks or casts. The first attack does extra damage. */
  hide?: { seconds: number[]; ambush: number[] };
  summon?: { kind: SummonId; count: number[] };
}

const BASIC = [1, 3, 5, 7];
const ULTIMATE = [6, 9, 12];

export const ABILITIES = {
  sweep: {
    name: 'Sweep',
    text: 'Strikes everything around you.',
    mana: 35,
    cooldownSeconds: 6,
    levelNeeded: BASIC,
    radius: 105,
    damage: [45, 75, 105, 135],
  },
  stomp: {
    name: 'Stomp',
    text: 'Stuns everything around you.',
    mana: 40,
    cooldownSeconds: 14,
    levelNeeded: BASIC,
    radius: 130,
    damage: [15, 25, 35, 45],
    stunSeconds: [1.5, 2, 2.5, 3],
  },
  guard: {
    name: 'Guard',
    text: 'A shield that takes damage for you.',
    mana: 45,
    cooldownSeconds: 18,
    levelNeeded: BASIC,
    shield: { amount: [90, 150, 210, 270], seconds: 8 },
  },
  quake: {
    name: 'Quake',
    text: 'Breaks the ground: heavy damage and a stun over a wide area.',
    mana: 100,
    cooldownSeconds: 75,
    levelNeeded: ULTIMATE,
    radius: 240,
    damage: [220, 330, 440],
    stunSeconds: [2, 2.5, 3],
  },
  blast: {
    name: 'Blast shot',
    text: 'An arrow that explodes where it lands.',
    mana: 40,
    cooldownSeconds: 6,
    levelNeeded: BASIC,
    castRange: 420,
    radius: 90,
    damage: [45, 70, 95, 120],
  },
  frost: {
    name: 'Frost',
    text: 'Slows everything in an area.',
    mana: 35,
    cooldownSeconds: 12,
    levelNeeded: BASIC,
    castRange: 420,
    radius: 125,
    slow: { toSpeed: 0.45, seconds: [3, 4, 5, 6] },
  },
  mend: {
    name: 'Mend',
    text: 'Heals you at once.',
    mana: 55,
    cooldownSeconds: 22,
    levelNeeded: BASIC,
    heal: [80, 130, 180, 230],
  },
  storm: {
    name: 'Arrow storm',
    text: 'Arrows rain on a wide area for 4 seconds.',
    mana: 110,
    cooldownSeconds: 75,
    levelNeeded: ULTIMATE,
    castRange: 500,
    radius: 170,
    damage: [40, 55, 70],
    pulses: { count: 8, everySeconds: 0.5 },
  },

  // --- Warbrand ---
  chains: {
    name: 'Iron chains',
    text: 'Drags everything around you into reach.',
    mana: 30,
    cooldownSeconds: 13,
    levelNeeded: BASIC,
    radius: 240,
    pull: true,
    damage: [30, 50, 70, 90],
    slow: { toSpeed: 0.6, seconds: [1.5, 2, 2.5, 3] },
  },
  leap: {
    name: 'Crushing leap',
    text: 'Leaps to a place and lands hard. Can clear walls.',
    mana: 35,
    cooldownSeconds: 11,
    levelNeeded: BASIC,
    castRange: 330,
    dash: 'leap',
    radius: 110,
    damage: [50, 80, 110, 140],
    stunSeconds: [0.6, 0.8, 1, 1.2],
  },
  bloodrage: {
    name: 'Blood rage',
    text: 'Attacks faster and heals from every blow.',
    mana: 30,
    cooldownSeconds: 18,
    levelNeeded: BASIC,
    buff: {
      seconds: [7, 7, 8, 8],
      stats: [
        { attackSpeed: 0.3, lifeSteal: 0.15 },
        { attackSpeed: 0.45, lifeSteal: 0.2 },
        { attackSpeed: 0.6, lifeSteal: 0.25 },
        { attackSpeed: 0.75, lifeSteal: 0.3 },
      ],
    },
  },
  sunder: {
    name: 'Sunder',
    text: 'Splits the ground in a long line, stunning all it hits.',
    mana: 85,
    cooldownSeconds: 65,
    levelNeeded: ULTIMATE,
    castRange: 480,
    line: { width: 140 },
    damage: [260, 390, 520],
    stunSeconds: [1.5, 2, 2.5],
  },

  // --- Nightblade ---
  flicker: {
    name: 'Flicker strike',
    text: 'Dashes through everything in the way, cutting it.',
    mana: 30,
    cooldownSeconds: 7,
    levelNeeded: BASIC,
    castRange: 280,
    dash: 'through',
    line: { width: 90 },
    damage: [45, 75, 105, 135],
  },
  knives: {
    name: 'Fan of knives',
    text: 'Throws knives all around that also slow.',
    mana: 35,
    cooldownSeconds: 9,
    levelNeeded: BASIC,
    radius: 160,
    damage: [35, 60, 85, 110],
    slow: { toSpeed: 0.6, seconds: [2, 2.5, 3, 3.5] },
  },
  vanish: {
    name: 'Vanish',
    text: 'Monsters lose sight of you. Your next attack hits much harder and reveals you.',
    mana: 40,
    cooldownSeconds: 18,
    levelNeeded: BASIC,
    hide: { seconds: [4, 5, 6, 7], ambush: [70, 120, 170, 220] },
    buff: { seconds: [4, 5, 6, 7], stats: [{ speed: 40 }, { speed: 50 }, { speed: 60 }, { speed: 70 }] },
  },
  cuts: {
    name: 'Thousand cuts',
    text: 'A storm of blades that moves with you.',
    mana: 90,
    cooldownSeconds: 70,
    levelNeeded: ULTIMATE,
    radius: 150,
    damage: [35, 50, 65],
    pulses: { count: 12, everySeconds: 0.3, follows: true },
    buff: { seconds: [3.6, 3.6, 3.6], stats: [{ speed: 60, lifeSteal: 0.2 }, { speed: 60, lifeSteal: 0.25 }, { speed: 60, lifeSteal: 0.3 }] },
  },

  // --- Stormcaller ---
  fork: {
    name: 'Forked lightning',
    text: 'A bolt that jumps from one monster to the next.',
    mana: 45,
    cooldownSeconds: 6,
    levelNeeded: BASIC,
    castRange: 400,
    chain: { targets: [4, 5, 6, 7], hop: 170 },
    damage: [45, 70, 95, 120],
  },
  field: {
    name: 'Static field',
    text: 'Crackling ground that keeps hurting and slowing.',
    mana: 55,
    cooldownSeconds: 14,
    levelNeeded: BASIC,
    castRange: 400,
    radius: 125,
    damage: [12, 19, 26, 33],
    slow: { toSpeed: 0.55, seconds: [0.8, 0.8, 0.8, 0.8] },
    pulses: { count: 8, everySeconds: 0.5 },
  },
  blink: {
    name: 'Blink',
    text: 'Appears somewhere else at once, with a short shield. Can pass walls.',
    mana: 50,
    cooldownSeconds: 15,
    levelNeeded: BASIC,
    castRange: 340,
    dash: 'blink',
    shield: { amount: [40, 80, 120, 160], seconds: 4 },
  },
  tempest: {
    name: 'Tempest',
    text: 'Lightning strikes all around you, wherever you go.',
    mana: 140,
    cooldownSeconds: 75,
    levelNeeded: ULTIMATE,
    radius: 230,
    damage: [36, 50, 64],
    pulses: { count: 12, everySeconds: 0.5, follows: true },
  },

  // --- Wildkeeper ---
  thorns: {
    name: 'Thorn wave',
    text: 'Thorns burst up in a line, hurting and slowing.',
    mana: 45,
    cooldownSeconds: 7,
    levelNeeded: BASIC,
    castRange: 400,
    line: { width: 100 },
    damage: [40, 65, 90, 115],
    slow: { toSpeed: 0.55, seconds: [2, 2.5, 3, 3.5] },
  },
  regrowth: {
    name: 'Regrowth',
    text: 'Heals you steadily.',
    mana: 55,
    cooldownSeconds: 16,
    levelNeeded: BASIC,
    buff: {
      seconds: [7, 7, 7, 7],
      stats: [{ healthPerSecond: 13 }, { healthPerSecond: 20 }, { healthPerSecond: 27 }, { healthPerSecond: 34 }],
    },
  },
  treants: {
    name: 'Wake the wood',
    text: 'Calls treants to hold a spot. They grow stronger with your level.',
    mana: 75,
    cooldownSeconds: 26,
    levelNeeded: BASIC,
    castRange: 350,
    summon: { kind: 'treant', count: [1, 2, 3, 4] },
  },
  roots: {
    name: 'Grasping roots',
    text: 'Roots hold and crush everything in a wide area.',
    mana: 140,
    cooldownSeconds: 80,
    levelNeeded: ULTIMATE,
    castRange: 480,
    radius: 220,
    stunSeconds: [2.5, 3.2, 4],
    damage: [38, 52, 66],
    pulses: { count: 8, everySeconds: 0.5 },
  },
} satisfies Record<string, Ability>;

export type AbilityId = keyof typeof ABILITIES;
