import type { Point } from '../data/level';

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Moves `from` towards `to` by at most `step`. Returns true on arrival. */
export function stepTowards(from: Point, to: Point, step: number): boolean {
  const d = distance(from, to);
  if (d <= step) {
    from.x = to.x;
    from.y = to.y;
    return true;
  }
  from.x += ((to.x - from.x) / d) * step;
  from.y += ((to.y - from.y) / d) * step;
  return false;
}

/** How far along the line a-b the point is nearest to: 0 at a, 1 at b. */
export function progressAlong(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return 1;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared;
  return Math.min(1, Math.max(0, t));
}

export function pointAlong(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}
