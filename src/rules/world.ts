import { LEVEL, type Level, type Point } from '../data/level';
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
}

export type MonsterMood =
  | { type: 'walk' }
  /** Fixed on a hero. `lostFor` counts ticks since that hero was last in range. */
  | { type: 'chase'; heroId: number; lostFor: number };

export interface Monster extends Unit {
  type: MonsterTypeId;
  /** Index of the path point it is walking towards. */
  nextPoint: number;
  /** Pixels to one side of the path's centre line that it walks along. */
  lane: number;
  mood: MonsterMood;
}

/** The whole state of a game: plain data, so it can be copied, saved or sent. */
export interface World {
  level: Level;
  tick: number;
  rngState: number;
  nextId: number;
  nextSpawnIn: number;
  heroes: Hero[];
  monsters: Monster[];
  kills: number;
  leaks: number;
}

export function goalOf(level: Level): Point {
  return level.path[level.path.length - 1]!;
}

export function createWorld(seed: number, level: Level = LEVEL): World {
  const goal = goalOf(level);
  return {
    level,
    tick: 0,
    rngState: seed | 0,
    nextId: 2,
    nextSpawnIn: toTicks(level.trickle.firstAfterSeconds),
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
      },
    ],
    monsters: [],
    kills: 0,
    leaks: 0,
  };
}
