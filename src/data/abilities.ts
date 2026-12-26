import type { ItemStats } from './items';
import type { SummonId } from './summons';

// Every ability, described entirely by its numbers. A list has one entry per rank.
// An ability does everything it has a field for, so new ones can be mixed from these.

/** What a passive or a buff can add: anything an item can, and these. */
export interface AbilityStats extends ItemStats {
  /** Attacks also deal this fraction of their damage to monsters beside the target. */
  cleave?: number;
  /** Attacks, and the blows of a ride, also deal this fraction of their damage to monsters behind the target, in a wedge as in `PIERCE`. */
  pierce?: number;
  /** Attacks also go to this many other monsters in reach. */
  moreTargets?: number;
  /** Added to `EXTRA_ARROW`, the share of its damage that each of those takes. */
  extraArrow?: number;
  /** 0.05 means attacks are 5% faster on a monster for each mark the hero has left on it. */
  frenzy?: number;
  /** 0.1 means the hero takes 10% less damage. */
  toughness?: number;
  /** Damage a second to everything close by, all the time. Grows with ability power. */
  burn?: number;
  /** 0.15 means 15% of blows and shots miss the hero. */
  evasion?: number;
  /** 0.1 means attacks, and the hero's notice, reach 10% further. */
  reach?: number;
  /** 0.05 means each ability cast makes those that follow soon after 5% stronger. */
  flow?: number;
  /** 0.3 means everything the hero does to monsters, by any means, does 30% more damage. */
  allDamage?: number;
  /** Fraction of all that damage returned as health. */
  allLeech?: number;
  /** 0.1 means healing by a tenth of full health a second. The same whatever the ability power. */
  healthShare?: number;
  manaPerKill?: number;
  /** 0.3 means attacks do 30% more damage at the hero's full reach, and less of that the closer the target. */
  farDamage?: number;
}

/** How far to the side a cleaving blow reaches from its target. */
export const CLEAVE_REACH = 70;
/** The wedge that `pierce` opens behind the target: how wide, and how far beyond the target. */
export const PIERCE = { degrees: 45, reach: 200 };
/** What each extra arrow deals, as a fraction of the main one. Extra arrows only do damage. */
export const EXTRA_ARROW = 0.6;
/** How far out from the hero's body `burn` reaches, and how often it strikes. */
export const BURN = { radius: 110, everySeconds: 0.5 };
export const MOST_FRENZY = 10;
export const FLOW = { most: 5, seconds: 7 };

/** Turning into something else for as long as the buff lasts. */
export interface Form {
  /** The figure it is drawn as. */
  model: string;
  name: string;
  /** Takes the place of the hero's own. */
  attackRange: number;
  noticeRange: number;
  /** Its attacks fly at this speed, and any cleave bursts round where they land. */
  arrowSpeed: number;
  /** Multiplies how far out `burn` reaches, so that it can be used from as far away as the attacks. */
  burnReach: number;
  /** What Q and E do meanwhile, at the rank of the ability that did the changing. */
  abilities: string[];
}

/** The same at every rank, or one for each. */
export type PerRank = number | number[];
export const atRank = (value: PerRank, rank: number): number => (typeof value === 'number' ? value : value[rank]!);

export interface Ability {
  name: string;
  text: string;
  /** Always at work once learned, and never cast. One entry per rank. */
  passive?: AbilityStats[];
  mana: number;
  cooldownSeconds: number;
  /** Hero level needed for each rank. Its length is the number of ranks. */
  levelNeeded: number[];
  /**
   * Cast at a chosen place up to this far away. Without it, cast on the spot. The hero
   * walks into range first, except for lines, cones and dashes, which only need a direction.
   */
  castRange?: number;

  // --- What it touches ---
  /** Monsters this close to the centre. */
  radius?: number;
  /** Monsters in a strip this wide, from the hero to the end of the cast range or dash. */
  line?: { width: number };
  /** Monsters in a wedge this wide, from the hero to the end of the cast range. */
  cone?: { degrees: number };
  /** Aimed at one monster, not at a place. */
  single?: true;
  /** Jumps from monster to monster, starting with the one nearest the chosen place. */
  chain?: { targets: number[]; hop: number };

  // --- What it does to them ---
  damage?: number[];
  /** Adds this fraction of the hero's attack damage. 0.5 means half. */
  attackShare?: number[];
  stunSeconds?: number[];
  slow?: { toSpeed: PerRank; seconds: number[] };
  /** Their attacks do this fraction of their usual damage, and come at `pace` times their usual rate. */
  hamper?: { toDamage: PerRank; pace?: number; seconds: number };
  /** Each strike has this chance to set off the hero's on-hit effect, as an attack always does. */
  onHitChance?: number;
  /** Holds them where they are. They can still fight what is in reach. */
  rootSeconds?: number[];
  /** They take more damage from everything. 0.2 means 20% more. */
  weaken?: { more: number[]; seconds: number };
  /** Turns them all on the hero, whoever they were chasing. */
  taunt?: true;
  /** Drags them to the hero or to the middle, unless a wall is in the way. */
  pull?: 'toHero' | 'toMiddle';
  /**
   * Repeats its damage, slow and pull instead of doing them once, where it was cast or
   * around the hero as it moves. A stun still comes once, at the start.
   */
  pulses?: { count: number; everySeconds: number; follows?: true };
  /**
   * Leaves a ball this big that shoots at one monster at a time within `radius`, as a hero who fights from afar would. Monsters pay
   * it no attention, and blame nobody. `everySeconds` is the time between shots with up to `crowd` monsters in reach, then with up to
   * twice as many, and so on. Players are only told the first.
   */
  ball?: { size: number; seconds: number; shotSpeed: number; everySeconds: number[]; crowd: number };
  /** Goes on for as long as the key is held and there is mana or fury to feed it. */
  hold?: { perSecond: number; everySeconds: number; /** Times its usual speed. */ speed: number };

  /**
   * The hero stands still and pours it out for this long, `castRange` far, and can turn it meanwhile. Each strike goes to the
   * one monster closest to it, no further than `width` / 2 to the side.
   */
  beam?: { width: number; everySeconds: number; seconds: number[]; degreesPerSecond: number };

  // --- What it does for the hero ---
  /** Moves the hero to the chosen place. After a leap, the rest happens on landing. */
  dash?: 'leap' | 'through' | 'blink';
  /**
   * The hero goes along with the chain, one blow every so many seconds, and ends beside the last. Nothing can hurt it on the way.
   * It strikes as often as the chain has targets, coming back to the same monsters if there are fewer. `pierce` works on each blow.
   */
  ride?: { everySeconds: number };
  /** Takes this much damage, plus this fraction of the hero's full health. */
  shield?: { amount: number[]; ofHealth?: number[]; seconds: number };
  /** Only for heroes with fury: gains this much for each monster struck, up to the most. */
  fury?: { perMonster: number; most: number };
  /** Ready again this soon if it killed something. */
  againAfterKill?: number;
  /** Adds these for a while, just as an item would. */
  buff?: { seconds: number[]; stats: AbilityStats[]; /** The hero's attacks go on while it walks. */ onTheMove?: true };
  /** The buff goes to everyone on the hero's side in the area. Those called to fight only gain its healing. */
  shared?: true;
  /** For as long as the buff lasts. */
  form?: Form;
  /** `older` makes them as strong as if the hero were so many levels higher. */
  summon?: { kind: SummonId; count: number[]; older?: number[] };
}

// Together 28 ranks, for the 28 or so levels of a whole game. At every level there is at least one rank to spend its point on.
// The first four, and the first three of an ultimate, are what the game was balanced on. After them casters' damage climbs
// ever faster, to keep up with what attack items do for others, and most else only gently.
const BASIC = [1, 3, 5, 7, 10, 13, 16, 19];
const ULTIMATE = [6, 9, 12, 18];

export const ABILITIES = {
  sweep: {
    name: 'Sweep',
    text: 'Strikes everything around you.',
    mana: 20,
    cooldownSeconds: 5,
    levelNeeded: BASIC,
    radius: 105,
    damage: [23, 27, 30, 77, 99, 156, 203, 259],
    attackShare: [0.5, 0.55, 0.6, 0.7, 0.8, 0.9, 1, 1.1],
  },
  stomp: {
    name: 'Stomp',
    text: 'Stuns everything around you.',
    mana: 30,
    cooldownSeconds: 14,
    levelNeeded: BASIC,
    radius: 130,
    damage: [15, 25, 35, 45, 60, 80, 100, 125],
    stunSeconds: [1.5, 2, 2.5, 3, 3.2, 3.4, 3.6, 3.8],
  },
  guard: {
    name: 'Guard',
    text: 'A shield that takes damage for you.',
    mana: 45,
    cooldownSeconds: 18,
    levelNeeded: BASIC,
    shield: { amount: [90, 150, 210, 270, 310, 350, 395, 440], ofHealth: [0.1, 0.14, 0.18, 0.22, 0.24, 0.26, 0.28, 0.3], seconds: 8 },
  },
  quake: {
    name: 'Quake',
    text: 'Shockwaves roll out in front of you: heavy damage and a stun for everything they pass.',
    mana: 100,
    cooldownSeconds: 75,
    levelNeeded: ULTIMATE,
    castRange: 360,
    cone: { degrees: 80 },
    damage: [220, 330, 440, 600],
    stunSeconds: [2, 2.5, 3, 3.5],
  },
  volley: {
    name: 'Flurry',
    text: 'Looses a flurry of arrows that spreads out in front of you.',
    mana: 40,
    cooldownSeconds: 6,
    levelNeeded: BASIC,
    castRange: 340,
    cone: { degrees: 50 },
    damage: [26, 32, 38, 70, 95, 120, 150, 185],
    attackShare: [0.6, 0.65, 0.7, 0.95, 1.1, 1.2, 1.3, 1.4],
  },
  frost: {
    name: 'Frost',
    text: 'Slows everything in an area.',
    mana: 35,
    cooldownSeconds: 12,
    levelNeeded: BASIC,
    castRange: 420,
    radius: 125,
    slow: { toSpeed: [0.45, 0.45, 0.45, 0.45, 0.41, 0.37, 0.33, 0.3], seconds: [3, 4, 5, 6, 6.5, 7, 7.5, 8] },
  },
  farshot: {
    name: 'Long draw',
    text: 'You shoot further, and the further away the monster, the harder your arrows hit it.',
    mana: 0,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    passive: [
      { reach: 0.1, farDamage: 0.1 },
      { reach: 0.2, farDamage: 0.17 },
      { reach: 0.3, farDamage: 0.24 },
      { reach: 0.4, farDamage: 0.3 },
      { reach: 0.43, farDamage: 0.38 },
      { reach: 0.46, farDamage: 0.46 },
      { reach: 0.49, farDamage: 0.54 },
      { reach: 0.52, farDamage: 0.62 },
    ],
  },
  storm: {
    name: 'Arrow storm',
    text: 'Arrows rain on a wide area for 6 seconds.',
    mana: 110,
    cooldownSeconds: 90,
    levelNeeded: ULTIMATE,
    castRange: 500,
    radius: 170,
    damage: [40, 55, 70, 95],
    pulses: { count: 13, everySeconds: 0.5 },
  },

  // --- Berserker ---
  chains: {
    name: 'Iron chains',
    text: 'Drags everything around you into reach. Tangled in chain, their blows do half damage or less.',
    mana: 0,
    cooldownSeconds: 13,
    levelNeeded: BASIC,
    radius: 240,
    pull: 'toHero',
    damage: [10, 15, 20, 25, 35, 48, 62, 80],
    hamper: { toDamage: [0.5, 0.5, 0.5, 0.5, 0.46, 0.42, 0.38, 0.35], seconds: 5 },
    fury: { perMonster: 10, most: 40 },
  },
  whirlwind: {
    name: 'Whirlwind',
    text: 'Spin round and round, cutting everything close by and moving faster, until your fury runs out.',
    mana: 10,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    radius: 100,
    damage: [6, 9, 12, 15, 19, 24, 30, 36],
    attackShare: [0.16, 0.2, 0.24, 0.28, 0.31, 0.34, 0.37, 0.4],
    onHitChance: 1 / 3,
    hold: { perSecond: 22, everySeconds: 0.3, speed: 1.2 },
  },
  bloodrage: {
    name: 'Blood rage',
    text: 'Everything you do hurts more, and heals you.',
    mana: 20,
    cooldownSeconds: 30,
    levelNeeded: BASIC,
    buff: {
      seconds: [7, 7, 8, 8, 8.5, 9, 9.5, 10],
      stats: [
        { allDamage: 0.3, allLeech: 0.15 },
        { allDamage: 0.45, allLeech: 0.2 },
        { allDamage: 0.6, allLeech: 0.25 },
        { allDamage: 0.75, allLeech: 0.3 },
        { allDamage: 0.83, allLeech: 0.32 },
        { allDamage: 0.91, allLeech: 0.34 },
        { allDamage: 0.99, allLeech: 0.36 },
        { allDamage: 1.08, allLeech: 0.38 },
      ],
    },
  },
  leap: {
    name: 'Crushing leap',
    text: 'Leaps over everything and lands hard. Can clear walls.',
    mana: 15,
    cooldownSeconds: 70,
    levelNeeded: ULTIMATE,
    castRange: 400,
    dash: 'leap',
    radius: 120,
    damage: [240, 360, 480, 640],
    stunSeconds: [1.5, 2, 2.5, 3],
    fury: { perMonster: 10, most: 40 },
  },

  // --- Nightblade ---
  flicker: {
    name: 'Flicker strike',
    text: 'Dashes through everything in the way, cutting it. If that kills something, it is ready again almost at once.',
    mana: 15,
    cooldownSeconds: 7,
    againAfterKill: 1,
    levelNeeded: BASIC,
    castRange: 280,
    dash: 'through',
    line: { width: 90 },
    damage: [16, 22, 28, 58, 85, 110, 140, 175],
    attackShare: [0.4, 0.45, 0.5, 0.8, 0.95, 1.05, 1.15, 1.25],
  },
  knives: {
    name: 'Fan of knives',
    text: 'Throws knives all around that also slow.',
    mana: 35,
    cooldownSeconds: 9,
    levelNeeded: BASIC,
    radius: 160,
    damage: [35, 60, 85, 110, 140, 175, 215, 260],
    slow: { toSpeed: 0.6, seconds: [2, 2.5, 3, 3.5, 3.8, 4.1, 4.4, 4.7] },
  },
  evasion: {
    name: 'Evasion',
    text: 'Never quite where they strike. Some of the attacks on you miss.',
    mana: 0,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    passive: [{ evasion: 0.15 }, { evasion: 0.28 }, { evasion: 0.4 }, { evasion: 0.5 }, { evasion: 0.55 }, { evasion: 0.6 }, { evasion: 0.64 }, { evasion: 0.68 }],
  },
  cuts: {
    name: 'Thousand cuts',
    text: 'A storm of blades that moves with you.',
    mana: 90,
    cooldownSeconds: 70,
    levelNeeded: ULTIMATE,
    radius: 150,
    damage: [28, 40, 51, 72],
    attackShare: [0.25, 0.3, 0.35, 0.4],
    pulses: { count: 12, everySeconds: 0.3, follows: true },
    buff: { seconds: [3.6, 3.6, 3.6, 3.6], stats: [{ speed: 60, lifeSteal: 0.2 }, { speed: 60, lifeSteal: 0.25 }, { speed: 60, lifeSteal: 0.3 }, { speed: 60, lifeSteal: 0.36 }] },
  },

  // --- Stormcaller ---
  fork: {
    name: 'Forked lightning',
    text: 'A bolt that jumps from one monster to the next.',
    mana: 32,
    cooldownSeconds: 4,
    levelNeeded: BASIC,
    castRange: 400,
    chain: { targets: [4, 5, 6, 7, 8, 9, 10, 11], hop: 170 },
    damage: [34, 40, 46, 90, 122, 178, 216, 262],
  },
  field: {
    name: 'Static field',
    text: 'Crackling ground that keeps hurting and slowing.',
    mana: 45,
    cooldownSeconds: 10,
    levelNeeded: BASIC,
    castRange: 400,
    radius: 125,
    damage: [10, 15, 21, 26, 34, 45, 57, 72],
    slow: { toSpeed: 0.75, seconds: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8] },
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
    shield: { amount: [40, 80, 120, 160, 195, 230, 265, 300], seconds: 4 },
  },
  ball: {
    name: 'Ball lightning',
    text: 'Sets down a great ball of lightning that hurls bolts at whatever comes near, one after another. Monsters walk right past it.',
    mana: 140,
    cooldownSeconds: 75,
    levelNeeded: ULTIMATE,
    castRange: 400,
    radius: 210,
    damage: [28, 40, 53, 80],
    ball: { size: 28, seconds: 20, shotSpeed: 520, everySeconds: [0.3, 0.25, 0.2, 0.15, 0.1], crowd: 10 },
  },

  // --- Wildkeeper ---
  tangle: {
    name: 'Tangling roots',
    text: 'Roots sprawl out over the ground in front of you, crushing and slowing whatever walks through them.',
    mana: 40,
    cooldownSeconds: 15,
    levelNeeded: BASIC,
    castRange: 340,
    line: { width: 120 },
    damage: [4, 5, 7, 13, 20, 30, 39, 46],
    slow: { toSpeed: 0.5, seconds: [1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2] },
    pulses: { count: 11, everySeconds: 1 },
  },
  regrowth: {
    name: 'Regrowth',
    text: 'Heals you, your treants and any other friend in the area steadily.',
    mana: 50,
    cooldownSeconds: 14,
    levelNeeded: BASIC,
    castRange: 380,
    radius: 130,
    shared: true,
    buff: {
      seconds: [7, 7, 7, 7, 7, 7, 7, 7],
      // What it heals in all, spread over its seven seconds.
      stats: [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2].map((inAll) => ({ healthShare: inAll / 7 })),
    },
  },
  treants: {
    name: 'Wake the wood',
    text: 'Calls treants to hold a spot. They grow stronger with your level, and gain half of your health and 30% of your attack damage and attack speed, items included. Monsters close by turn on them. Use it again while they stand to send them somewhere else.',
    mana: 75,
    cooldownSeconds: 30,
    levelNeeded: BASIC,
    castRange: 350,
    summon: { kind: 'treant', count: [1, 2, 3, 4, 4, 4, 5, 6], older: [0, 0, 0, 0, 6, 12, 12, 18] },
  },
  roots: {
    name: 'Grasping roots',
    text: 'Roots hold and crush everything in a wide area.',
    mana: 140,
    cooldownSeconds: 80,
    levelNeeded: ULTIMATE,
    castRange: 480,
    radius: 220,
    stunSeconds: [2.5, 3.2, 4, 4.5],
    damage: [30, 42, 54, 82],
    pulses: { count: 8, everySeconds: 0.5 },
  },

  // --- Wyrmsworn ---
  cinder: {
    name: 'Cinder cleave',
    text: 'A great burning swing through everything in front of you.',
    mana: 35,
    cooldownSeconds: 6,
    levelNeeded: BASIC,
    castRange: 210,
    line: { width: 170 },
    damage: [25, 30, 32, 80, 103, 157, 205, 264],
    attackShare: [0.5, 0.55, 0.6, 0.7, 0.8, 0.9, 1, 1.1],
  },
  challenge: {
    name: 'Challenge',
    text: 'Turns every monster nearby on you, behind a shield of embers. Enraged, they strike faster but only half as hard.',
    mana: 40,
    cooldownSeconds: 15,
    levelNeeded: BASIC,
    radius: 280,
    taunt: true,
    hamper: { toDamage: 0.5, pace: 1.5, seconds: 7 },
    shield: { amount: [80, 130, 180, 230, 265, 300, 340, 380], ofHealth: [0.08, 0.11, 0.14, 0.17, 0.19, 0.21, 0.23, 0.25], seconds: 7 },
  },
  scales: {
    name: 'Burning scales',
    text: 'You take less damage, and everything close to you burns.',
    mana: 0,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    passive: [
      { toughness: 0.08, burn: 6 },
      { toughness: 0.13, burn: 10 },
      { toughness: 0.18, burn: 14 },
      { toughness: 0.23, burn: 18 },
      { toughness: 0.25, burn: 23 },
      { toughness: 0.27, burn: 29 },
      { toughness: 0.29, burn: 36 },
      { toughness: 0.31, burn: 44 },
    ],
  },
  dragon: {
    name: 'Dragon form',
    text: 'Become a dragon. Attacks turn to fireballs that burst among the crowd, your burning reaches twice as far, and Q and E become Fire breath and Wing beat, which cost nothing.',
    mana: 100,
    cooldownSeconds: 80,
    levelNeeded: ULTIMATE,
    buff: {
      seconds: [18, 20, 30, 40],
      stats: [
        { damage: 25, cleave: 0.6, toughness: 0.15, speed: 30, healthPerSecond: 8 },
        { damage: 45, cleave: 0.8, toughness: 0.2, speed: 40, healthPerSecond: 13 },
        { damage: 70, cleave: 1, toughness: 0.25, speed: 50, healthPerSecond: 18 },
        { damage: 105, cleave: 1.2, toughness: 0.29, speed: 60, healthPerSecond: 24 },
      ],
    },
    form: { model: 'dragon', name: 'Dragon', attackRange: 190, noticeRange: 240, arrowSpeed: 480, burnReach: 2, abilities: ['breath', 'wings'] },
  },
  breath: {
    name: 'Fire breath',
    text: 'Burns everything in a long, wide line.',
    mana: 0,
    cooldownSeconds: 4,
    levelNeeded: ULTIMATE,
    castRange: 380,
    line: { width: 170 },
    damage: [120, 190, 260, 370],
  },
  wings: {
    name: 'Wing beat',
    text: 'Leaps to a place on beating wings, stunning what it lands on. Can clear walls.',
    mana: 0,
    cooldownSeconds: 7,
    levelNeeded: ULTIMATE,
    castRange: 400,
    dash: 'leap',
    radius: 150,
    damage: [70, 110, 150, 210],
    stunSeconds: [1, 1.3, 1.6, 1.9],
  },

  // --- Tidebreaker ---
  anchor: {
    name: 'Anchor drop',
    text: 'Slams the anchor down on a place close by. Slow, heavy and wide.',
    mana: 40,
    cooldownSeconds: 7,
    levelNeeded: BASIC,
    castRange: 170,
    radius: 120,
    damage: [22, 28, 29, 75, 99, 156, 203, 259],
    attackShare: [0.5, 0.55, 0.6, 0.7, 0.8, 0.9, 1, 1.1],
  },
  undertow: {
    name: 'Undertow',
    text: 'Cold water holds monsters by the feet. They can still fight what they can reach.',
    mana: 40,
    cooldownSeconds: 13,
    levelNeeded: BASIC,
    castRange: 380,
    radius: 140,
    damage: [15, 25, 35, 45, 60, 78, 98, 120],
    rootSeconds: [2, 2.6, 3.2, 3.8, 4.1, 4.4, 4.7, 5],
  },
  swing: {
    name: 'Wide swing',
    text: 'Your attacks also hit monsters beside the one you strike.',
    mana: 0,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    passive: [{ cleave: 0.25 }, { cleave: 0.4 }, { cleave: 0.55 }, { cleave: 0.7 }, { cleave: 0.78 }, { cleave: 0.86 }, { cleave: 0.93 }, { cleave: 1 }],
  },
  maelstrom: {
    name: 'Maelstrom',
    text: 'A whirlpool goes with you, dragging monsters in and grinding them down.',
    mana: 100,
    cooldownSeconds: 75,
    levelNeeded: ULTIMATE,
    radius: 250,
    damage: [35, 50, 65, 90],
    pull: 'toHero',
    pulses: { count: 10, everySeconds: 0.6, follows: true },
  },

  // --- Duskhunter ---
  heartseeker: {
    name: 'Heartseeker',
    text: 'One very strong shot at the monster you choose.',
    mana: 35,
    cooldownSeconds: 6,
    levelNeeded: BASIC,
    castRange: 480,
    single: true,
    chain: { targets: [1, 1, 1, 1, 1, 1, 1, 1], hop: 0 },
    damage: [140, 235, 330, 425, 540, 670, 815, 980],
  },
  mark: {
    name: "Hunter's mark",
    text: 'Marks a group of monsters, which then take more damage from everything.',
    mana: 35,
    cooldownSeconds: 13,
    levelNeeded: BASIC,
    castRange: 450,
    radius: 150,
    weaken: { more: [0.15, 0.22, 0.29, 0.36, 0.4, 0.44, 0.48, 0.52], seconds: 7 },
    slow: { toSpeed: 0.8, seconds: [7, 7, 7, 7, 7, 7, 7, 7] },
  },
  split: {
    name: 'Split shot',
    text: 'You shoot at several monsters at once.',
    mana: 0,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    passive: [
      { moreTargets: 1 },
      { moreTargets: 2 },
      { moreTargets: 2, extraArrow: 0.1 },
      { moreTargets: 3, extraArrow: 0.1 },
      { moreTargets: 3, extraArrow: 0.2 },
      { moreTargets: 4, extraArrow: 0.2 },
      { moreTargets: 4, extraArrow: 0.3 },
      { moreTargets: 5, extraArrow: 0.3 },
    ],
  },
  bloodmoon: {
    name: 'Blood moon',
    text: 'The hunt is on: you shoot and move much faster, you shoot while moving, and every arrow heals you.',
    mana: 90,
    cooldownSeconds: 70,
    levelNeeded: ULTIMATE,
    buff: {
      seconds: [9, 10, 11, 12],
      onTheMove: true,
      stats: [
        { attackSpeed: 0.8, speed: 40, lifeSteal: 0.1 },
        { attackSpeed: 1.2, speed: 50, lifeSteal: 0.14 },
        { attackSpeed: 1.6, speed: 60, lifeSteal: 0.18 },
        { attackSpeed: 2.1, speed: 70, lifeSteal: 0.22 },
      ],
    },
  },

  // --- Windlancer ---
  skewer: {
    name: 'Skewer',
    text: 'A long thrust through everything in a narrow line.',
    mana: 30,
    cooldownSeconds: 6,
    levelNeeded: BASIC,
    castRange: 270,
    line: { width: 80 },
    damage: [28, 35, 38, 89, 114, 173, 225, 282],
    attackShare: [0.5, 0.55, 0.6, 0.7, 0.8, 0.9, 1, 1.1],
  },
  tailwind: {
    name: 'Tailwind',
    text: 'For a while you move faster, and your attacks and Storm ride send a blast of wind on through the target, which widens and strikes every monster behind it.',
    mana: 35,
    cooldownSeconds: 16,
    levelNeeded: BASIC,
    buff: {
      seconds: [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5],
      stats: [
        { speed: 35, pierce: 0.8 },
        { speed: 45, pierce: 1 },
        { speed: 55, pierce: 1.2 },
        { speed: 65, pierce: 1.5 },
        { speed: 70, pierce: 1.6 },
        { speed: 75, pierce: 1.7 },
        { speed: 80, pierce: 1.85 },
        { speed: 85, pierce: 2 },
      ],
    },
  },
  frenzy: {
    name: 'Frenzy',
    text: 'Each attack marks its target, and you attack it faster for every mark. Marks never wear off, even if you fight something else in between.',
    mana: 0,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    passive: [{ frenzy: 0.04 }, { frenzy: 0.06 }, { frenzy: 0.08 }, { frenzy: 0.1 }, { frenzy: 0.115 }, { frenzy: 0.13 }, { frenzy: 0.145 }, { frenzy: 0.16 }],
  },
  stormride: {
    name: 'Storm ride',
    text: 'Rides the wind from monster to monster, going behind each one to strike, and back again if there are few. Nothing can touch you on the way. During Tailwind each blow also sends wind through whatever is behind.',
    mana: 90,
    cooldownSeconds: 65,
    levelNeeded: ULTIMATE,
    castRange: 420,
    chain: { targets: [7, 9, 11, 13], hop: 230 },
    ride: { everySeconds: 0.2 },
    damage: [200, 300, 400, 560],
  },

  // --- Frostweaver ---
  icelance: {
    name: 'Ice lance',
    text: 'A spear of ice through everything in a long line.',
    mana: 32,
    cooldownSeconds: 4,
    levelNeeded: BASIC,
    castRange: 440,
    line: { width: 90 },
    damage: [33, 40, 46, 88, 122, 182, 220, 266],
  },
  deepfreeze: {
    name: 'Deep freeze',
    text: 'Freezes everything around you solid.',
    mana: 45,
    cooldownSeconds: 12,
    levelNeeded: BASIC,
    radius: 170,
    damage: [25, 40, 55, 70, 95, 125, 160, 200],
    stunSeconds: [1.4, 1.8, 2.2, 2.6, 2.8, 3, 3.2, 3.4],
  },
  gathering: {
    name: 'Gathering cold',
    text: 'Each ability you cast makes the next ones stronger, so long as you keep casting.',
    mana: 0,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    passive: [{ flow: 0.05 }, { flow: 0.08 }, { flow: 0.11 }, { flow: 0.14 }, { flow: 0.19 }, { flow: 0.24 }, { flow: 0.3 }, { flow: 0.36 }],
  },
  winterbreath: {
    name: "Winter's breath",
    text: 'A jet of snow and frost that follows your aim and freezes whichever monster is closest to it. You stand still meanwhile.',
    mana: 130,
    cooldownSeconds: 70,
    levelNeeded: ULTIMATE,
    castRange: 460,
    beam: { width: 70, everySeconds: 0.1, seconds: [6, 7, 8, 9], degreesPerSecond: 300 },
    damage: [28, 40, 52, 72],
    slow: { toSpeed: 0.5, seconds: [1.5, 1.5, 1.5, 1.5] },
  },

  // --- Soulbinder ---
  soulburst: {
    name: 'Soul burst',
    text: 'A soul torn open among the enemy.',
    mana: 34,
    cooldownSeconds: 4,
    levelNeeded: BASIC,
    castRange: 420,
    radius: 100,
    damage: [34, 39, 46, 88, 122, 182, 220, 268],
  },
  gravity: {
    name: 'Grave pull',
    text: 'Drags every monster in an area together into the middle.',
    mana: 45,
    cooldownSeconds: 14,
    levelNeeded: BASIC,
    castRange: 420,
    radius: 170,
    damage: [20, 32, 44, 56, 75, 98, 125, 155],
    pull: 'toMiddle',
    slow: { toSpeed: 0.5, seconds: [1.5, 2, 2.5, 3, 3.3, 3.6, 3.9, 4.2] },
  },
  feast: {
    name: 'Soul feast',
    text: 'Your abilities heal you, and every kill gives mana.',
    mana: 0,
    cooldownSeconds: 0,
    levelNeeded: BASIC,
    passive: [
      { abilityLeech: 0.04, manaPerKill: 2 },
      { abilityLeech: 0.06, manaPerKill: 3 },
      { abilityLeech: 0.08, manaPerKill: 4 },
      { abilityLeech: 0.1, manaPerKill: 5 },
      { abilityLeech: 0.11, manaPerKill: 6 },
      { abilityLeech: 0.12, manaPerKill: 7 },
      { abilityLeech: 0.13, manaPerKill: 8 },
      { abilityLeech: 0.14, manaPerKill: 10 },
    ],
  },
  unbound: {
    name: 'Unbound',
    text: 'Leave your body behind: abilities are stronger, ready sooner, and mana pours back.',
    mana: 60,
    cooldownSeconds: 75,
    levelNeeded: ULTIMATE,
    buff: {
      seconds: [12, 13, 14, 15],
      stats: [
        { abilityPower: 0.3, cooldownReduction: 0.2, manaPerSecond: 8, speed: 30 },
        { abilityPower: 0.45, cooldownReduction: 0.25, manaPerSecond: 11, speed: 40 },
        { abilityPower: 0.6, cooldownReduction: 0.3, manaPerSecond: 14, speed: 50 },
        { abilityPower: 0.9, cooldownReduction: 0.33, manaPerSecond: 20, speed: 60 },
      ],
    },
  },
} satisfies Record<string, Ability>;

export type AbilityId = keyof typeof ABILITIES;
