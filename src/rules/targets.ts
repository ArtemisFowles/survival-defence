import type { Point } from '../data/level';
import { distance } from './geometry';
import type { Monster, World } from './world';

export const alive = (m: Monster) => m.health > 0;

/** The monsters a bolt would jump between, nearest first and each one once. */
export function chainFrom(
  world: World,
  at: Point,
  { targets, hop, firstHop = hop, skip = [] }: { targets: number; hop: number; firstHop?: number; skip?: Monster[] },
): Monster[] {
  const hit: Monster[] = [];
  let from = at;
  while (hit.length < targets) {
    const reach = hit.length === 0 ? firstHop : hop;
    const next = world.monsters
      .filter((m) => alive(m) && !hit.includes(m) && !skip.includes(m) && distance(m, from) <= reach)
      .sort((p, q) => distance(p, from) - distance(q, from))[0];
    if (!next) break;
    hit.push(next);
    from = next;
  }
  return hit;
}
