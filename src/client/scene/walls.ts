import type { BufferGeometry, Group } from 'three';
import type { Level, Point } from '../../data/level';
import { distance, pointAlong } from '../../rules/geometry';
import { iron, SHADOW_ONLY, stoneMaterial, timberMaterial } from './materials';
import { addCopies, type Copy } from './place';
import { scatter } from './scatter';
import { box, brick, cone, hewn, hoop, join, simply, tube, type Triple } from './shapes';

// Battlements along both sides of every path, made of a few kinds of segment
// between stone pillars, some of which carry a brazier.

export const WALL = 18;
const SEGMENT = 66;
/** From the middle of a wall to the kerb beside it. */
const KERB = 32;
const PILLAR_HEIGHT = 58;
/** Height of the flames above the ground. */
export const FIRE_HEIGHT = 38;

const STONE = ['#6d706e', '#5d605f', '#7a7c78', '#525556', '#6b675e'];
const WOOD = ['#5c4a3a', '#4a3b2e', '#665443', '#3f3227'];
const shade = (list: string[], n: number) => list[Math.floor(scatter(n) * list.length)]!;

const ROWS = 8;
const ROW = 5.15;
const CORE = '#26292a';

/** Courses of small masonry on both faces of a rubble core. `top` gives how many courses stand at each place along it, from 0 to 1. */
function courses(seed: number, top: (t: number) => number): BufferGeometry[] {
  const blocks: BufferGeometry[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (const face of [-1, 1]) {
      let x = -SEGMENT / 2;
      let i = 0;
      while (x < SEGMENT / 2 - 0.5) {
        const n = seed * 100 + row * 17 + face * 41 + i++;
        const rest = SEGMENT / 2 - x;
        // Joints never fall one above another for long.
        let wide = (i === 1 && row % 2 ? 4 : 6.4) + scatter(n) * 5;
        if (rest - wide < 4) wide = rest;
        const middle = x + wide / 2;
        x += wide;
        if (row >= top(middle / SEGMENT + 0.5) + (scatter(n + 2) - 0.5) * 0.8) continue;
        blocks.push(brick([wide - 0.5, ROW - 0.45, WALL / 2 + (scatter(n + 0.5) - 0.35) * 1.5], shade(STONE, n + 3), [middle, row * ROW + ROW / 2, 0], [0, (face < 0 ? Math.PI : 0) + (scatter(n + 9) - 0.5) * 0.05, 0]));
      }
    }
  }
  const steps = 11;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    const tall = Math.min(ROWS, Math.floor(Math.max(0, Math.min(top(t - 0.05), top(t + 0.05)) - 0.5))) * ROW;
    if (tall > 0) blocks.push(box([SEGMENT / steps, tall, WALL - 4.6], CORE, [(t - 0.5) * SEGMENT, tall / 2, 0]));
  }
  return blocks;
}

/** Uneven slabs along the top, two deep. */
function capstones(seed: number, from = -1, to = 1): BufferGeometry[] {
  const slabs: BufferGeometry[] = [];
  for (const face of [-1, 1]) {
    let x = -SEGMENT / 2;
    for (let i = 0; x < SEGMENT / 2 - 1; i++) {
      const n = seed + i + face * 13;
      const rest = SEGMENT / 2 - x;
      let wide = 8 + scatter(n) * 6;
      if (rest - wide < 6) wide = rest;
      const middle = x + wide / 2;
      x += wide;
      if (middle / SEGMENT < from || middle / SEGMENT > to) continue;
      const deep = WALL / 2 + 1.2 + scatter(n + 3) * 1.6;
      slabs.push(hewn([wide - 0.5, 4, deep], shade(STONE, n), [middle, ROWS * ROW + 1.7 + scatter(n) * 0.9, (face * (deep + 0.4)) / 2], [(scatter(n + 7) - 0.5) * 0.07, (scatter(n + 5) - 0.5) * 0.08, (scatter(n + 9) - 0.5) * 0.05], 0.7));
    }
  }
  return slabs;
}

// Plain shapes that cast the shadows of the walls, as nobody can tell and it is far less work.
const standing = (parts: [from: number, to: number, height: number][]) =>
  join(...parts.map(([from, to, height]) => box([to - from, height, WALL - 2], '#ffffff', [(from + to) / 2, height / 2, 0])));

/** In the order of the kinds of segment. */
const OUTLINES: [from: number, to: number, height: number][][] = [
  [[-33, 33, 46]],
  [[-33, 0, 46], [0, 16, 41], [16, 33, 30]],
  [[-33, -20, 43], [-20, -8, 31], [-8, 10, 17], [10, 22, 30], [22, 33, 43]],
  [[-33, 33, 19]],
];
const SHADOWS = OUTLINES.map(standing);

/** Clean blocks for the drawn look: the same outlines, a stone standing out here and there, and slabs on top. */
const drawn = (parts: [from: number, to: number, height: number][], seed: number) =>
  join(
    ...parts.flatMap(([from, to, height], k) => {
      const wide = to - from;
      const [middle, count] = [(from + to) / 2, Math.max(1, Math.round(wide / 9))];
      return [
        box([wide, height - 4, WALL - 2], '#686c72', [middle, (height - 4) / 2, 0]),
        box([wide - 0.8, 6, WALL + 3], '#8b9096', [middle, height - 1, 0]),
        ...Array.from({ length: count * 2 }, (_, i) => {
          const n = seed * 50 + k * 13 + i;
          const y = 5 + scatter(n + 0.4) * Math.max(0, height - 16);
          return box([7 + scatter(n) * 4, 5, 2], scatter(n + 0.7) > 0.5 ? '#7d8288' : '#565b63', [from + 5 + scatter(n + 0.2) * Math.max(0, wide - 10), y, (i % 2 ? 1 : -1) * (WALL / 2 - 0.8)]);
        }),
      ];
    }),
  );

const plank = (size: Triple, n: number, at: Triple, turn: Triple = [0, 0, 0]) => hewn(size, shade(WOOD, n), at, turn, 0.6);

interface Segment {
  stone: BufferGeometry;
  wood?: BufferGeometry;
}

function segments(): Segment[] {
  const whole = { stone: join(...courses(1, () => 99), ...capstones(11)) };
  // The cap has gone at one end, and the course under it is going.
  const worn = { stone: join(...courses(2, (t) => (t < 0.5 ? 99 : 9 - (t - 0.5) * 6.4)), ...capstones(21, -1, 0.02), hewn([7, 4, 5], STONE[1]!, [20, 3, 14], [0.2, 0.7, 0.1])) };
  // Fallen in: the top steps down and rubble lies at the foot.
  const broken = {
    stone: join(
      ...courses(3, (t) => 2.9 + Math.abs(t - 0.52) * 12.8),
      ...Array.from({ length: 17 }, (_, i) => {
        const [a, b, c] = [scatter(i + 300), scatter(i + 320), scatter(i + 340)];
        return hewn([3.6 + a * 4, 3 + b * 2, 3 + c * 3], shade(STONE, i + 350), [(a - 0.5) * 46, 1.4 + b, (i % 2 ? 1 : -1) * (12 + c * 8)], [a * 0.7, b * 3, c * 0.6], 1);
      }),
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
    stone: join(...courses(4, () => 3.8)),
    wood: join(...stakes, plank([5, SEGMENT, 3], 81, [0, 30, 4.4], [0, 0, Math.PI / 2]), plank([5, SEGMENT, 3], 82, [0, 30, -4.4], [0, 0, Math.PI / 2])),
  };
  return [whole, worn, broken, shored];
}

function pillar(): BufferGeometry {
  const blocks: BufferGeometry[] = [];
  for (let row = 0; row < 10; row++) {
    for (let side = 0; side < 4; side++) {
      const turn = (side * Math.PI) / 2;
      const n = row * 19 + side * 7;
      // Long and short by turns, so the corners are bonded.
      const cuts = row % 2 === side % 2 ? [-13.4, -2 + scatter(n) * 5, 13.4] : [-13.4, -6 + scatter(n) * 3, 3 + scatter(n + 1) * 3, 13.4];
      cuts.slice(1).forEach((to, i) => {
        const from = cuts[i]!;
        const [x, y] = [(from + to) / 2, 6.6 + row * 5.05];
        blocks.push(brick([to - from - 0.5, 4.6, 13 + scatter(n + i + 3) * 1.2], shade(STONE, n + i * 3), [Math.cos(turn) * x, y, -Math.sin(turn) * x], [0, turn, 0]));
      });
    }
  }
  const slabs = (y: number, wide: number, tall: number, seed: number) => [-1, 1].flatMap((x) => [-1, 1].map((z) => hewn([wide / 2 - 0.5, tall, wide / 2 - 0.5], shade(STONE, seed + x + z * 2), [(x * wide) / 4, y, (z * wide) / 4], [0, 0, 0], 0.6)));
  return join(
    ...slabs(1.8, 32, 5, 5),
    box([23, 50, 23], CORE, [0, 29, 0]),
    ...blocks,
    ...slabs(PILLAR_HEIGHT - 2, 32, 4, 9),
    ...slabs(PILLAR_HEIGHT + 1.6, 25, 3.6, 14),
  );
}

/** An iron basket on three legs, standing on the ground. */
function brazier(): BufferGeometry {
  const IRON = '#ffffff';
  const legs = [0, 1, 2].map((i) => {
    const angle = (i * Math.PI * 2) / 3;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    return tube(0.8, 1, 30, IRON, [x * 5.4, 13.4, z * 5.4], [z * -0.28, 0, x * 0.28], 7);
  });
  const ribs = Array.from({ length: 12 }, (_, i) => {
    const angle = (i * Math.PI) / 6;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    return tube(0.55, 0.65, 13, IRON, [x * 6.6, 32, z * 6.6], [z * 0.26, 0, x * -0.26], 6);
  });
  return join(
    ...legs, ...ribs,
    hoop(4.6, 0.7, IRON, [0, 15, 0], [Math.PI / 2, 0, 0]),
    tube(5, 3.2, 3, IRON, [0, 26, 0], [0, 0, 0], 14),
    ...[[27, 5.4], [32, 6.8], [38, 8.4]].map(([y, r]) => hoop(r!, 0.75, IRON, [0, y!, 0], [Math.PI / 2, 0, 0])),
    // Coals.
    ...Array.from({ length: 9 }, (_, i) => hewn([4, 3.4, 4], IRON, [Math.cos(i * 2.4) * (i % 3) * 2.3, 31 + (i % 2), Math.sin(i * 2.4) * (i % 3) * 2.3], [i, i * 2, 0], 1.4)),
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
  /** Where fires burn, just inside the walls. */
  fires: Point[];
  /** Everything else that stands apart, for the dark under it. */
  standing: Copy[];
}

/** `toPath` is the distance from a place to the nearest centre line. */
export function buildWalls(group: Group, level: Level, stretches: { a: Point; b: Point }[], toPath: (p: Point) => number): Walls {
  const reach = level.pathWidth / 2 + WALL / 2;
  const clear = (p: Point, give: number) => toPath(p) >= reach - give;
  const parts: (Copy & { kind: number })[] = [];
  const pillars: Point[] = [];
  const kerbs: Copy[] = [];
  const middle = level.pathWidth / 2;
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
      const kind = n < 0.42 ? 0 : n < 0.68 ? 1 : n < 0.9 ? 2 : 3;
      parts.push({ ...p, kind, turn: turn + (scatter(n * 99) > 0.5 ? Math.PI : 0), long: long / count / SEGMENT });
      // A line of kerbstones along the inside, wherever the wall runs straight.
      for (const across of [-1, 1]) for (const k of [-1, 0, 1]) {
        const along = (k * long) / count / 3;
        const q = { x: p.x + Math.cos(turn) * along + Math.sin(turn) * KERB * across, y: p.y - Math.sin(turn) * along + Math.cos(turn) * KERB * across };
        const m = scatter(q.x * 0.31 + q.y * 0.77);
        if (m > 0.05 && Math.abs(toPath(q) - (middle + WALL / 2 - KERB)) < 1.5) kerbs.push({ ...q, turn: turn + (m - 0.5) * 0.1, size: 0.94 + m * 0.14, height: (m - 0.5) * 1.2, shade: m > 0.6 ? '#ffffff' : m > 0.3 ? '#d8dad6' : '#c2bfb4' });
      }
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
  const bare = stoneMaterial(0.3, 0.8);
  const wood = timberMaterial();
  const simpler = simply(segments);
  segments().forEach((segment, kind) => {
    const copies = parts.filter((p) => p.kind === kind);
    addCopies(group, segment.stone, stone, copies, false, { shape: simpler[kind]!.stone, toon: drawn(OUTLINES[kind]!, kind) });
    addCopies(group, SHADOWS[kind]!, SHADOW_ONLY, copies, true, { toon: null });
    if (segment.wood) addCopies(group, segment.wood, wood, copies, true, { shape: simpler[kind]!.wood });
  });
  addCopies(group, pillar(), stone, pillars.map((p) => ({ ...p, turn: Math.floor(scatter(p.x + p.y) * 4) * (Math.PI / 2) })), false, { shape: simply(pillar), toon: join(box([26, PILLAR_HEIGHT - 2, 26], '#747980', [0, PILLAR_HEIGHT / 2, 0]), box([34, 6, 34], '#5c6168', [0, 3, 0]), box([33, 6, 33], '#979ca2', [0, PILLAR_HEIGHT, 0]), ...[-1, 1].flatMap((s) => [0, 1, 2].flatMap((i) => [box([9, 6, 2], i % 2 ? '#898e95' : '#5f646c', [s * 6, 14 + i * 13, 13]), box([2, 6, 9], i % 2 ? '#5f646c' : '#898e95', [s * 13, 14 + i * 13, s * 5])]))) });
  addCopies(group, join(box([27, PILLAR_HEIGHT, 27], '#ffffff', [0, PILLAR_HEIGHT / 2, 0]), box([32, 6, 32], '#ffffff', [0, PILLAR_HEIGHT - 1, 0])), SHADOW_ONLY, pillars, true, { toon: null });

  // Fires where walls meet, well spread out, and never right beside the stall.
  const fires: Point[] = [];
  for (const p of pillars) if (fires.every((q) => distance(p, q) > 215)) fires.push(p);
  // They stand on the path side, close against the wall.
  const inward = (p: Point): Point => {
    const best = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)
      .map((a) => ({ x: p.x + Math.cos(a) * 24, y: p.y + Math.sin(a) * 24 }))
      .sort((a, b) => toPath(a) - toPath(b));
    return best[0]!;
  };
  fires.splice(0, fires.length, ...fires.map(inward));
  addCopies(group, brazier(), iron(), fires, true, {
    toon: join(tube(8.6, 5, 13, '#8f7a5a', [0, 32, 0], [0, 0, 0], 7), ...[0, 1, 2].map((i) => box([1.8, 28, 1.8], '#77705f', [Math.cos(i * 2.1) * 5.5, 13, Math.sin(i * 2.1) * 5.5]))),
  });
  const kerb = () => join(...['#80837f', '#717470', '#898b85'].map((colour, i) => hewn([6.9, 5, 5.4], colour, [(i - 1) * 7.4, 0.9, 0], [0, (i - 1) * 0.03, 0], 0.55)));
  addCopies(group, kerb(), bare, kerbs, false, { shape: simply(kerb), toon: box([21, 5, 5.4], '#8a8e94', [0, 0.9, 0]) });

  const spikes: Copy[] = [];
  for (const { x, y, turn = 0, kind } of parts) {
    const n = scatter(x * 1.9 + y * 0.57);
    if (n < 0.86 || kind === 3) continue;
    // On whichever side of the wall is not a path.
    const away = [-1, 1].map((s) => ({ x: x + Math.sin(turn) * 38 * s, y: y + Math.cos(turn) * 38 * s })).find((p) => toPath(p) > reach + 30);
    if (away) spikes.push({ ...away, turn: turn + (n - 0.93) * 3 });
  }
  addCopies(group, barricade(), wood, spikes, true, {
    shape: simply(barricade),
    toon: join(box([86, 6, 6], '#6b4f36', [0, 17, 0]), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => cone(3.6, 68, i % 2 ? '#8a6847' : '#765638', [i * 11.5, 24, 0], [i % 2 ? 0.72 : -0.72, 0, 0], 4))),
  });
  const standing: Copy[] = [
    ...spikes.map((p) => ({ ...p, size: 34, long: 1.5 })),
    ...fires.map((p) => ({ ...p, size: 17 })),
    ...pillars.map((p) => ({ ...p, size: 30 })),
  ];
  return { fires, standing };
}
