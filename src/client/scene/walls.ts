import type { BufferGeometry, Group } from 'three';
import type { Level, Point } from '../../data/level';
import { distance, pointAlong } from '../../rules/geometry';
import { iron, stoneMaterial, timberMaterial } from './materials';
import { addCopies, type Copy } from './place';
import { scatter } from './scatter';
import { cone, hewn, hoop, join, tube, type Triple } from './shapes';

// Battlements along both sides of every path, made of a few kinds of segment
// between stone pillars, some of which carry a brazier.

export const WALL = 18;
const SEGMENT = 66;
const PILLAR_HEIGHT = 50;
/** Height of the flames above the ground. */
export const FIRE_HEIGHT = PILLAR_HEIGHT + 17;

const STONE = ['#93979a', '#84888b', '#a0a3a4', '#777b7f', '#8d8a84'];
const WOOD = ['#6e5b48', '#5e4c3b', '#7a6753', '#524234'];
const shade = (list: string[], n: number) => list[Math.floor(scatter(n) * list.length)]!;

/** Courses of blocks. `top` gives how many courses stand at each place along it, from 0 to 1. */
function courses(seed: number, top: (t: number) => number): BufferGeometry[] {
  const blocks: BufferGeometry[] = [];
  const deep = 9.6;
  for (let row = 0; row < 4; row++) {
    let x = -SEGMENT / 2;
    let i = 0;
    while (x < SEGMENT / 2 - 1) {
      const n = seed * 100 + row * 17 + i++;
      const rest = SEGMENT / 2 - x;
      let wide = 13 + scatter(n) * 11;
      if (rest - wide < 8) wide = rest;
      const middle = x + wide / 2;
      x += wide;
      if (row >= top(middle / SEGMENT + 0.5)) continue;
      const deepness = WALL - 1.5 + scatter(n + 0.5) * 3.5;
      blocks.push(hewn([wide - 0.8, deep - 0.5, deepness], shade(STONE, n + 3), [middle, row * deep + deep / 2, (scatter(n + 7) - 0.5) * 1.6], [0, (scatter(n + 9) - 0.5) * 0.05, 0], 0.8));
    }
  }
  return blocks;
}

const capstones = (seed: number, from = -1, to = 1) =>
  [-2, -1, 0, 1, 2]
    .map((i) => i * (SEGMENT / 5))
    .filter((x) => x / SEGMENT > from && x / SEGMENT < to)
    .map((x, i) => hewn([SEGMENT / 5 - 0.6, 5, WALL + 5], shade(STONE, seed + i), [x, 40.6 + scatter(seed + i) * 1.4, 0], [0, (scatter(seed + i + 5) - 0.5) * 0.09, (scatter(seed + i + 9) - 0.5) * 0.05], 0.9));

const plank = (size: Triple, n: number, at: Triple, turn: Triple = [0, 0, 0]) => hewn(size, shade(WOOD, n), at, turn, 0.6);

interface Segment {
  stone: BufferGeometry;
  wood?: BufferGeometry;
}

function segments(): Segment[] {
  const whole = { stone: join(...courses(1, () => 4), ...capstones(11)) };
  const worn = { stone: join(...courses(2, () => 4), ...capstones(21, -1, 0.05), hewn([12, 9, 15], STONE[1]!, [18, 43, 0], [0, 0.5, 0.1])) };
  // Fallen in: the top steps down and rubble lies at the foot.
  const broken = {
    stone: join(
      ...courses(3, (t) => 1.6 + Math.abs(t - 0.55) * 7),
      hewn([10, 8, 9], STONE[0]!, [6, 3, 15], [0.3, 0.6, 0.2]),
      hewn([8, 6, 7], STONE[2]!, [-7, 2.4, -15], [0.1, 1.2, 0.3]),
      hewn([6, 5, 6], STONE[3]!, [15, 2, -14], [0.4, 0.2, 0.1]),
    ),
  };
  // Shored up with stakes: a low stone footing behind sharpened planks.
  const stakes = Array.from({ length: 7 }, (_, i) => {
    const tall = 40 + scatter(i + 70) * 12;
    const x = (i - 3) * 9.2;
    return join(
      plank([7.6, tall, 4.4], i + 40, [x, tall / 2, (scatter(i) - 0.5) * 2], [(scatter(i + 3) - 0.5) * 0.08, 0, (scatter(i + 6) - 0.5) * 0.08]),
      cone(4.6, 9, WOOD[2]!, [x, tall + 4, 0], [0, Math.PI / 4, 0], 4),
    );
  });
  const shored = {
    stone: join(...courses(4, () => 2)),
    wood: join(...stakes, plank([5, SEGMENT, 3], 81, [0, 30, 4.4], [0, 0, Math.PI / 2]), plank([5, SEGMENT, 3], 82, [0, 30, -4.4], [0, 0, Math.PI / 2])),
  };
  return [whole, worn, broken, shored];
}

function pillar(): BufferGeometry {
  const rows = [0, 1, 2, 3].flatMap((row) => {
    const at = row * 11 + 5.5;
    const across = row % 2 === 0;
    return [-1, 1].map((side) =>
      hewn(across ? [13, 10.6, 27] : [27, 10.6, 13], shade(STONE, row * 5 + side), across ? [side * 6.8, at, 0] : [0, at, side * 6.8], [0, 0, 0], 0.8),
    );
  });
  return join(hewn([33, 5, 33], STONE[3]!, [0, 2, 0]), ...rows, hewn([33, 5, 33], STONE[2]!, [0, 46.5, 0]), hewn([24, 4, 24], STONE[0]!, [0, 50.4, 0]));
}

/** An iron basket on a short stand. */
function brazier(): BufferGeometry {
  const IRON = '#ffffff';
  return join(
    tube(5, 6.5, 3, IRON, [0, PILLAR_HEIGHT + 3.5, 0]),
    tube(2, 2, 7, IRON, [0, PILLAR_HEIGHT + 7, 0]),
    tube(8, 5, 6, IRON, [0, PILLAR_HEIGHT + 12, 0], [0, 0, 0], 10),
    hoop(9.4, 0.9, IRON, [0, PILLAR_HEIGHT + 20, 0], [Math.PI / 2, 0, 0]),
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const angle = (i * Math.PI) / 4;
      return tube(0.7, 0.9, 11, IRON, [Math.cos(angle) * 8.8, PILLAR_HEIGHT + 17, Math.sin(angle) * 8.8], [0, 0, 0], 5);
    }),
  );
}

/** Crossed stakes on a beam, points outward. */
function barricade(): BufferGeometry {
  return join(
    plank([6, 86, 6], 5, [0, 17, 0], [0, 0, Math.PI / 2]),
    ...[-3, -2, -1, 0, 1, 2, 3].flatMap((i) => {
      const lean = i % 2 ? 0.72 : -0.72;
      const long = 62 + scatter(i + 10) * 14;
      const x = i * 11.5;
      return [
        plank([4.6, long, 4.6], i + 20, [x, 21, 0], [lean, 0, (scatter(i) - 0.5) * 0.2]),
        cone(3.4, 11, '#7d6850', [x, 21 + (Math.cos(lean) * long) / 2 + 3, (Math.sin(lean) * long) / 2 + Math.sign(lean) * 3], [lean, 0, 0], 4),
      ];
    }),
  );
}

export interface Walls {
  /** Where fires burn. */
  fires: Point[];
}

/** `toPath` is the distance from a place to the nearest centre line. */
export function buildWalls(group: Group, level: Level, stretches: { a: Point; b: Point }[], toPath: (p: Point) => number): Walls {
  const reach = level.pathWidth / 2 + WALL / 2;
  const clear = (p: Point, give: number) => toPath(p) >= reach - give;
  const parts: (Copy & { kind: number })[] = [];
  const pillars: Point[] = [];
  const addPillar = (p: Point) => {
    if (!pillars.some((q) => distance(p, q) < 34)) pillars.push(p);
  };
  /** Fills a straight gap with segments, squeezed or stretched to fit. */
  const fill = (from: Point, to: Point) => {
    const long = distance(from, to);
    const count = Math.max(1, Math.round(long / SEGMENT));
    const turn = -Math.atan2(to.y - from.y, to.x - from.x);
    for (let i = 0; i < count; i++) {
      const p = pointAlong(from, to, (i + 0.5) / count);
      const n = scatter(p.x * 0.73 + p.y * 1.31);
      const kind = n < 0.38 ? 0 : n < 0.62 ? 1 : n < 0.8 ? 2 : 3;
      parts.push({ ...p, kind, turn: turn + (scatter(n * 99) > 0.5 ? Math.PI : 0), long: long / count / SEGMENT });
      if (i > 0 && i % 4 === 0) addPillar(pointAlong(from, to, i / count));
    }
  };

  for (const { a, b } of stretches) {
    const long = distance(a, b);
    const [ux, uy] = [(b.x - a.x) / long, (b.y - a.y) / long];
    for (const side of [-1, 1]) {
      const at = (d: number): Point => ({ x: a.x + ux * d - uy * reach * side, y: a.y + uy * d + ux * reach * side });
      let start: number | null = null;
      for (let d = 0; d <= long + 1; d++) {
        const open = d <= long && clear(at(d), 0.6);
        if (open) start ??= d;
        if (open || start === null) continue;
        const end = Math.min(long, d - 1);
        if (end - start > 12) {
          fill(at(start), at(end));
          addPillar(at(start));
          addPillar(at(end));
        }
        start = null;
      }
    }
  }
  // Round the outside of bends and ends.
  const ends = stretches.flatMap(({ a, b }) => [a, b]).filter((p, i, all) => all.findIndex((q) => distance(p, q) < 1) === i);
  for (const p of ends) {
    const at = (degrees: number): Point => ({ x: p.x + Math.cos((degrees * Math.PI) / 180) * reach, y: p.y + Math.sin((degrees * Math.PI) / 180) * reach });
    const open = (degrees: number) => clear(at(degrees), 0.6);
    const first = Array.from({ length: 360 }, (_, i) => i).find((i) => !open(i));
    if (first === undefined) continue;
    let start: number | null = null;
    for (let i = first; i <= first + 360; i++) {
      if (open(i)) start ??= i;
      if (open(i) || start === null) continue;
      const wide = i - 1 - start;
      const count = Math.round(wide / 32);
      for (let k = 0; k < count && wide > 20; k++) fill(at(start + (wide * k) / count), at(start + (wide * (k + 1)) / count));
      start = null;
    }
  }

  const stone = stoneMaterial();
  const wood = timberMaterial();
  segments().forEach((segment, kind) => {
    const copies = parts.filter((p) => p.kind === kind);
    addCopies(group, segment.stone, stone, copies, true);
    if (segment.wood) addCopies(group, segment.wood, wood, copies, true);
  });
  addCopies(group, pillar(), stone, pillars.map((p) => ({ ...p, turn: Math.floor(scatter(p.x + p.y) * 4) * (Math.PI / 2) })), true);

  // Fires where walls meet, well spread out, and never right beside the stall.
  const fires: Point[] = [];
  for (const p of pillars) if (fires.every((q) => distance(p, q) > 215)) fires.push(p);
  addCopies(group, brazier(), iron(), fires, true);

  const spikes: Copy[] = [];
  for (const { x, y, turn = 0, kind } of parts) {
    const n = scatter(x * 1.9 + y * 0.57);
    if (n < 0.86 || kind === 3) continue;
    // On whichever side of the wall is not a path.
    const away = [-1, 1].map((s) => ({ x: x + Math.sin(turn) * 38 * s, y: y + Math.cos(turn) * 38 * s })).find((p) => toPath(p) > reach + 30);
    if (away) spikes.push({ ...away, turn: turn + (n - 0.93) * 3 });
  }
  addCopies(group, barricade(), wood, spikes, true);
  return { fires };
}
