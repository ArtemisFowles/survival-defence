import { LEVEL } from '../data/level';
import { WAVES } from '../data/waves';
import type { World } from '../rules/world';

/** Boils a game down to one number. Two games that have gone apart anywhere that matters give different ones. */
export function sumOf(world: World): number {
  const numbers: number[] = [world.tick, world.rngState, world.nextId, world.wave, world.lives, world.kills, world.nextWaveIn];
  for (const h of world.heroes) numbers.push(h.id, h.x, h.y, h.health, h.mana, h.gold, h.level, h.experience, h.respawnIn);
  for (const m of world.monsters) numbers.push(m.id, m.x, m.y, m.health);
  for (const g of world.guards) numbers.push(g.id, g.x, g.y, g.health);
  let sum = 0x811c9dc5;
  for (const word of new Uint32Array(new Float64Array(numbers).buffer)) sum = Math.imul(sum ^ word, 0x01000193);
  return sum >>> 0;
}

/** A game without its map and waves, which everyone has already. */
export function packed(world: World): unknown {
  const { level: _level, waves: _waves, ...rest } = world;
  return JSON.parse(JSON.stringify(rest));
}

export function unpacked(raw: unknown): World {
  return { ...(raw as Omit<World, 'level' | 'waves'>), level: LEVEL, waves: WAVES };
}
