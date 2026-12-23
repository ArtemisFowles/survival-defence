import { blade, cloak, face, feet, fists, horn, muscles, pelt, person, pole, robe, SIDES, skirt } from './bodies';
import type { Beast, Upright } from './models';
import { BRASS, DARK_LEATHER, EDGE, EYES, HAFT, SKIN, STEEL } from './people';
import { cloth, loft, plate, Sculpture, tufts, type Look } from './sculpt';
import type { Triple } from './shapes';
import { BEAST, PERSON, type Build } from './skeletons';

// The six heroes with passives, and the dragon one of them becomes.

const SCALE: Look = { colour: '#54201a', deep: '#260d0b', grain: 'mail', rough: 0.42, metal: 0.35, bumps: 0.55, size: 2.2 };
const HORN: Look = { colour: '#7d6f5a', deep: '#3a3128', grain: 'bone', rough: 0.4 };
const EMBER: Look = { colour: '#ff7a2a', grain: 'bone', rough: 0.4, glow: 2.6 };

/** Dark red scale and black iron, a helmet horned like a dragon's head, and a great sword still hot from the forge. */
export function wyrmsworn(): Upright {
  const IRON: Look = { colour: '#34302f', deep: '#1c1918', grain: 'metal', rough: 0.45, metal: 0.8, bumps: 0.18, size: 3 };
  const CLOTH: Look = { colour: '#3c1210', deep: '#1f0908', grain: 'cloth', rough: 0.9 };
  const b: Build = { ...PERSON, shoulder: 10.4 };
  const s = person(b);
  s.of(SCALE);
  muscles(s, b, { chest: 1.06, belly: 0.98, arm: 1.05, leg: 1 });
  s.on('torso').of(IRON)
    .ball([0.8, 14.4, 0], [7, 7.4, 8.9], { melt: 0.3 })
    .limb([7.4, 19, 0], [7.8, 10, 0], 0.4, 0.8, { melt: 1.4 })
    .ball([-1.6, 15, 0], [6, 7, 8.2], { melt: 0.3 })
    .ring([0, 21.6, 0], 3.7, 1.2, { wide: 1.15, melt: 0.6 });
  // Heat showing between the plates.
  s.of(EMBER);
  for (const z of [-1, 1]) s.limb([7.5, 16.6, z * 1.8], [6.9, 11, z * 4.4], 0.34, 0.24, { melt: 0.1 });
  s.of(IRON);
  for (const [y, r] of [[6.4, 5.7], [4, 5.9]] as const) s.ring([0.3, y, 0], r, 1.2, { wide: 1.15, melt: 0.2 });
  s.of(DARK_LEATHER).ring([0.2, 1, 0], 6.2, 1, { wide: 1.13, melt: 0.2 });
  s.of(BRASS).ball([6.6, 1, 0], [1, 1.9, 2.1], { melt: 0.2 });
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(IRON)
      .ball([-0.2, 1.4, side * 1.2], [6, 4.4, 5.6], { melt: 0.2 })
      .ball([0, -1.6, side * 1.5], [5, 3.2, 4.6], { melt: 0.1 });
    s.of(HORN);
    for (const x of [-3.4, 0, 3.2]) s.fix(horn([[x, 3.6, side * 3], [x * 1.3 - 0.8, 7.2, side * 5.6], [x * 1.5 - 2.4, 10.4, side * 6.4]], 1.05, 7));
    s.on(fore).of(IRON).limb([0, -2.2, 0], [0, -8.8, 0], 3.3, 2.5, { melt: 0.2 });
    s.fix(horn([[-1.6, -1.4, side * 1.4], [-4.6, 0.6, side * 2.2], [-6.6, 4, side * 2.4]], 0.9, 6));
    s.on(leg).of(IRON).limb([1, -5, 0], [0.9, -14, 0], 4.6, 3.6, { melt: 0.3 });
    s.on(shin).of(IRON).ball([1.3, 0.2, 0], [3.2, 3.7, 3.2], { melt: 0.2 }).limb([-0.2, -3, 0], [-0.1, -14.6, 0], 3.5, 2.6, { melt: 0.2 });
    s.of(HORN).fix(horn([[3.6, 0.8, 0], [6, 3, 0], [6.6, 6, 0]], 0.9, 6));
  }
  s.of(IRON);
  fists(s, b, 1.15);
  feet(s, b, IRON, 1.12, HORN);
  // The helmet: a brow like a dragon's, a dark mouth, and horns swept back.
  s.on('head').of(IRON)
    .ball([-0.4, 9.8, 0], [5.2, 5.2, 4.7], { melt: 0.4 })
    .limb([-0.6, 4.6, 0], [-0.4, 9, 0], 4.5, 4.8, { melt: 0.4 })
    .limb([3, 11.6, 0], [8, 8.8, 0], 2.6, 1.1, { melt: 1.4, wide: 1.3 })
    .limb([2.4, 5, 0], [6.4, 4, 0], 2.6, 1.2, { melt: 0.8, wide: 1.2 })
    .slab([6, 6.7, 0], [5, 2, 5.4], 0.4, { cut: true, melt: 0.4 });
  s.of({ colour: '#050404', grain: 'metal', rough: 1 }).bead([2.6, 7, 0], [2.4, 2.4, 3]);
  s.of(EMBER);
  for (const z of [-1, 1]) s.bead([4.7, 7.6, z * 1.6], [0.5, 0.5, 0.9]);
  s.of(HORN);
  for (const z of [-1, 1]) {
    s.fix(horn([[-0.4, 12.6, z * 3.2], [-4, 16, z * 5.4], [-9, 18, z * 6], [-13.6, 17.4, z * 5]], 1.8, 9));
    s.fix(horn([[-1.6, 9.4, z * 4.2], [-5, 10.4, z * 6.6], [-8.6, 9.6, z * 7]], 1.1, 7));
    for (const x of [5.6, 4.4]) s.fix(horn([[x, 7.4, z * 1.9], [x + 0.3, 5.6, z * 2]], 0.5, 5));
  }
  for (let i = 0; i < 4; i++) s.fix(horn([[2.6 - i * 2.6, 13.8 + (i === 1 ? 0.8 : 0), 0], [0.6 - i * 2.8, 17 - i * 0.6, 0]], 0.9, 5));
  cloak(s, CLOTH, { top: 7.6, bottom: 12.6, long: 46, torn: 0.65, folds: 5 });
  skirt(s, CLOTH, 7, { top: 3.8, bottom: 4.8, long: 20, torn: 0.55 }, 0.4);
  skirt(s, SCALE, -6.2, { top: 5, bottom: 6, long: 17, torn: 0.3 }, 0.4);
  // The sword, with fire along the middle.
  s.on('toolR').of(DARK_LEATHER).fix(pole(-13, 5, 0.95, 0.95));
  s.of(HORN).fix(horn([[-13, 0, 0], [-15.6, 0, 0], [-17.6, 0.6, 0]], 1.6, 7));
  s.of(IRON);
  for (const z of [-1, 1]) s.fix(horn([[5, 0, z * 0.6], [5.8, 0, z * 5], [9, 0, z * 8.4]], 1.4, 7));
  s.fix(blade(5, 47, 3.3, 0.8));
  s.of(EDGE).fix(blade(9, 48.4, 3.9, 0.4));
  s.of(EMBER).fix(blade(8, 34, 0.8, 1));
  return { body: 'upright', fighting: 'axe', scale: 1.15, tall: 76, stoop: 0.07, build: b, sculpture: s };
}

/** A broad old sailor in oilskin, hung with rope and barnacles, who fights with a ship's anchor. */
export function tidebreaker(): Upright {
  const OILSKIN: Look = { colour: '#23474a', deep: '#122a2d', grain: 'leather', rough: 0.4, bumps: 0.2, size: 4 };
  const ROPE: Look = { colour: '#a08a5e', deep: '#665636', grain: 'bark', rough: 0.9, bumps: 0.5, size: 1.1 };
  const BEARD: Look = { colour: '#8c9894', deep: '#59655f', grain: 'fur', rough: 0.85, bumps: 0.4, size: 0.9 };
  const RUST: Look = { colour: '#5b4a40', deep: '#33251e', grain: 'metal', rough: 0.62, metal: 0.65, bumps: 0.5, size: 2.4 };
  const SHELL: Look = { colour: '#b7b3a2', deep: '#6c6a5c', grain: 'bone', rough: 0.7, bumps: 0.4, size: 1 };
  const WEED: Look = { colour: '#3f5a36', deep: '#22341f', grain: 'cloth', rough: 0.5 };
  const b: Build = { ...PERSON, hip: 35.5, shoulder: 11.8, arm: 12.5, fore: 12, back: 20 };
  const s = person(b);
  s.of({ ...SKIN, colour: '#a87558', deep: '#7c4d3a' });
  muscles(s, b, { chest: 1.22, belly: 1.25, arm: 1.38, leg: 1.12 });
  // A sleeveless coat, open at the front, with a turned-up collar.
  s.on('torso').of(OILSKIN)
    .ball([-1.6, 13.6, 0], [7.4, 8.6, 9.8], { melt: 0.4 })
    .limb([-0.8, 2, 0], [-0.8, 9, 0], 6.8, 6.8, { melt: 1.4, wide: 1.2 })
    .limb([8.6, 23, 0], [8.2, -2, 0], 2, 3.2, { cut: true, melt: 0.6 })
    .limb([-3.4, 20, 0], [-4.4, 25, 0], 5, 5.4, { melt: 1.2, wide: 1.25 })
    .ball([0.6, 25.6, 0], [5.2, 5, 5.6], { cut: true, melt: 0.4 });
  s.of({ colour: '#6d5b48', deep: '#48392b', grain: 'cloth', rough: 0.9 }).ball([2.8, 11, 0], [5.4, 8.4, 6.2], { melt: 0.8 });
  // Rope slung round the chest, and a belt.
  s.of(ROPE);
  for (const k of [0, 1.7]) s.limb([6.8, 19.6 - k, -7 + k], [8.6, 10.6 - k, 1.6], 0.8, 0.8, { melt: 0.1 }).limb([8.6, 10.6 - k, 1.6], [4, 3.6 - k, 7.8], 0.8, 0.8, { melt: 0.1 });
  s.of(DARK_LEATHER).ring([0.3, 1.6, 0], 7, 1.3, { wide: 1.16, melt: 0.2 });
  s.of(BRASS).ring([7.8, 1.6, 0], 1.7, 0.55, { turn: [0, 0, Math.PI / 2], melt: 0.1 });
  for (const { side, arm, fore, leg, shin } of SIDES) {
    if (side > 0) {
      // One shoulder of old iron, grown over.
      s.on(arm).of(RUST).ball([-0.2, 1.6, side * 1.6], [6.8, 5, 6.2], { melt: 0.2 }).ring([0, -1.6, side * 1.4], 5.4, 0.8, { melt: 0.2 });
      s.of(SHELL);
      for (let i = 0; i < 11; i++) {
        const [a, up] = [i * 2.4, 0.3 + (i % 4) * 0.2];
        const at: Triple = [Math.cos(a) * 6.4 * Math.cos(up), 1.6 + Math.sin(up) * 5, side * 1.6 + Math.sin(a) * 5.8 * Math.cos(up)];
        s.ball(at, 1.1 + (i % 3) * 0.35, { melt: 0.3 }).ball([at[0] * 1.17, at[1] + 0.7, at[2] * 1.12], 0.5, { cut: true, melt: 0.2 });
      }
      s.of(WEED).fix(tufts([0, 0, side * 2], [6, 2, 5.4], 26, 9, 1, { hang: 1.5, wide: 1.3, seed: 6 }));
    }
    s.on(fore).of(ROPE);
    for (const y of [-3.4, -4.9, -6.4, -7.9]) s.ring([0, y, 0], 3, 0.75, { turn: [0.08 * side, 0, 0.06] });
    s.on(leg).of({ colour: '#3d3a38', deep: '#262322', grain: 'cloth', rough: 0.9 }).limb([0.5, -1, 0], [0.4, -15, 0], 5.2, 4, { melt: 0.6 });
    s.on(shin).of(DARK_LEATHER).limb([-0.2, -3, 0], [-0.2, -15, 0], 4.1, 3.2, { melt: 0.4 }).ring([-0.1, -3, 0], 4.1, 1, { melt: 0.3 });
  }
  s.of({ ...SKIN, colour: '#a87558', deep: '#7c4d3a' });
  fists(s, b, 1.3);
  feet(s, b, DARK_LEATHER, 1.2);
  face(s, { skin: { ...SKIN, colour: '#a87558', deep: '#7c4d3a' }, eyes: EYES, jaw: 1.15 });
  s.of(BEARD).ball([2.4, 3.6, 0], [3.2, 3.2, 3.6], { melt: 0.8 }).limb([4.4, 5.9, -2], [4.4, 5.9, 2], 0.9, 0.9, { melt: 0.4 }).limb([3, 2, 0], [4.6, -5, 0], 2.9, 1.1, { melt: 1.2 });
  s.fix(tufts([3, 1.6, 0], [3, 4.6, 3.3], 120, 5, 0.5, { hang: 1.1, from: -0.9 }));
  // A flat sea-hat, wide at the back.
  s.of(OILSKIN).ball([-0.6, 12, 0], [4.9, 3.8, 4.6], { melt: 0.3 }).ball([-2.2, 10.6, 0], [8.2, 1.2, 6.6], { melt: 0.6, turn: [0, 0, 0.24] });
  skirt(s, OILSKIN, -6.6, { top: 7, bottom: 9.4, long: 27, folds: 4, torn: 0.3 });
  for (const z of [-1, 1]) s.on('body').drape(cloth({ top: 3, bottom: 4.6, long: 24, folds: 2, deep: 1.6, torn: 0.3, seed: 4 + z }).translate(4.6, 1.4, z * 6.6), () => ({ body: 0.6, [z < 0 ? 'legL' : 'legR']: 0.4 }));
  // The anchor: shank, stock, and two arms with flukes.
  s.on('toolR').of(RUST).fix(pole(-12, 35, 1.35, 1.7)).fix(pole(-14.4, -12, 2, 2));
  s.fix(pole(-9, 9, 1.15, 1.15), [-6, 0, 0], [0, 0, Math.PI / 2]);
  s.of(ROPE);
  for (const x of [-3, 0, 3, 14, 16]) s.fix(pole(x, x + 1.9, 1.95, 1.95));
  s.of(RUST);
  for (const side of [-1, 1]) {
    s.fix(loft([{ at: [37, 0, 0], w: 2.6 }, { at: [35.4, side * 6.6, 0], w: 2.2 }, { at: [30.4, side * 12, 0], w: 1.7 }, { at: [23.6, side * 14.6, 0], w: 1 }], 9));
    s.fix(plate(([[21, 16.4], [29.6, 8.6], [33, 13.6], [28, 17.4]] as [number, number][]).map(([x, y]) => [x, y * side]), 2.6, 0.8));
  }
  s.fix(horn([[36, 0, 0], [40, 0, 0], [43, 0, 0]], 2.4, 7));
  s.of(SHELL);
  for (const [x, y] of [[36, 5], [34.6, -7], [31, 11.4], [12, 0.6], [23, 0.4], [28, -13]] as const) s.ball([x, y, 1.7], 1.1, { melt: 0.3 });
  s.of(WEED).fix(tufts([33, 0, 0], [3, 9, 1.6], 26, 8, 0.9, { hang: 0.2, wide: 1.3, seed: 12 }));
  return { body: 'upright', fighting: 'axe', scale: 1.17, tall: 74, stoop: 0.12, build: b, sculpture: s };
}

/** Night leathers under a grey pelt, a mask like a pale moon, and a bow of white horn. */
export function duskhunter(): Upright {
  const NIGHT: Look = { colour: '#2b2a3b', deep: '#181722', grain: 'leather', rough: 0.5, bumps: 0.16, size: 3 };
  const CLOTH: Look = { colour: '#37324c', deep: '#211e2f', grain: 'cloth', rough: 0.9 };
  const FUR: Look = { colour: '#5a5c66', deep: '#33343c', grain: 'fur', rough: 0.95, bumps: 0.6, size: 1.4 };
  const MOON: Look = { colour: '#cfd3d8', deep: '#8d939c', grain: 'bone', rough: 0.35 };
  const HAIR: Look = { colour: '#c4c6cc', deep: '#8b8e97', grain: 'fur', rough: 0.7, bumps: 0.4, size: 0.8 };
  const LIT: Look = { colour: '#ff5a5a', grain: 'bone', rough: 0.3, glow: 2.2 };
  const b: Build = { ...PERSON, shoulder: 8.4 };
  const s = person(b);
  s.of(CLOTH);
  muscles(s, b, { chest: 0.86, belly: 0.82, arm: 0.84, leg: 0.88 });
  s.on('torso').of(NIGHT).ball([0.1, 13.2, 0], [5.7, 7.8, 7], { melt: 0.4 }).limb([0, 3.6, 0], [0, 9, 0], 5, 5.2, { melt: 1.2, wide: 1.14 });
  s.of(STEEL);
  // Small overlapping plates down the chest.
  for (let i = 0; i < 4; i++) for (const z of [-1, 1]) s.slab([5.6 - i * 0.12, 16.6 - i * 3, z * 1.9], [0.9, 3.2, 3.4], 0.4, { melt: 0.1, turn: [z * 0.3, z * -0.3, 0.12] });
  s.of(DARK_LEATHER).ring([0, 1.8, 0], 5.4, 0.9, { wide: 1.14, melt: 0.2 }).limb([4, 20, 5.4], [5.7, 6, -4.8], 0.7, 0.7, { melt: 0.2 });
  s.of(MOON).ring([6, 1.8, 0], 1.7, 0.45, { turn: [0, 0, Math.PI / 2], melt: 0.1 });
  pelt(s, FUR, [-1, 20.6, 0], [5.6, 3.2, 9], 260, 4.6, { hang: 0.8 });
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(NIGHT).ball([0, -0.2, side * 0.6], [3.9, 3, 3.7], { melt: 0.3 }).ring([0, -7, 0], 2.5, 0.5);
    s.on(fore).of(NIGHT).limb([0, -2, 0], [0, -9, 0], 2.7, 2.1, { melt: 0.2 });
    s.of(STEEL).limb([-1.2, -3, side * 1.4], [-0.8, -8, side * 1.1], 1.5, 1.1, { melt: 0.2 });
    s.on(leg).of(NIGHT).ring([0.4, -8, 0], 3.6, 0.5).ball([1, -10, 0], [3.4, 4.6, 3.5], { melt: 0.5 });
    s.on(shin).of(NIGHT).limb([-0.2, -2.6, 0], [-0.3, -15, 0], 3.1, 2.3, { melt: 0.3 }).ball([1.3, 0.4, 0], [2.6, 3.2, 2.6], { melt: 0.3 });
    s.of(DARK_LEATHER);
    for (const y of [-5, -8.4, -11.8]) s.ring([-0.2, y, 0], 2.9 + (y + 5) * 0.06, 0.4);
  }
  s.of(NIGHT);
  fists(s, b, 0.9);
  feet(s, b, NIGHT, 0.9);
  // Hood, with a smooth mask in its shadow.
  s.on('head').of(CLOTH)
    .ball([-1.3, 9.8, 0], [5.3, 5.8, 4.8], { melt: 0.6 })
    .limb([-1, 4, 0], [-1, 9, 0], 4.5, 4.5, { melt: 1.5 })
    .limb([-1, 14.2, 0], [4.4, 12.6, 0], 1.7, 0.7, { melt: 1.8, wide: 1.7 })
    .ball([4.6, 7.4, 0], [3.3, 4.8, 3.3], { cut: true, melt: 0.6 });
  s.of(MOON).ball([1.3, 7.8, 0], [3.2, 4.4, 3], { melt: 0.1 }).limb([4.2, 9.6, 0], [4.7, 6.4, 0], 0.4, 0.5, { melt: 0.8 });
  s.of({ colour: '#0b0a10', grain: 'cloth', rough: 1 });
  for (const z of [-1, 1]) s.bead([4, 8.7, z * 1.35], [0.55, 0.62, 0.95]);
  s.of(LIT);
  for (const z of [-1, 1]) s.bead([4.35, 8.7, z * 1.35], [0.3, 0.32, 0.5]);
  s.of(HAIR).fix(tufts([1, 3.6, -3.4], [1.6, 2, 1], 26, 11, 0.45, { hang: 1.6 })).fix(tufts([1, 3.6, 3.4], [1.6, 2, 1], 26, 11, 0.45, { hang: 1.6, seed: 8 }));
  // Quiver, with pale feathers.
  s.on('cape').of(NIGHT).fix(loft([{ at: [-3.4, -15, -5], w: 1.9 }, { at: [-3.4, -14, -4.6], w: 2.5 }, { at: [-3.6, 1, 3.4], w: 2.9 }, { at: [-3.6, 1.6, 3.7], w: 3.1 }], 12));
  s.of(MOON);
  for (let i = 0; i < 9; i++) {
    const [x, z] = [-3.6 + Math.cos(i * 2.4) * 1.7, 4.2 + Math.sin(i * 2.4) * 1.7];
    const lean: Triple = [0.5 + Math.sin(i * 1.7) * 0.08, 0, 0.1 + Math.cos(i * 2.9) * 0.09];
    s.fix(pole(0, 7, 0.25, 0.25, 5), [x, 0.6, z], lean);
    s.fix(plate([[3.6, -0.9], [6.6, -1.1], [7.2, 0], [6.6, 1.1], [3.6, 0.9]], 0.24, 0.05), [x, 0.6, z], lean);
  }
  cloak(s, CLOTH, { top: 7, bottom: 11.4, long: 48, torn: 0.5, deep: 2.4 });
  skirt(s, NIGHT, 5.2, { top: 3.2, bottom: 4.2, long: 15, torn: 0.35 });
  skirt(s, NIGHT, -5.4, { top: 5, bottom: 6, long: 17, torn: 0.35 });
  // The bow, of the same shape as the Longshot's so that the string fits.
  s.on('toolL').of(MOON);
  for (const z of [-1, 1]) {
    s.fix(loft([{ at: [0, 0, 0], w: 1, h: 1.4 }, { at: [0, 0.6, z * 5], w: 1, h: 1.4 }, { at: [0, 2.2, z * 12], w: 0.85, h: 1.2 }, { at: [0, 4.8, z * 18.6], w: 0.6, h: 0.9 }, { at: [0, 7.4, z * 22.6], w: 0.45, h: 0.6 }, { at: [0, 8.2, z * 24.6], w: 0.3, h: 0.4 }], 8));
    for (const [y, at] of [[1.4, 9], [3.4, 15]] as const) s.fix(horn([[0, y - 0.6, z * at], [0, y - 3, z * (at + 1.6)], [0, y - 4.6, z * (at + 4)]], 0.6, 5));
  }
  s.of(DARK_LEATHER).fix(loft([{ at: [0, 0.1, -3], w: 1.3, h: 1.6 }, { at: [0, -0.2, 0], w: 1.4, h: 1.7 }, { at: [0, 0.1, 3], w: 1.3, h: 1.6 }], 10));
  return { body: 'upright', fighting: 'bow', scale: 1.05, tall: 72, stoop: 0.08, build: b, sculpture: s };
}

/** Light bright armour, a winged helmet, streaming ribbons and a very long spear. */
export function windlancer(): Upright {
  const WHITE: Look = { colour: '#a9b2b2', deep: '#6d7878', grain: 'cloth', rough: 0.85 };
  const TEAL: Look = { colour: '#1f6e70', deep: '#0f4144', grain: 'cloth', rough: 0.8 };
  const HIDE: Look = { colour: '#4d4038', deep: '#302720', grain: 'leather', rough: 0.6 };
  const PALE: Look = { colour: '#a9b7bd', deep: '#707f87', grain: 'metal', rough: 0.28, metal: 0.92, bumps: 0.06, size: 4 };
  const HAIR: Look = { colour: '#6e2f16', deep: '#421a0b', grain: 'fur', rough: 0.75, bumps: 0.4, size: 0.8 };
  const LIT: Look = { colour: '#8ff5e6', grain: 'bone', rough: 0.4, glow: 1.8 };
  const b: Build = { ...PERSON, hip: 38, shoulder: 8.8 };
  const s = person(b);
  s.of(HIDE);
  muscles(s, b, { chest: 0.9, belly: 0.84, arm: 0.92, leg: 0.94 });
  s.on('torso').of(PALE)
    .ball([0.6, 14.4, 0], [6, 6.6, 7.4], { melt: 0.3 })
    .limb([6, 18.4, 0], [6.4, 10.6, 0], 0.3, 0.6, { melt: 1.4 })
    .ball([-1.2, 15, 0], [5.4, 6.4, 7.1], { melt: 0.3 });
  s.of(BRASS).ring([0.6, 9.2, 0], 5, 0.5, { wide: 1.18, melt: 0.2 }).ring([0, 21.4, 0], 3.5, 0.8, { wide: 1.12, melt: 0.4 });
  for (const z of [-1, 1]) s.limb([6.4, 14.4, z * 0.4], [4.8, 18, z * 4.4], 0.36, 0.24, { melt: 0.1 }).limb([6.4, 14.4, z * 0.4], [5.4, 14.4, z * 4.8], 0.34, 0.22, { melt: 0.1 });
  s.of(TEAL).ring([0, 3.4, 0], 5, 2.2, { wide: 1.15, melt: 0.5 }).limb([4, 20.6, -5], [5.8, 5, 4.4], 1.1, 1.1, { melt: 0.3, wide: 1.6 });
  s.of(BRASS).ring([5.6, 3.4, 3.2], 1.5, 0.45, { turn: [0, 0, Math.PI / 2] });
  for (const { side, arm, fore, leg, shin } of SIDES) {
    s.on(arm).of(PALE).ball([0, 0.9, side * 0.8], [4.5, 3.6, 4.2], { melt: 0.2 }).ball([0, -1.2, side * 1.1], [4, 2.6, 3.8], { melt: 0.1 });
    // A small wing standing off each shoulder.
    s.of(BRASS);
    for (let i = 0; i < 3; i++) s.fix(plate([[0, -0.9], [3 + i * 0.8, -1], [8 - i * 1.4, 0.2], [3 + i * 0.6, 1.1], [0, 0.9]], 0.5, 0.2), [-1 - i * 0.6, 2.6 - i * 1.3, side * (4 + i * 0.4)], [side * -0.5, side * -0.5, 2.5 - i * 0.28]);
    s.on(fore).of(PALE).limb([0, -2.4, 0], [0, -8.8, 0], 2.8, 2.1, { melt: 0.2 }).of(BRASS).ring([0, -2.6, 0], 2.8, 0.45, { melt: 0.1 });
    s.on(leg).of(WHITE).limb([0.4, -1, 0], [0.4, -14, 0], 4.5, 3.8, { melt: 0.6 });
    s.on(shin).of(PALE).ball([1.1, 0.2, 0], [2.8, 3.3, 2.8], { melt: 0.2 }).limb([-0.3, -2.6, 0], [-0.1, -14.4, 0], 3.1, 2.3, { melt: 0.2 });
    s.of(BRASS).fix(plate([[0, -0.8], [5, -0.6], [8, 1.4], [4, 1.2], [0, 0.8]], 0.5, 0.2), [-1.4, -12.4, side * 2.4], [0, side * -0.4, 2.2]);
  }
  s.of(HIDE);
  fists(s, b, 0.95);
  feet(s, b, HIDE, 0.95);
  face(s, { skin: SKIN, eyes: EYES, jaw: 0.92 });
  s.of(HAIR).limb([-3, 9, 0], [-4.6, 0, 0], 3.2, 2, { melt: 1.5 }).fix(tufts([-3.6, 4, 0], [2.4, 6, 3], 90, 6, 0.45, { hang: 1.3, from: -0.9 }));
  s.of(PALE).ball([-0.6, 11, 0], [4.8, 4.4, 4.4], { melt: 0.2 }).ring([-0.3, 10.2, 0], 4.4, 0.6, { wide: 0.93, melt: 0.2 }).limb([4.2, 11, 0], [4.9, 7.6, 0], 0.6, 0.35, { melt: 0.4 });
  for (const z of [-1, 1]) s.limb([2, 9.6, z * 3.6], [2.6, 5, z * 3.1], 1.1, 0.7, { melt: 0.4 });
  s.of(BRASS).limb([4.6, 12.4, 0], [-5, 14.6, 0], 0.5, 0.6, { melt: 0.6 });
  // Wings on the helmet, in three feathers.
  s.of({ ...WHITE, grain: 'bone', rough: 0.6 });
  for (const z of [-1, 1]) for (let i = 0; i < 4; i++) {
    s.fix(plate([[0, -1.1], [5, -1.3], [12 - i * 2, 0], [5, 1.2], [0, 1]], 0.6, 0.2), [-0.4 - i * 0.5, 12.4 - i * 1.5, z * 4.2], [z * 0.25, z * -0.22, 2.25 + i * 0.26]);
  }
  // Two long ribbons in place of a cloak.
  s.on('cape').of(TEAL);
  for (const [z, long, seed] of [[-3.2, 44, 3], [3.2, 50, 8]] as const) {
    s.drape(cloth({ top: 2.2, bottom: 3.4, long, folds: 1, deep: 2, torn: 0.15, seed, flare: 6 }).translate(-0.5, 1, z), (p) => ({ cape: Math.max(0, 1 + (p.y + 12) / 14), hem: Math.min(1, Math.max(0, (-p.y - 12) / 14)) }));
  }
  skirt(s, WHITE, 5.4, { top: 3, bottom: 4.2, long: 21, torn: 0.1 });
  skirt(s, WHITE, -5.6, { top: 5, bottom: 7, long: 23, torn: 0.1 });
  s.on('toolR').of(HAFT).fix(pole(-34, 40, 0.85, 0.85));
  s.of(BRASS).fix(pole(-37, -33, 0.5, 1.2)).fix(pole(38, 41.6, 1.3, 1)).fix(pole(-6, -4.4, 1.05, 1.05)).fix(pole(5, 6.6, 1.05, 1.05));
  s.of(EDGE).fix(blade(41, 58, 2.4, 0.8));
  for (const z of [-1, 1]) s.fix(plate([[40, 0.4 * z], [43, 4 * z], [48.6, 5.4 * z], [45, 2 * z], [43.6, 0.4 * z]], 0.7, 0.25));
  s.of(LIT).fix(blade(42.4, 51, 0.5, 1.05));
  s.of(TEAL).fix(tufts([38, 0, 0], [1.4, 1, 1], 30, 7, 0.5, { hang: 0.9 }));
  return { body: 'upright', fighting: 'spear', scale: 1.06, tall: 76, stoop: 0.08, build: b, sculpture: s };
}

/** Pale layered robes under a mantle of ice, a crown of icicles, and a staff frozen through. */
export function frostweaver(): Upright {
  const ROBE: Look = { colour: '#8fa6b8', deep: '#5b7185', grain: 'cloth', rough: 0.8 };
  const DEEP: Look = { colour: '#2c4a66', deep: '#182c40', grain: 'cloth', rough: 0.85 };
  const FUR: Look = { colour: '#aeb9c2', deep: '#76838e', grain: 'fur', rough: 0.95, bumps: 0.6, size: 1.3 };
  const ICE: Look = { colour: '#9fd6f2', deep: '#4c8fb8', grain: 'bone', rough: 0.12, glow: 0.35 };
  const HAIR: Look = { colour: '#c3cdd4', deep: '#8d9aa4', grain: 'fur', rough: 0.6, bumps: 0.35, size: 0.8 };
  const LIT: Look = { colour: '#a9ecff', grain: 'bone', rough: 0.3, glow: 2.4 };
  const b: Build = { ...PERSON, shoulder: 8.2 };
  const s = person(b);
  s.of(ROBE);
  muscles(s, b, { chest: 0.82, belly: 0.76, arm: 0.78, leg: 0.7 });
  robe(s, ROBE, 5.4, 14, 39, 9, 0.05);
  s.on('torso').of(ROBE).ball([0, 12.6, 0], [5.3, 8.4, 6.5], { melt: 1 });
  s.of(DEEP).limb([4.9, 19, 0], [5.2, 2, 0], 1.1, 1.6, { melt: 0.3, wide: 1.8 }).ring([0, 3, 0], 4.9, 1.5, { wide: 1.14, melt: 0.4 });
  s.of(STEEL).ball([6, 3, 0], [0.9, 1.9, 1.9], { melt: 0.2 }).ring([0, 20.8, 0], 3.7, 0.5, { wide: 1.12, melt: 0.2 });
  s.of(LIT).ball([6.8, 3, 0], [0.5, 1, 1], { melt: 0.1 });
  pelt(s, FUR, [-1, 20, 0], [5.4, 2.8, 9], 260, 4, { hang: 0.7 });
  // Ice grown up from the shoulders.
  s.of(ICE);
  for (const z of [-1, 1]) for (const [x, out, up, thick] of [[-1.4, 8.4, 9, 1.5], [1.4, 9.6, 6, 1.15], [-3.6, 7, 11.6, 1.3], [-0.4, 11, 4, 0.9]] as const) {
    s.fix(loft([{ at: [x, 20, z * (out - 2.4)], w: thick * 0.8 }, { at: [x - 0.6, 20 + up * 0.6, z * out], w: thick }, { at: [x - 1.6, 21 + up, z * (out + 1.8)], w: 0.05 }], 5, true));
  }
  for (const { side, fore } of SIDES) {
    s.on(fore).of(ROBE).limb([-0.4, -1, 0], [-1.6, -9.4, side * 0.4], 2.6, 4.8, { melt: 1.4 }).limb([-0.2, -8, 0], [-0.8, -13, 0], 3.2, 4.4, { cut: true, melt: 0.4 });
    s.of(DEEP).ring([-1.5, -9.2, side * 0.4], 4.7, 0.5, { melt: 0.1 });
    s.of({ ...SKIN, colour: '#b9a7a4', deep: '#84757a' }).limb([0, -5, 0], [0, -11, 0], 1.5, 1.2, { melt: 0.2 });
  }
  fists(s, b, 0.82);
  face(s, { skin: { ...SKIN, colour: '#c0aca8', deep: '#8e7a7e' }, eyes: { ...LIT, glow: 1.6 }, jaw: 0.84 });
  s.of(HAIR).ball([-1.5, 10.2, 0], [4.2, 4.6, 4], { melt: 0.8 }).limb([-2.8, 9, 0], [-4.6, -8, 0], 3.6, 2.2, { melt: 1.6, wide: 1.25 });
  s.fix(tufts([-3, 3, 0], [3, 10, 4], 150, 6, 0.42, { hang: 1.4, from: -0.8 }));
  s.of(STEEL).ring([-0.4, 11.4, 0], 4.2, 0.5, { turn: [0, 0, 0.12], melt: 0.1 });
  s.of(ICE);
  for (let i = 0; i < 9; i++) {
    const a = -1.7 + i * 0.425;
    const tall = 7.4 - Math.abs(i - 4) * 1;
    const at = (r: number, y: number): Triple => [-0.4 + Math.cos(a) * r, y + Math.cos(a) * 0.5, Math.sin(a) * r];
    s.fix(loft([{ at: at(4.1, 11.2), w: 0.6 }, { at: at(4.7, 12 + tall * 0.5), w: 0.72 }, { at: at(5.3, 12 + tall), w: 0.05 }], 5, true));
  }
  cloak(s, DEEP, { top: 7, bottom: 13, long: 51, folds: 5, torn: 0.1 });
  s.on('toolR').of({ ...HAFT, colour: '#59606a', deep: '#363c45' }).fix(loft([-27, -14, -3, 9, 21, 29].map((x, i) => ({ at: [x, Math.sin(i * 2) * 0.5, Math.cos(i * 1.7) * 0.5], w: 0.95 + (i % 2) * 0.15 })), 8));
  s.of(ICE).fix(loft([{ at: [27, 0, 0], w: 1 }, { at: [33, 0, 0], w: 2.8 }, { at: [44, 0, 0], w: 0.05 }], 6, true));
  for (let i = 0; i < 5; i++) {
    const [y, z] = [Math.cos(i * 1.257), Math.sin(i * 1.257)];
    s.fix(loft([{ at: [28, y, z], w: 0.8 }, { at: [33, y * 4, z * 4], w: 1 }, { at: [38.6 - (i % 2) * 2.6, y * 6.6, z * 6.6], w: 0.05 }], 5, true));
  }
  s.of(LIT).fix(loft([{ at: [29.6, 0, 0], w: 0.1 }, { at: [32.6, 0, 0], w: 3 }, { at: [35, 0, 0], w: 0.4 }], 6, true));
  return { body: 'upright', fighting: 'staff', scale: 1.07, tall: 78, stoop: 0.03, build: b, sculpture: s };
}

/** A hunched figure behind a skull mask, wound in chains, holding a lantern of souls. */
export function soulbinder(): Upright {
  const SHROUD: Look = { colour: '#22282a', deep: '#12171a', grain: 'cloth', rough: 0.95 };
  const LINEN: Look = { colour: '#6f6a55', deep: '#47432f', grain: 'cloth', rough: 0.9, bumps: 0.3, size: 2.4 };
  const SKULL: Look = { colour: '#b8ad92', deep: '#766b50', grain: 'bone', rough: 0.5, bumps: 0.12, size: 2 };
  const IRON: Look = { colour: '#4a4c4d', deep: '#282a2b', grain: 'metal', rough: 0.5, metal: 0.8, bumps: 0.2, size: 2 };
  const SOUL: Look = { colour: '#6dffb4', grain: 'bone', rough: 0.4, glow: 2.8 };
  const b: Build = { ...PERSON, hip: 36, shoulder: 8.6 };
  const s = person(b);
  s.of(LINEN);
  muscles(s, b, { chest: 0.82, belly: 0.76, arm: 0.78, leg: 0.72 });
  robe(s, SHROUD, 5.8, 13, 37, 8, 0.7);
  s.on('torso').of(SHROUD).ball([-0.4, 12, 0], [5.7, 9, 7], { melt: 1 }).ball([-1.4, 19.8, 0], [6.2, 3.6, 9], { melt: 1 });
  s.of(LINEN);
  for (const y of [4, 6.4, 8.8]) s.ring([0.2, y, 0], 5.3, 0.9, { wide: 1.14, melt: 0.3, turn: [0.12, 0, 0.05] });
  // A ribcage worn over the shroud, with something alight inside.
  s.of(SKULL);
  for (const z of [-1, 1]) for (let i = 0; i < 4; i++) s.fix(horn([[6.4 - i * 0.2, 17.6 - i * 2.4, z * 0.5], [6 - i * 0.2, 18 - i * 2.4, z * 4], [1.6, 18.4 - i * 2.4, z * 7.2]], 0.72, 6));
  s.limb([6.5, 18.6, 0], [6, 9.4, 0], 0.7, 0.5, { melt: 0.2 });
  s.of(SOUL).ball([5.6, 14, 0], [0.7, 3, 2.2], { melt: 0.1 });
  // Chains from the shoulders to the belt.
  s.of(IRON).ring([0, 1.8, 0], 5.7, 0.8, { wide: 1.14, melt: 0.2 });
  for (const z of [-1, 1]) for (let i = 0; i < 8; i++) {
    const t = i / 7;
    s.ring([3.4 + Math.sin(t * Math.PI) * 3.6, 19 - t * 17 - Math.sin(t * Math.PI) * 1.4, z * (7 - t * 4)], 1.15, 0.36, { turn: [i % 2 ? 1.5 : 0.2, 0, 0.3], melt: 0.05 });
  }
  for (const { side, arm, fore } of SIDES) {
    s.on(arm).of(SKULL).ball([0.2, 2, side * 1.2], [3.8, 3.4, 3.6], { melt: 0.3 }).ball([3.2, 1.6, side * 2.4], [1.4, 1, 1], { cut: true, melt: 0.3 }).ball([3.2, 1.6, side * 0.1], [1.4, 1, 1], { cut: true, melt: 0.3 });
    s.of(SHROUD).limb([0, -1, 0], [0, -10, 0], 3.2, 3.2, { melt: 1 });
    s.on(fore).of(SHROUD).limb([-0.4, -1, 0], [-1.6, -8.6, side * 0.4], 2.7, 4.4, { melt: 1.4 }).limb([-0.2, -7.4, 0], [-0.8, -12, 0], 3, 4, { cut: true, melt: 0.4 });
    s.of(LINEN);
    for (const y of [-6, -8, -9.8]) s.ring([0, y, 0], 1.5, 0.5, { melt: 0.2 });
    s.of(LINEN).limb([0, -5, 0], [0, -11, 0], 1.4, 1.2, { melt: 0.2 });
  }
  fists(s, b, 0.85);
  feet(s, b, DARK_LEATHER, 0.95);
  // The skull of something with horns, under a cowl.
  s.on('head').of(SHROUD).ball([-1.6, 9.6, 0], [5.2, 6, 4.9], { melt: 0.6 }).limb([-1.2, 3.4, 0], [-1.2, 9, 0], 4.8, 4.6, { melt: 1.5 }).ball([4.6, 7, 0], [3.6, 5.6, 3.5], { cut: true, melt: 0.6 });
  s.of(SKULL)
    .ball([1.2, 9.6, 0], [3.7, 3.8, 3.3], { melt: 0.4 })
    .limb([2.4, 7.4, 0], [6.4, 2.6, 0], 2.4, 1.4, { melt: 1.2 })
    .limb([4, 7, 0], [7, 3, 0], 0.3, 0.3, { cut: true, melt: 0.4 });
  for (const z of [-1, 1]) s.ball([4, 9, z * 1.7], [1.5, 1.35, 1.1], { cut: true, melt: 0.3 });
  for (const z of [-1, 1]) s.fix(horn([[0, 12.4, z * 2.4], [-1, 16, z * 5.6], [1, 20, z * 7.6], [4.4, 22, z * 6.6]], 1.15, 8));
  s.of(SOUL);
  for (const z of [-1, 1]) s.bead([3.5, 9, z * 1.7], [0.75, 0.75, 0.65]);
  cloak(s, SHROUD, { top: 7.6, bottom: 13, long: 48, folds: 5, torn: 0.8 });
  // The lantern hangs from a hook. The fist is held up, so down is along -x and forward along -y.
  s.on('toolR').of(IRON).fix(horn([[-4, 0, 0], [3, 0, 0], [8, -3, 0], [7, -9, 0], [4.4, -10.4, 0]], 0.75, 7));
  const hang = (x: number): Triple => [x, -10, 0];
  s.ring(hang(3.4), 1.1, 0.35, { turn: [Math.PI / 2, 0, 0] });
  s.fix(loft([{ at: hang(2.4), w: 0.4 }, { at: hang(-0.4), w: 3.4 }, { at: hang(-1.2), w: 3.4 }], 6)).fix(loft([{ at: hang(-9.4), w: 3.2 }, { at: hang(-10.4), w: 3.4 }, { at: hang(-12.4), w: 0.8 }], 6));
  for (let i = 0; i < 6; i++) {
    const [y, z] = [-10 + Math.cos(i * 1.047) * 3, Math.sin(i * 1.047) * 3];
    s.limb([-1, y, z], [-9.8, y, z], 0.32, 0.32, { melt: 0.05 });
  }
  s.of(SOUL).fix(loft([{ at: hang(-1.4), w: 0.1 }, { at: hang(-3.6), w: 1.3 }, { at: hang(-6.6), w: 2.1 }, { at: hang(-9), w: 0.9 }], 8));
  return { body: 'upright', fighting: 'orb', scale: 1.07, tall: 74, stoop: 0.2, build: b, sculpture: s };
}

/** What the Wyrmsworn becomes: long-necked, horned and winged, with fire in its throat. */
export function dragon(): Beast {
  const BELLY: Look = { colour: '#7c5a3c', deep: '#4b3322', grain: 'leather', rough: 0.55, bumps: 0.4, size: 2.4 };
  const HIDE: Look = { ...SCALE, metal: 0.15, rough: 0.46, size: 2.8 };
  const SKIN_OF_WING: Look = { colour: '#5c211a', deep: '#33100d', grain: 'leather', rough: 0.6, bumps: 0.25, size: 5 };
  const CLAW: Look = { colour: '#2b2521', deep: '#171310', grain: 'bone', rough: 0.35 };
  const s = new Sculpture(BEAST, { foreL: [0.16, 0, 0], foreR: [-0.16, 0, 0], hindL: [0.16, 0, 0], hindR: [-0.16, 0, 0], wingL: [0.6, 0, 0], wingR: [-0.6, 0, 0] });
  s.on('body').of(HIDE)
    .ball([9, 1.4, 0], [11, 9.4, 7.8], { melt: 3 })
    .limb([4, 2, 0], [-12, 2.6, 0], 7, 5.8, { melt: 4 })
    .ball([-13, 1.6, 0], [7.6, 7.4, 6.8], { melt: 3 })
    // The neck, rising and curving forward.
    .limb([14, 4, 0], [18.4, 13, 0], 5.8, 4.4, { melt: 3 })
    .limb([18.4, 13, 0], [19, 19, 0], 4.4, 3.7, { melt: 2.6 });
  s.of(BELLY);
  for (let i = 0; i < 7; i++) s.ball([15 - i * 4, -5 + Math.abs(i - 3) * 0.35, 0], [3, 2.4, 5], { melt: 1.4 });
  for (const [x, y] of [[18.6, 1], [21, 5.4], [22.4, 10], [22.8, 14.6]] as const) s.ball([x - 0.7, y, 0], [2, 3.2, 3], { melt: 1.6 });
  s.of(HORN);
  for (let i = 0; i < 12; i++) {
    const [x, y] = i < 4 ? [16.4 - i * 1.4, 21 - i * 4.2] : [10 - (i - 4) * 4, 10.6 - (i - 4) * 0.45];
    s.fix(horn([[x, y - 1, 0], [x - 2.4, y + 3, 0], [x - 5.4, y + 5 - i * 0.12, 0]], 1.25, 6));
  }
  // The head, hung low from the end of the neck.
  s.on('head').of(HIDE)
    .ball([1, 15.6, 0], [5, 4.4, 4.4], { melt: 2 })
    .limb([4, 15.4, 0], [15, 12.4, 0], 3.5, 2.2, { melt: 2.2, wide: 1.1 })
    .limb([3, 12.4, 0], [13, 8.8, 0], 2.6, 1.5, { melt: 1, wide: 1.1 })
    .limb([4.6, 18, -2.8], [9.6, 16, -1.9], 1.3, 0.9, { melt: 1 })
    .limb([4.6, 18, 2.8], [9.6, 16, 1.9], 1.3, 0.9, { melt: 1 })
    .ball([15.6, 13.4, 0], [2, 1.7, 2.3], { melt: 0.8 })
    .slab([12, 10.9, 0], [11, 1.5, 7], 0.3, { cut: true, melt: 0.5, turn: [0, 0, -0.27] });
  s.of(EMBER).ball([6.4, 12.2, 0], [2.2, 0.9, 1.7], { melt: 0.1 });
  for (const z of [-1, 1]) {
    s.of(EMBER).bead([7.4, 15.9, z * 3], [1, 0.75, 0.6]);
    s.of(CLAW).bead([17, 13.8, z * 1.1], [0.5, 0.5, 0.45]);
    s.of(HORN)
      .fix(horn([[-1, 18.4, z * 2.8], [-6, 22, z * 5], [-12, 23.6, z * 5.4], [-17, 22, z * 4]], 1.8, 9))
      .fix(horn([[-1.4, 14.6, z * 4], [-5.4, 15.4, z * 6.6], [-9.6, 14.4, z * 7]], 1.15, 7))
      .fix(horn([[3, 10.6, z * 2.8], [0.6, 8.4, z * 4.4], [-2.4, 7.6, z * 4.8]], 0.8, 6));
    for (let i = 0; i < 6; i++) {
      const x = 15.6 - i * 1.7;
      s.fix(horn([[x, 11.6 + i * 0.42, z * (1.5 + i * 0.16)], [x + 0.2, 9.2 + i * 0.42 - (i === 0 ? 1 : 0), z * (1.6 + i * 0.16)]], 0.42, 5));
    }
  }
  s.on('tail').of(HIDE).fix(horn([[5, -2, 0], [-6, -3, 0], [-18, -9, 0], [-32, -14, 0], [-46, -13, 0]], 5.4, 12));
  s.of(HORN);
  for (let i = 0; i < 6; i++) s.fix(horn([[-2 - i * 6, 1 - i * 2.3, 0], [-5 - i * 6, 4 - i * 2.2, 0]], 1.1 - i * 0.1, 5));
  s.fix(plate([[-42, -13], [-48, -9], [-56, -13], [-48, -17]], 1.4, 0.5));
  for (const [upper, lower, back] of [['foreL', 'pawL', 0], ['foreR', 'pawR', 0], ['hindL', 'hockL', 1], ['hindR', 'hockR', 1]] as const) {
    const side = upper.endsWith('L') ? -1 : 1;
    s.on(upper).of(HIDE).ball([back ? -1 : 0, 0.6, side * 1.4], back ? [6.2, 7.8, 4.4] : [4.8, 6.8, 3.9], { melt: 2.6 }).limb([0, -2, side], [0, -13, side], back ? 4.4 : 3.8, 2.3, { melt: 2.4 });
    s.on(lower).of(HIDE).ball([0, 0, side], 2.5, { melt: 1.4 }).limb([0, 0, side], [0, -10.2, side], 2.3, 1.8, { melt: 1.4 }).ball([1.6, -11, side], [3.8, 1.9, 3], { melt: 1.2 });
    for (const z of [-1.8, 0, 1.8]) s.of(CLAW).fix(horn([[4, -11, side + z], [6.6, -11.6, side + z * 1.25], [8.4, -13, side + z * 1.3]], 0.9, 6));
  }
  // Wings: an arm, a wrist with a claw, and skin stretched over long fingers.
  for (const [wing, side] of [['wingL', -1], ['wingR', 1]] as const) {
    const flat = (points: [number, number][]) => plate(points.map(([x, out]) => [x, out * side]), 0.55, 0.2);
    s.on(wing).of(SKIN_OF_WING).fix(flat([[2, 0], [6, 14], [1, 27], [-6, 46], [-13, 44], [-14, 35], [-22, 34], [-21, 25], [-28, 20], [-24, 12], [-26, 5], [-14, 0]]), [0, 0, 0], [Math.PI / 2, 0, 0]);
    s.of(HIDE).fix(horn([[0, 0, 0], [4, 1.6, side * 8], [6.4, 1, side * 15]], 2.4, 8)).fix(horn([[6.4, 1, side * 14], [4, 0.6, side * 21], [1, 0.4, side * 28], [-6.4, 0, side * 47]], 1.9, 8));
    for (const [x, out] of [[-14, 45], [-22.4, 34.6], [-28.4, 20.4]] as const) s.fix(horn([[5.4, 0.7, side * 15], [(5 + x) / 2 + 1.5, 1.3, side * ((15 + out) / 2)], [x, 0, side * out]], 1.15, 6));
    s.of(CLAW).fix(horn([[6.4, 1, side * 15], [10, 2, side * 16.4], [12.4, 1, side * 16]], 1.1, 6));
  }
  return { body: 'beast', gait: 'stalk', scale: 1.5, tall: 56, sculpture: s };
}
