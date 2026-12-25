import { ITEMS } from '../data/items';
import { HEROES, type HeroTypeId } from '../data/units';
import type { Command } from '../rules/world';

// What the host and the others send each other. The host is the middle of a star: guests only ever talk to it.
// Every browser plays the same game from the same commands, so only commands need sending.

export interface Player {
  name: string;
  hero: HeroTypeId | null;
  /** Has every figure made, so that the game can start without a wait. */
  ready: boolean;
}

export type FromGuest =
  | { t: 'hello'; version: string; name: string }
  | { t: 'pick'; hero: HeroTypeId }
  | { t: 'ready' }
  | { t: 'commands'; commands: Command[] }
  | { t: 'chat'; text: string }
  /** Points out a place on the map. */
  | { t: 'ping'; x: number; y: number }
  /** What this guest's game came to at a tick. */
  | { t: 'sum'; game: number; tick: number; sum: number }
  | { t: 'here' };

export type FromHost =
  | { t: 'refused'; why: string }
  | { t: 'lobby'; you: number; players: Player[] }
  | { t: 'start'; game: number; seed: number; you: number; players: { name: string; hero: HeroTypeId }[] }
  /** The commands of each tick, the first of them being for tick `from`. Most ticks have none. */
  | { t: 'ticks'; from: number; ticks: Command[][] }
  | { t: 'chat'; from: string; text: string; yours: boolean }
  | { t: 'ping'; heroId: number; x: number; y: number }
  | { t: 'pace'; paused: boolean; speed: number }
  /** A whole game, for a guest whose own has gone astray. */
  | { t: 'world'; world: unknown }
  | { t: 'here' };

export const LONGEST_NAME = 16;

export function cleanName(raw: unknown, otherwise: string): string {
  const name = typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, LONGEST_NAME) : '';
  return name || otherwise;
}

export const LONGEST_CHAT = 160;

/** A place on some map, or nothing. */
export function cleanPlace(raw: { x?: unknown; y?: unknown }): { x: number; y: number } | null {
  const { x, y } = raw;
  return real(x) && real(y) ? { x, y } : null;
}

/** One line of plain words, or nothing. */
export function cleanChat(raw: unknown): string {
  return typeof raw === 'string' ? raw.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, LONGEST_CHAT) : '';
}

export const isHero = (raw: unknown): raw is HeroTypeId => typeof raw === 'string' && Object.hasOwn(HEROES, raw);

const whole = (n: unknown, most: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;
const real = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/**
 * A guest's command as the host may use it, for that guest's own hero whatever it says, or null if it makes no sense.
 * The dev menu's commands and `leave` are only for the host.
 */
export function cleanCommand(raw: unknown, heroId: number): Command | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const c = raw as Record<string, unknown>;
  const { x, y, slot, targetId, item, dx, dy } = c;
  switch (c.type) {
    case 'move':
    case 'attackMove':
    case 'aim':
      return real(x) && real(y) ? { type: c.type, heroId, x, y } : null;
    case 'attack':
      return whole(targetId, Number.MAX_SAFE_INTEGER) ? { type: 'attack', heroId, targetId } : null;
    case 'cast':
      if (!whole(slot, 3) || !real(x) || !real(y)) return null;
      return { type: 'cast', heroId, slot, x, y, ...(whole(targetId, Number.MAX_SAFE_INTEGER) && { targetId }) };
    case 'helperCast':
      return whole(slot, 3) && real(x) && real(y) ? { type: 'helperCast', heroId, slot, x, y } : null;
    case 'steer':
      return real(dx) && real(dy) ? { type: 'steer', heroId, dx, dy } : null;
    case 'learn':
      return whole(slot, 3) ? { type: 'learn', heroId, slot } : null;
    case 'sell':
    case 'useItem':
      return whole(slot, 5) ? { type: c.type, heroId, slot } : null;
    case 'buy':
      return typeof item === 'string' && Object.hasOwn(ITEMS, item) ? { type: 'buy', heroId, item: item as keyof typeof ITEMS } : null;
    case 'stop':
    case 'letGo':
    case 'teleport':
      return { type: c.type, heroId };
    default:
      return null;
  }
}
