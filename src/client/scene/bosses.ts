import { claws, cloak, feet, fists, horn, muscles, person, pole, robe, SIDES, skirt } from './bodies';
import type { Spider, Upright } from './models';
import { loft, plate, Sculpture, tufts, type Look } from './sculpt';
import { PERSON, SPIDER, spiderSpread, type Build, type SpiderJoint } from './skeletons';
import type { Triple } from './shapes';

// The bosses of waves 20, 30 and 40. The first is the overlord, in horde.ts, and the last the dragon, in newcomers.ts.

const BONE: Look = { colour: '#b8ad92', deep: '#6d624b', grain: 'bone', rough: 0.5, bumps: 0.15, size: 2 };
const STRAP: Look = { colour: '#33241a', deep: '#1d140e', grain: 'leather', rough: 0.65 };

/** Wave 20: a hunched giant with ice growing out of its back, a frozen beard and a maul of ice. */
export function frostgiant(): Upright {
  const HIDE: Look = { colour: '#5d7f9c', deep: '#2f4459', grain: 'skin', rough: 0.55, bumps: 0.4, size: 3 };
  const ICE: Look = { colour: '#a9dcf5', deep: '#4b8fb8', grain: 'bone', rough: 0.12, glow: 0.35 };
  const FUR: Look = { colour: '#c9d3da', deep: '#7c8b98', grain: 'fur', rough: 0.95 };
  const NAIL: Look = { colour: '#27323c', deep: '#141b21', grain: 'bone', rough: 0.4 };
  const LIT: Look = { colour: '#8fe6ff', grain: 'bone', rough: 0.3, glow: 3 };
  const b: Build = { hip: 30, shoulder: 16.5, stance: 8, arm: 18, fore: 18, back: 25 };
  const s = person(b);
  s.of(HIDE);
  muscles(s, b, { chest: 1.8, belly: 1.75, arm: 1.9, leg: 1.85 });
  s.on('torso').ball([3.4, 5, 0], [9, 8, 9.6], { melt: 4 }).ball([-3.6, 20, 0], [8.6, 7.6, 13], { melt: 4 });
  // A mane over the shoulders, with a glacier standing out of it.
  s.of(FUR).ball([-3, 23.4, 0], [8, 4.6, 13.4], { melt: 1.4 }).fix(tufts([-2.6, 22.6, 0], [9, 5.6, 15], 420, 8.5, 0.6, { hang: 0.8 }));
  s.of(ICE);
  for (const [x, y, z, long, lean] of [[-8, 22, 0, 24, 0], [-9, 18, 5.4, 18, 0.45], [-9, 18, -5.4, 19, -0.45], [-6, 24, 9.4, 17, 0.75], [-6, 24, -9.4, 15, -0.75], [-10, 11, 2.4, 14, 0.2], [-10, 11, -3, 13, -0.3]] as const) {
    s.fix(spike([x, y, z], [x - long * 0.62, y + long * 0.8, z + long * lean], long * 0.15));
  }
  // A small head, low between the shoulders.
  s.on('head').of(HIDE)
    .limb([-3, -4, 0], [1.6, 2, 0], 6, 5, { melt: 3 })
    .ball([2.6, 5, 0], [5.6, 5.6, 5], { melt: 2 })
    .limb([6, 7.8, -3.4], [6, 7.8, 3.4], 1.6, 1.6, { melt: 1.2 })
    .ball([7.8, 4.6, 0], [1.9, 2.2, 1.7], { melt: 1 })
    .limb([5.6, 0.8, -2.6], [5.6, 0.8, 2.6], 2.6, 2.6, { melt: 1.6 });
  s.of(ICE);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.4;
    const long = 13 - Math.abs(i - 4) * 1.7;
    s.fix(spike([4 + Math.cos(a) * 3.6, 0.6, Math.sin(a) * 4.6], [5.4 + Math.cos(a) * 4.6, -long, Math.sin(a) * 4], 1.35));
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 3.6;
    s.fix(spike([1.6 + Math.cos(a) * 4.6, 8.6, Math.sin(a) * 4.6], [1.4 + Math.cos(a) * 6.6, 17 - Math.abs(a) * 2, Math.sin(a) * 7], 1.2));
  }
  for (const z of [-1, 1]) {
    s.of(LIT).bead([7.2, 6, z * 2.2], [0.8, 0.7, 1.1]);
    s.of(BONE).fix(horn([[6.8, 0.6, z * 2.6], [9.4, 1.4, z * 3.8], [10, 5, z * 4]], 1.1, 8));
  }
  for (const { side, arm, fore, shin } of SIDES) {
    s.on(arm).of(ICE).fix(spike([0, 3, side * 5], [-2, 14, side * 13], 2.6)).fix(spike([-3, 0, side * 5], [-7, 8, side * 13], 1.9)).fix(spike([3.4, 0, side * 5], [5, 8, side * 12], 1.8));
    s.on(fore).of(FUR).ball([0, -5, 0], [5, 4.6, 5], { melt: 0.8 }).fix(tufts([0, -6, 0], [4.8, 4.6, 4.8], 130, 5.4, 0.45, { hang: 1.1 }));
    s.of(STRAP).ring([0, -10.6, 0], 4.3, 0.8, { melt: 0.2 });
    s.on(shin).of(FUR).ball([0, -7, 0], [5.4, 5.6, 5.4], { melt: 0.8 }).fix(tufts([0, -7, 0], [5.4, 5.4, 5.4], 140, 5.4, 0.45, { hang: 1.1 }));
  }
  s.of(HIDE);
  fists(s, b, 1.9);
  feet(s, b, HIDE, 1.75, NAIL);
  s.on('body').of(STRAP).ring([0.6, 2, 0], 10.4, 1.7, { wide: 1.12, melt: 0.2 });
  s.of(BONE).ball([11.4, 2, 0], [2.2, 3, 2.8], { melt: 0.2 });
  skirt(s, FUR, 11, { top: 7, bottom: 8, long: 19, torn: 0.8, folds: 3 });
  skirt(s, FUR, -10, { top: 8, bottom: 9, long: 19, torn: 0.8, folds: 3 });
  // A tree trunk with a block of ice frozen round the end.
  s.on('toolR').of({ colour: '#3f3026', deep: '#1f1712', grain: 'bark', rough: 0.95 }).fix(pole(-18, 34, 1.9, 2.4));
  s.of(STRAP).fix(pole(-4, 4, 2.3, 2.3));
  s.of(ICE).slab([37, 0, 0], [15, 25, 14], 1.4, { melt: 0.2, turn: [0.12, 0.08, 0.06] }).slab([35, 2, 0], [17, 13, 17], 1.2, { melt: 0.6, turn: [0.6, 0.1, -0.1] });
  for (const [y, z] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) s.fix(spike([37, y * 10, z * 6], [39, y * 20, z * 14], 3.2));
  return { body: 'upright', fighting: 'axe', scale: 1.72, tall: 82, stoop: 0.34, build: b, sculpture: s };
}

/** A straight, six-sided splinter. */
const spike = (from: Triple, to: Triple, thick: number) => {
  const at = (t: number) => from.map((v, i) => v + (to[i]! - v) * t) as Triple;
  return loft([{ at: from, w: thick * 0.8 }, { at: at(0.5), w: thick }, { at: at(0.75), w: thick * 0.7 }, { at: to, w: 0.05 }], 6, true);
};

/** Wave 30: a bloated spider with a crown of spines, scything forelegs and eggs glowing through her skin. */
export function broodmother(): Spider {
  const SHELL: Look = { colour: '#33222f', deep: '#160d15', grain: 'metal', rough: 0.32, metal: 0.3, bumps: 0.25, size: 3 };
  const FLESH: Look = { colour: '#6d3f4a', deep: '#3b1d28', grain: 'skin', rough: 0.35, bumps: 0.35, size: 3.4, veins: '#b6f03c' };
  const EDGE: Look = { colour: '#b59a72', deep: '#5c4630', grain: 'bone', rough: 0.35 };
  const HAIR: Look = { colour: '#4b3240', deep: '#23151e', grain: 'fur', rough: 0.95 };
  const LIT: Look = { colour: '#c8ff4a', grain: 'bone', rough: 0.25, glow: 2.2 };
  const spread = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`leg${i}`, [0, spiderSpread(i), 0]])) as Record<SpiderJoint, Triple>;
  const s = new Sculpture<SpiderJoint>(SPIDER, spread);
  s.on('body').of(SHELL).ball([0, 1.4, 0], [10, 6.4, 8.6], { melt: 1.6 }).ball([1, 5.4, 0], [7, 3.4, 5.8], { melt: 1.2 });
  // The great sac, plated along the top and lumpy with eggs.
  s.on('belly').of(SHELL).ball([-0.6, 1, 0], [4, 3.6, 3.6], { melt: 1.4 });
  s.of(FLESH).ball([-15, 8, 0], [16.6, 14.6, 15.4], { melt: 1.6 });
  for (const [x, y, z] of [[-10, 2, 11], [-17, 4, 13], [-23, 6, 10], [-15, 11, 13], [-22, 13, 10], [-9, 9, 11]] as const) for (const side of [-1, 1]) {
    s.of(FLESH).ball([x, y, z * side], [3.7, 3.7, 3.2], { melt: 1.2 });
    s.of(LIT).ball([x - 0.3, y + 0.2, (z + 2) * side], [1.7, 1.7, 1.5], { melt: 0.4 });
  }
  s.of(SHELL);
  for (let i = 0; i < 6; i++) {
    const [x, y] = [-4 - i * 4.6, 20.8 - Math.abs(i - 2.2) * 1.7];
    s.ball([x, y, 0], [3.4, 2.6, 8 - Math.abs(i - 2)], { melt: 0.6, turn: [0, 0, 0.32 - i * 0.2] });
  }
  s.of(EDGE);
  for (let i = 0; i < 6; i++) for (const z of [-1, 0, 1]) {
    const [x, y] = [-4 - i * 4.6, 22 - Math.abs(i - 2.2) * 1.7 - Math.abs(z) * 1.6];
    s.fix(horn([[x, y, z * 4.6], [x - 2, y + 5, z * 6.4], [x - 5, y + (z ? 6.6 : 10), z * 7.4]], z ? 1 : 1.5, 7));
  }
  s.of(HAIR).fix(tufts([-15, 6, 0], [16, 13, 15], 260, 5, 0.35, { hang: 0.3 }));
  s.of(SHELL).fix(horn([[-29, 5, 0], [-35, 5, 0], [-39, 10, 0]], 2.8, 8));
  // The head: jaws, many eyes and a fan of spines for a crown.
  s.on('head').of(SHELL).ball([2.4, 1.6, 0], [6.8, 5.6, 6.2], { melt: 1.6 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 2.5;
    s.of(EDGE).fix(horn([[0.6, 5.6, Math.sin(a) * 4], [-2, 11, Math.sin(a) * 8], [-3, 18 - Math.abs(a) * 4.4, Math.sin(a) * 13]], 1.2, 7));
  }
  for (const z of [-1, 1]) {
    s.of(SHELL).ball([7.6, -1.4, z * 2.4], [3, 3.4, 2.2], { melt: 0.9 });
    s.of(EDGE).fix(horn([[8.6, -3, z * 2.8], [12, -7.4, z * 3.8], [9.6, -13, z * 1.6]], 1.6, 9));
    s.of(LIT).bead([8.4, 3.6, z * 1.6], 1.15).bead([7, 4.6, z * 3.8], 0.9).bead([5.6, 6.2, z * 1.6], 0.75).bead([4.6, 5.6, z * 4.4], 0.6);
  }
  for (let i = 0; i < 8; i++) {
    const z = i < 4 ? -1 : 1;
    const front = i % 4 === 0;
    s.on(`leg${i}` as SpiderJoint).of(SHELL)
      .ball([0, 0, z * 1.4], [3, 3, 3.4], { melt: 1 })
      .limb([0, 0.6, z * 2], [0, 14, z * 14], 2.6, 2, { melt: 0.8 })
      .ball([0, 14.4, z * 14.4], [2.5, 2.5, 2.6], { melt: 0.5 })
      .limb([0, 14.4, z * 14.4], [0, -4, z * 22], 2, 1.4, { melt: 0.5 });
    s.of(EDGE).fix(horn([[0, -3, z * 21.6], [0, -10, z * 24], [0, -16.6, z * 24.4]], front ? 2 : 1.4, 7));
    s.fix(horn([[0, 14, z * 14.4], [0, 19, z * 17], [0, 24, z * 17.4]], front ? 1.7 : 1.1, 7));
    if (front) for (const k of [0.25, 0.5, 0.75]) s.fix(horn([[1, 14.4 - k * 18, z * (14.4 + k * 7.6)], [4.4, 13 - k * 18, z * (16 + k * 7.6)]], 1, 6));
    s.of(HAIR).fix(tufts([0, 8, z * 9], [2.4, 6, 5], 40, 3.4, 0.3, { hang: 0 }));
  }
  return { body: 'spider', scale: 2.15, tall: 46, sculpture: s };
}

/** Wave 40: a tall horned skull in black robes, with ribs of bone for wings and a scythe. It has no feet. */
export function reaper(): Upright {
  const CLOTH: Look = { colour: '#29233a', deep: '#100d19', grain: 'cloth', rough: 0.95, bumps: 0.25, size: 3 };
  const IRON: Look = { colour: '#4d4a5c', deep: '#211e2b', grain: 'metal', rough: 0.38, metal: 0.85, bumps: 0.2, size: 3 };
  const DARK: Look = { colour: '#09070d', grain: 'cloth', rough: 1 };
  const LIT: Look = { colour: '#c06bff', grain: 'bone', rough: 0.3, glow: 3 };
  const b: Build = { ...PERSON, hip: 48, shoulder: 12, arm: 16, fore: 16, back: 23 };
  const s = person(b);
  s.on('body').of(CLOTH).ball([0, 0, 0], [5.4, 6, 6.4], { melt: 2 });
  s.on('torso').ball([0, 8, 0], [5.4, 9, 6.8], { melt: 3 }).ball([-0.6, 18, 0], [6, 7, 10], { melt: 3 }).limb([-1, 22, -10.6], [-1, 22, 10.6], 3.4, 3.4, { melt: 2.4 });
  robe(s, CLOTH, 6, 15, 46, 8, 0.8);
  robe(s, CLOTH, 6.8, 13, 30, 9, 1);
  cloak(s, CLOTH, { top: 10, bottom: 20, long: 62, folds: 6, torn: 0.8, deep: 3.4 });
  // An open cage of ribs with a stolen soul in it.
  s.on('torso').of(DARK).ball([3.4, 14, 0], [4, 7, 6], { melt: 0.4 });
  s.of(LIT).ball([6.6, 14, 0], [2.1, 3, 2.1], { melt: 0.1 });
  s.of(BONE);
  for (const z of [-1, 1]) for (let i = 0; i < 5; i++) s.fix(horn([[-1, 20.6 - i * 3, z * 7.4], [6, 20.6 - i * 3, z * 7.4], [10.4, 19 - i * 3, z * 3], [10.6, 18.6 - i * 3, z * 0.6]], 1, 7));
  s.limb([10.4, 20, 0], [10, 8, 0], 0.9, 0.5, { melt: 0.3 });
  // Bare wings: bones with nothing between them.
  for (const z of [-1, 1]) for (let i = 0; i < 4; i++) {
    const a = 1.15 - i * 0.42;
    const long = 42 - i * 6;
    const at = (k: number, up: number): Triple => [-7 - k * 9, 19 - i * 2.4 + Math.sin(a) * long * k + up, z * (4 + Math.cos(a) * long * k)];
    s.fix(horn([at(0, 0), at(0.35, 5), at(0.7, 4), at(1, -5)], 1.7 - i * 0.16, 8));
  }
  s.of(IRON);
  for (const { side, arm, fore } of SIDES) {
    s.on(arm).of(IRON).ball([0, 2, side * 2], [6.6, 4.8, 6.6], { melt: 0.2 }).ball([0, -1.6, side * 2.6], [5.6, 4, 5.4], { melt: 0.2 });
    s.of(BONE).fix(horn([[0, 5.4, side * 2.6], [-1, 11, side * 7], [2, 17, side * 8.4]], 1.7, 8));
    s.of(CLOTH).limb([0, -1, 0], [0, -b.arm, 0], 3.4, 3, { melt: 1.4 });
    s.on(fore).limb([0, 0, 0], [-1, -8, side * 0.4], 3, 5, { melt: 1.4 }).limb([0, -6, 0], [-1, -11.6, side * 0.4], 2.6, 4.4, { cut: true, melt: 0.4 });
    s.fix(tufts([-1, -8.4, side * 0.4], [4.4, 1, 4.4], 40, 11, 1, { hang: 1.6, wide: 1.6, seed: 7 + side }));
    s.of(BONE).limb([0, -3, 0], [0, -b.fore, 0], 1.4, 1.1, { melt: 0.3 });
  }
  claws(s, b, BONE, IRON, 1.15);
  // A long skull deep in a hood, with antlers through it.
  s.on('head').of(CLOTH)
    .ball([-1.6, 8.4, 0], [7.4, 8.2, 6.8], { melt: 1.4 })
    .limb([-2, 0, 0], [-1, 6, 0], 6.4, 6, { melt: 2.4 })
    .ball([5, 7, 0], [6, 6.8, 4.9], { cut: true, melt: 0.8 });
  s.of(DARK).ball([0, 7, 0], [2.4, 5, 4], { melt: 0.2 });
  s.of(BONE).ball([2.6, 9, 0], [4.2, 4.2, 3.6], { melt: 0.6 }).limb([4, 7, 0], [9.4, 3, 0], 2.4, 1.4, { melt: 1.2 }).limb([3, 3.6, 0], [8, 0.8, 0], 1.3, 0.9, { melt: 0.4 });
  for (const z of [-1, 1]) {
    s.ball([5.8, 8.8, z * 2], [1.7, 1.4, 1.2], { cut: true, melt: 0.3 });
    s.of(LIT).bead([5, 8.8, z * 1.8], 0.8);
    s.of(BONE)
      .fix(horn([[0, 13, z * 3.6], [-3, 20, z * 9], [-1, 29, z * 12], [4, 36, z * 9]], 1.9, 9))
      .fix(horn([[-2.4, 19, z * 8.4], [2, 24, z * 15], [4, 30, z * 17]], 1.2, 7))
      .fix(horn([[-1.4, 26, z * 11.4], [-7, 31, z * 14], [-8, 37, z * 13]], 1, 7));
  }
  // The scythe, lit along its edge.
  s.on('toolR').of(STRAP).fix(pole(-26, 46, 1.2, 1.4));
  s.of(IRON).fix(pole(41, 46, 2.2, 2.2)).fix(pole(-28, -25, 1.9, 1.9));
  s.fix(plate([[41, 2], [47, 2], [50, -8], [48, -20], [41, -31], [29, -39], [35, -28], [39, -17], [41, -7]], 1.7, 0.7));
  s.of(LIT).fix(loft([{ at: [41, -6, 0], w: 0.2 }, { at: [39, -17, 0], w: 0.65 }, { at: [35, -28, 0], w: 0.6 }, { at: [29, -39, 0], w: 0.1 }], 6));
  s.of(BONE).fix(horn([[45, 2, 0], [47, 8, 0], [44, 14, 0]], 1.6, 8));
  return { body: 'upright', fighting: 'axe', scale: 1.66, tall: 96, stoop: 0.24, build: b, sculpture: s };
}
