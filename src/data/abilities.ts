// Every ability, described entirely by its numbers. A list has one entry per rank.
// An ability does everything it has a field for, so new ones can be mixed from these.

export interface Ability {
  name: string;
  text: string;
  mana: number;
  cooldownSeconds: number;
  /** Hero level needed for each rank. Its length is the number of ranks. */
  levelNeeded: number[];
  /** Cast at a chosen place up to this far away. Without it, cast on the spot. */
  castRange?: number;
  /** Everything below that touches monsters reaches this far from the centre. */
  radius?: number;
  damage?: number[];
  stunSeconds?: number[];
  slow?: { toSpeed: number; seconds: number[] };
  /** Repeats the damage where it was cast, instead of dealing it once. */
  pulses?: { count: number; everySeconds: number };
  shield?: { amount: number[]; seconds: number };
  heal?: number[];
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
} satisfies Record<string, Ability>;

export type AbilityId = keyof typeof ABILITIES;
