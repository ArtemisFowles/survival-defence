import type { Level, Point } from '../data/level';
import { distance, pointAlong, progressAlong } from './geometry';
import { atan2, cos, sin } from './trig';

// The walkable ground is a network of walled corridors: everything within half a
// path width of the centre line of any route or yard. Units must fit inside it with their
// whole body.

const ROUNDING = 0.01;

interface Stretch {
  a: Point;
  b: Point;
}

/** The insides of the bends, and the shortest walk between each two of them. */
interface Corners {
  points: Point[];
  walk: number[][];
  /** The corners with a clear way to places lately asked about, as a crowd all heads for the same few. */
  ends: Map<string, End[]>;
}

/** A corner, by its number, and how far it is from there to the place. */
interface End {
  i: number;
  left: number;
}

const MOST_ENDS_KEPT = 500;

interface Ground {
  stretches: Stretch[];
  /** Worked out once for each size of unit. */
  corners: Map<number, Corners>;
}

// Worked out from the level when first needed. Never part of the game state.
const grounds = new WeakMap<Level, Ground>();

function groundOf(level: Level): Ground {
  let ground = grounds.get(level);
  if (!ground) {
    ground = { stretches: findStretches(level), corners: new Map() };
    grounds.set(level, ground);
  }
  return ground;
}

const same = (p: Point, q: Point) => p.x === q.x && p.y === q.y;

/** Every stretch of every route and yard, with shared ones listed once. */
function findStretches(level: Level): Stretch[] {
  const found: Stretch[] = [];
  for (const route of [...level.routes, ...level.yards]) {
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1]!;
      const b = route[i]!;
      const known = found.some((s) => (same(s.a, a) && same(s.b, b)) || (same(s.a, b) && same(s.b, a)));
      if (!known) found.push({ a, b });
    }
  }
  return found;
}

// --- Walls ---

/** How far a unit's centre can be from the centre line without touching a wall. */
export function roomEachSide(level: Level, radius: number): number {
  return level.pathWidth / 2 - radius;
}

function nearestOn({ a, b }: Stretch, p: Point): Point {
  return pointAlong(a, b, progressAlong(p, a, b));
}

/** Whether a place is this close to the middle of a stretch. Asked very often, so it makes no new points. */
function isOn({ a, b }: Stretch, p: Point, room: number): boolean {
  const t = progressAlong(p, a, b);
  const dx = p.x - a.x - (b.x - a.x) * t;
  const dy = p.y - a.y - (b.y - a.y) * t;
  return dx * dx + dy * dy <= room * room;
}

export function fits(level: Level, p: Point, radius: number): boolean {
  const room = roomEachSide(level, radius) + ROUNDING;
  return groundOf(level).stretches.some((s) => isOn(s, p, room));
}

/** The nearest place to `p` where a unit fits. */
export function nearestFit(level: Level, p: Point, radius: number): Point {
  let point = p;
  let gap = Infinity;
  for (const s of groundOf(level).stretches) {
    const candidate = nearestOn(s, p);
    const d = distance(p, candidate);
    if (d < gap) {
      gap = d;
      point = candidate;
    }
  }
  const room = roomEachSide(level, radius);
  return gap <= room ? { x: p.x, y: p.y } : pointAlong(point, p, room / gap);
}

/** Whether a unit could go straight from a to b without meeting a wall. */
export function clearLine(level: Level, a: Point, b: Point, radius: number): boolean {
  // Nothing can be in the way between two places on the same straight stretch.
  const room = roomEachSide(level, radius) + ROUNDING;
  for (const s of groundOf(level).stretches) {
    if (isOn(s, a, room) && isOn(s, b, room)) return true;
  }
  const checks = Math.ceil(distance(a, b) / 8);
  for (let i = 1; i <= checks; i++) {
    if (!fits(level, pointAlong(a, b, i / checks), radius)) return false;
  }
  return true;
}

// --- Finding the way ---

/** Where to head right now to get from one place to another by the shortest walk. */
export function nextWaypoint(level: Level, from: Point, to: Point, radius: number): Point {
  if (clearLine(level, from, to, radius)) return to;
  const corners = cornersFor(level, radius);
  const { points, walk } = corners;
  const ends = endsFor(level, corners, to, radius);
  // Shortest first, as looking for walls takes longest: the first with a clear way is the one.
  const ways = points.flatMap((p, i) => {
    const first = distance(from, p);
    if (first < 0.5) return []; // Already there; look to the next corner.
    let total = Infinity;
    for (const end of ends) total = Math.min(total, first + walk[i]![end.i]! + end.left);
    return total < Infinity ? [{ p, total }] : [];
  });
  ways.sort((a, b) => a.total - b.total);
  return ways.find(({ p }) => clearLine(level, from, p, radius))?.p ?? to;
}

function endsFor(level: Level, { points, ends }: Corners, to: Point, radius: number): End[] {
  const key = `${to.x},${to.y}`;
  let found = ends.get(key);
  if (!found) {
    found = points.flatMap((p, i) => (clearLine(level, p, to, radius) ? [{ i, left: distance(p, to) }] : []));
    if (ends.size >= MOST_ENDS_KEPT) ends.clear();
    ends.set(key, found);
  }
  return found;
}

function cornersFor(level: Level, radius: number): Corners {
  const { corners } = groundOf(level);
  let found = corners.get(radius);
  if (!found) {
    found = findCorners(level, radius);
    corners.set(radius, found);
  }
  return found;
}

function findCorners(level: Level, radius: number): Corners {
  const { stretches } = groundOf(level);
  // Slightly off the wall, so rounding never makes a corner unreachable.
  const inset = roomEachSide(level, radius) * 0.9;
  const points: Point[] = [];
  const joints: Point[] = [];
  for (const p of stretches.flatMap((s) => [s.a, s.b])) {
    if (!joints.some((j) => same(j, p))) joints.push(p);
  }
  for (const joint of joints) {
    const ways = stretches
      .flatMap((s) => (same(s.a, joint) ? [s.b] : same(s.b, joint) ? [s.a] : []))
      .map((end) => atan2(end.y - joint.y, end.x - joint.x))
      .sort((p, q) => p - q);
    if (ways.length < 2) continue;
    ways.forEach((angle, i) => {
      const next = ways[i + 1] ?? ways[0]! + Math.PI * 2;
      const between = next - angle;
      if (between > Math.PI - 0.001) return; // Straight on, or the outside of a bend.
      const reach = inset / sin(between / 2);
      const middle = angle + between / 2;
      const corner = { x: joint.x + cos(middle) * reach, y: joint.y + sin(middle) * reach };
      if (fits(level, corner, radius)) points.push(corner);
    });
  }

  const walk = points.map((p) =>
    points.map((q) => (clearLine(level, p, q, radius) ? distance(p, q) : Infinity)),
  );
  for (let via = 0; via < points.length; via++) {
    for (const row of walk) {
      for (let to = 0; to < points.length; to++) {
        row[to] = Math.min(row[to]!, row[via]! + walk[via]![to]!);
      }
    }
  }
  return { points, walk, ends: new Map() };
}

// --- Following a route ---

/** A point beside route point `index`, `lane` pixels to one side of the centre line. */
export function lanePoint(route: readonly Point[], index: number, lane: number): Point {
  const p = route[index]!;
  const before = sideways(route, Math.max(0, index - 1));
  const after = sideways(route, Math.min(route.length - 2, index));
  const k = lane / (1 + before.x * after.x + before.y * after.y);
  return { x: p.x + (before.x + after.x) * k, y: p.y + (before.y + after.y) * k };
}

function sideways(route: readonly Point[], stretch: number): Point {
  const a = route[stretch]!;
  const b = route[stretch + 1]!;
  const d = distance(a, b);
  return { x: -(b.y - a.y) / d, y: (b.x - a.x) / d };
}

/**
 * Where a unit standing at `p` can pick up a route again. Keeps to its own route
 * if it is standing on it, otherwise takes the route it has ended up on.
 */
export function joinRoute(
  level: Level,
  own: number,
  p: Point,
): { route: number; nextPoint: number; lane: number } {
  const nearest = level.routes.map((points, route) => {
    let best = { route, stretch: 0, gap: Infinity };
    for (let stretch = 0; stretch < points.length - 1; stretch++) {
      const s = { a: points[stretch]!, b: points[stretch + 1]! };
      const gap = distance(p, nearestOn(s, p));
      if (gap < best.gap) best = { route, stretch, gap };
    }
    return best;
  });
  let choice = nearest[own]!;
  if (choice.gap > level.pathWidth / 2) {
    for (const n of nearest) if (n.gap < choice.gap) choice = n;
  }
  const points = level.routes[choice.route]!;
  const a = points[choice.stretch]!;
  const side = sideways(points, choice.stretch);
  return {
    route: choice.route,
    nextPoint: choice.stretch + 1,
    lane: (p.x - a.x) * side.x + (p.y - a.y) * side.y,
  };
}
