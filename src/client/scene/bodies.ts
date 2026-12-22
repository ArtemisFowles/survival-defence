import type { BufferGeometry } from 'three';
import { cloth, loft, tufts, Sculpture, type Cloth, type Look, type Station } from './sculpt';
import { uprightJoints, type Build, type UprightJoint } from './skeletons';
import type { Triple } from './shapes';

// The parts that several upright figures share: muscle, faces, hands and clothing.

export type Person = Sculpture<UprightJoint>;

/** Arms and legs are held a little out from the body while it is made. */
export const person = (build: Build): Person =>
  new Sculpture(uprightJoints(build), { armL: [0.85, 0, 0], armR: [-0.85, 0, 0], legL: [0.14, 0, 0], legR: [-0.14, 0, 0] });

export const SIDES = [
  { side: -1, arm: 'armL', fore: 'foreL', tool: 'toolL', leg: 'legL', shin: 'shinL' },
  { side: 1, arm: 'armR', fore: 'foreR', tool: 'toolR', leg: 'legR', shin: 'shinR' },
] as const;

/** 1 is a fit person. */
export interface Bulk {
  chest?: number;
  belly?: number;
  arm?: number;
  leg?: number;
}

/** Bare muscle from neck to ankle. */
export function muscles(s: Person, build: Build, { chest = 1, belly = 1, arm = 1, leg = 1 }: Bulk = {}): void {
  const up = build.back / 19.5;
  const out = build.shoulder / 9.4;
  s.on('body').ball([-0.3, 1, 0], [5 * belly, 5.4, 6.6 * belly], { melt: 3 });
  for (const z of [-3, 3]) s.ball([-2.6 * belly, -2, z * belly], [3.9 * leg, 4.4, 3.7 * leg], { melt: 2.4 });
  s.on('torso').ball([0.2, 6 * up, 0], [4.7 * belly, 7 * up, 6 * belly], { melt: 4 }).ball([-0.4, 14 * up, 0], [5.7 * chest, 7.8 * up, 7.6 * chest * out ** 0.5], { melt: 4 });
  for (const z of [-1, 1]) {
    s.ball([3.6 * chest, 15.6 * up, z * 3.4 * chest], [2.7 * chest, 3.1 * up, 3.7 * chest], { melt: 1.3, turn: [z * 0.25, 0, 0.15] });
    s.limb([-0.6, build.back + 3.2, z * 1.2], [-0.6, build.back + 0.4, z * build.shoulder * 0.85], 2 * chest, 2.3 * chest, { melt: 3 });
    s.ball([-4 * chest, 14.5 * up, z * 4.2 * chest], [2.4 * chest, 4.6 * up, 3.2 * chest], { melt: 2, turn: [z * 0.3, 0, 0] });
    s.limb([-1.4, 14 * up, z * 6.6 * chest], [-0.6, 5 * up, z * 4.8 * belly], 2.5 * chest, 1.6, { melt: 3 });
    for (const y of [3.4, 6.2, 9]) s.ball([4.2 * belly, y * up, z * 1.6], [1.1, 1.35 * up, 1.5], { melt: 0.9 });
  }
  s.on('head').limb([-0.6, -4, 0], [0.8, 4, 0], 2.9 * chest ** 0.6, 2.5 * chest ** 0.5, { melt: 2.5 });
  for (const { side, arm: a, fore, leg: l, shin } of SIDES) {
    const [long, low] = [build.arm, build.fore];
    s.on(a)
      .ball([0, -0.8, side * 0.4], [3.5 * arm, 4.6 * arm, 3.4 * arm], { melt: 2.6 })
      .limb([0.8 * arm, -long * 0.3, 0], [0.7, -long * 0.82, 0], 2.5 * arm, 2 * arm, { melt: 1.6 })
      .limb([-0.9 * arm, -long * 0.25, 0], [-0.6, -long * 0.85, 0], 2.3 * arm, 1.8 * arm, { melt: 1.2 });
    s.on(fore)
      .ball([-0.4, 0, 0], [2 * arm, 2.1 * arm, 2 * arm], { melt: 1.6 })
      .limb([0.2, -low * 0.12, side * 0.4], [0.2, -low * 0.42, side * 0.3], 2.3 * arm, 2.2 * arm, { melt: 1.8 })
      .limb([0.1, -low * 0.42, 0], [0, -low * 0.92, 0], 2.1 * arm, 1.45 * arm, { melt: 1.8 });
    const thigh = build.hip * 0.48;
    s.on(l)
      .limb([0.8, -1, side * 0.4], [0.8, -thigh * 0.9, 0], 4.2 * leg, 2.7 * leg, { melt: 2.4 })
      .limb([-1.4, -2, 0], [-0.8, -thigh * 0.85, 0], 3.3 * leg, 2.2 * leg, { melt: 1.6 })
      .ball([1.2, -thigh * 0.72, side * -1.5], [2 * leg, 3.2, 1.7 * leg], { melt: 1.2 });
    const calf = build.hip * 0.52;
    s.on(shin)
      .ball([0.6, 0, 0], [2.3 * leg, 2.5, 2.2 * leg], { melt: 1.5 })
      .limb([-1, -calf * 0.14, 0], [-1, -calf * 0.42, 0], 2.4 * leg, 2.1 * leg, { melt: 2 })
      .limb([0.2, 0, 0], [-0.2, -calf * 0.88, 0], 2.1 * leg, 1.5 * leg, { melt: 2 });
  }
}

/** A closed hand, for holding things that lie along x. */
export function fists(s: Person, build: Build, size = 1): void {
  for (const { side, fore } of SIDES) {
    s.on(fore).ball([0, -build.fore + 0.2, side * 0.3], [2 * size, 2 * size, 1.8 * size], { melt: 1.3 });
    for (const x of [-1.5, -0.5, 0.5, 1.5]) {
      s.limb([x * size, -build.fore - 0.9 * size, side * 1.4 * size], [x * size, -build.fore - 1.6 * size, side * -1 * size], 0.72 * size, 0.62 * size, { melt: 0.35 });
    }
    s.limb([1.6 * size, -build.fore + 0.8, side * -1], [2.2 * size, -build.fore - 1, side * -1.5 * size], 0.75 * size, 0.6 * size, { melt: 0.5 });
  }
}

/** Open, clawed hands. */
export function claws(s: Person, build: Build, flesh: Look, nail: Look, size = 1): void {
  for (const { side, fore } of SIDES) {
    s.on(fore).of(flesh).ball([0.2, -build.fore - 0.6, 0], [1.6 * size, 2.7 * size, 2.3 * size], { melt: 1.6 });
    [-1.8, -0.6, 0.6, 1.8].forEach((z, i) => {
      const [y, long] = [-build.fore - 2.6 * size, (i === 0 || i === 3 ? 2.6 : 3.4) * size];
      s.of(flesh).limb([0.4, y, z * size], [1 * size, y - long * 0.6, z * 1.25 * size], 0.78 * size, 0.7 * size, { melt: 0.7 });
      s.limb([1 * size, y - long * 0.6, z * 1.25 * size], [2.6 * size, y - long, z * 1.3 * size], 0.72 * size, 0.6 * size, { melt: 0.4 });
      s.of(nail).fix(horn([[2.4 * size, y - long + 0.3, z * 1.3 * size], [4.2 * size, y - long - 1.1 * size, z * 1.35 * size], [5 * size, y - long - 2.8 * size, z * 1.35 * size]], 0.62 * size, 6));
    });
    s.of(flesh).limb([1 * size, -build.fore + 0.2, side * -1.6 * size], [3 * size, -build.fore - 2 * size, side * -2.4 * size], 0.9 * size, 0.7 * size, { melt: 0.7 });
    s.of(nail).fix(horn([[2.9 * size, -build.fore - 1.9 * size, side * -2.4 * size], [4.3 * size, -build.fore - 3.4 * size, side * -2.4 * size]], 0.6 * size, 6));
  }
}

/** Boots, or bare feet with claws. */
export function feet(s: Person, build: Build, look: Look, size = 1, nail?: Look): void {
  const ground = -build.hip * 0.52;
  for (const { shin } of SIDES) {
    s.on(shin).of(look)
      .limb([-0.9, ground * 0.82, 0], [-0.6, ground + 2.2, 0], 1.7 * size, 2 * size, { melt: 1.2 })
      .limb([-1.2, ground + 1.8 * size, 0], [4.6 * size, ground + 1.3 * size, 0], 1.8 * size, 1.4 * size, { melt: 1.2, wide: 1.25 })
      .slab([1.6 * size, ground + 0.5, 0], [9 * size, 1, 4.2 * size], 0.4, { melt: 0.5 });
    if (nail) {
      for (const z of [-1.7, 0, 1.7]) {
        s.of(look).limb([4 * size, ground + 1.2, z * size], [6.4 * size, ground + 0.9, z * 1.2 * size], 1 * size, 0.8 * size, { melt: 0.5 });
        s.of(nail).fix(horn([[6.4 * size, ground + 1, z * 1.2 * size], [8.8 * size, ground + 0.3, z * 1.25 * size]], 0.7 * size, 6));
      }
    }
  }
}

/** A curved, tapering point through these places. */
export function horn(path: Triple[], thick: number, sides = 9): BufferGeometry {
  // Extra places between, so that it curves.
  const fine: Station[] = [];
  const steps = Math.max(6, (path.length - 1) * 4);
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * (path.length - 1);
    const k = Math.min(path.length - 2, Math.floor(t));
    const f = t - k;
    const point = (n: number) => path[Math.min(path.length - 1, Math.max(0, n))]!;
    const at = [0, 1, 2].map((c) => {
      const [p0, p1, p2, p3] = [point(k - 1)[c]!, point(k)[c]!, point(k + 1)[c]!, point(k + 2)[c]!];
      return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
    }) as Triple;
    fine.push({ at, w: thick * (1 - (i / steps) ** 1.4 * 0.94) * (1 + (i % 2) * 0.05) });
  }
  return loft(fine, sides);
}

export interface Face {
  skin: Look;
  eyes: Look;
  /** 1 is a strong jaw. */
  jaw?: number;
}

/** A human head, facing along x. */
export function face(s: Person, { skin, eyes, jaw = 1 }: Face): void {
  s.on('head').of(skin)
    .ball([0, 9.4, 0], [4.1, 4.3, 3.5], { melt: 1.5 })
    .ball([1.4, 6, 0], [2.9, 3.1, 2.7 * jaw], { melt: 1.8 })
    .limb([2.2, 4, -1.1], [2.2, 4, 1.1], 1.2 * jaw, 1.2 * jaw, { melt: 1.2 })
    .limb([3.5, 9.6, -1.9], [3.5, 9.6, 1.9], 0.75, 0.75, { melt: 0.8 })
    .limb([3.8, 9.2, 0], [4.9, 7.2, 0], 0.45, 0.75, { melt: 0.6 })
    .limb([3.6, 5.6, -0.9], [3.6, 5.6, 0.9], 0.55, 0.55, { melt: 0.5 });
  for (const z of [-1, 1]) {
    s.ball([3.7, 8.5, z * 1.55], [1, 0.75, 1], { cut: true, melt: 0.7 });
    s.ball([-0.4, 8, z * 3.6], [1.1, 1.5, 0.6], { melt: 0.4 });
  }
  s.of(eyes);
  for (const z of [-1, 1]) s.bead([3.05, 8.5, z * 1.5], 0.72);
}

const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** A cloak from the shoulders down. */
export function cloak(s: Person, look: Look, shape: Partial<Cloth> = {}): void {
  s.on('cape').of(look).drape(cloth({ top: 7.5, bottom: 12, long: 45, folds: 4, deep: 2.2, wrap: 3, flare: 5, ...shape }), (p) => {
    const low = smooth(10, 26, -p.y);
    return { cape: 1 - low, hem: low };
  });
}

/** Cloth hanging from the belt, moved by whichever leg is behind it. `x` is how far out it hangs, front or back. */
export function skirt(s: Person, look: Look, x: number, shape: Partial<Cloth> = {}, y = 2): void {
  const g = cloth({ top: 3.6, bottom: 5, long: 17, folds: 2, deep: 1.1, seed: 4, flare: 2, ...shape });
  if (x > 0) g.rotateY(Math.PI);
  g.translate(x, y, 0);
  s.on('body').of(look).drape(g, (p) => {
    const low = smooth(-1, 17, -p.y) * 0.7;
    const right = smooth(-3, 3, p.z);
    return { body: 1 - low, legL: low * (1 - right), legR: low * right };
  });
}

/** Cloth all the way round, to the knees or the ground. */
export function robe(s: Person, look: Look, radius: number, hem: number, long: number, folds: number, torn = 0): void {
  // A bent sheet: the flat cloth is wrapped once round the body.
  const g = cloth({ top: Math.PI, bottom: Math.PI, long, folds, deep: 1.7, torn, seed: 2 });
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const down = -y / long;
    const r = radius + (hem - radius) * down ** 1.2 - x;
    p.setXYZ(i, -Math.cos(z) * r * 0.86, y, Math.sin(z) * r);
  }
  g.computeVertexNormals();
  g.translate(0, 3, 0);
  s.on('body').of(look).drape(g, (q) => {
    const low = smooth(2, long, -q.y) * 0.55;
    const right = smooth(-6, 6, q.z);
    return { body: 1 - low, legL: low * (1 - right), legR: low * right };
  });
}

/** Rough hair or fur over a lump, with loose points standing out of it. */
export function pelt(s: Person, look: Look, at: Triple, radii: Triple, count: number, long: number, options: Parameters<typeof tufts>[5] = {}): void {
  s.of(look).ball(at, radii, { melt: 1.5 }).fix(tufts(at, radii, count, long, 0.55, options));
}

/** A straight double-edged blade along x, with its edges up and down. */
export const blade = (from: number, to: number, wide: number, thick = 0.5): BufferGeometry =>
  loft(
    [
      { at: [from, 0, 0], w: thick * 1.1, h: wide },
      { at: [from + (to - from) * 0.45, 0, 0], w: thick, h: wide * 0.94 },
      { at: [to - wide * 3, 0, 0], w: thick * 0.8, h: wide * 0.8 },
      { at: [to - wide, 0, 0], w: thick * 0.5, h: wide * 0.42 },
      { at: [to, 0, 0], w: 0.05, h: 0.05 },
    ],
    4,
    true,
  );

/** A round pole along x. */
export const pole = (from: number, to: number, r1: number, r2 = r1, sides = 10): BufferGeometry =>
  loft([{ at: [from, 0, 0], w: r1 }, { at: [(from + to) / 2, 0, 0], w: (r1 + r2) / 2 }, { at: [to, 0, 0], w: r2 }], sides);
