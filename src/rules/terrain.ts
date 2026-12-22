import type { Level, Point } from '../data/level';
import { distance, pointAlong, progressAlong } from './geometry';

// The walkable ground is a walled corridor: everything within half a path width
// of the path's centre line. Units must fit inside it with their whole body.

const ROUNDING = 0.01;

/** How far a unit's centre can be from the centre line without touching a wall. */
export function roomEachSide(level: Level, radius: number): number {
  return level.pathWidth / 2 - radius;
}

/** The nearest stretch of path, numbered by the point it starts at. */
export function nearestStretch(level: Level, p: Point): { index: number; point: Point; gap: number } {
  let best = { index: 0, point: level.path[0]!, gap: Infinity };
  for (let index = 0; index < level.path.length - 1; index++) {
    const a = level.path[index]!;
    const b = level.path[index + 1]!;
    const point = pointAlong(a, b, progressAlong(p, a, b));
    const gap = distance(p, point);
    if (gap < best.gap) best = { index, point, gap };
  }
  return best;
}

export function fits(level: Level, p: Point, radius: number): boolean {
  return nearestStretch(level, p).gap <= roomEachSide(level, radius) + ROUNDING;
}

/** The nearest place to `p` where a unit fits. */
export function nearestFit(level: Level, p: Point, radius: number): Point {
  const { point, gap } = nearestStretch(level, p);
  const room = roomEachSide(level, radius);
  return gap <= room ? { x: p.x, y: p.y } : pointAlong(point, p, room / gap);
}

/** Whether a unit could go straight from a to b without meeting a wall. */
export function clearLine(level: Level, a: Point, b: Point, radius: number): boolean {
  // Nothing can be in the way between two places on the same straight stretch.
  const room = roomEachSide(level, radius) + ROUNDING;
  for (let i = 0; i < level.path.length - 1; i++) {
    if (gapTo(level, i, a) <= room && gapTo(level, i, b) <= room) return true;
  }
  const checks = Math.ceil(distance(a, b) / 8);
  for (let i = 1; i <= checks; i++) {
    if (!fits(level, pointAlong(a, b, i / checks), radius)) return false;
  }
  return true;
}

function gapTo(level: Level, stretch: number, p: Point): number {
  const a = level.path[stretch]!;
  const b = level.path[stretch + 1]!;
  return distance(p, pointAlong(a, b, progressAlong(p, a, b)));
}

/** A point beside path point `index`, `lane` pixels to one side of the centre line. */
export function lanePoint(level: Level, index: number, lane: number): Point {
  const p = level.path[index]!;
  const before = sideways(level, Math.max(0, index - 1));
  const after = sideways(level, Math.min(level.path.length - 2, index));
  const k = lane / (1 + before.x * after.x + before.y * after.y);
  return { x: p.x + (before.x + after.x) * k, y: p.y + (before.y + after.y) * k };
}

/** Which lane a point is in, on a given stretch. */
export function laneOf(level: Level, stretch: number, p: Point): number {
  const a = level.path[stretch]!;
  const side = sideways(level, stretch);
  return (p.x - a.x) * side.x + (p.y - a.y) * side.y;
}

function sideways(level: Level, stretch: number): Point {
  const a = level.path[stretch]!;
  const b = level.path[stretch + 1]!;
  const d = distance(a, b);
  return { x: -(b.y - a.y) / d, y: (b.x - a.x) / d };
}

/** Where to head right now to get from one place to another, cutting the inside of each bend. */
export function nextWaypoint(level: Level, from: Point, to: Point, radius: number): Point {
  if (clearLine(level, from, to, radius)) return to;
  const here = nearestStretch(level, from).index;
  const there = nearestStretch(level, to).index;
  if (here === there) return to;
  const direction = there > here ? 1 : -1;
  const first = there > here ? here + 1 : here;
  const last = there > here ? there : there + 1;
  for (let bend = last; bend !== first; bend -= direction) {
    const corner = insideOfBend(level, bend, radius);
    if (clearLine(level, from, corner, radius)) return corner;
  }
  return insideOfBend(level, first, radius);
}

function insideOfBend(level: Level, index: number, radius: number): Point {
  const a = sideways(level, index - 1);
  const b = sideways(level, index);
  const turn = Math.sign(a.x * b.y - a.y * b.x);
  // Slightly off the wall, so rounding never makes the corner itself unreachable.
  return lanePoint(level, index, turn * roomEachSide(level, radius) * 0.9);
}
