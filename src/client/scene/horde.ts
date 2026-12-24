import { claws, cloak, feet, fists, horn, muscles, person, pole, robe, SIDES, skirt, blade } from './bodies';
import type { Spider, Upright } from './models';
import { loft, plate, Sculpture, tufts, type Look } from './sculpt';
import { PERSON, SPIDER, spiderSpread, type Build, type SpiderJoint } from './skeletons';
import type { Triple } from './shapes';

// The monsters that came with the waves of one kind each, and the boss of every tenth wave.

const BONE: Look = { colour: '#b3a88c', deep: '#6d624b', grain: 'bone', rough: 0.55, bumps: 0.12, size: 2 };
const RUST: Look = { colour: '#6b5a4d', deep: '#4a2d1c', grain: 'metal', rough: 0.6, metal: 0.75, bumps: 0.25, size: 2 };
const STRAP: Look = { colour: '#33241a', deep: '#1d140e', grain: 'leather', rough: 0.65 };
const CLAW: Look = { colour: '#2e2925', deep: '#181412', grain: 'bone', rough: 0.35 };

/** Bare bones in the rags of a uniform, with a notched sword and half a shield. */
export function skeleton(): Upright {
  const RAG: Look = { colour: '#4a3f33', deep: '#2a231c', grain: 'cloth', rough: 0.95 };
  const WOOD: Look = { colour: '#4e3a28', deep: '#2c2016', grain: 'bark', rough: 0.9 };
  const LIT: Look = { colour: '#7ad8ff', grain: 'bone', rough: 0.3, glow: 2.4 };
  const HOLLOW: Look = { colour: '#17130f', grain: 'bone', rough: 1 };
  const b: Build = { ...PERSON, hip: 36, shoulder: 8.8 };
  const s = person(b);
  // Hips and spine.
  s.on('body').of(BONE)
    .ring([0, 0.6, 0], 3.4, 1, { wide: 1.35, melt: 0.6, turn: [0, 0, 0.25] })
    .ball([-0.8, 1.6, -3.6], [1.7, 2.8, 1.7], { melt: 1 })
    .ball([-0.8, 1.6, 3.6], [1.7, 2.8, 1.7], { melt: 1 })
    .limb([-1.4, 0, 0], [0, -3.4, 0], 1.3, 0.8, { melt: 0.6 });
  s.on('torso').limb([-1.2, 0, 0], [-2.2, 20, 0], 0.9, 0.9, { melt: 0.4 });
  for (let i = 0; i < 10; i++) s.ball([-1.5 - i * 0.08, 1 + i * 2, 0], [1.5, 0.8, 1.6], { melt: 0.3 });
  // Ribs, open at the front below the breastbone.
  for (const z of [-1, 1]) for (let i = 0; i < 6; i++) {
    const [y, wide] = [18.4 - i * 2.1, 5.9 - Math.abs(i - 1.8) * 0.62];
    s.fix(horn([[-2.2, y, z * 0.6], [-2.6, y + 0.3, z * wide * 0.72], [1.2, y - 0.9, z * wide], [4.2, y - 2, z * wide * 0.55], [4.8, y - 2.2, z * (i > 3 ? 2.2 : 0.5)]], 0.72, 6));
  }
  s.limb([4.6, 17.6, 0], [4.8, 9.6, 0], 0.9, 0.6, { melt: 0.4 });
  for (const z of [-1, 1]) s.limb([3.6, 18.8, z * 0.8], [-0.4, 20, z * 8.4], 0.75, 0.8, { melt: 0.4 }).slab([-3.2, 16, z * 4.8], [0.9, 5.4, 4.2], 0.4, { melt: 0.3, turn: [z * 0.2, z * 0.4, 0] });
  // The skull.
  s.on('head').limb([-1.4, -3.4, 0], [-0.4, 4.6, 0], 1.1, 1.2, { melt: 0.5 })
    .ball([0, 9.6, 0], [4.5, 4.2, 3.7], { melt: 0.8 })
    .ball([2.4, 7, 0], [2.4, 2, 2.5], { melt: 1 })
    .limb([3.6, 10.2, -1.9], [3.6, 10.2, 1.9], 0.7, 0.7, { melt: 0.7 })
    .limb([0, 5.6, -2.7], [3.8, 3.7, -1.2], 0.75, 0.7, { melt: 0.4 })
    .limb([0, 5.6, 2.7], [3.8, 3.7, 1.2], 0.75, 0.7, { melt: 0.4 })
    .limb([3.8, 3.7, -1.2], [3.8, 3.7, 1.2], 0.85, 0.85, { melt: 0.4 });
  for (const z of [-1, 1]) s.ball([4, 8.5, z * 1.6], [1.7, 1.25, 1.15], { cut: true, melt: 0.3 }).ball([1.8, 7.6, z * 3.6], [1.5, 1, 0.8], { cut: true, melt: 0.3 });
  s.ball([5, 6.9, 0], [0.8, 0.8, 0.5], { cut: true, melt: 0.2 });
  for (const z of [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5]) s.limb([4.5 - Math.abs(z) * 0.3, 5.7, z], [4.4 - Math.abs(z) * 0.3, 4.6, z], 0.3, 0.24, { melt: 0.1 });
  for (const z of [-1, 1]) {
    s.of(HOLLOW).bead([2.5, 8.5, z * 1.6], [0.9, 1.1, 1]);
    s.of(LIT).bead([3.1, 8.5, z * 1.55], 0.62);
  }
  // A split iron cap.
  s.of(RUST).ball([-0.4, 11.4, 0], [4.9, 3.6, 4.1], { melt: 0.1 }).ring([-0.2, 10.7, 0], 4.5, 0.5, { wide: 0.86, melt: 0.1 });
  s.fix(horn([[-0.6, 14.4, 0], [-0.8, 17.4, 0]], 0.9, 6));
  for (const { side, arm, fore, leg, shin } of SIDES) {
    const [thigh, calf] = [b.hip * 0.48, b.hip * 0.52];
    s.on(arm).of(BONE).ball([0, 0, side * 0.2], 1.7, { melt: 0.5 }).limb([0, -1, 0], [0, -b.arm + 1, 0], 0.95, 0.85, { melt: 0.6 }).ball([0, -b.arm, 0], [1.4, 1.3, 1.5], { melt: 0.6 });
    s.on(fore).limb([0.6, -1, 0.5], [0.4, -b.fore + 1, 0.7], 0.65, 0.6, { melt: 0.3 }).limb([-0.6, -1, -0.5], [-0.4, -b.fore + 1, -0.7], 0.65, 0.6, { melt: 0.3 });
    s.on(leg).ball([0, -0.6, 0], 1.7, { melt: 0.5 }).limb([0, -1, side * 0.4], [0, -thigh + 1.4, 0], 1.15, 1, { melt: 0.6 }).ball([0.2, -thigh, 0], [1.8, 1.7, 1.9], { melt: 0.6 });
    s.on(shin).ball([1.2, 0.2, 0], [0.9, 1.2, 1.1], { melt: 0.3 }).limb([0.2, -1, 0], [0, -calf + 2.4, 0], 1, 0.75, { melt: 0.5 }).limb([-0.9, -1.6, side * 0.9], [-0.7, -calf + 2.4, side * 0.6], 0.45, 0.4, { melt: 0.2 });
    s.ball([-0.6, -calf + 1.6, 0], [1.6, 1.2, 1.2], { melt: 0.5 });
    for (const z of [-1, 0, 1]) s.limb([0, -calf + 1.4, z * 0.6], [5.4, -calf + 0.7, z * 1.3], 0.6, 0.45, { melt: 0.2 });
    // One shoulder still has its plate.
    if (side > 0) s.on(arm).of(RUST).ball([0, 1, side * 1], [4.2, 3, 3.8], { melt: 0.1 }).ring([0, -0.6, side * 0.9], 3.7, 0.45, { melt: 0.1 });
  }
  s.of(BONE);
  fists(s, b, 0.72);
  s.on('body').of(STRAP).ring([0, 2.6, 0], 4.2, 0.7, { wide: 1.3, melt: 0.1 });
  skirt(s, RAG, 4.2, { top: 3, bottom: 3.8, long: 17, torn: 0.9 });
  skirt(s, RAG, -4, { top: 3.4, bottom: 4.6, long: 18, torn: 0.9 });
  s.on('torso').of(STRAP).limb([4.8, 19, -6], [5.6, 9, 3], 0.7, 0.7, { melt: 0.1 });
  cloak(s, RAG, { top: 5.6, bottom: 7, long: 27, folds: 3, torn: 0.95 });
  // Notched along the edge.
  s.on('toolR').of(STRAP).fix(pole(-3.6, 3, 0.75));
  s.of(RUST).fix(plate([[3, -3.6], [4.2, -3.6], [4.2, -1.3], [12, -1.4], [13, -0.8], [14.2, -1.4], [20, -1.3], [21, -0.6], [22, -1.2], [29, 0.2], [24, 1.2], [4.2, 1.3], [4.2, 3.6], [3, 3.6]], 0.7, 0.25));
  // A round shield with a bite out of it.
  s.on('toolL').of(WOOD).fix(plate([[-8, -2], [-5.4, -7], [0, -9], [6, -7], [8.6, -1], [5, 0.4], [7, 3.6], [2.6, 4.4], [3, 8.4], [-4, 7.6], [-7.6, 3.4]], 1.3, 0.4), [0, -1, -2.4]);
  s.of(RUST).ball([0, -1, -3], [2.3, 2.3, 1.7], { melt: 0.1 }).fix(plate([[-7.4, -1.4], [8, -2.4], [8, -1.2], [-7.4, -0.2]], 1.8, 0.3), [0, -1, -2.4]);
  return { body: 'upright', fighting: 'sword', scale: 0.84, tall: 73, stoop: 0.2, build: b, sculpture: s };
}

/** Nothing but a torn shroud, long hands and two lights where a face should be. It never touches the ground. */
export function wraith(): Upright {
  const SHROUD: Look = { colour: '#6a7c7e', deep: '#36464a', grain: 'cloth', rough: 0.95, bumps: 0.3, size: 3 };
  const PALE: Look = { colour: '#7f9490', deep: '#465a58', grain: 'skin', rough: 0.5, bumps: 0.2, size: 1.8 };
  const DARK: Look = { colour: '#07090a', grain: 'cloth', rough: 1 };
  const LIT: Look = { colour: '#a8fff0', grain: 'bone', rough: 0.3, glow: 3 };
  const b: Build = { ...PERSON, hip: 45, shoulder: 8.6, arm: 13.5, fore: 14.5, back: 18 };
  const s = person(b);
  s.on('body').of(SHROUD).ball([0, 0, 0], [4.6, 5, 5.4], { melt: 2 });
  s.on('torso')
    .ball([0, 7, 0], [4.7, 8, 5.8], { melt: 3 })
    .ball([-0.6, 14.4, 0], [5, 6, 7.4], { melt: 3 })
    .limb([-1, 18, -7.6], [-1, 18, 7.6], 2.8, 2.8, { melt: 2.4 });
  // Three layers, each more ragged and shorter than the one beneath, and tails trailing behind.
  robe(s, SHROUD, 5, 11, 41, 7, 1);
  robe(s, SHROUD, 5.8, 10.6, 28, 9, 1);
  robe(s, SHROUD, 6.2, 9, 16, 8, 1);
  cloak(s, SHROUD, { top: 7.6, bottom: 12, long: 50, folds: 3, torn: 0.75, deep: 2.4 });
  // The hood is empty.
  s.on('head').of(SHROUD)
    .ball([-1, 7.8, 0], [6.2, 6.8, 5.4], { melt: 1.4 })
    .limb([-1.6, 1, 0], [-1, 6, 0], 5, 5, { melt: 2.4 })
    .limb([-3, 11.4, 0], [-8.6, 12.4, 0], 3.6, 1, { melt: 2 })
    .limb([1.6, 13.2, 0], [5, 11.4, 0], 2, 1.2, { melt: 1.8, wide: 2 })
    .ball([4.6, 6.8, 0], [5, 5.2, 3.7], { cut: true, melt: 0.8 });
  s.of(DARK).ball([0.6, 7, 0], [2.4, 4, 3.2], { melt: 0.2 });
  for (const z of [-1, 1]) s.of(LIT).bead([2.7, 8, z * 1.5], [0.6, 0.45, 0.85]);
  // Sleeves that end in rags, and hands too long for a man's.
  for (const { side, arm, fore } of SIDES) {
    s.on(arm).of(SHROUD).limb([0, 0, 0], [0, -b.arm, 0], 3, 2.7, { melt: 1.6 });
    s.on(fore).limb([0, 0, 0], [-0.8, -7.4, side * 0.4], 2.7, 4, { melt: 1.4 }).limb([0, -5.6, 0], [-0.8, -10.6, side * 0.4], 2.4, 3.6, { cut: true, melt: 0.4 });
    s.fix(tufts([-0.8, -7.8, side * 0.4], [3.6, 1, 3.6], 30, 9, 1, { hang: 1.6, wide: 1.6, seed: 5 + side }));
    s.of(PALE).limb([0, -3, 0], [0, -b.fore, 0], 1.3, 0.95, { melt: 0.3 });
  }
  claws(s, b, PALE, CLAW, 0.95);
  return { body: 'upright', fighting: 'claws', scale: 0.74, tall: 80, stoop: 0.34, build: b, sculpture: s };
}

/** A great horned beetle: a glossy dome, split down the back, over six thick legs. */
export function beetle(): Spider {
  const SHELL: Look = { colour: '#2e4a56', deep: '#172a3d', grain: 'metal', rough: 0.3, metal: 0.55, bumps: 0.12, size: 5 };
  const RIM: Look = { colour: '#7a5a2c', deep: '#4c3517', grain: 'metal', rough: 0.42, metal: 0.6 };
  const UNDER: Look = { colour: '#2a221c', deep: '#15110e', grain: 'leather', rough: 0.5, bumps: 0.2, size: 2 };
  const HAIR: Look = { colour: '#5c4630', deep: '#33261a', grain: 'fur', rough: 0.95 };
  const LIT: Look = { colour: '#ffb03a', grain: 'bone', rough: 0.25, glow: 1.8 };
  const spread = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`leg${i}`, [0, spiderSpread(i), 0]])) as Record<SpiderJoint, Triple>;
  const s = new Sculpture<SpiderJoint>(SPIDER, spread);
  s.on('body').of(UNDER).ball([-5, -2.4, 0], [17, 5, 11.4], { melt: 1 });
  // Wing cases, with a groove between them and ridges along them.
  s.of(SHELL).ball([-9, 1.6, 0], [18.4, 14, 14.4], { melt: 0.4 }).slab([-9, -8.4, 0], [44, 13, 34], 0.5, { cut: true, melt: 1 });
  s.of(UNDER).ball([-5, -2.6, 0], [16.6, 4.6, 11.4], { melt: 0.3 });
  s.limb([5, 14.4, 0], [-28, 4, 0], 0.55, 0.55, { cut: true, melt: 0.5 });
  s.of(SHELL);
  for (const z of [-1, 1]) for (const k of [0.34, 0.62]) {
    const at = (t: number): Triple => [-9 + Math.cos(t) * 17.6, 1.6 + Math.sin(t) * 13.6 * Math.cos(k * 1.15), z * Math.sin(k * 1.15) * 14.4 * Math.sin(t) ** 0.6];
    for (let i = 0; i < 7; i++) s.limb(at(0.75 + i * 0.3), at(1.05 + i * 0.3), 0.6, 0.6, { melt: 0.8 });
  }
  s.of(RIM).ring([-9, -1.2, 0], 18, 0.9, { wide: 0.8, melt: 0.4 });
  // The plate behind the head.
  s.of(SHELL).ball([8, 3, 0], [7.4, 8.6, 11.6], { melt: 0.3 }).ball([8, -8, 0], [9, 7, 12], { cut: true, melt: 1 });
  s.of(RIM).ring([4.6, 3, 0], 9.4, 0.7, { wide: 1.1, melt: 0.2, turn: [0, 0, Math.PI / 2] });
  s.of(HAIR).fix(tufts([6, -1, 0], [8, 3, 11], 70, 4, 0.35, { hang: 0.9 }));
  s.on('belly').of(UNDER).ball([-6, -4, 0], [6, 3, 7], { melt: 1 });
  // Two hooked jaws and a horn that sweeps up between them.
  s.on('head').of(SHELL).ball([5, 0, 0], [6, 5, 6.6], { melt: 1 }).ball([9, -1.6, 0], [3.6, 3, 4.4], { melt: 1 });
  s.fix(horn([[7, 3, 0], [13, 6, 0], [19, 13, 0], [20.4, 21, 0]], 2.5, 10)).fix(horn([[18.6, 12.4, 0], [22, 14, 0], [25, 18, 0]], 1.3, 7));
  for (const z of [-1, 1]) {
    s.of(RIM).fix(horn([[9, -1.6, z * 3], [15, -2, z * 7.4], [21, -1.6, z * 5.6], [23, -1.4, z * 1.4]], 1.7, 8)).fix(horn([[16.6, -2, z * 7], [19, -1.8, z * 3.6]], 0.9, 6));
    s.of(LIT).bead([8.2, 2, z * 4.8], [1.4, 1.2, 1.1]);
    s.of(UNDER).fix(horn([[9.6, 2, z * 2.6], [14, 5, z * 7], [18, 4, z * 11]], 0.5, 5));
  }
  for (let i = 0; i < 8; i++) {
    if (i % 4 === 2) continue; // Six legs, not eight.
    const z = i < 4 ? -1 : 1;
    s.on(`leg${i}` as SpiderJoint).of(UNDER).ball([0, -1, z * 2], [2.8, 2.6, 3.4], { melt: 1 });
    s.of(SHELL).limb([0, -0.6, z * 3], [0, 3.4, z * 13.4], 2.9, 2.2, { melt: 0.6 }).ball([0, 3.4, z * 13.8], 2.3, { melt: 0.4 });
    s.limb([0, 3.4, z * 13.8], [0, -9, z * 18.4], 2, 1.4, { melt: 0.4 });
    s.of(UNDER).limb([0, -9, z * 18.4], [0, -16, z * 21], 1.2, 0.7, { melt: 0.3 });
    s.of(RIM);
    for (const k of [0.2, 0.5, 0.8]) s.fix(horn([[0, 3.4 - k * 12, z * (14.6 + k * 4.6)], [1, 4 - k * 12, z * (18 + k * 4.6)]], 0.75, 5));
  }
  return { body: 'spider', scale: 0.92, tall: 38, sculpture: s };
}

/** The lord of the horde: a towering armoured demon with a crown of horns, a burning chest and a two-handed axe. */
export function overlord(): Upright {
  const HIDE: Look = { colour: '#5a1d18', deep: '#2c0d0b', grain: 'skin', rough: 0.5, bumps: 0.35, size: 3 };
  const PLATE: Look = { colour: '#3e4045', deep: '#241d1b', grain: 'metal', rough: 0.42, metal: 0.85, bumps: 0.25, size: 3 };
  const TRIM: Look = { colour: '#a87b35', deep: '#5f4018', grain: 'metal', rough: 0.4, metal: 0.85, bumps: 0.12, size: 2 };
  const HORN: Look = { colour: '#2b2421', deep: '#141010', grain: 'bone', rough: 0.4, bumps: 0.25, size: 1.4 };
  const CORE: Look = { colour: '#3a1610', deep: '#200b08', grain: 'stone', rough: 0.8, bumps: 0.3, size: 3.4, veins: '#ff5a1c' };
  const FIRE: Look = { colour: '#ff8b2e', grain: 'bone', rough: 0.4, glow: 3 };
  const CAPE: Look = { colour: '#331012', deep: '#170708', grain: 'cloth', rough: 0.95 };
  const b: Build = { hip: 35, shoulder: 14.6, stance: 7, arm: 15.5, fore: 15, back: 24 };
  const s = person(b);
  s.of(HIDE);
  muscles(s, b, { chest: 1.62, belly: 1.3, arm: 1.75, leg: 1.6 });
  // The chest has split, and something burns behind it.
  s.on('torso').of(CORE).ball([6, 13.6, 0], [4.6, 7, 6.6], { melt: 1.4 });
  s.of(FIRE).ball([9.6, 14.6, 0], [1.2, 3.4, 1], { melt: 0.1 });
  s.of(PLATE);
  for (const z of [-1, 1]) {
    for (let i = 0; i < 4; i++) s.fix(horn([[2, 20 - i * 4, z * 10.4], [8.6, 20.4 - i * 4, z * 7.6], [11.4, 18.6 - i * 4, z * 2.4]], 1.25, 7));
    s.ball([-4.6, 17, z * 5.6], [5.4, 7.6, 6.4], { melt: 0.6 });
  }
  s.ring([0, 24.4, 0], 6.8, 1.8, { wide: 1.3, melt: 0.4, turn: [0, 0, 0.2] });
  s.of(TRIM).ring([0.2, 25.8, 0], 6.9, 0.6, { wide: 1.3, melt: 0.1, turn: [0, 0, 0.2] });
  s.of(HORN);
  for (let i = 0; i < 6; i++) s.fix(horn([[-7.6, 22 - i * 4, 0], [-12, 24.6 - i * 4, 0], [-15.4, 28.6 - i * 4.2, 0]], 1.8 - i * 0.12, 7));
  // Belt with a skull on it.
  s.of(STRAP).ring([0.6, 2, 0], 8.2, 1.7, { wide: 1.12, melt: 0.2 });
  s.of(BONE).ball([9.6, 2.6, 0], [2.4, 3, 2.8], { melt: 0.3 }).ball([10.4, -0.2, 0], [1.6, 1.8, 2], { melt: 0.6 });
  for (const z of [-1, 1]) s.ball([12, 2.9, z * 1.1], [1, 0.8, 0.7], { cut: true, melt: 0.1 }).fix(horn([[9, 4.4, z * 2], [9.4, 6, z * 4.6], [10.6, 8.6, z * 5]], 0.8, 6));
  // The head: a horned skull of a face under a crown of iron.
  s.on('head').of(HIDE)
    .limb([-2, -4, 0], [1, 4, 0], 5.4, 4.6, { melt: 3 })
    .ball([1.4, 7.8, 0], [5.6, 5.6, 4.9], { melt: 2 })
    .limb([4.6, 5.4, 0], [9.2, 3.2, 0], 3.2, 2.5, { melt: 1.8 })
    .limb([5.6, 9.8, -3.2], [6.8, 8.6, 0], 1.4, 1.1, { melt: 1 })
    .limb([5.6, 9.8, 3.2], [6.8, 8.6, 0], 1.4, 1.1, { melt: 1 })
    .slab([8.6, 2.6, 0], [6.4, 1.1, 5.4], 0.3, { cut: true, melt: 0.5 });
  s.of(PLATE).ring([0.4, 11.4, 0], 5.5, 1.2, { wide: 0.9, melt: 0.2, turn: [0, 0, -0.12] });
  s.of(TRIM);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 3.4;
    s.fix(horn([[0.4 + Math.cos(a) * 5.4, 11.6, Math.sin(a) * 5], [0.4 + Math.cos(a) * 6.6, 16.4 - Math.abs(a) * 0.8, Math.sin(a) * 6]], 0.95, 5));
  }
  for (const z of [-1, 1]) {
    s.of(HORN)
      .fix(horn([[-0.6, 11, z * 4], [-3, 15, z * 10.4], [1, 23, z * 15.6], [8, 27.6, z * 13.4]], 3, 11))
      .fix(horn([[-1, 7.6, z * 4.6], [-4, 7, z * 9], [-2, 2, z * 11.4], [3.4, 0.4, z * 10.4]], 1.8, 9))
      .fix(horn([[6.4, 1.4, z * 2.2], [8, -2.4, z * 2.6], [10.6, -4, z * 2.2]], 1, 7));
    s.of(FIRE).bead([6, 8, z * 2.3], [0.9, 0.65, 1.1]);
    s.of(BONE);
    for (const [x, zz, up] of [[11, 0.8, 1], [10.2, 2, 1], [11, 1.4, -1], [9.6, 2.5, -1]] as const) s.fix(horn([[x, 2.6 - up * 0.9, z * zz], [x + 0.3, 2.6 + up * 1.3, z * zz]], 0.5, 5));
  }
  for (const { side, arm, fore, leg, shin } of SIDES) {
    // Layered shoulders, spiked.
    s.on(arm).of(PLATE).ball([0, 2.4, side * 2.6], [9.6, 6.6, 8.6], { melt: 0.2 }).ball([0, -2.4, side * 3.4], [8.2, 5.4, 7], { melt: 0.2 });
    s.of(TRIM).ring([0, -0.8, side * 2.8], 8.5, 0.7, { wide: 0.92, melt: 0.1 });
    s.of(HORN);
    for (const x of [-4.4, 0, 4.4]) s.fix(horn([[x, 7, side * 3], [x * 1.2, 12, side * 6.4], [x * 1.3, 17 - Math.abs(x) * 0.5, side * 7]], 1.7, 7));
    s.on(fore).of(PLATE).limb([0, -3, 0], [0, -12.4, 0], 4.6, 3.8, { melt: 0.2 });
    s.of(TRIM).ring([0, -3, 0], 4.7, 0.7, { melt: 0.1 }).ring([0, -12, 0], 4, 0.6, { melt: 0.1 });
    s.of(HORN).fix(horn([[-3.4, -4, side * 2], [-6.6, 0, side * 3.4], [-8, 5, side * 3.6]], 1.4, 7));
    s.on(leg).of(PLATE).ball([1.6, -7, side * 1.4], [6.2, 7.6, 6], { melt: 0.3 });
    s.on(shin).ball([2.4, 0.6, 0], [4.2, 4, 4.2], { melt: 0.2 }).limb([0.6, -3, 0], [0.4, -13, 0], 4.6, 4, { melt: 0.3 });
    s.of(TRIM).ring([0.4, -13, 0], 4.2, 0.7, { melt: 0.1 });
    s.of(HORN).fix(horn([[5, 1.4, 0], [8, 3.6, 0], [9.4, 7, 0]], 1.2, 6));
  }
  s.of(HIDE);
  fists(s, b, 1.6);
  feet(s, b, HIDE, 1.6, CLAW);
  skirt(s, CAPE, 9, { top: 5, bottom: 6, long: 25, torn: 0.6, folds: 3 });
  skirt(s, CAPE, -8, { top: 7, bottom: 9, long: 24, torn: 0.7, folds: 3 });
  cloak(s, CAPE, { top: 12, bottom: 20, long: 54, folds: 6, torn: 0.75, deep: 3 });
  // The axe: a long haft with a bearded blade, a spike behind and fire along the edge.
  s.on('toolR').of(STRAP).fix(pole(-18, 40, 1.35, 1.35));
  s.of(TRIM).fix(pole(-20, -17, 2, 2)).fix(pole(26, 28, 2.1, 2.1)).fix(pole(38, 40, 2.1, 2.1));
  s.of(PLATE).fix(plate([[28, 0], [27, -6], [22, -15], [30, -17.6], [38, -17], [45, -13], [40, -6], [38, 0]], 2, 0.8)).fix(plate([[29, 0], [37, 0], [35, 6], [38, 13], [30, 7]], 1.8, 0.7)).fix(blade(39, 50, 2.4, 1.4));
  s.of(FIRE).fix(loft([{ at: [22.6, -15.2, 0], w: 0.2 }, { at: [30, -17.8, 0], w: 0.6 }, { at: [38, -17.2, 0], w: 0.6 }, { at: [44.6, -13.2, 0], w: 0.2 }], 6));
  return { body: 'upright', fighting: 'axe', scale: 1.75, tall: 80, stoop: 0.24, build: b, sculpture: s };
}
