import { LEVEL, type Level, type Point } from '../data/level';
import { WAVE_TIMING, WAVES, type Wave } from '../data/waves';
import { HEROES, type HeroTypeId, type MonsterTypeId } from '../data/units';

export const TICKS_PER_SECOND = 30;

export function toTicks(seconds: number): number {
  return Math.round(seconds * TICKS_PER_SECOND);
}

/** What a player (or later a computer player) can ask for. The only way in to the rules. */
export type Command =
  | { type: 'move'; heroId: number; x: number; y: number }
  | { type: 'attack'; heroId: number; targetId: number }
  | { type: 'attackMove'; heroId: number; x: number; y: number }
  | { type: 'stop'; heroId: number };

/** What happened during a tick. The rules never read these; they are for drawing and sound. */
export type GameEvent =
  | { type: 'hit'; attackerId: number; targetId: number; damage: number }
  | { type: 'monsterKilled'; monsterId: number; x: number; y: number }
  | { type: 'leak'; monsterId: number }
  | { type: 'waveStarted'; wave: number }
  | { type: 'levelUp'; heroId: number; level: number }
  | { type: 'gameOver'; result: 'won' | 'lost' }
  | { type: 'heroDied'; heroId: number; x: number; y: number }
  | { type: 'heroReturned'; heroId: number };

export type Order =
  /** Holds near `post`, fighting whatever comes close to it. */
  | { type: 'idle'; post: Point }
  | { type: 'move'; to: Point }
  | { type: 'attack'; targetId: number }
  | { type: 'attackMove'; to: Point };

export interface Unit extends Point {
  id: number;
  health: number;
  /** Ticks until this unit can attack again. */
  cooldown: number;
  /** Which way it last went round an obstacle: 1 or -1. */
  detourSide: number;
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
  gold: number;
  deaths: number;
}

export type MonsterMood =
  | { type: 'walk' }
  /** Fixed on a hero. `lostFor` counts ticks since that hero was last in range. */
  | { type: 'chase'; heroId: number; lostFor: number };

export interface Monster extends Unit {
  type: MonsterTypeId;
  /** Multiplier on health and damage, from its wave. */
  strength: number;
  /** Which of the level's routes it follows. */
  route: number;
  /** Index of the route point it is walking towards. */
  nextPoint: number;
  /** Pixels to one side of the path's centre line that it walks along. */
  lane: number;
  mood: MonsterMood;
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
  /** Monsters of the current wave still to appear, in order. */
  toSpawn: MonsterTypeId[];
  /** Ticks until the next monster, or until the next wave when `toSpawn` is empty. */
  nextSpawnIn: number;
  heroes: Hero[];
  monsters: Monster[];
  kills: number;
  leaks: number;
  lives: number;
}

export function goalOf(level: Level): Point {
  return level.routes[0]!.at(-1)!;
}

export function createWorld(seed: number, level: Level = LEVEL, waves: Wave[] = WAVES): World {
  const goal = goalOf(level);
  return {
    level,
    waves,
    status: 'playing',
    tick: 0,
    rngState: seed | 0,
    nextId: 2,
    wave: 0,
    toSpawn: [],
    nextSpawnIn: toTicks(WAVE_TIMING.firstWaveAfterSeconds),
    heroes: [
      {
        id: 1,
        type: 'melee',
        x: goal.x,
        y: goal.y,
        health: HEROES.melee.health,
        cooldown: 0,
        detourSide: 1,
        order: { type: 'idle', post: { ...goal } },
        autoTargetId: null,
        respawnIn: 0,
        level: 1,
        experience: 0,
        gold: 0,
        deaths: 0,
      },
    ],
    monsters: [],
    kills: 0,
    leaks: 0,
    lives: level.lives,
  };
}
