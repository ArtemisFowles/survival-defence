import type { BufferGeometry } from 'three';
import { blade, cloak, face, feet, fists, horn, muscles, pelt, person, pole, robe, SIDES, skirt, type Person } from './bodies';
import type { Upright } from './models';
import { cloth, loft, plate, tufts, type Look } from './sculpt';
import type { Triple } from './shapes';
import { PERSON, type Build } from './skeletons';

// The first six heroes, their helper, and those they call on. The rest are in newcomers.ts.

export const SKIN: Look = { colour: '#b98564', deep: '#8f5a45', grain: 'skin', rough: 0.55, bumps: 0.12, size: 3 };
export const STEEL: Look = { colour: '#8d949b', deep: '#5f666d', grain: 'metal', rough: 0.36, metal: 0.9, bumps: 0.1, size: 4 };
export const DARK_STEEL: Look = { colour: '#565c63', deep: '#3a3f45', grain: 'metal', rough: 0.42, metal: 0.85, bumps: 0.1, size: 4 };
export const EDGE: Look = { colour: '#d5dbe0', deep: '#a4abb2', grain: 'metal', rough: 0.22, metal: 0.95 };
export const BRASS: Look = { colour: '#a9803a', deep: '#6e4e20', grain: 'metal', rough: 0.38, metal: 0.9 };
export const LEATHER: Look = { colour: '#5a3a24', deep: '#3a2416', grain: 'leather', rough: 0.6, bumps: 0.14, size: 3 };
export const DARK_LEATHER: Look = { colour: '#33241a', deep: '#201610', grain: 'leather', rough: 0.55, bumps: 0.14, size: 3 };
export const EYES: Look = { colour: '#1a1512', grain: 'bone', rough: 0.15 };
export const HAFT: Look = { colour: '#5b3f29', deep: '#3b2818', grain: 'bark', rough: 0.7 };

interface Wear {
  under: Look;
  plate: Look;
  dark: Look;
  trim: Look;
  cloth: Look;
  slit: Look;
  edge: Look;
  crest: Look;
}

/** Full plate over mail, a closed helmet with a crest, a long sword and a tall shield. */
function knight(wear: Wear): Person {
  const b: Build = { ...PERSON, shoulder: 10 };
  const s = person(b);
  s.of(wear.under);
  muscles(s, b, { chest: 0.98, arm: 0.95, leg: 0.95 });
  // Breastplate, with a ridge down the middle, over bands that guard the belly.
  s.on('torso').of(wear.plate)
    .ball([0.8, 14, 0], [6.9, 8, 8.7], { melt: 0.3 })
    .limb([7.3, 19, 0], [7.6, 10, 0], 0.4, 0.7, { melt: 1.6 })
    .ball([-1.6, 15, 0], [5.8, 7, 8], { melt: 0.3 });
  s.of(wear.trim).ring([0.9, 8.6, 0], 5.5, 0.55, { wide: 1.2, melt: 0.2, turn: [0, 0, 0.1] });
  s.of(wear.plate);
  for (const [y, r] of [[6.8, 5.4], [4.6, 5.6], [2.3, 6]] as const) s.ring([0.4, y, 0], r, 1.35, { wide: 1.16, melt: 0.15 });
  s.of(DARK_LEATHER === wear.dark ? wear.dark : LEATHER).ring([0.2, 0.4, 0], 6.3, 0.9, { wide: 1.12, melt: 0.2 });
  s.of(wear.trim).slab([7, 0.4, 0], [1.2, 2.6, 3], 0.4, { melt: 0.1 });
  s.on('body').of(wear.plate);
  for (const z of [-1, 1]) for (const [y, out] of [[-2, 0], [-4.6, 0.7]] as const) {
    s.slab([1.6, y, z * (7.4 + out)], [8.6, 3.6, 1.4], 0.6, { melt: 0.2, turn: [z * -0.24, z * 0.25, 0] });
  }
  s.on('torso').of(wear.plate).ring([0, 21.6, 0], 3.6, 1.1, { wide: 1.15, melt: 0.6 });
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(wear.plate)
      .ball([0, 0.9, side * 0.9], [5.2, 4.2, 4.9], { melt: 0.2 })
      .ball([0.1, -2.1, side * 1.3], [4.7, 3.2, 4.3], { melt: 0.1 })
      .ball([0.1, -4.4, side * 1.3], [4.1, 2.8, 3.7], { melt: 0.1 })
      .limb([0, -5, 0], [0, -10.4, 0], 3, 2.8, { melt: 0.2 });
    s.of(wear.trim).ring([0, -0.2, side * 0.9], 5, 0.45, { melt: 0.1 });
    s.on(fore).of(wear.plate)
      .ball([-0.4, 0, 0], [3.1, 2.7, 3], { melt: 0.15 })
      .ball([0, 0, side * 2.4], [2.4, 2.6, 0.9], { melt: 0.3 })
      .limb([0, -2.6, 0], [0, -8.6, 0], 3.05, 2.35, { melt: 0.2 })
      .ring([0, -9, 0], 2.3, 0.6, { melt: 0.2 });
    s.on(leg).of(wear.plate).limb([0.9, -4.6, 0], [0.8, -14.6, 0], 4.5, 3.5, { melt: 0.2 });
    s.of(wear.dark).ring([0.8, -13.6, 0], 3.6, 0.6, { melt: 0.1 });
    s.on(shin).of(wear.plate)
      .ball([1.1, 0.2, 0], [3.1, 3.5, 3.1], { melt: 0.2 })
      .ball([0.6, 0, side * 2.8], [2.3, 2.6, 0.8], { melt: 0.3 })
      .limb([-0.3, -3, 0], [-0.1, -14.6, 0], 3.35, 2.5, { melt: 0.2 })
      .limb([2.8, -3.4, 0], [2, -13.6, 0], 0.5, 0.4, { melt: 1 });
  }
  s.of(wear.plate);
  fists(s, b, 1.15);
  feet(s, b, wear.dark, 1.08);
  // Helmet: a domed skull, a pointed visor with a slit, breaths, and a comb.
  s.on('head').of(wear.plate)
    .ball([-0.4, 10, 0], [5.1, 5.2, 4.6], { melt: 0.3 })
    .limb([-0.6, 4.6, 0], [-0.4, 9, 0], 4.5, 4.8, { melt: 0.4 })
    .ball([2, 7.4, 0], [4.4, 4.8, 3.9], { melt: 0.3 })
    .limb([5.4, 11, 0], [6.5, 4.8, 0], 0.4, 0.6, { melt: 1.4 })
    .slab([5.6, 9.3, 0], [4, 1, 6.2], 0.2, { cut: true, melt: 0.2 });
  for (const z of [-1, 1]) for (const y of [5, 6.4]) s.slab([5.8, y, z * 1.8], [3, 0.55, 1.2], 0.1, { cut: true, melt: 0.1 });
  s.of(wear.slit).bead([2.4, 9.3, 0], [2.6, 1.2, 3]);
  s.of(wear.trim).limb([4.2, 12, 0], [5.4, 10.4, 0], 0.6, 0.5, { melt: 0.4 }).ring([-0.3, 5, 0], 4.6, 0.5, { melt: 0.1 });
  s.of(wear.crest);
  const comb = Array.from({ length: 9 }, (_, i) => {
    const angle = 1 + i * 0.27;
    return [Math.cos(angle) * 6.1 - 0.6, 10 + Math.sin(angle) * 6.3, 0] as const;
  });
  comb.slice(1).forEach((p, i) => s.limb([...comb[i]!], [...p], 1.9, 1.9, { wide: 0.5, melt: 0.6 }));
  comb.forEach(([x, y]) => s.fix(tufts([x, y, 0], [1.9, 1.9, 0.9], 60, 1.9, 0.42, { hang: 0.4, seed: x * 9 })));
  // Sword.
  s.on('toolR').of(DARK_LEATHER).fix(pole(-4, 3, 0.85, 0.85));
  s.of(wear.trim).fix(loft([{ at: [-6, 0, 0], w: 0.5 }, { at: [-5.2, 0, 0], w: 1.4 }, { at: [-4, 0, 0], w: 0.9 }], 10));
  s.fix(loft([{ at: [3.4, -6, 0], w: 0.7, h: 0.5 }, { at: [3.6, -5, 0], w: 0.8, h: 0.8 }, { at: [3.2, 0, 0], w: 1.1, h: 1 }, { at: [3.6, 5, 0], w: 0.8, h: 0.8 }, { at: [3.4, 6, 0], w: 0.7, h: 0.5 }], 8));
  s.of(wear.edge).fix(blade(3.6, 37, 2.1, 0.55));
  s.of(wear.dark).fix(blade(3.8, 26, 0.55, 0.72));
  // Shield, hollow behind, strapped to the arm.
  shield(s, wear);
  // Rivets along the plates.
  s.on('torso').of(wear.trim);
  for (const z of [-1, 1]) {
    for (let i = 0; i < 5; i++) s.bead([7.1 - i * 0.55, 9.6 + i * 0.2, z * (1.6 + i * 1.5)], 0.32);
    for (const y of [2.3, 4.6, 6.8]) s.bead([5.9, y, z * 3.6], 0.36);
  }
  for (const { side, arm, fore, shin } of SIDES) {
    s.on(arm);
    for (const x of [-3, -1, 1, 3]) s.bead([x, -2.9, side * (5.2 - Math.abs(x) * 0.25)], 0.34);
    s.on(fore).bead([1.5, -3.4, side * 2.4], 0.32).bead([1.2, -7.6, side * 1.9], 0.32);
    s.on(shin).bead([1.6, -4, side * 2.8], 0.32).bead([1.4, -12.6, side * 2.2], 0.32);
  }
  skirt(s, wear.cloth, 7, { top: 3.8, bottom: 4.6, long: 19, torn: 0.25 }, 0.4);
  skirt(s, wear.cloth, -6.2, { top: 4.4, bottom: 5.2, long: 18, torn: 0.25, seed: 7 }, 0.4);
  return s;
}

/** A tall shield, bent round the arm: a steel rim over a dark, painted face, with a sword on it for a badge. */
function shield(s: Person, wear: Wear): void {
  const outline = (grow: number): [number, number][] => {
    const right = [[0, 12.8], [4.4, 14], [9.2, 13.4], [10, 6], [9.6, -1], [7.6, -8], [4.2, -14.4], [0, -19.6]] as const;
    const all = [...right, ...right.slice(1, -1).reverse().map(([x, y]) => [-x, y] as const)];
    return all.map(([x, y]) => [x * (1 - grow / 10), y - Math.sign(y + 1) * grow]);
  };
  /** Bends flat plate into the curve of the shield, which faces away from the arm. */
  const bent = (flat: BufferGeometry, out: number) => {
    const p = flat.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - out + p.getX(i) ** 2 * 0.026 + Math.max(0, -p.getY(i) - 6) ** 2 * 0.008);
    flat.computeVertexNormals();
    return flat;
  };
  const strip = (x: number, y: number, tx: number, ty: number, wide: number, thick: number) => {
    const n = 10;
    const [dx, dy] = [tx - x, ty - y];
    const [sx, sy] = [(-dy / Math.hypot(dx, dy)) * wide, (dx / Math.hypot(dx, dy)) * wide];
    const side = (k: number) => Array.from({ length: n + 1 }, (_, i): [number, number] => [x + (dx * i) / n + sx * k, y + (dy * i) / n + sy * k]);
    return plate([...side(1), ...side(-1).reverse()], thick, thick * 0.4);
  };
  const at: Triple = [1.5, 1.5, -5];
  s.on('toolL').of(wear.dark).fix(bent(plate(outline(0), 1.1, 0.3), 0), at);
  // The rim, in strips laid end to end, with a rivet at each joint.
  s.of(wear.plate);
  const rim = outline(0.7);
  rim.forEach(([x, y], i) => {
    const [tx, ty] = rim[(i + 1) % rim.length]!;
    s.fix(bent(strip(x, y, tx, ty, 1.05, 1.5), 0.5), at);
  });
  s.of(wear.trim);
  for (const [x, y] of rim) s.bead([at[0] + x, at[1] + y, at[2] - 1.4 + x * x * 0.026 + Math.max(0, -y - 6) ** 2 * 0.008], 0.62);
  s.fix(bent(strip(0, 9, 0, -12.6, 0.75, 1), 1), at).fix(bent(strip(-4.6, 4.6, 4.6, 4.6, 0.75, 1), 1), at);
  s.fix(bent(strip(-7.6, 0.4, 0, -5.4, 0.42, 0.7), 0.7), at).fix(bent(strip(0, -5.4, 7.6, 0.4, 0.42, 0.7), 0.7), at);
  s.bead([at[0], at[1] + 9.6, at[2] - 1.2], 1.25).bead([at[0], at[1] + 4.6, at[2] - 1.4], [1.7, 1.7, 1]);
  // A strap for the arm.
  s.of(LEATHER).limb([-3, 1.5, -3.4], [6, 1.5, -3.4], 0.7, 0.7, { wide: 1.6 });
}

const RED_CLOTH: Look = { colour: '#6f1d1a', deep: '#4a1210', grain: 'cloth', rough: 0.85 };

export function bulwark(): Upright {
  const s = knight({
    under: { colour: '#54575b', deep: '#3c3e42', grain: 'mail', rough: 0.55, metal: 0.6, bumps: 0.25, size: 0.9 },
    plate: STEEL, dark: DARK_STEEL, trim: BRASS, cloth: RED_CLOTH, edge: EDGE,
    slit: { colour: '#060708', grain: 'metal', rough: 0.9 },
    crest: { colour: '#7d1c17', deep: '#54100d', grain: 'fur', rough: 0.8, bumps: 0.5, size: 1.2 },
  });
  cloak(s, { colour: '#5a1815', deep: '#3a0f0d', grain: 'cloth', rough: 0.88 }, { torn: 0.15, long: 46 });
  return { body: 'upright', fighting: 'sword', scale: 1.12, tall: 74, stoop: 0.05, build: PERSON, sculpture: s };
}

/** A knight of pale old stone, lit from within. */
export function guard(): Upright {
  const stone: Look = { colour: '#878d93', deep: '#5d6368', grain: 'stone', rough: 0.8, bumps: 0.45, size: 4.5 };
  const dark: Look = { colour: '#5d6369', deep: '#43484d', grain: 'stone', rough: 0.85, bumps: 0.45, size: 4.5 };
  const lit: Look = { colour: '#a184ff', grain: 'bone', rough: 0.5, glow: 2.4 };
  const s = knight({
    under: { ...dark, veins: '#8f6cff', size: 6 }, plate: stone, dark, trim: dark, slit: lit, crest: dark, edge: stone,
    cloth: { colour: '#463a66', deep: '#2f2748', grain: 'cloth', rough: 0.9 },
  });
  return { body: 'upright', fighting: 'sword', scale: 1.08, tall: 74, stoop: 0.02, build: PERSON, sculpture: s };
}

/** Oiled leather, a deep hood and long cloak, a quiver, and a tall bow. */
export function longshot(): Upright {
  const GREEN: Look = { colour: '#37452f', deep: '#252f21', grain: 'cloth', rough: 0.9 };
  const LINEN: Look = { colour: '#6f6650', deep: '#4f4838', grain: 'cloth', rough: 0.9, bumps: 0.25, size: 3 };
  const b: Build = { ...PERSON, shoulder: 8.6 };
  const s = person(b);
  s.of(LINEN);
  muscles(s, b, { chest: 0.86, belly: 0.88, arm: 0.86, leg: 0.88 });
  // Jerkin, laced in front, with a strap across it.
  s.on('torso').of(LEATHER)
    .ball([0, 13, 0], [5.8, 8.2, 7.2], { melt: 0.4 })
    .limb([0, 4, 0], [0, 9, 0], 5.2, 5.4, { melt: 1.2, wide: 1.16 })
    .limb([5.2, 19, 0], [5.4, 5, 0], 0.3, 0.3, { cut: true, melt: 0.3 });
  s.of(DARK_LEATHER).ring([0, 1.8, 0], 5.6, 0.9, { wide: 1.14, melt: 0.2 });
  s.limb([3.6, 20, -5.6], [5.4, 7, 4.6], 0.75, 0.75, { melt: 0.2 }).limb([5.4, 7, 4.6], [0, 4, 6.6], 0.75, 0.75, { melt: 0.2 });
  s.of(BRASS).slab([5.9, 1.8, 0], [1, 2.2, 2.4], 0.3).slab([5.6, 13, -0.6], [0.9, 1.8, 1.8], 0.3, { turn: [0.6, 0, 0] });
  s.of(LEATHER);
  for (const z of [-1, 1]) s.slab([1.6, -0.6, z * 6.6], [3.4, 4, 2.4], 0.8, { melt: 0.2 });
  // Shoulder cape and hood.
  s.of(GREEN).ball([-0.4, 19.6, 0], [6.4, 3.8, 9.2], { melt: 0.8 }).ring([0, 22.2, 0], 4.4, 1.5, { wide: 1.1, melt: 1.2 });
  for (const { arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(LEATHER).ring([0, -7, 0], 2.4, 0.5);
    s.on(fore).of(LEATHER).limb([0, -2.6, 0], [0, -8.8, 0], 2.65, 2.1, { melt: 0.2 });
    s.of(DARK_LEATHER);
    for (const y of [-3.6, -5.6, -7.6]) s.ring([0, y, 0], 2.45, 0.35);
    s.on(leg).of(DARK_LEATHER).ring([0.4, -8, 0], 3.7, 0.5);
    s.on(shin).of(LEATHER).limb([-0.2, -4.4, 0], [-0.3, -15, 0], 3.2, 2.5, { melt: 0.3 }).ring([-0.1, -4.4, 0], 3.1, 0.8, { melt: 0.3 });
  }
  s.of(DARK_LEATHER);
  fists(s, b, 0.92);
  feet(s, b, DARK_LEATHER, 0.92);
  face(s, { skin: SKIN, eyes: EYES, jaw: 0.9 });
  s.of(GREEN)
    .ball([-1.4, 9.6, 0], [5.4, 5.9, 4.9], { melt: 0.6 })
    .limb([-1, 4, 0], [-1, 9, 0], 4.6, 4.6, { melt: 1.5 })
    .limb([-3.4, 12.4, 0], [-7, 11, 0], 2.8, 1, { melt: 2 })
    .ball([4.2, 7.4, 0], [3.4, 5, 3.2], { cut: true, melt: 0.8 })
    .ring([2.6, 8.2, 0], 4.2, 0.55, { turn: [0, 0, -1.4], wide: 0.86, melt: 0.6 });
  s.of(SKIN).ball([1.5, 8, 0], [2.9, 4, 2.8], { melt: 0.1 });
  s.limb([3.6, 8.4, 0], [4.7, 6.6, 0], 0.45, 0.7, { melt: 0.5 });
  s.of(EYES);
  for (const z of [-1, 1]) s.bead([3.9, 8.3, z * 1.3], 0.65);
  // Quiver.
  s.on('cape').of(DARK_LEATHER).fix(loft([{ at: [-3.4, -15, -5], w: 1.9 }, { at: [-3.4, -14, -4.6], w: 2.4 }, { at: [-3.6, 1, 3.4], w: 2.8 }, { at: [-3.6, 1.6, 3.7], w: 3 }], 12));
  s.of({ colour: '#b9ab8c', deep: '#7d7059', grain: 'fur', rough: 0.9 });
  for (let i = 0; i < 7; i++) {
    const [x, z] = [-3.6 + Math.cos(i * 2.4) * 1.5, 4.2 + Math.sin(i * 2.4) * 1.5];
    const lean: [number, number, number] = [0.5 + Math.sin(i * 1.7) * 0.07, 0, 0.1 + Math.cos(i * 2.9) * 0.08];
    s.fix(pole(0, 7, 0.25, 0.25, 5), [x, 0.6, z], lean);
    s.fix(plate([[1.6, -0.9], [4.6, -1.1], [5.2, 0], [4.6, 1.1], [1.6, 0.9]].map(([a, b]) => [a! + 2, b!]), 0.24, 0.05), [x, 0.6, z], lean);
  }
  cloak(s, GREEN, { top: 7, bottom: 11, long: 47, torn: 0.35, deep: 2.4 });
  skirt(s, GREEN, 5.4, { top: 3.4, bottom: 4.4, long: 13, torn: 0.3 });
  skirt(s, GREEN, -5.4, { top: 5, bottom: 6, long: 14, torn: 0.3 });
  // Its tips lie along z. The string is drawn separately, as it moves.
  s.on('toolL').of(HAFT);
  for (const z of [-1, 1]) {
    s.fix(loft([{ at: [0, 0, 0], w: 0.9, h: 1.3 }, { at: [0, 0.6, z * 5], w: 0.9, h: 1.2 }, { at: [0, 2.2, z * 12], w: 0.8, h: 1 }, { at: [0, 4.8, z * 18.6], w: 0.6, h: 0.8 }, { at: [0, 7.4, z * 22.6], w: 0.45, h: 0.6 }, { at: [0, 8.2, z * 24.6], w: 0.3, h: 0.4 }], 8));
  }
  s.of(DARK_LEATHER).fix(loft([{ at: [0, 0.1, -3], w: 1.2, h: 1.5 }, { at: [0, -0.2, 0], w: 1.3, h: 1.6 }, { at: [0, 0.1, 3], w: 1.2, h: 1.5 }], 10));
  return { body: 'upright', fighting: 'bow', scale: 1.05, tall: 72, stoop: 0.06, build: b, sculpture: s };
}

/** A gaunt figure in a heavy robe and deep cowl, with a staff that burns violet. */
export function helper(): Upright {
  const ROBE: Look = { colour: '#30244a', deep: '#1f1732', grain: 'cloth', rough: 0.9 };
  const DEEP: Look = { colour: '#1d172c', deep: '#120e1d', grain: 'cloth', rough: 0.92 };
  const LIT: Look = { colour: '#b98cff', grain: 'bone', rough: 0.4, glow: 3 };
  const b: Build = { ...PERSON, shoulder: 8.8 };
  const s = person(b);
  s.of(ROBE);
  muscles(s, b, { chest: 0.9, belly: 0.85, arm: 0.85, leg: 0.7 });
  robe(s, ROBE, 6, 14, 39, 9, 0.12);
  s.on('torso').of(ROBE).ball([0, 12, 0], [5.8, 9, 7], { melt: 1 });
  s.of(DEEP).ball([-0.2, 19.8, 0], [6.6, 3.6, 9.4], { melt: 1 }).limb([5.2, 19, 0], [5.6, 2, 0], 1.3, 1.6, { melt: 0.4, wide: 1.6 });
  s.of(BRASS).ring([0, 2.4, 0], 5.6, 0.7, { wide: 1.14, melt: 0.2 }).ball([6.2, 2.4, 0], [1, 1.7, 1.7], { melt: 0.2 });
  for (const z of [-1, 1]) s.limb([6.5, 18, z * 1.9], [6.9, 2, z * 2.3], 0.28, 0.28, { melt: 0.1 });
  for (const { side, fore } of SIDES) {
    s.on(fore).of(ROBE).limb([-0.6, -1, 0], [-1.6, -9.6, side * 0.4], 2.8, 5, { melt: 1.4 }).limb([-0.2, -8, 0], [-0.8, -13, 0], 3.4, 4.6, { cut: true, melt: 0.4 });
    s.of({ ...SKIN, colour: '#8f7d78', deep: '#6a5a5c' }).limb([0, -5, 0], [0, -11, 0], 1.5, 1.2, { melt: 0.2 });
  }
  fists(s, b, 0.85);
  s.on('head').of(DEEP)
    .ball([-1.2, 9.6, 0], [5.6, 6.2, 5], { melt: 0.6 })
    .limb([-1, 3.6, 0], [-1, 9, 0], 4.8, 4.7, { melt: 1.5 })
    .limb([-2.6, 13, 0], [-6.6, 13.4, 0], 3, 0.8, { melt: 2 })
    .ball([4.4, 7.8, 0], [4, 5.2, 3.3], { cut: true, melt: 0.8 });
  s.of({ colour: '#0b0910', grain: 'cloth', rough: 1 }).bead([0.6, 8, 0], [3, 4.4, 3]);
  s.of(LIT);
  for (const z of [-1, 1]) s.bead([3.3, 8.8, z * 1.3], [0.5, 0.5, 0.8]);
  cloak(s, DEEP, { top: 8, bottom: 14, long: 52, folds: 5, torn: 0.3 });
  s.on('toolR').of(HAFT).fix(loft([-26, -14, -3, 8, 20, 30].map((x, i) => ({ at: [x, Math.sin(i * 2.1) * 0.6, Math.cos(i * 1.7) * 0.5], w: 1.05 + (i % 2) * 0.15 })), 9));
  for (let i = 0; i < 4; i++) {
    const [y, z] = [Math.cos((i * Math.PI) / 2), Math.sin((i * Math.PI) / 2)];
    s.fix(horn([[28, y * 0.6, z * 0.6], [32, y * 4, z * 4], [37, y * 4.4, z * 4.4], [41, y * 1.6, z * 1.6]], 0.8, 7));
  }
  s.of(LIT).fix(loft([{ at: [31.6, 0, 0], w: 0.1 }, { at: [34, 0, 0], w: 2 }, { at: [36.4, 0, 0], w: 2.1 }, { at: [40.4, 0, 0], w: 0.1 }], 6, true));
  return { body: 'upright', fighting: 'staff', scale: 1.12, tall: 74, stoop: 0.09, build: b, sculpture: s };
}

/** Scarred bare arms, a wolf pelt, a braided beard and a great two-headed axe. */
export function berserker(): Upright {
  const FUR: Look = { colour: '#4a3c30', deep: '#2c231c', grain: 'fur', rough: 0.95, bumps: 0.7, size: 1.4 };
  const HAIR: Look = { colour: '#7b3f1d', deep: '#54290f', grain: 'fur', rough: 0.8, bumps: 0.4, size: 0.8 };
  const HIDE: Look = { colour: '#4d2a1c', deep: '#331a11', grain: 'leather', rough: 0.75 };
  const BONE: Look = { colour: '#b7a98a', deep: '#7c6d52', grain: 'bone', rough: 0.5 };
  const b: Build = { ...PERSON, hip: 36, shoulder: 11.4, arm: 12.5, fore: 12, back: 20 };
  const s = person(b);
  s.of(SKIN);
  muscles(s, b, { chest: 1.18, belly: 1.12, arm: 1.32, leg: 1.12 });
  s.on('torso').of(DARK_LEATHER).ring([0.2, 2, 0], 6.4, 1.4, { wide: 1.16, melt: 0.3 });
  s.of(LEATHER).limb([4.4, 21, -6.8], [7, 11, 1.4], 1, 1, { melt: 0.2 }).limb([7, 11, 1.4], [3, 3, 7], 1, 1, { melt: 0.2 });
  s.of(DARK_STEEL).ball([7.2, 2, 0], [1.4, 3, 3], { melt: 0.2 }).ring([7.2, 11.6, 0.8], 1.9, 0.5, { turn: [0, 0, 1.5], melt: 0.1 });
  pelt(s, FUR, [-1.4, 21, 0], [6, 4.4, 11.6], 420, 5, { hang: 0.8 });
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm);
    pelt(s, FUR, [-0.3, 1.6, side * 1.4], [5.4, 4.2, 5], 190, 5, { hang: 0.9, seed: 9 });
    s.on(fore).of(LEATHER).limb([0, -4, 0], [0, -9, 0], 3.1, 2.5, { melt: 0.2 });
    s.of(DARK_STEEL);
    for (const y of [-4.4, -8.8]) s.ring([0, y, 0], 2.9 + (y > -6 ? 0.2 : -0.3), 0.55);
    s.on(leg).of(HIDE).limb([0.5, -2, 0], [0.5, -15, 0], 4.7, 3.4, { melt: 0.6 });
    s.on(shin);
    pelt(s, FUR, [-0.2, -6, 0], [3.9, 5.6, 3.7], 170, 4.4, { hang: 1.1, seed: 4 });
    s.of(LEATHER);
    for (const y of [-4, -8]) s.ring([-0.2, y, 0], 3.8, 0.5);
  }
  s.of(SKIN);
  fists(s, b, 1.2);
  feet(s, b, DARK_LEATHER, 1.1);
  face(s, { skin: SKIN, eyes: EYES, jaw: 1.15 });
  // Beard in three braids.
  s.of(HAIR).ball([2.6, 4, 0], [2.8, 2.8, 3], { melt: 0.8 }).limb([4.2, 5.8, -1.8], [4.2, 5.8, 1.8], 0.7, 0.7, { melt: 0.4 });
  for (const z of [-1.7, 0, 1.7]) {
    for (let i = 0; i < 5; i++) s.ball([4.2 + i * 0.3, 2.6 - i * 1.5 - (z === 0 ? 1.4 : 0), z * (1 + i * 0.06)], [1.15 - i * 0.13, 1.1, 1.1 - i * 0.13], { melt: 0.3 });
  }
  s.fix(tufts([2.6, 3.6, 0], [2.8, 3, 3], 70, 3, 0.4, { hang: 1, from: -0.6 })).limb([-3, 9, 0], [-4.4, 1, 0], 3.2, 2, { melt: 1.5 });
  // Helmet with horns.
  s.of(DARK_STEEL).ball([-0.5, 11.4, 0], [4.9, 4.3, 4.5], { melt: 0.2 }).ring([-0.4, 10.6, 0], 4.5, 0.75, { wide: 0.93, melt: 0.2 }).limb([4.2, 11, 0], [4.9, 7.8, 0], 0.7, 0.45, { melt: 0.4 });
  s.of(BRASS).limb([4, 12, 0], [-4.8, 13.4, 0], 0.55, 0.55, { melt: 0.6 }).limb([3, 14, 0], [-3, 15.2, 0], 0.5, 0.5, { melt: 0.6 });
  s.of(BONE);
  for (const z of [-1, 1]) s.fix(horn([[-0.6, 11.8, z * 3.6], [-0.4, 13, z * 7], [0.4, 16.6, z * 9.4], [2, 20.6, z * 9]], 1.7));
  cloak(s, FUR, { top: 8, bottom: 9.5, long: 33, torn: 0.5, folds: 3 });
  skirt(s, HIDE, 6.6, { top: 4.2, bottom: 5, long: 16, torn: 0.5 });
  skirt(s, HIDE, -6, { top: 5, bottom: 6, long: 16, torn: 0.5 });
  s.on('toolR').of(HAFT).fix(pole(-11, 35, 1.15, 1));
  s.of(LEATHER);
  for (const x of [-3, 0, 3, 17, 19]) s.fix(pole(x, x + 1.6, 1.4, 1.4));
  s.of(DARK_STEEL).fix(pole(-12.4, -10.4, 1.5, 1.5)).fix(pole(26.6, 34, 1.9, 1.7)).fix(horn([[34, 0, 0], [38, 0, 0], [42, 0, 0]], 1.4, 6));
  for (const side of [-1, 1]) {
    const outline: [number, number][] = [[28, 1], [27.4, 5], [23, 10.6], [21, 14], [25.4, 13.6], [30.4, 14.2], [35.4, 13.6], [39.6, 14], [37.6, 10.6], [33.2, 5], [32.6, 1]];
    s.of(STEEL).fix(plate(outline.map(([x, y]) => [x, y * side]), 1.7, 0.6));
    s.of(EDGE).fix(plate(([[20.4, 14], [25.4, 12.6], [30.4, 13], [35.4, 12.6], [40.2, 14], [35.6, 15.6], [30.4, 16.1], [25.2, 15.6]] as [number, number][]).map(([x, y]) => [x, y * side]), 0.9, 0.42));
  }
  return { body: 'upright', fighting: 'axe', scale: 1.16, tall: 74, stoop: 0.1, build: b, sculpture: s };
}

/** Close black leather, a hood and mask, a long torn scarf and two curved daggers. */
export function nightblade(): Upright {
  const NIGHT: Look = { colour: '#23212c', deep: '#16151d', grain: 'leather', rough: 0.5, bumps: 0.15, size: 3 };
  const DUSK: Look = { colour: '#363143', deep: '#24202e', grain: 'cloth', rough: 0.9 };
  const SCARF: Look = { colour: '#7a1b2c', deep: '#4f101d', grain: 'cloth', rough: 0.9 };
  const b: Build = { ...PERSON, hip: 38, shoulder: 8.4 };
  const s = person(b);
  s.of(DUSK);
  muscles(s, b, { chest: 0.84, belly: 0.82, arm: 0.85, leg: 0.9 });
  s.on('torso').of(NIGHT).ball([0.1, 13.4, 0], [5.6, 7.6, 7], { melt: 0.4 }).limb([0, 4, 0], [0, 9, 0], 4.9, 5.1, { melt: 1.2, wide: 1.14 });
  for (const y of [5, 7.4, 9.8, 12.2]) s.ring([0.2, y, 0], 4.9 + (y - 5) * 0.05, 0.55, { wide: 1.15, melt: 0.3 });
  s.of(LEATHER);
  for (const z of [-1, 1]) s.limb([3.4, 20, z * 5.6], [5.8, 5, z * -4], 0.6, 0.6, { melt: 0.15 });
  s.ring([0.1, 1.6, 0], 5.3, 0.8, { wide: 1.14, melt: 0.2 });
  s.of(EDGE);
  for (let i = 0; i < 4; i++) s.fix(blade(0, 3.6, 0.45, 0.2), [4.4 + i * 0.4, 17 - i * 2.8, 4.4 - i * 2.2], [0, 0, 0.9]);
  s.of(SCARF).ring([0, 21.6, 0], 3.9, 1.7, { wide: 1.12, melt: 0.6, turn: [0, 0, 0.12] }).ball([3.4, 20.6, 0], [2.4, 2.2, 3.4], { melt: 1.4 });
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(NIGHT).ball([0, 0.4, side * 0.6], [4, 3, 3.8], { melt: 0.2 }).ball([0, -1.8, side * 0.8], [3.6, 2.4, 3.3], { melt: 0.1 });
    s.on(fore).of(NIGHT).limb([0, -2, 0], [0, -9, 0], 2.7, 2, { melt: 0.2 });
    s.of(DARK_STEEL).limb([-1.4, -3, side * 1.2], [-1, -8, side * 1], 1.5, 1.1, { melt: 0.2 });
    s.on(leg).of(NIGHT).ring([0.4, -7, 0], 3.7, 0.5).slab([0.6, -8, side * 3.6], [3, 4.6, 1.6], 0.5, { melt: 0.2 });
    s.on(shin).of(NIGHT).limb([-0.2, -2.6, 0], [-0.3, -15, 0], 3, 2.2, { melt: 0.3 }).ball([1.2, 0.2, 0], [2.6, 3, 2.6], { melt: 0.3 });
    s.of(LEATHER);
    for (const y of [-5, -9, -13]) s.ring([-0.2, y, 0], 2.9 + (y + 5) * 0.06, 0.4);
  }
  s.of(NIGHT);
  fists(s, b, 0.9);
  feet(s, b, NIGHT, 0.9);
  face(s, { skin: SKIN, eyes: { colour: '#ffd98a', grain: 'bone', rough: 0.3, glow: 1.2 }, jaw: 0.9 });
  s.of(DUSK).ball([2, 5.4, 0], [3.2, 2.8, 3.1], { melt: 0.3 });
  s.of(NIGHT)
    .ball([-1.2, 10, 0], [5.1, 5.6, 4.6], { melt: 0.5 })
    .limb([-1, 4, 0], [-1, 9, 0], 4.3, 4.4, { melt: 1.5 })
    .limb([-1, 14, 0], [4, 12.8, 0], 1.6, 0.8, { melt: 1.8, wide: 1.6 })
    .ball([4.6, 7.4, 0], [3, 3.6, 3.1], { cut: true, melt: 0.5 });
  s.of(SKIN).ball([1.4, 8.4, 0], [2.6, 2, 2.8], { melt: 0.1 });
  s.of(DUSK).ball([1.9, 5.6, 0], [2.9, 2.2, 2.7], { melt: 0.3 });
  s.of({ colour: '#ffd98a', grain: 'bone', rough: 0.3, glow: 1.4 });
  for (const z of [-1, 1]) s.bead([3.8, 8.6, z * 1.25], [0.4, 0.42, 0.75]);
  s.on('cape').of(SCARF);
  for (const [z, long, seed] of [[-2.6, 34, 3], [2.4, 42, 8]] as const) {
    s.drape(cloth({ top: 2, bottom: 2.9, long, folds: 1, deep: 2, torn: 0.4, seed, flare: 4 }).translate(-0.5, 1, z), (p) => ({ cape: Math.max(0, 1 + (p.y + 12) / 14), hem: Math.min(1, Math.max(0, (-p.y - 12) / 14)) }));
  }
  skirt(s, DUSK, 5.2, { top: 3, bottom: 3.6, long: 15, torn: 0.4 });
  skirt(s, DUSK, -5.4, { top: 5, bottom: 6, long: 20, torn: 0.4 });
  for (const { tool } of SIDES) {
    s.on(tool).of(DARK_LEATHER).fix(pole(-3, 3, 0.8, 0.7));
    s.of(BRASS).fix(loft([{ at: [3, -2.6, 0], w: 0.6, h: 0.4 }, { at: [3.3, 0, 0], w: 0.9, h: 0.9 }, { at: [3, 2.6, 0], w: 0.6, h: 0.4 }], 7)).fix(pole(-4, -3, 1.1, 0.9));
    s.of(EDGE).fix(loft([{ at: [3.4, 0, 0], w: 0.45, h: 1.3 }, { at: [8, -0.3, 0], w: 0.42, h: 1.5 }, { at: [13, 0.4, 0], w: 0.36, h: 1.3 }, { at: [17.4, 2, 0], w: 0.25, h: 0.8 }, { at: [20.6, 4, 0], w: 0.05, h: 0.05 }], 4, true));
  }
  return { body: 'upright', fighting: 'daggers', scale: 1.05, tall: 72, stoop: 0.2, build: b, sculpture: s };
}

/** A long weathered coat, wild white hair, and lightning held in one hand. */
export function stormcaller(): Upright {
  const COAT: Look = { colour: '#28344f', deep: '#1a2236', grain: 'cloth', rough: 0.85 };
  const DEEP: Look = { colour: '#171d2d', deep: '#0f131f', grain: 'cloth', rough: 0.9 };
  const HAIR: Look = { colour: '#b9c0c8', deep: '#868e98', grain: 'fur', rough: 0.7, bumps: 0.4, size: 0.9 };
  const LIT: Look = { colour: '#7fdcff', grain: 'bone', rough: 0.4, glow: 3 };
  const b: Build = { ...PERSON, shoulder: 8.8 };
  const s = person(b);
  s.of(DEEP);
  muscles(s, b, { chest: 0.88, belly: 0.86, arm: 0.88, leg: 0.88 });
  s.on('torso').of(COAT).ball([-0.2, 13, 0], [5.9, 8.4, 7.4], { melt: 0.5 }).limb([-0.2, 3, 0], [-0.2, 9, 0], 5.2, 5.5, { melt: 1.2, wide: 1.16 });
  s.of(DEEP).limb([5.2, 19, 0], [5.4, 3, 0], 1, 1.3, { melt: 0.2, wide: 1.8 });
  s.of(BRASS);
  for (const y of [5, 8, 11, 14, 17]) for (const z of [-1, 1]) s.ball([5.7 - Math.abs(y - 11) * 0.06, y, z * 2.4], 0.55, { melt: 0.05 });
  s.ring([0, 1.8, 0], 5.6, 0.7, { wide: 1.14, melt: 0.2 });
  s.of(LIT).ball([6.6, 1.8, 0], [0.8, 1.2, 1.2], { melt: 0.1 });
  // A high collar and mantle.
  s.of(COAT).ball([-0.6, 19.6, 0], [6, 3.2, 9.4], { melt: 0.8 }).limb([-2.4, 20, 0], [-4, 26, 0], 4.4, 5, { melt: 1.4, wide: 1.2 }).ball([0.6, 26, 0], [5, 6.6, 5.2], { cut: true, melt: 0.5 });
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(COAT).limb([0, -1, 0], [0, -11, 0], 3.4, 3, { melt: 0.8 });
    s.of(BRASS).ball([0, 1.4, side * 0.8], [4.4, 2.6, 4.2], { melt: 0.2 }).ball([0, 0, side * 1.1], [3.9, 2.4, 3.8], { melt: 0.1 });
    s.on(fore).of(COAT).limb([0, 0, 0], [-0.4, -8.4, 0], 2.8, 3.9, { melt: 0.8 }).limb([0, -8, 0], [0, -12, 0], 2.8, 3.6, { cut: true, melt: 0.3 });
    s.of(BRASS).ring([-0.4, -8.4, 0], 3.7, 0.5);
    s.of(SKIN).limb([0, -5, 0], [0, -11, 0], 1.7, 1.4, { melt: 0.2 });
    s.on(leg).of(DEEP).limb([0.4, -2, 0], [0.4, -15, 0], 4.1, 2.9, { melt: 0.5 });
    s.on(shin).of(DARK_LEATHER).limb([-0.2, -3, 0], [-0.3, -15, 0], 3.1, 2.4, { melt: 0.3 }).ring([-0.1, -3, 0], 3.1, 0.7, { melt: 0.3 });
  }
  s.of(SKIN);
  fists(s, b, 0.9);
  feet(s, b, DARK_LEATHER, 0.95);
  face(s, { skin: { ...SKIN, colour: '#a98873' }, eyes: { ...LIT, glow: 2 }, jaw: 0.95 });
  s.of(HAIR).ball([-1.6, 10.6, 0], [4.2, 4.6, 4.1], { melt: 0.8 }).ball([2.6, 4.2, 0], [2.2, 2.6, 2.3], { melt: 0.8 }).limb([3, 3, 0], [3.6, -3, 0], 1.7, 0.4, { melt: 1 });
  s.fix(tufts([-1.8, 10.6, 0], [4.3, 4.7, 4.2], 330, 6.4, 0.42, { hang: 0.75, from: -0.5 })).fix(tufts([2.8, 2.6, 0], [2, 3.4, 2.2], 60, 4, 0.4, { hang: 1.1, from: -0.8 }));
  cloak(s, COAT, { top: 6.6, bottom: 13, long: 48, folds: 5, torn: 0.2, deep: 2.6 });
  s.on('body');
  skirt(s, COAT, 5, { top: 3.2, bottom: 5, long: 24 });
  skirt(s, COAT, -5.4, { top: 5.4, bottom: 7, long: 28 });
  // Lightning in the palm.
  s.on('toolR').of(LIT).fix(loft([{ at: [3.4, 0, 0], w: 0.1 }, { at: [4.6, 0, 0], w: 1.7 }, { at: [6.4, 0, 0], w: 2.2 }, { at: [8.2, 0, 0], w: 1.7 }, { at: [9.4, 0, 0], w: 0.1 }], 10));
  for (let i = 0; i < 6; i++) {
    const turn = i * 1.05;
    s.fix(loft([0, 1, 2, 3, 4].map((k) => ({ at: [6.4 + Math.cos(k * 1.1 + turn) * 4.2, Math.sin(k * 1.1 + turn) * 4.2 + (k % 2) * 0.9, Math.sin(turn * 2 + k * 0.9) * 3.4], w: 0.32 - k * 0.05 })), 4));
  }
  return { body: 'upright', fighting: 'orb', scale: 1.08, tall: 74, stoop: 0.03, build: b, sculpture: s };
}

const LEAF: Look = { colour: '#4f6330', deep: '#33421f', grain: 'cloth', rough: 0.75 };
const BARK: Look = { colour: '#4b3a2a', deep: '#2f241a', grain: 'bark', rough: 0.92, bumps: 0.7, size: 2.2 };

/** Bark armour and moss, a mantle of leaves, antlers, and a crook with a living tip. */
export function wildkeeper(): Upright {
  const MOSS: Look = { colour: '#3b4526', deep: '#272f19', grain: 'cloth', rough: 0.95, bumps: 0.4, size: 1.5 };
  const HIDE: Look = { colour: '#4c3c2c', deep: '#33281d', grain: 'cloth', rough: 0.9 };
  const BONE: Look = { colour: '#9f9173', deep: '#6b5e46', grain: 'bone', rough: 0.55 };
  const HAIR: Look = { colour: '#4a2f1d', deep: '#2f1d12', grain: 'fur', rough: 0.8, bumps: 0.4, size: 0.8 };
  const LIT: Look = { colour: '#b9ff6a', grain: 'bone', rough: 0.4, glow: 2.6 };
  const b: Build = { ...PERSON, shoulder: 8.6 };
  const s = person(b);
  s.of(HIDE);
  muscles(s, b, { chest: 0.86, belly: 0.84, arm: 0.86, leg: 0.8 });
  robe(s, HIDE, 5.8, 12, 35, 8, 0.45);
  s.on('torso').of(BARK).ball([0.4, 13, 0], [5.8, 7.6, 7.2], { melt: 0.4 }).limb([0.2, 4, 0], [0.2, 8, 0], 5.1, 5.2, { melt: 1, wide: 1.14 });
  s.of(HAFT);
  for (const [y, r] of [[2, 5.8], [3.2, 5.7]] as const) s.ring([0, y, 0], r, 0.55, { wide: 1.14, melt: 0.2, turn: [0.05, 0, y * 0.03] });
  s.of(MOSS).ball([-0.6, 20, 0], [5.8, 3, 8.8], { melt: 1 });
  s.of(LEAF).fix(tufts([-0.5, 19.6, 0], [6, 3.4, 9.6], 130, 6.4, 1.1, { hang: 0.9, wide: 1.5 }));
  s.on('body').fix(tufts([0, 1, 0], [6.4, 4, 7.4], 90, 9, 1.1, { hang: 1.6, wide: 1.4, from: -0.4, seed: 5 }));
  for (const { side, arm, fore } of SIDES) {
    s.on(arm).of(BARK).ball([0, 0.8, side * 0.8], [4.3, 3.2, 4], { melt: 0.3 });
    s.of(LEAF).fix(tufts([0, 0.6, side * 1], [4.4, 3.2, 4], 46, 6, 1, { hang: 0.9, wide: 1.5, seed: 11 }));
    s.on(fore).of(BARK).limb([0, -2.4, 0], [0, -8.8, 0], 2.7, 2.2, { melt: 0.4 });
    s.of(LEAF).fix(tufts([0, -3, 0], [2.7, 1.4, 2.7], 20, 4, 0.8, { hang: 1.2, wide: 1.4 }));
  }
  s.of(SKIN);
  fists(s, b, 0.88);
  feet(s, b, BARK, 0.9);
  face(s, { skin: { ...SKIN, colour: '#a87c5c' }, eyes: { ...LIT, glow: 1.4 }, jaw: 0.88 });
  s.of(HAIR).ball([-1.4, 10, 0], [4.3, 4.6, 4], { melt: 0.8 }).limb([-2.6, 9, 0], [-4.4, -4, 0], 3.6, 2, { melt: 1.6, wide: 1.2 });
  s.fix(tufts([-2.6, 5, 0], [3.6, 8, 4.2], 120, 5, 0.5, { hang: 1.3, from: -0.8 }));
  // Antlers on a band of twigs.
  s.of(HAFT).ring([-0.4, 11.6, 0], 4.2, 0.6, { turn: [0, 0, 0.12] }).of(LEAF).fix(tufts([-0.4, 11.8, 0], [4.4, 0.8, 4.2], 26, 2.8, 0.8, { hang: -0.3, wide: 1.3 }));
  s.of(BONE);
  for (const z of [-1, 1]) {
    s.fix(horn([[-0.8, 12.8, z * 2.6], [-2, 17, z * 6], [-1, 22, z * 8.6], [1.6, 26.6, z * 8.2]], 1.05, 7));
    s.fix(horn([[-1.6, 16.6, z * 5.6], [2, 18.6, z * 6.8], [4.4, 21.6, z * 6.4]], 0.7, 6));
    s.fix(horn([[-1.4, 20.6, z * 8], [-4.4, 23.6, z * 10], [-5, 27, z * 10]], 0.65, 6));
    s.fix(horn([[-0.6, 23.4, z * 8.6], [2, 24.4, z * 11], [3, 26.6, z * 12]], 0.5, 6));
  }
  cloak(s, MOSS, { top: 7, bottom: 11.5, long: 44, torn: 0.6, folds: 4 });
  s.on('toolR').of(BARK).fix(loft([-25, -14, -4, 6, 17, 27].map((x, i) => ({ at: [x, Math.sin(i * 1.9) * 0.9, Math.cos(i * 2.3) * 0.7], w: 1.15 + (i % 2) * 0.25 })), 8));
  s.fix(horn([[26, 0, 0], [33, -1.4, 0], [39, 2, 0], [38.4, 7.6, 0], [33.6, 8.4, 0], [32, 5, 0]], 1.35, 8));
  s.fix(horn([[25, 0, 0], [30, 2, 1.6], [34, 0.6, 3]], 0.8, 6));
  s.of(LEAF).fix(tufts([28, 0, 0], [3, 1.4, 1.4], 22, 4.4, 0.8, { hang: 0.4, wide: 1.5 }));
  s.of(LIT).fix(loft([{ at: [34, 3.4, 0], w: 0.1 }, { at: [35, 3.6, 0], w: 1.5 }, { at: [36.4, 3.8, 0], w: 1.5 }, { at: [37.4, 4, 0], w: 0.1 }], 10));
  return { body: 'upright', fighting: 'staff', scale: 1.06, tall: 80, stoop: 0.07, build: b, sculpture: s };
}

/** A walking tree: a split trunk, roots for feet and a ragged crown. */
export function treant(): Upright {
  const b: Build = { hip: 26, shoulder: 8.6, stance: 5, arm: 14, fore: 13, back: 24 };
  const LIT: Look = { colour: '#ffd05a', grain: 'bone', rough: 0.5, glow: 2.4 };
  const MOSS: Look = { colour: '#46552a', deep: '#2c371a', grain: 'fur', rough: 1, bumps: 0.6, size: 1.4 };
  const s = person(b);
  s.on('body').of(BARK).ball([0, 0, 0], [6.2, 5, 7.4], { melt: 3 });
  s.on('torso')
    .limb([0, 0, 0], [-0.6, 22, 0], 6, 7.4, { melt: 3, wide: 1.1 })
    .limb([3, 2, 3], [2, 22, 4.6], 2.6, 3, { melt: 1.4 })
    .limb([3.4, 1, -3], [1.8, 21, -4], 2.2, 2.8, { melt: 1.4 })
    .ball([6.4, 10, 0.6], [2, 5, 1.4], { cut: true, melt: 1 });
  s.of(LIT).ball([3.6, 10, 0.6], [1.4, 3.8, 1.2], { melt: 0.1 });
  s.of(MOSS).ball([-1, 22.6, 0], [6.4, 3, 9], { melt: 1.4 });
  s.on('head').of(BARK).ball([1, 3, 0], [6, 7, 6], { melt: 2 }).limb([5, 6.6, -3.4], [5, 6.6, 3.4], 1.4, 1.4, { melt: 1 }).limb([5.4, 4, 0], [7.4, 1.4, 0], 1, 1.4, { melt: 1 }).ball([6.4, -1, 0], [2, 1.2, 2.8], { cut: true, melt: 0.5 });
  s.of(LIT);
  for (const z of [-1, 1]) s.ball([5.6, 4.4, z * 2.6], [1, 0.9, 1.2], { melt: 0.1 });
  s.of(BARK);
  for (const [i, path] of ([[[0, 8, 0], [-2, 15, 5], [1, 22, 9]], [[0, 8, 0], [1, 16, -5], [-2, 23, -9]], [[-1, 8, 0], [-5, 16, 0], [-8, 23, 2]], [[1, 9, 0], [4, 16, 2], [7, 21, 1]]] as [number, number, number][][]).entries()) s.fix(horn(path, 1.9 - i * 0.2, 7));
  s.of(LEAF).fix(tufts([-1, 18, 0], [10, 6.4, 12], 330, 6, 1.4, { hang: 0.35, wide: 1.5 })).fix(tufts([-1, 17, 0], [6, 4, 8], 130, 6, 1.4, { hang: 0.3, wide: 1.5, seed: 8 }));
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(BARK).limb([0, 0, side * 0.4], [0.4, -14, 0], 3.4, 2.6, { melt: 2.4 }).limb([-1.4, 0, 0], [-1, -12, 0], 1.7, 1.3, { melt: 1 });
    s.fix(horn([[0, 1, side * 2], [-2, 6, side * 6], [-1, 10, side * 7.6]], 1.2, 6));
    s.of(LEAF).fix(tufts([-1, 4, side * 3.6], [4, 3.4, 3.8], 70, 5, 1.2, { hang: 0.4, wide: 1.5, seed: 6 }));
    s.on(fore).of(BARK).limb([0.4, 0, 0], [0, -11, 0], 2.8, 3, { melt: 2 });
    for (const [x, z] of [[1.4, -2], [2, 0], [1.4, 2], [-1, side * -2.2]] as const) s.fix(horn([[x * 0.5, -10, z * 0.7], [x + 0.6, -14.4, z * 1.4], [x + 2.6, -19, z * 1.3]], 1.15, 6));
    s.on(leg).limb([0, 0, 0], [0.4, -12.5, 0], 4, 3.4, { melt: 2.4 });
    s.on(shin).limb([0.4, 0, 0], [0, -11, 0], 3.4, 4, { melt: 2 });
    for (const turn of [-1, -0.2, 0.7, 2.4, 3.8]) s.fix(horn([[Math.cos(turn) * 1.5, -8, Math.sin(turn) * 1.5], [Math.cos(turn) * 5, -11.6, Math.sin(turn) * 5], [Math.cos(turn) * 9.4, -13.2, Math.sin(turn) * 9.4]], 1.7, 6));
  }
  return { body: 'upright', fighting: 'claws', scale: 1.05, tall: 78, stoop: 0.12, build: b, sculpture: s };
}
