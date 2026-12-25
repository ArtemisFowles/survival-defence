import type { Point } from '../data/level';
import { SUMMONS } from '../data/summons';
import { HEROES, MONSTERS, type UnitStats } from '../data/units';
import { distance } from './geometry';
import { fits, nearestFit, nextWaypoint } from './terrain';
import { TICKS_PER_SECOND, type Unit, type World } from './world';
import { atan2, cos, sin } from './trig';

/** Turns to try, in degrees, when something is in the way. */
const DETOURS = [20, 40, 60, 80, 100];

/**
 * Walks one tick towards a place, round bends and round other units.
 * Returns true on arrival, or on getting as close as a unit standing there allows.
 * One that is squeezing pushes through walking monsters, but not through a fight.
 */
export function walkTowards(world: World, unit: Unit, stats: UnitStats, place: Point, squeezing = false): boolean {
  // A thinner unit against a wall can stand where this one cannot.
  const to = nearestFit(world.level, place, stats.radius);
  const waypoint = nextWaypoint(world.level, unit, to, stats.radius);
  const left = distance(unit, waypoint);
  if (left === 0) return true;
  const stride = Math.min(left, stats.speed / TICKS_PER_SECOND);
  const heading = atan2(waypoint.y - unit.y, waypoint.x - unit.x);
  const others = bodiesNear(world, unit, stats.radius + stride, squeezing);

  const tryTurn = (degrees: number): boolean => {
    const angle = heading + (degrees * Math.PI) / 180;
    let next = { x: unit.x + cos(angle) * stride, y: unit.y + sin(angle) * stride };
    if (!fits(world.level, next, stats.radius)) {
      if (degrees !== 0) return false;
      // The straight way may just clip a corner. Turning back there would never end, so slide past.
      next = nearestFit(world.level, next, stats.radius);
      if (distance(unit, next) < stride * 0.3) return false;
    }
    if (isBlocked(unit, stats.radius, next, others)) return false;
    unit.x = next.x;
    unit.y = next.y;
    return true;
  };

  if (tryTurn(0)) return waypoint === to && stride === left;

  if (waypoint === to && left <= stats.radius * 2.5) return true;
  // Keeps going round the same way until that fails, so it does not dither.
  for (const side of [unit.detourSide, -unit.detourSide]) {
    for (const degrees of DETOURS) {
      if (tryTurn(degrees * side)) {
        unit.detourSide = side;
        return false;
      }
    }
  }
  return false; // Hemmed in.
}

/** Turns to try while steering: just enough to slip round a body. */
const NUDGES = [25, 50, 75, 95];

/** Walks one tick in a direction, sliding along walls and slipping round other units. */
export function steer(world: World, unit: Unit, stats: UnitStats, dx: number, dy: number): void {
  const stride = stats.speed / TICKS_PER_SECOND;
  const heading = atan2(dy, dx);
  const others = bodiesNear(world, unit, stats.radius + stride);

  const tryTurn = (degrees: number): boolean => {
    const angle = heading + (degrees * Math.PI) / 180;
    const wanted = { x: unit.x + cos(angle) * stride, y: unit.y + sin(angle) * stride };
    const next = nearestFit(world.level, wanted, stats.radius);
    if (isBlocked(unit, stats.radius, next, others)) return false;
    unit.x = next.x;
    unit.y = next.y;
    return true;
  };

  if (tryTurn(0)) return;
  for (const side of [unit.detourSide, -unit.detourSide]) {
    for (const degrees of NUDGES) {
      if (tryTurn(degrees * side)) {
        unit.detourSide = side;
        return;
      }
    }
  }
}

/** Turns and shares of the way that something dragged tries, to end up as near as it can. */
const SLIPS = [0, 30, -30, 60, -60, 85, -85];
const SHARES = [1, 0.6, 0.3, 0.1];

/** Drags a unit up to `stride` towards a place, round other bodies and never into them. */
export function dragTowards(world: World, unit: Unit, radius: number, to: Point, stride: number): void {
  const others = bodiesNear(world, unit, radius + stride);
  const heading = atan2(to.y - unit.y, to.x - unit.x);
  let best: Point = unit;
  let left = distance(unit, to);
  for (const degrees of SLIPS) {
    const angle = heading + (degrees * Math.PI) / 180;
    for (const share of SHARES) {
      const next = nearestFit(world.level, { x: unit.x + cos(angle) * stride * share, y: unit.y + sin(angle) * stride * share }, radius);
      const still = distance(next, to);
      if (still >= left || isBlocked(unit, radius, next, others)) continue;
      [best, left] = [next, still];
    }
    if (degrees === 0 && best !== unit && others.length === 0) break;
  }
  unit.x = best.x;
  unit.y = best.y;
}

type Body = Point & { radius: number };

/** Whether another unit is in the way. Units that already overlap may still move apart. */
function isBlocked(unit: Unit, radius: number, next: Point, others: Body[]): boolean {
  return others.some((o) => {
    const gap = distance(next, o);
    return gap < o.radius + radius && gap < distance(unit, o);
  });
}

function bodiesNear(world: World, unit: Unit, margin: number, squeezing = false): Body[] {
  const found: Body[] = [];
  const consider = (o: Unit, radius: number) => {
    // Most are far off, and this is asked of every pair, so rule those out before measuring exactly.
    const reach = margin + radius;
    if (Math.abs(o.x - unit.x) > reach || Math.abs(o.y - unit.y) > reach) return;
    if (o.id !== unit.id && o.health > 0 && distance(o, unit) < reach) {
      found.push({ x: o.x, y: o.y, radius });
    }
  };
  // Heroes and guards are on the same side, and let each other through.
  const friendly = [...world.heroes, ...world.guards].some((o) => o.id === unit.id);
  if (!friendly) for (const g of world.guards) consider(g, SUMMONS[g.kind].radius);
  const isGuard = world.guards.some((g) => g.id === unit.id);
  if (!isGuard) for (const h of world.heroes) if (h.respawnIn === 0) consider(h, HEROES[h.type].radius);
  for (const m of world.monsters) if (!squeezing || m.mood.type !== 'walk') consider(m, MONSTERS[m.type].radius);
  return found;
}
