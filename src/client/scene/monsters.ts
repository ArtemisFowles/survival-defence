import { claws, feet, fists, horn, muscles, person, pole, SIDES, skirt } from './bodies';
import type { Beast, Spider, Upright } from './models';
import { loft, plate, Sculpture, tufts, type Look } from './sculpt';
import { BEAST, SPIDER, spiderSpread, type Build, type SpiderJoint } from './skeletons';

const BONE: Look = { colour: '#a3957a', deep: '#5f523f', grain: 'bone', rough: 0.45 };
const CLAW: Look = { colour: '#3a322b', deep: '#201b17', grain: 'bone', rough: 0.35 };
const RAG: Look = { colour: '#40332a', deep: '#271f19', grain: 'cloth', rough: 0.95 };
const STRAP: Look = { colour: '#34251b', deep: '#1f1610', grain: 'leather', rough: 0.6 };
const IRON: Look = { colour: '#5d6064', deep: '#4a3a30', grain: 'metal', rough: 0.5, metal: 0.8, bumps: 0.25, size: 2 };

/** A lean horned devil, all sinew, with a tail and a crude cleaver. */
function devil(skin: Look, dark: Look, { scale, stoop, bulk, small = false }: { scale: number; stoop: number; bulk: number; small?: boolean }): Upright {
  const b: Build = { hip: 34, shoulder: 10.4 * bulk ** 0.5, stance: 5.2, arm: 13.5, fore: 13, back: 19 };
  const s = person(b);
  const eyes: Look = { colour: '#ffb52e', grain: 'bone', rough: 0.3, glow: 2.2 };
  s.of(skin);
  muscles(s, b, { chest: 1.12 * bulk, belly: 0.86 * bulk, arm: 1.12 * bulk, leg: 1.02 * bulk });
  // Ribs under the skin, and a ridge of spines down the back.
  s.on('torso').of(skin);
  for (const z of [-1, 1]) for (const y of [8.4, 10.6, 12.8]) s.limb([4.4, y - 0.6, z * 2.6], [0, y + 1.2, z * 6.8 * bulk], 0.5, 0.45, { melt: 1 });
  s.of(dark);
  for (let i = 0; i < 7; i++) {
    const y = 3 + i * 2.9;
    s.fix(horn([[-4 - Math.sin(i * 0.5) * 1.4, y, 0], [-7 - Math.sin(i * 0.5) * 1.6, y + 1.6, 0], [-8.6 - Math.sin(i * 0.5) * 1.8, y + 4, 0]], 1, 6));
  }
  s.on('head').of(skin)
    .ball([0.6, 7.6, 0], [4.5, 4.4, 3.9], { melt: 2 })
    .ball([3.4, 4.6, 0], [3.4, 2.4, 3], { melt: 1.6 })
    .limb([4.2, 9, -2.4], [4.8, 8.2, 0], 1, 0.9, { melt: 0.9 })
    .limb([4.2, 9, 2.4], [4.8, 8.2, 0], 1, 0.9, { melt: 0.9 })
    .limb([4.6, 7.6, 0], [6.4, 6, 0], 0.8, 0.8, { melt: 0.8 })
    .slab([6.2, 3.8, 0], [4, 0.7, 4.8], 0.2, { cut: true, melt: 0.5 });
  for (const z of [-1, 1]) {
    s.of(skin).limb([2.6, 6.4, z * 2.6], [4.8, 5.2, z * 2], 1, 0.7, { melt: 1 }).ball([4.2, 7.3, z * 1.8], [0.9, 0.7, 1], { cut: true, melt: 0.5 });
    s.fix(horn([[-0.4, 7.6, z * 3.4], [-2.4, 8.6, z * 6.4], [-4.6, 10.4, z * 8]], 1.1, 6));
    s.of(eyes).bead([3.9, 7.3, z * 1.75], [0.7, 0.5, 0.75]);
    s.of(CLAW).fix(small ? horn([[0.8, 10.6, z * 2.6], [1.4, 14, z * 4], [0.2, 17.4, z * 3.4]], 1.15, 8) : horn([[1, 10.4, z * 2.4], [2, 14, z * 5.6], [-0.6, 18.4, z * 7], [-3.6, 20.4, z * 5]], 1.55, 9));
    s.of(BONE);
    for (const [x, zz, up] of [[6.4, 0.8, 1], [6, 1.9, 1], [6.5, 1.3, -1], [5.4, 2.4, -1]] as const) s.fix(horn([[x, 3.8 - up * 0.8, z * zz], [x + 0.2, 3.8 + up * 0.9, z * zz]], 0.32, 5));
  }
  claws(s, b, dark, CLAW, 0.95 * bulk ** 0.4);
  feet(s, b, dark, 1, CLAW);
  s.on('torso').of(STRAP).ring([0, 1.4, 0], 5.2 * bulk, 0.8, { wide: 1.2, melt: 0.2 });
  skirt(s, RAG, 5.2 * bulk, { top: 3.4, bottom: 4, long: 14, torn: 0.8 });
  skirt(s, RAG, -5 * bulk, { top: 4, bottom: 4.6, long: 14, torn: 0.8 });
  for (const { fore } of SIDES) s.on(fore).of(STRAP).ring([0, -9, 0], 2.1 * bulk, 0.7).ring([0, -7.4, 0], 2.2 * bulk, 0.6);
  // Tail with a barb, swinging behind like a cloak would.
  const tail = horn([[-3, 0, 0], [-8, -8, 0.6], [-13, -17, -0.6], [-20, -23, 1.6], [-27, -21.6, 2]], 1.9, 9);
  s.on('body').of(skin).drape(tail, (p) => {
    const t = Math.min(1, Math.max(0, (-p.x - 4) / 12));
    return { body: 1 - t, cape: t };
  });
  if (!small) {
    s.on('toolR').of(STRAP).fix(pole(-3.4, 4, 0.9, 0.9));
    s.of(IRON).fix(plate([[4, -1.2], [9, -1.6], [19, -3.4], [25, -2.6], [23, 0], [24.4, 2.6], [16, 2], [11, 2.6], [9.4, 1], [4, 1.2]], 0.9, 0.35));
  }
  return { body: 'upright', fighting: 'claws', scale, tall: small ? 68 : 72, stoop, build: b, sculpture: s };
}

const hide = (colour: string, deep: string): Look => ({ colour, deep, grain: 'skin', rough: 0.5, bumps: 0.22, size: 2.6 });

export const standard = () => devil(hide('#7c2219', '#4a100d'), hide('#4f1310', '#2c0a09'), { scale: 0.84, stoop: 0.36, bulk: 1.06 });
export const fast = () => devil(hide('#96542a', '#5e2f17'), hide('#5a3018', '#341a0e'), { scale: 0.68, stoop: 0.55, bulk: 0.88, small: true });

/** A slab of a troll: sloping shoulders, a gut, arms to its knees and a club. */
export function tough(): Upright {
  const SKIN: Look = { colour: '#6a5a72', deep: '#4a3b55', grain: 'skin', rough: 0.55, bumps: 0.4, size: 3 };
  const DARK: Look = { colour: '#4a3d52', deep: '#30263a', grain: 'skin', rough: 0.6, bumps: 0.3, size: 2.4 };
  const b: Build = { hip: 27, shoulder: 14, stance: 6.6, arm: 15.5, fore: 15.5, back: 22 };
  const s = person(b);
  s.of(SKIN);
  muscles(s, b, { chest: 1.5, belly: 1.55, arm: 1.75, leg: 1.55 });
  s.on('torso')
    .ball([4, 6.4, 0], [6.4, 7, 7.8], { melt: 3 })
    .ball([-4.6, 21, 0], [6.4, 6, 10], { melt: 4 })
    .limb([-6, 23, 0], [-7, 6, 0], 1, 0.7, { cut: true, melt: 2 });
  // Warts and scars.
  for (let i = 0; i < 26; i++) {
    const [a, y] = [i * 2.4, 5 + ((i * 7.3) % 18)];
    s.ball([-3 + Math.cos(a) * 8.4, y + 2, Math.sin(a) * 10.4], 0.7 + (i % 3) * 0.35, { melt: 0.9 });
  }
  s.on('head')
    .ball([4, 5, 0], [5.2, 5, 4.7], { melt: 2.4 })
    .ball([7, 2, 0], [4, 3.2, 4.2], { melt: 1.8 })
    .limb([8, 6.8, -2.8], [8.4, 6.2, 2.8], 1.3, 1.3, { melt: 1 })
    .ball([9.6, 4.6, 0], [1.6, 1.5, 1.7], { melt: 0.9 })
    .slab([10.4, 1.4, 0], [4, 0.8, 6], 0.3, { cut: true, melt: 0.5 });
  for (const z of [-1, 1]) {
    s.of(SKIN).ball([8.4, 5.2, z * 2.2], [1, 0.8, 1.1], { cut: true, melt: 0.5 }).fix(horn([[3, 5, z * 4.4], [1.6, 6, z * 7.4], [-0.6, 7.4, z * 9.6]], 1.4, 7));
    s.of({ colour: '#ffe08a', grain: 'bone', rough: 0.3, glow: 1.3 }).bead([8, 5.2, z * 2.1], [0.75, 0.55, 0.8]);
    s.of(BONE).fix(horn([[9.6, 0.4, z * 2.4], [11.4, 2.4, z * 3], [11.2, 5, z * 3.2]], 0.85, 7));
  }
  s.of(DARK);
  fists(s, b, 1.75);
  feet(s, b, DARK, 1.55, CLAW);
  for (const { side, arm, fore } of SIDES) {
    s.on(fore).of(STRAP);
    for (const y of [-8, -10, -12]) s.ring([0, y, 0], 3.4, 0.8, { turn: [y * 0.03, 0, 0.06] });
    if (side > 0) continue;
    // One rusted shoulder plate, held on by a strap.
    s.on(arm).of(IRON).ball([-0.4, 1.4, side * 1.8], [7.4, 5.4, 6.8], { melt: 0.2 });
    for (const k of [-1, 0, 1]) s.fix(horn([[k * 3.4, 5, side * 3], [k * 4.4, 10, side * 4.4]], 1.3, 6));
  }
  s.on('torso').of(STRAP).limb([5, 23, -9], [10.4, 10, 0], 1.1, 1.1, { melt: 0.2 }).limb([10.4, 10, 0], [3, 2, 10], 1.1, 1.1, { melt: 0.2 }).ring([1, 0.8, 0], 8.4, 1.2, { wide: 1.12, melt: 0.3 });
  skirt(s, RAG, 9, { top: 6, bottom: 7, long: 17, torn: 0.7, folds: 3 });
  skirt(s, RAG, -7.6, { top: 7, bottom: 8, long: 17, torn: 0.7, folds: 3 });
  s.on('toolR').of({ colour: '#4d3b2b', deep: '#2f2419', grain: 'bark', rough: 0.9 }).fix(loft([{ at: [-6, 0, 0], w: 1.5 }, { at: [4, 0.3, 0], w: 1.6 }, { at: [14, -0.4, 0.4], w: 2.3 }, { at: [22, 0, 0], w: 3.6 }, { at: [29, 0.4, 0], w: 4 }, { at: [31.6, 0.3, 0], w: 2.6 }], 9));
  s.of(IRON).fix(pole(18.4, 20.4, 3.6, 3.9, 12)).fix(pole(25.4, 27.4, 4.3, 4.4, 12));
  for (let i = 0; i < 9; i++) {
    const [y, z] = [Math.cos(i * 2.2), Math.sin(i * 2.2)];
    s.fix(horn([[21.6 + (i % 3) * 3, y * 3, z * 3], [22 + (i % 3) * 3, y * 7, z * 7]], 0.9, 5));
  }
  return { body: 'upright', fighting: 'claws', scale: 1.18, tall: 66, stoop: 0.32, build: b, sculpture: s };
}

/** Slabs of rock held together by something burning inside. */
export function golem(): Upright {
  const ROCK: Look = { colour: '#5b5853', deep: '#403d3a', grain: 'stone', rough: 0.9, bumps: 1, size: 7 };
  const CORE: Look = { colour: '#33211a', deep: '#201410', grain: 'stone', rough: 0.9, bumps: 0.4, size: 4.4, veins: '#ff6a1c' };
  const MOSS: Look = { colour: '#39452a', deep: '#252e1a', grain: 'fur', rough: 1, bumps: 0.6, size: 1.6 };
  const FIRE: Look = { colour: '#ff8a2e', grain: 'bone', rough: 0.5, glow: 2.8 };
  const b: Build = { hip: 24, shoulder: 14, stance: 6.6, arm: 13.5, fore: 13, back: 20 };
  const s = person(b);
  const lie = (x: number, y: number, z: number, melt = 0.5) => ({ melt, turn: [x, y, z] as [number, number, number] });
  s.on('body').of(CORE).ball([0, 1, 0], [6, 6, 8], { melt: 3 });
  s.of(ROCK).slab([1, -1, 0], [13, 9, 15], 2.4, lie(0.05, 0.1, 0));
  s.on('torso').of(CORE).ball([0, 11, 0], [8, 11, 11], { melt: 3 });
  s.of(ROCK)
    .slab([3, 16, -5.6], [12, 13, 12], 1.3, lie(0.1, 0.25, 0.1))
    .slab([3, 15.4, 6], [12, 14, 11.4], 1.3, lie(-0.12, -0.2, 0.06))
    .slab([-4.4, 17, 1], [12, 16, 18], 1.6, lie(0.05, 0.1, -0.1))
    .slab([5, 7, 1], [8, 5.6, 12], 1.6, lie(0.1, 0.1, 0.1))
    .slab([-8, 22, -4], [8, 9, 8], 2, lie(0.4, 0.4, 0.5))
    .slab([-8, 20, 5.6], [7, 8, 7], 2, lie(0.2, 0.8, 0.3));
  s.of(MOSS).ball([-3, 24.4, 1], [7, 2, 8], { melt: 1 });
  s.on('head').of(CORE).ball([4, 0, 0], [5, 4, 5], { melt: 2 });
  s.of(ROCK)
    .slab([5, 2.6, 0], [10, 6.4, 10], 2, lie(0.05, 0.1, -0.1))
    .slab([6.4, -3, 0], [8, 4, 9], 1.6, lie(0, -0.1, 0.1))
    .slab([9, 4.6, 0], [4, 2.4, 10], 0.9, lie(0.04, 0, -0.2))
    .slab([10.4, 1.4, 0], [4, 1.7, 7], 0.3, { cut: true, melt: 0.4 });
  s.of(FIRE);
  for (const z of [-1, 1]) s.bead([8.6, 1.5, z * 2.3], [0.8, 0.8, 1.3]);
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(CORE).limb([0, 0, 0], [0, -13, side], 4.4, 4, { melt: 2 });
    s.of(ROCK).slab([0, 1.6, side * 2.6], [14.6, 12, 13.6], 1.4, lie(side * 0.15, 0.2, 0.1)).slab([0.6, -7.4, side * 1.6], [9.6, 7, 9.4], 2, lie(0.1, 0.3, 0.06));
    s.of(MOSS).ball([-0.6, 7, side * 3], [5, 1.6, 4.6], { melt: 1 });
    s.on(fore).of(CORE).limb([0, 0, side], [0, -14, side], 4.2, 4.6, { melt: 2 });
    s.of(ROCK).slab([0, -5, side * 1.6], [12, 9.6, 11.6], 1.2, lie(0.06, 0.2, 0.05)).slab([0.4, -14.6, side * 1.4], [14, 9, 13.6], 1.5, lie(0, -0.15, 0.04));
    for (const z of [-3.6, 0, 3.6]) s.slab([4.4, -17.4, side * 1.4 + z], [5, 5, 3.2], 1, lie(0, 0, 0.3, 0.3));
    s.on(leg).of(CORE).limb([0, 0, 0], [0, -12, 0], 4.6, 4, { melt: 2 });
    s.of(ROCK).slab([0.6, -5.4, side], [11, 10, 10.6], 1.3, lie(0, 0.2, 0.06));
    s.on(shin).of(CORE).limb([0, 0, 0], [0, -8, 0], 4, 4, { melt: 2 });
    s.of(ROCK).slab([0.2, -4.6, side * 0.6], [11.6, 9, 11], 1.2, lie(0.04, 0.3, 0)).slab([1.8, -10.4, side * 0.6], [15, 4.6, 12], 1.6, lie(0, 0.08, 0));
  }
  return { body: 'upright', fighting: 'claws', scale: 1.72, tall: 58, stoop: 0.16, build: b, sculpture: s };
}

/** A starved hunting dog with a spined back and long jaws. */
export function hound(): Beast {
  const COAT: Look = { colour: '#33363c', deep: '#1f2125', grain: 'fur', rough: 0.8, bumps: 0.18, size: 1.8 };
  const BARE: Look = { colour: '#4a3c3c', deep: '#2f2526', grain: 'skin', rough: 0.55, bumps: 0.2, size: 2 };
  const LIT: Look = { colour: '#7dff9a', grain: 'bone', rough: 0.3, glow: 2.4 };
  const s = new Sculpture(BEAST, { foreL: [0.1, 0, 0], foreR: [-0.1, 0, 0], hindL: [0.1, 0, 0], hindR: [-0.1, 0, 0] });
  s.on('body').of(COAT)
    .ball([9, 0.6, 0], [10.6, 8.6, 6.8], { melt: 3 })
    .limb([4, 2.4, 0], [-12, 3, 0], 5.4, 4.6, { melt: 4 })
    .ball([-14, 1.6, 0], [6.4, 6.4, 5.8], { melt: 3 })
    .limb([14, 4, 0], [21, 9.6, 0], 5.4, 4, { melt: 3 });
  s.of(BARE);
  for (const z of [-1, 1]) for (const x of [10, 7, 4, 1]) s.limb([x, 6, z * 3.4], [x + 1.6, -4.4, z * 5], 0.7, 0.6, { melt: 1.2 });
  s.of(COAT).fix(tufts([12, 5, 0], [11, 6.4, 6.4], 190, 5, 0.6, { hang: 0.4, from: -0.1 }));
  s.of(BONE);
  for (let i = 0; i < 9; i++) {
    const x = 17 - i * 4.2;
    const y = 8 - Math.abs(i - 1) * 0.5 + (i < 3 ? 1.4 : 0);
    s.fix(horn([[x, y - 1, 0], [x - 2, y + 4.4 - i * 0.2, 0], [x - 5, y + 7.6 - i * 0.5, 0]], 0.95, 6));
  }
  s.on('head').of(COAT)
    .ball([3.4, 4.6, 0], [5, 4.4, 4.2], { melt: 2.5 })
    .limb([5, 4.4, 0], [16, 3, 0], 3, 1.7, { melt: 2.4 })
    .limb([4, 1.6, 0], [14, -0.6, 0], 2.2, 1.2, { melt: 0.9 })
    .limb([5, 7, -2.6], [9, 5.8, -1.4], 1, 0.8, { melt: 1 })
    .limb([5, 7, 2.6], [9, 5.8, 1.4], 1, 0.8, { melt: 1 })
    .slab([13, 1.3, 0], [10, 0.7, 4.4], 0.2, { cut: true, melt: 0.4 });
  s.of(CLAW).ball([17.4, 3.6, 0], [1.1, 0.9, 1.1], { melt: 0.3 });
  for (const z of [-1, 1]) {
    s.of(LIT).bead([7.8, 5.6, z * 2.3], [0.8, 0.6, 0.6]);
    s.of(COAT).fix(horn([[1.4, 7, z * 2.8], [-1.4, 11, z * 4], [-4.6, 13, z * 4]], 1.6, 6));
    s.of(BONE);
    for (let i = 0; i < 5; i++) {
      const x = 16 - i * 1.7;
      s.fix(horn([[x, 1.9, z * (1 + i * 0.16)], [x + 0.2, 0.1 - (i === 0 ? 1 : 0), z * (1.1 + i * 0.16)]], 0.36, 5));
      s.fix(horn([[x - 1, 0.2, z * (0.9 + i * 0.16)], [x - 0.8, 2, z * (1 + i * 0.16)]], 0.32, 5));
    }
  }
  s.on('tail').of(COAT).fix(horn([[2, -1, 0], [-6, 1, 0], [-13, 5.4, 0], [-20, 6, 0]], 1.7, 8)).fix(tufts([-9, 3, 0], [8, 1.6, 1.4], 60, 4, 0.5, { hang: 0.8 }));
  for (const [upper, lower, back] of [['foreL', 'pawL', 0], ['foreR', 'pawR', 0], ['hindL', 'hockL', 1], ['hindR', 'hockR', 1]] as const) {
    s.on(upper).of(COAT)
      .ball([back ? -0.6 : 0, back ? 0.4 : 1, 0], back ? [5, 6.4, 3.4] : [3.8, 5.4, 2.9], { melt: 2.6 })
      .limb([0, -2, 0], [0, -13, 0], back ? 3.6 : 2.9, 1.7, { melt: 2.4 });
    s.on(lower).of(BARE).ball([0, 0, 0], 1.9, { melt: 1.4 }).limb([0, 0, 0], [0, -10.6, 0], 1.7, 1.25, { melt: 1.4 }).ball([1, -11.4, 0], [2.6, 1.5, 2], { melt: 1.2 });
    for (const z of [-1.1, 0, 1.1]) s.of(CLAW).fix(horn([[2.6, -11.6, z], [5, -12.7, z * 1.2]], 0.55, 5));
  }
  return { body: 'beast', gait: 'bound', scale: 0.88, tall: 46, sculpture: s };
}

/** A barrel of a boar, scarred and bristling, with great tusks. */
export function tusker(): Beast {
  const HIDE: Look = { colour: '#4b3328', deep: '#2f1f18', grain: 'skin', rough: 0.7, bumps: 0.4, size: 2.4 };
  const DARK: Look = { colour: '#241a15', deep: '#15100c', grain: 'fur', rough: 0.85, bumps: 0.4, size: 1.2 };
  const SNOUT: Look = { colour: '#6e4a40', deep: '#4a2f28', grain: 'skin', rough: 0.4 };
  const s = new Sculpture(BEAST, { foreL: [0.08, 0, 0], foreR: [-0.08, 0, 0], hindL: [0.08, 0, 0], hindR: [-0.08, 0, 0] });
  s.on('body').of(HIDE)
    .ball([8, 4.4, 0], [14.6, 14, 11.6], { melt: 4 })
    .ball([-9, 2, 0], [13, 11.4, 10.4], { melt: 5 })
    .ball([12, 11, 0], [9, 8, 7], { melt: 4 })
    .ball([-1, -3.6, 0], [13, 7, 8.6], { melt: 4 });
  for (const z of [-1, 1]) for (const [x, y] of [[2, 7], [-3, 5], [-8, 6]] as const) s.limb([x + 3, y + 2.4, z * 10], [x - 1, y - 4, z * 10.6], 0.45, 0.45, { cut: true, melt: 0.5 });
  s.of(DARK).limb([19, 14, 0], [2, 17, 0], 2.8, 3, { melt: 3 }).limb([2, 17, 0], [-18, 10.6, 0], 2.6, 1.4, { melt: 3 });
  for (const [x, y, n] of [[15, 15, 90], [7, 17, 90], [-1, 16, 80], [-9, 14, 60], [-16, 10.6, 40]] as const) s.fix(tufts([x, y, 0], [6, 2.4, 2.8], n, 8.4, 0.55, { hang: -0.35, from: 0 }));
  s.on('head').of(HIDE)
    .ball([4, 1, 0], [9.6, 8.6, 7.6], { melt: 4 })
    .limb([9, -0.6, 0], [18, -4.6, 0], 6, 4, { melt: 3 })
    .limb([6, 5.8, -3.6], [12, 3.4, -3], 1.4, 1, { melt: 1.4 })
    .limb([6, 5.8, 3.6], [12, 3.4, 3], 1.4, 1, { melt: 1.4 })
    .limb([9, -6, 0], [17, -8, 0], 3, 2, { melt: 1.2 })
    .slab([18, -6.6, 0], [9, 0.8, 6.4], 0.3, { cut: true, melt: 0.6 });
  s.of(SNOUT).ball([21, -4, 0], [1.8, 3.2, 3.7], { melt: 1.2 });
  for (const z of [-1, 1]) {
    s.ball([22.6, -3.8, z * 1.4], [1, 1, 0.8], { cut: true, melt: 0.3 });
    s.of({ colour: '#ff4a26', grain: 'bone', rough: 0.3, glow: 2 }).bead([10.6, 3.6, z * 4.6], [0.9, 0.7, 0.7]);
    s.of(BONE)
      .fix(horn([[16, -6, z * 3.4], [20, -5.4, z * 7], [22.6, -0.4, z * 8], [21, 4.4, z * 7]], 1.5, 9))
      .fix(horn([[13, -5, z * 4.4], [15, -3, z * 7.6], [15, 1.6, z * 8]], 1.1, 8));
    s.of(HIDE).fix(horn([[1, 6.6, z * 5], [-1.6, 11, z * 8], [-5, 12.6, z * 9]], 2.3, 7));
    s.of(SNOUT);
  }
  s.on('tail').of(HIDE).fix(horn([[1, 0, 0], [-4, -4, 0], [-6, -10, 0], [-5, -14, 0]], 1, 7)).of(DARK).fix(tufts([-5, -12.6, 0], [1, 1.4, 1], 26, 4, 0.4, { hang: 1.4 }));
  for (const [upper, lower, back] of [['foreL', 'pawL', 0], ['foreR', 'pawR', 0], ['hindL', 'hockL', 1], ['hindR', 'hockR', 1]] as const) {
    const side = upper.endsWith('L') ? -1 : 1;
    s.on(upper).of(HIDE).ball([back ? -1 : 0, 0.6, side], [6.4, 8, 4.4], { melt: 3 }).limb([0, -3, side], [0, -12.6, side], 5, 3.1, { melt: 3 });
    s.on(lower).ball([0, 0, side], 3, { melt: 1.6 }).limb([0, -1, side], [0, -9, side], 2.9, 2.2, { melt: 1.8 });
    s.of(CLAW);
    for (const z of [-1, 1]) s.limb([0.2, -9.6, side + z * 1.2], [1.6, -11.8, side + z * 1.5], 1.7, 1.5, { melt: 0.3 });
  }
  return { body: 'beast', gait: 'trot', scale: 1.08, tall: 50, sculpture: s };
}

/** A bloated spider, bristling, whose belly glows with venom. */
export function spitter(): Spider {
  const SHELL: Look = { colour: '#30352a', deep: '#1b1f18', grain: 'leather', rough: 0.38, bumps: 0.3, size: 2.2 };
  const DARK: Look = { colour: '#1c1d19', deep: '#100f0d', grain: 'leather', rough: 0.35, bumps: 0.15, size: 2 };
  const HAIR: Look = { colour: '#4a4437', deep: '#2b271f', grain: 'fur', rough: 0.9 };
  const SAC: Look = { colour: '#4d5a26', deep: '#2f3a18', grain: 'skin', rough: 0.3, bumps: 0.3, size: 4, veins: '#a6e83c' };
  const LIT: Look = { colour: '#b8f04a', grain: 'bone', rough: 0.25, glow: 2 };
  const spread = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`leg${i}`, [0, spiderSpread(i), 0]])) as Record<SpiderJoint, [number, number, number]>;
  const s = new Sculpture<SpiderJoint>(SPIDER, spread);
  s.on('body').of(SHELL).ball([0, 1, 0], [9.4, 5.6, 8], { melt: 1.6 }).ball([1, 4.6, 0], [6, 2.4, 5], { melt: 1.6 });
  for (const z of [-1, 1]) for (const x of [-4, 0, 4]) s.limb([x * 0.4, 6, 0], [x * 1.4, 4, z * 6.4], 0.4, 0.4, { cut: true, melt: 0.8 });
  s.on('belly').of(SHELL).ball([-0.6, 0.6, 0], [3.4, 3, 3], { melt: 1.4 });
  s.of(SAC).ball([-12.4, 4.6, 0], [13.4, 10.8, 11.6], { melt: 1.4 });
  s.of(SHELL);
  for (let i = 0; i < 5; i++) s.ball([-4 - i * 4.4, 13.4 - Math.abs(i - 1.6) * 1.5, 0], [2.7, 2.2, 6.4 - Math.abs(i - 1.6)], { melt: 0.7, turn: [0, 0, 0.3 - i * 0.2] });
  s.of(LIT);
  for (const [x, y, z] of [[-8, 12, 6.6], [-8, 12, -6.6], [-15, 12.4, 6.8], [-15, 12.4, -6.8], [-21, 9, 5], [-21, 9, -5]] as const) s.ball([x, y, z], [1.7, 1.3, 1.7], { melt: 0.3 });
  s.of(HAIR).fix(tufts([-12.4, 4.6, 0], [13.4, 10.8, 11.6], 240, 4.4, 0.3, { hang: -0.1 }));
  s.of(DARK).fix(horn([[-24, 3, 0], [-28, 2, 0], [-30, 3.4, 0]], 1.9, 7));
  s.on('head').of(DARK).ball([1.6, 1, 0], [5.4, 4.4, 5], { melt: 1.6 });
  for (const z of [-1, 1]) {
    s.of(DARK).ball([6, -1.4, z * 1.9], [2.2, 2.6, 1.7], { melt: 0.9 }).fix(horn([[6.6, -2.6, z * 2], [8.6, -6, z * 2.2], [7, -9.6, z * 1.4]], 1.1, 7));
    s.fix(horn([[4, -0.6, z * 4], [9, 1.4, z * 6], [12, -3, z * 5.4]], 0.9, 6));
    s.of(LIT).bead([6, 3, z * 1.2], 0.85).bead([5, 3.8, z * 2.7], 0.65).bead([4.2, 4.8, z * 1.3], 0.5);
  }
  for (let i = 0; i < 8; i++) {
    const z = i < 4 ? -1 : 1;
    s.on(`leg${i}` as SpiderJoint).of(DARK)
      .ball([0, 0, z * 1.4], [2.4, 2.4, 2.8], { melt: 1 })
      .limb([0, 0.6, z * 2], [0, 9.4, z * 12.6], 2.1, 1.7, { melt: 0.8 })
      .ball([0, 9.8, z * 13], [1.9, 1.9, 2], { melt: 0.5 })
      .limb([0, 9.8, z * 13], [0, -5, z * 18.6], 1.6, 1.1, { melt: 0.5 })
      .limb([0, -5, z * 18.6], [0, -16, z * 20.6], 1.05, 0.5, { melt: 0.4 });
    s.of(HAIR).fix(tufts([0, 6, z * 9], [2, 4, 5], 34, 3, 0.25, { hang: 0 })).fix(tufts([0, 1, z * 16.4], [1.4, 8, 2.8], 34, 2.6, 0.22, { hang: 0.3 }));
  }
  return { body: 'spider', scale: 0.95, tall: 38, sculpture: s };
}
