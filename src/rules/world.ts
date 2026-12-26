import type { Attributes } from '../data/attributes';
import type { AbilityId } from '../data/abilities';
import type { SummonId } from '../data/summons';
import { HELPER } from '../data/helper';
import type { ItemId } from '../data/items';
import { LEVEL, type Level, type Point } from '../data/level';
import { WAVE_TIMING, WAVES, type Wave } from '../data/waves';
import { HEROES as HERO_DATA, type HeroType, type HeroTypeId, type MonsterTypeId } from '../data/units';
import { noItems } from './items';
import { heroStats } from './stats';

const HEROES: Record<HeroTypeId, HeroType> = HERO_DATA;

export const TICKS_PER_SECOND = 30;

export function toTicks(seconds: number): number {
  return Math.round(seconds * TICKS_PER_SECOND);
}

/** What a player (or later a computer player) can ask for. The only way in to the rules. */
export type Command =
  | { type: 'move'; heroId: number; x: number; y: number }
  | { type: 'attack'; heroId: number; targetId: number }
  | { type: 'attackMove'; heroId: number; x: number; y: number }
  | { type: 'stop'; heroId: number }
  /** Walk in a direction until told otherwise. 0, 0 stops. */
  | { type: 'steer'; heroId: number; dx: number; dy: number }
  /** Only does something while standing on a pad. */
  | { type: 'teleport'; heroId: number }
  | { type: 'buy'; heroId: number; item: ItemId }
  | { type: 'sell'; heroId: number; slot: number }
  | { type: 'useItem'; heroId: number; slot: number }
  /** `x` and `y` are only used by helper spells cast at a place. */
  | { type: 'helperCast'; heroId: number; slot: number; x: number; y: number }
  /** `x` and `y` are only used by abilities cast at a place. */
  | { type: 'cast'; heroId: number; slot: number; x: number; y: number; /** For an ability aimed at one monster. */ targetId?: number }
  /** Ends an ability that lasts for as long as its key is held. */
  | { type: 'letGo'; heroId: number }
  /** Turns a beam towards a place. */
  | { type: 'aim'; heroId: number; x: number; y: number }
  | { type: 'learn'; heroId: number; slot: number }
  /** From the dev menu. */
  | { type: 'testGold'; heroId: number; amount: number }
  | { type: 'testLevels'; heroId: number; count: number }
  | { type: 'testWave'; heroId: number; wave: number }
  /** Its player has gone. Only the host of a game sends this. */
  | { type: 'leave'; heroId: number };

/** What happened during a tick. The rules never read these; they are for drawing and sound. */
export type GameEvent =
  /** A blow struck or an arrow loosed. */
  | { type: 'attack'; attackerId: number; targetId: number }
  | { type: 'hurt'; targetId: number; damage: number }
  /** A hero's attack that did double damage or more. */
  | { type: 'critical'; heroId: number; x: number; y: number }
  /** An attack on a hero that missed. */
  | { type: 'evaded'; heroId: number }
  /** `from` is where the hero stood. */
  | { type: 'cast'; heroId: number; ability: AbilityId; x: number; y: number; from: Point }
  /** A bolt that went to each of these places in turn, from the hero or from a monster it struck. */
  | { type: 'chain'; heroId: number; points: Point[]; from?: Point; ability?: AbilityId }
  /** Bolts from a ball of lightning, one to each place. */
  | { type: 'zap'; heroId: number; x: number; y: number }
  /** One turn of a held ability. */
  | { type: 'whirl'; heroId: number; ability: AbilityId }
  /** A blow that went on to monsters beside its target. */
  | { type: 'cleave'; heroId: number; x: number; y: number }
  /** Wind sent on through a target at `x`, `y` to `to`, and where it struck. */
  | { type: 'pierce'; heroId: number; x: number; y: number; to: Point; struck: Point[] }
  /** An ability that needs a monster found none, and was not used up. */
  | { type: 'noTarget'; heroId: number }
  /** The end of a leap. */
  | { type: 'landed'; heroId: number; ability: AbilityId; x: number; y: number }
  | { type: 'pulled'; heroId: number; monsterId: number; ability: AbilityId }
  | { type: 'monsterKilled'; monsterId: number; x: number; y: number }
  /** An ability that is ready again at once if it kills did so, at the one it killed closest to where it ended. */
  | { type: 'killingBlow'; heroId: number; x: number; y: number }
  /** Something a boss left for a hero. `gold` in place of the item, for a hero with no room for it. */
  | { type: 'spoils'; heroId: number; item: ItemId; gold?: number }
  | { type: 'leak'; monsterId: number }
  | { type: 'waveStarted'; wave: number }
  | { type: 'levelUp'; heroId: number; level: number }
  | { type: 'gameOver'; result: 'won' | 'lost' }
  | { type: 'heroDied'; heroId: number; x: number; y: number }
  | { type: 'heroReturned'; heroId: number }
  | { type: 'helperCast'; heroId: number; slot: number; x: number; y: number }
  | { type: 'guardGone'; x: number; y: number }
  | { type: 'heroLeft'; heroId: number }
  | { type: 'teleported'; heroId: number; from: Point; to: Point };

export type Order =
  /** Holds near `post`, fighting whatever comes close to it. */
  | { type: 'idle'; post: Point }
  | { type: 'move'; to: Point }
  | { type: 'steer'; dx: number; dy: number }
  | { type: 'attack'; targetId: number }
  | { type: 'attackMove'; to: Point }
  /** Walking into range to cast. */
  | { type: 'cast'; slot: number; at: Point; /** The monster it is meant for, wherever that goes. */ targetId?: number };

export interface HeldItem {
  id: ItemId;
  count: number;
  /** What was bought a moment ago and can still be given back, the latest last. */
  fresh?: Purchase[];
}

export interface Purchase {
  /** The tick from which it is too late. */
  until: number;
  paid: number;
  /** What went into it. */
  parts: HeldItem[];
  /** Health and mana that came with it. */
  health: number;
  mana: number;
}

export interface Helper {
  mana: number;
  /** Ticks until each spell can be cast again. */
  cooldowns: number[];
}

export interface AbilityState {
  /** 0 until learned. */
  rank: number;
  /** Ticks until it can be cast again. */
  cooldown: number;
}

export interface Unit extends Point {
  id: number;
  health: number;
  /** Ticks until this unit can attack again. */
  cooldown: number;
  /** Which way it last went round an obstacle: 1 or -1. */
  detourSide: number;
}

/** An ability's effect on its caster that lasts a while. */
export interface Buff {
  ability: AbilityId;
  /** Counting from 0. */
  rank: number;
  ticksLeft: number;
}

/** A hero on its way through the air or through a crowd. It can do nothing else meanwhile. */
export interface Dash {
  to: Point;
  ticksLeft: number;
  /** What to do on landing, if anything. */
  landing: { ability: AbilityId; rank: number } | null;
}

/** A hero going from monster to monster. It can do nothing else meanwhile, and nothing can hurt it. */
export interface Ride {
  ability: AbilityId;
  rank: number;
  /** The one it is on its way to, or 0 while it stands by the last. */
  targetId: number;
  /** Where it set off for that one from. The far side from there is behind the monster. */
  from: Point;
  /** Whom each blow so far went to, in order. */
  struck: number[];
  /** How many more blows there are. */
  left: number;
  /** Until it gets there, and then until it sets off again. */
  ticksLeft: number;
}

export interface Hero extends Unit {
  type: HeroTypeId;
  order: Order;
  /** Monster being fought on the hero's own initiative (idle or attack-move). */
  autoTargetId: number | null;
  /** Ticks until return. 0 when alive. */
  respawnIn: number;
  level: number;
  /** Experience towards the next level. */
  experience: number;
  /** Or fury, for a hero that has that instead. */
  mana: number;
  /** Damage the shield can still take, and ticks until it fades. */
  shield: number;
  shieldFor: number;
  buffs: Buff[];
  /** The ability being kept up by holding its key, and ticks until it next strikes. */
  holding: {
    slot: number;
    nextPulseIn: number;
    /** For one that is a beam, and needs no holding: which way it goes, which way it is wanted, and for how much longer. */
    beam?: { facing: number; wanted: number; ticksLeft: number };
  } | null;
  dash: Dash | null;
  ride: Ride | null;
  /** How many monsters its abilities have struck in this tick, as each further one heals less through an item. */
  striking?: { tick: number; count: number };
  /** The monster it struck last, and how many marks of frenzy it has left on that one. */
  streak: { targetId: number; blows: number };
  /** Abilities cast in quick succession, and ticks until that is forgotten. */
  flow: { casts: number; ticksLeft: number };
  skillPoints: number;
  /** In the order Q, E, F, R. */
  abilities: AbilityState[];
  gold: number;
  items: (HeldItem | null)[];
  /** Added by the tomes it has read. */
  tomes: Attributes;
  /** The item whose on-hit effect the player wants, as only one works at a time. */
  chosenOnHit: ItemId | null;
  helper: Helper;
  deaths: number;
  /** Health taken off monsters so far, by it and by those it called to fight. */
  dealt: number;
}

/** Called by a helper or a hero to hold a spot for a while. */
export interface Guard extends Unit {
  kind: SummonId;
  heroId: number;
  /** Its hero's level, and the strength of the monsters, when it was called. */
  heroLevel: number;
  strength: number;
  /** What it has from its hero on top: damage, health, and how many times as fast it attacks. */
  gift: { damage: number; health: number; pace: number };
  post: Point;
  /** Health gained each tick, and for how many more. */
  mending: { perTick: number; ticksLeft: number; ability: AbilityId; rank: number } | null;
  /** Ticks until it next turns the monsters round it on itself, if it does that. */
  tauntIn: number;
  /** Who last shot at it, or 0. */
  shooterId: number;
  /** Ticks until it leaves. */
  leavesIn: number;
}

export type MonsterMood =
  | { type: 'walk' }
  /**
   * Fixed on a hero or guard. `lostFor` counts ticks since it was last in range or did any harm,
   * and `awayFor` only since it was last in range. `held` is where it last got on from and for how many ticks it has not since,
   * and `gaveUp` whom it turned from because others stood in the way.
   */
  | { type: 'chase'; targetId: number; lostFor: number; awayFor?: number; held?: Point & { ticks: number }; gaveUp?: number };

export interface Monster extends Unit {
  type: MonsterTypeId;
  /** The wave it came with. */
  wave: number;
  /** Multiplier on health and damage, from its wave. */
  strength: number;
  /** A further multiplier on health alone. */
  hardiness: number;
  /** Which of the level's routes it follows. */
  route: number;
  /** Index of the route point it is walking towards. */
  nextPoint: number;
  /** Pixels to one side of the path's centre line that it walks along. */
  lane: number;
  /** Rises while others keep it from getting on along its path. */
  heldUp: number;
  mood: MonsterMood;
  /** Ticks left of a charge, and until it can charge again. */
  chargingFor?: number;
  restFor?: number;
  /** Ticks left of each. */
  stunnedFor: number;
  slowedFor: number;
  /** Fraction of its speed while slowed. */
  slowedTo: number;
  /** Ticks for which its blows are weaker, and the fraction of its damage it keeps. */
  hamperedFor: number;
  hamperedTo: number;
  /** Times its usual rate of attack meanwhile. */
  hamperedPace: number;
  /** Ticks for which it takes more damage, and how many times as much. */
  vulnerableFor: number;
  vulnerableTo: number;
  /** Ticks for which it cannot leave its place. */
  rootedFor: number;
  /** Marks left by heroes with frenzy, by hero. They stay for as long as it lives. */
  frenzy?: Record<number, number>;
  /** Being dragged to a hero, or to a place. */
  pulledBy: { heroId: number; to: Point | null; ticksLeft: number } | null;
}

/** An arrow in flight. Follows its target. */
export interface Arrow extends Point {
  id: number;
  heroId: number;
  targetId: number;
  damage: number;
  speed: number;
  /** Loosed in another form. */
  form?: AbilityId;
  /** One of the others of a split shot, which only do damage. */
  extra?: true;
  /** Shot by a ball of lightning, so it is an ability and no attack. */
  ball?: true;
}

/** Something spat by a monster. Follows its target, a hero or guard. */
export interface Spit extends Point {
  id: number;
  monsterId: number;
  targetId: number;
  damage: number;
  speed: number;
}

/** A place where an ability keeps dealing damage. */
export interface Zone extends Point {
  id: number;
  ability: AbilityId;
  /** Moves with its hero. */
  follows: boolean;
  slow: { toSpeed: number; ticks: number } | null;
  heroId: number;
  radius: number;
  /** Covers a strip from its place to another instead of a circle. */
  strip: { to: Point; width: number } | null;
  damage: number;
  pulsesLeft: number;
  ticksBetween: number;
  nextPulseIn: number;
  /** For a ball: ticks until its next shot, not always a whole number, and whom it shot last. */
  shooting?: { nextIn: number; targetId: number };
}

/** A wave on its way out. */
export interface Spawning {
  wave: number;
  /** Still to appear, in order. */
  left: MonsterTypeId[];
  ticksBetween: number;
  nextIn: number;
}

/** The whole state of a game: plain data, so it can be copied, saved or sent. */
export interface World {
  level: Level;
  waves: Wave[];
  status: 'playing' | 'won' | 'lost';
  tick: number;
  rngState: number;
  nextId: number;
  /** Waves started so far, so also the number of the current wave. */
  wave: number;
  /** Waves with monsters still to appear, oldest first. With one player there is never more than one. */
  spawning: Spawning[];
  /** Ticks until the next wave starts. */
  nextWaveIn: number;
  heroes: Hero[];
  guards: Guard[];
  monsters: Monster[];
  arrows: Arrow[];
  spits: Spit[];
  zones: Zone[];
  kills: number;
  leaks: number;
  lives: number;
}

/** The entry for as many players as there are now. */
export const forPlayers = (world: World, list: readonly number[]): number => list[Math.min(world.heroes.length, list.length) - 1]!;

/** What the current wave multiplies its monsters by. Before the first, the first counts. */
export function waveStrength({ waves, wave }: Pick<World, 'waves' | 'wave'>): number {
  return waves[Math.max(0, wave - 1)]?.strength ?? 1;
}

export function goalOf(level: Level): Point {
  return level.routes[0]!.at(-1)!;
}

export function createWorld(
  seed: number,
  level: Level = LEVEL,
  waves: Wave[] = WAVES,
  /** One for each player. */
  heroTypes: HeroTypeId | readonly HeroTypeId[] = 'bulwark',
): World {
  const types = typeof heroTypes === 'string' ? [heroTypes] : heroTypes;
  return {
    level,
    waves,
    status: 'playing',
    tick: 0,
    rngState: seed | 0,
    nextId: types.length + 1,
    wave: 0,
    spawning: [],
    nextWaveIn: toTicks(WAVE_TIMING.firstWaveAfterSeconds),
    heroes: types.map((type, i) => newHero(i + 1, type, besideGoal(level, i, types.length))),
    guards: [],
    monsters: [],
    arrows: [],
    spits: [],
    zones: [],
    kills: 0,
    leaks: 0,
    lives: level.lives + level.livesPerExtraPlayer * (types.length - 1),
  };
}

/** Where a player starts and returns: at the goal, side by side when there are several. */
export function besideGoal(level: Level, place: number, players: number): Point {
  const goal = goalOf(level);
  return { x: goal.x + (place - (players - 1) / 2) * 50, y: goal.y };
}

function newHero(id: number, type: HeroTypeId, at: Point): Hero {
  const { health, mana } = heroStats({ type, level: 1, items: [] });
  return {
    id,
    type,
    x: at.x,
    y: at.y,
    health,
    cooldown: 0,
    detourSide: 1,
    order: { type: 'idle', post: { ...at } },
    autoTargetId: null,
    respawnIn: 0,
    level: 1,
    experience: 0,
    mana: HEROES[type].fury ? 0 : mana,
    shield: 0,
    shieldFor: 0,
    buffs: [],
    holding: null,
    dash: null,
    ride: null,
    streak: { targetId: 0, blows: 0 },
    flow: { casts: 0, ticksLeft: 0 },
    skillPoints: 1,
    abilities: HEROES[type].abilities.map(() => ({ rank: 0, cooldown: 0 })),
    gold: 0,
    items: noItems(),
    tomes: { strength: 0, agility: 0, intellect: 0 },
    chosenOnHit: null,
    helper: { mana: HELPER.mana, cooldowns: HELPER.spells.map(() => 0) },
    deaths: 0,
    dealt: 0,
  };
}
