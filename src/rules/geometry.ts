import type { Point } from '../data/level';

export function distance(a: Point, b: Point): number {
  // Math.hypot is many times slower, and this runs thousands of times a tick.
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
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
