import { Group, Mesh, MeshStandardMaterial, type BufferGeometry, type Object3D } from 'three';
import { figureMaterial } from './materials';
import { METALS, ball, box, cone, hoop, join, tube, type Triple } from './shapes';
import { SKELETONS, type BeastJoint, type SpiderJoint, type UprightJoint } from './skeletons';

// What each figure is made of. How it moves is in poses.ts.

/** How an upright figure fights, which decides how it moves its arms. */
export type Fighting = 'sword' | 'axe' | 'daggers' | 'bow' | 'claws' | 'staff' | 'orb';

interface Look<J extends string> {
  /** Size of the whole figure. */
  scale: number;
  /** Height at a scale of 1. */
  tall: number;
  pieces: Partial<Record<J, BufferGeometry>>;
}

export interface Upright extends Look<UprightJoint> {
  body: 'upright';
  fighting: Fighting;
  /** How far it bends forward. */
  stoop: number;
}

export interface Beast extends Look<BeastJoint> {
  body: 'beast';
  /** Bounds along, or trots with opposite legs together. */
  gait: 'bound' | 'trot';
}

export interface Spider extends Look<SpiderJoint> {
  body: 'spider';
}

type Model = Upright | Beast | Spider;

const SKIN = '#e2b48c';
const STEEL = METALS.steel;
const DARK_STEEL = METALS.darkSteel;
const LEATHER = '#7a4e2c';
const DARK_LEATHER = '#4d321f';
const GOLD = METALS.gold;

/** An arm or leg: upper part, then lower part with a hand or foot. */
const pairOf = <T>(make: (side: -1 | 1) => T): [T, T] => [make(-1), make(1)];

/** Plate armour, a crested helmet, a long sword and a shield. */
function bulwark(): Upright {
  const BLUE = '#2f6db5';
  const [armL, armR] = pairOf((side) =>
    join(tube(3.4, 3.2, 11, BLUE, [0, -5, 0]), ball(6, STEEL, [0, 0.5, side], [1, 0.85, 1])),
  );
  const [foreL, foreR] = pairOf(() =>
    join(tube(3.7, 3, 9, STEEL, [0, -4.5, 0]), ball(3.2, DARK_LEATHER, [0, -10, 0])),
  );
  const [legL, legR] = pairOf(() => tube(4.8, 4, 13, '#3b4654', [0, -6.5, 0]));
  const [shinL, shinR] = pairOf(() =>
    join(tube(4.2, 3.6, 11, STEEL, [0, -5.5, 0]), ball(3.9, DARK_STEEL, [0.8, 0, 0]), box([10, 4, 6.4], DARK_STEEL, [1.8, -11, 0])),
  );
  return {
    body: 'upright',
    tall: 66,
    fighting: 'sword',
    scale: 1.08,
    stoop: 0.04,
    pieces: {
      torso: join(
        tube(9.4, 7.4, 17, STEEL, [0, 12.5, 0]),
        ball(8.8, STEEL, [1.6, 14, 0], [0.85, 0.8, 1]),
        box([1.6, 17, 6], BLUE, [8.4, 9.5, 0], [0, 0, 0.08]),
        tube(7.8, 9.2, 5, BLUE, [0, 1, 0]),
        tube(8.1, 8.1, 2.6, LEATHER, [0, 4.4, 0]),
        box([2, 3.4, 4], GOLD, [8.2, 4.4, 0]),
        box([1.8, 13, 8], BLUE, [7, -5, 0]),
      ),
      cape: join(
        box([1.4, 26, 17], '#a8322f', [-1.5, -13, 0]),
        box([2.4, 3, 18], GOLD, [-0.6, 0, 0]),
      ),
      head: join(
        tube(3.6, 4, 4, DARK_STEEL, [0, 0.5, 0]),
        ball(7, STEEL, [0, 8, 0], [1, 1.12, 0.95]),
        box([3, 2, 9], '#141a20', [5.4, 8.6, 0]),
        box([3, 6, 1.4], DARK_STEEL, [6, 6.4, 0]),
        box([15, 4.5, 2], '#c93a34', [-1.6, 16.6, 0], [0, 0, 0.12]),
        box([4, 9, 2], '#c93a34', [-8, 12, 0], [0, 0, -0.3]),
      ),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
      toolR: join(
        tube(1.2, 1.2, 8, DARK_LEATHER, [-1, 0, 0], [0, 0, Math.PI / 2]),
        ball(1.9, GOLD, [-5.6, 0, 0]),
        box([2, 2.4, 12], GOLD, [3.6, 0, 0]),
        box([27, 1.2, 4.6], METALS.brightSteel, [17.5, 0, 0]),
        cone(2.3, 6, METALS.brightSteel, [33.8, 0, 0], [0, 0, -Math.PI / 2], 4),
      ),
      toolL: join(
        tube(11, 11, 2, STEEL, [2, 2, -4.4], [Math.PI / 2, 0, 0], 10),
        tube(9, 9, 2.6, BLUE, [2, 2, -4.6], [Math.PI / 2, 0, 0], 10),
        ball(3, GOLD, [2, 2, -6]),
      ),
    },
  };
}

/** A hood and cloak over leather, with a quiver on the back and a longbow. */
function longshot(): Upright {
  const GREEN = '#2f7a55';
  const DEEP_GREEN = '#22583f';
  const [armL, armR] = pairOf(() => join(tube(3.1, 2.7, 11, '#c9b88f', [0, -5, 0]), ball(4, GREEN, [0, 0, 0])));
  const [foreL, foreR] = pairOf(() =>
    join(tube(3, 2.5, 9, LEATHER, [0, -4.5, 0]), ball(2.7, SKIN, [0, -10, 0])),
  );
  const [legL, legR] = pairOf(() => tube(4.1, 3.3, 13, '#6b5a3f', [0, -6.5, 0]));
  const [shinL, shinR] = pairOf(() =>
    join(tube(3.7, 3, 11, DARK_LEATHER, [0, -5.5, 0]), box([9, 3.6, 5], DARK_LEATHER, [1.6, -11.2, 0])),
  );
  return {
    body: 'upright',
    tall: 66,
    fighting: 'bow',
    scale: 1,
    stoop: 0.06,
    pieces: {
      torso: join(
        tube(7.6, 6.2, 17, LEATHER, [0, 12, 0]),
        tube(6.4, 9.6, 9, GREEN, [0, -0.5, 0]),
        tube(6.9, 6.9, 2.2, DARK_LEATHER, [0, 4.6, 0]),
        box([1.6, 19, 3], DARK_LEATHER, [6.6, 12.5, 0], [0.7, 0, 0.06]),
        tube(4, 9.4, 5, GREEN, [0, 20, 0]),
      ),
      cape: join(
        box([1.3, 30, 15], GREEN, [-1.4, -15, 0]),
        box([1.5, 2.4, 16], DEEP_GREEN, [-1.4, -29, 0]),
        tube(2.9, 2.5, 18, DARK_LEATHER, [-4.6, -6, 2], [0.42, 0, 0]),
        ...[-1.2, 0.4, 1.6].map((z) => box([1.2, 6, 1.4], '#f3ead2', [-4.6 + z * 0.4, 5, 6.6 + z], [0.42, 0, 0])),
      ),
      head: join(
        ball(5.7, SKIN, [0.6, 7, 0], [0.95, 1.1, 0.92]),
        ball(7, GREEN, [-1.5, 8.6, 0], [1, 1.08, 1.02]),
        cone(4.6, 9, GREEN, [-7, 11.5, 0], [0, 0, 1.15]),
        ball(5.4, SKIN, [2, 6.8, 0], [0.92, 0.98, 0.86]),
        box([1, 1.5, 1.4], '#22301f', [6.7, 7.8, -2]),
        box([1, 1.5, 1.4], '#22301f', [6.7, 7.8, 2]),
      ),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
      // Its tips lie along z. The string is drawn separately, as it moves.
      toolL: join(
        tube(1.5, 1.5, 7, DARK_LEATHER, [0, 0, 0], [Math.PI / 2, 0, 0]),
        tube(0.8, 1.3, 14, '#a3683a', [0, 1.4, 9.4], [Math.PI / 2 - 0.25, 0, 0]),
        tube(1.3, 0.8, 14, '#a3683a', [0, 1.4, -9.4], [Math.PI / 2 + 0.25, 0, 0]),
        tube(0.5, 0.8, 9, '#c98d57', [0, 5.3, 19], [Math.PI / 2 - 0.55, 0, 0]),
        tube(0.8, 0.5, 9, '#c98d57', [0, 5.3, -19], [Math.PI / 2 + 0.55, 0, 0]),
      ),
    },
  };
}

/** A robe down to the ground, a wide hat and a staff. */
function helper(): Upright {
  const PURPLE = '#6d4bb0';
  const DEEP = '#4a3180';
  const [armL, armR] = pairOf(() => tube(3, 3.4, 11, PURPLE, [0, -5, 0]));
  const [foreL, foreR] = pairOf(() =>
    join(tube(3.3, 5, 9, PURPLE, [0, -4, 0]), ball(2.7, SKIN, [0, -10, 0])),
  );
  return {
    body: 'upright',
    tall: 66,
    fighting: 'staff',
    scale: 1,
    stoop: 0.05,
    pieces: {
      body: join(tube(6.4, 13, 26, PURPLE, [0, -13, 0], [0, 0, 0], 10), tube(13, 13.4, 3, GOLD, [0, -24.4, 0], [0, 0, 0], 10)),
      torso: join(
        tube(7.4, 6.6, 20, PURPLE, [0, 10, 0]),
        tube(7, 7, 2.4, GOLD, [0, 2, 0]),
        box([1.4, 18, 4], DEEP, [7, 10.5, 0]),
      ),
      cape: box([1.3, 38, 16], DEEP, [-1.4, -19, 0]),
      head: join(
        ball(5.6, SKIN, [0.6, 6.6, 0], [0.95, 1.08, 0.92]),
        cone(3.6, 11, '#f0ece2', [4, 0.4, 0], [Math.PI, 0, -0.2]),
        tube(12, 12, 1.4, DEEP, [0, 10.6, 0], [0, 0, 0.06], 12),
        cone(7, 17, DEEP, [-1, 19, 0], [0, 0, 0.16], 9),
        tube(7, 7.3, 2.4, GOLD, [-0.2, 12.2, 0], [0, 0, 0.06], 9),
        box([1, 1.4, 1.3], '#2a2140', [5.9, 7.4, -1.9]),
        box([1, 1.4, 1.3], '#2a2140', [5.9, 7.4, 1.9]),
      ),
      armL, armR, foreL, foreR,
      toolR: join(
        tube(1.2, 1.5, 56, '#8a5a2b', [4, 0, 0], [0, 0, -Math.PI / 2]),
        hoop(5, 0.9, GOLD, [35, 0, 0]),
        ball(3.6, '#e8d4ff', [35, 0, 0]),
      ),
    },
  };
}

/** A knight carved from pale stone. */
function guard(): Upright {
  const STONE = '#a3adba';
  const DARK = '#6f7988';
  const [armL, armR] = pairOf((side) => join(tube(3.8, 3.4, 11, STONE, [0, -5, 0]), box([10, 7, 8], DARK, [0, 1.5, side])));
  const [foreL, foreR] = pairOf(() => box([7, 11, 7], STONE, [0, -5.5, 0]));
  const [legL, legR] = pairOf(() => box([8, 13, 8], DARK, [0, -6.5, 0]));
  const [shinL, shinR] = pairOf(() => join(box([7.4, 12, 7.4], STONE, [0, -6, 0]), box([11, 4, 8], DARK, [1.6, -11, 0])));
  return {
    body: 'upright',
    tall: 66,
    fighting: 'sword',
    scale: 1.02,
    stoop: 0.02,
    pieces: {
      torso: join(box([12, 19, 18], STONE, [0, 11, 0]), box([1.4, 9, 9], '#8d6bd1', [6.4, 12, 0], [0.785, 0, 0]), box([13, 4, 17], DARK, [0, 1, 0])),
      head: join(box([11, 12, 11], STONE, [0, 7, 0]), box([1.6, 2.4, 8.4], '#c9a6ff', [5.4, 7.6, 0]), box([13, 3, 13], DARK, [0, 13.5, 0])),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
      toolR: join(box([8, 2, 2], DARK, [0, 0, 0]), box([2.4, 3, 10], DARK, [4, 0, 0]), box([27, 1.8, 5], '#cfd7e2', [18, 0, 0])),
      toolL: join(box([18, 22, 2.6], DARK, [2, 1, -5]), box([13, 17, 3.4], STONE, [2, 1, -5.2])),
    },
  };
}

/** A hunched, horned brute with long clawed arms. Tinted and sized for each kind of monster. */
function brute(skin: string, dark: string, scale: number, stoop: number): Upright {
  const BONE = '#efe3c2';
  const EYE = '#ffd34d';
  const [armL, armR] = pairOf((side) => join(tube(5.2, 4, 12, skin, [0, -5, side * 1.5]), ball(5.8, skin, [0, 0, side * 1.5])));
  const [foreL, foreR] = pairOf((side) =>
    join(
      tube(3.8, 5.2, 12, skin, [0, -6, side * 1.5]),
      ball(5, dark, [0, -13, side * 1.5]),
      ...[-3, 0, 3].map((z) => cone(1.4, 7, BONE, [3, -17, z + side * 1.5], [0, 0, Math.PI - 0.5], 5)),
    ),
  );
  const [legL, legR] = pairOf(() => tube(5.6, 4.2, 13, skin, [0, -6.5, 0]));
  const [shinL, shinR] = pairOf(() =>
    join(tube(4, 3.6, 11, dark, [0, -5.5, 0]), box([11, 4, 8], dark, [2, -11, 0]), ...[-2.4, 0, 2.4].map((z) => cone(1.1, 4, BONE, [8.6, -11.4, z], [0, 0, -Math.PI / 2], 4))),
  );
  return {
    body: 'upright',
    tall: 66,
    fighting: 'claws',
    scale,
    stoop,
    pieces: {
      torso: join(
        ball(11.5, skin, [0, 13, 0], [0.9, 0.95, 1.08]),
        ball(8, skin, [0, 3, 0], [0.95, 0.9, 1]),
        ball(7, BONE, [4.2, 8.5, 0], [0.7, 1, 0.8]),
        tube(8.8, 10, 6, '#5a3d28', [0, -1.5, 0]),
        ...[4, 11, 18].map((y) => cone(2.6, 7, dark, [-9.4 + y * 0.12, y + 2, 0], [0, 0, 1.1], 5)),
      ),
      head: join(
        ball(8, skin, [4, 4, 0], [1, 0.95, 1]),
        box([8, 4, 9], dark, [9, 0.4, 0]),
        ...[-3, 3].map((z) => cone(1.2, 4.4, BONE, [12, 3.6, z], [0, 0, 0], 4)),
        ...[-1, 1].map((side) => cone(2.6, 12, BONE, [2.6, 12, side * 6.6], [side * 0.55, 0, -0.25], 6)),
        ...[-1, 1].map((side) => ball(1.7, EYE, [10.8, 6.4, side * 3.3])),
      ),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
    },
  };
}

/** Bare arms, a fur mantle, a braided beard and a great two-headed axe. */
function warbrand(): Upright {
  const HIDE = '#8a3b26';
  const FUR = '#5a4634';
  const BEARD = '#c8602a';
  const [armL, armR] = pairOf((side) => join(tube(4.4, 3.8, 11, SKIN, [0, -5, 0]), ball(6.4, FUR, [0, 1.5, side], [1, 0.8, 1])));
  const [foreL, foreR] = pairOf(() =>
    join(tube(3.9, 3.4, 9, SKIN, [0, -4.5, 0]), tube(4.3, 4, 5, LEATHER, [0, -5.5, 0]), ball(3.3, SKIN, [0, -10, 0])),
  );
  const [legL, legR] = pairOf(() => tube(5, 4.2, 13, '#54463a', [0, -6.5, 0]));
  const [shinL, shinR] = pairOf(() =>
    join(tube(4.8, 4.2, 9, FUR, [0, -4.5, 0]), box([10, 4, 6.4], DARK_LEATHER, [1.8, -11, 0])),
  );
  return {
    body: 'upright',
    tall: 66,
    fighting: 'axe',
    scale: 1.14,
    stoop: 0.1,
    pieces: {
      torso: join(
        tube(9.8, 7.4, 17, SKIN, [0, 12, 0]),
        ball(8.4, SKIN, [2, 14, 0], [0.8, 0.7, 1.12]),
        box([1.5, 21, 3.4], LEATHER, [8, 11.5, 0], [0.75, 0, 0.1]),
        box([2, 5, 5], GOLD, [9, 11.5, 0], [0.785, 0, 0.1]),
        tube(8, 10.6, 9, HIDE, [0, -1.6, 0]),
        tube(8.3, 8.3, 3, DARK_LEATHER, [0, 4, 0]),
        ball(3, STEEL, [7.4, 4, 0], [0.7, 1, 1]),
        tube(6, 11, 6, FUR, [-0.6, 20, 0]),
      ),
      cape: join(box([1.8, 22, 17], FUR, [-1.4, -10, 0]), box([1.6, 6, 12], '#48382a', [-1.5, -23, 0])),
      head: join(
        ball(6, SKIN, [0.6, 7, 0], [0.95, 1.1, 0.95]),
        ball(6.9, STEEL, [-0.4, 9.8, 0], [1, 0.82, 1]),
        tube(7, 7, 2, GOLD, [-0.4, 9, 0]),
        ...[-1, 1].map((side) => cone(2.3, 11, '#efe3c2', [0, 14.4, side * 9], [side * 0.75, 0, 0], 6)),
        cone(4.6, 13, BEARD, [4.6, -1.6, 0], [Math.PI, 0, 0.12]),
        box([3, 2, 8], BEARD, [5.4, 4.6, 0]),
        box([1, 1.4, 1.4], '#2b1c12', [6.2, 7.2, -2]),
        box([1, 1.4, 1.4], '#2b1c12', [6.2, 7.2, 2]),
      ),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
      toolR: join(
        tube(1.4, 1.4, 46, '#6d4526', [13, 0, 0], [0, 0, Math.PI / 2]),
        ball(2.2, GOLD, [-10.5, 0, 0]),
        tube(2.4, 2.4, 9, DARK_STEEL, [31, 0, 0], [0, 0, Math.PI / 2]),
        // Blades flare out from the haft to a wide, bright edge.
        ...[-1, 1].flatMap((side) => [
          tube(3, 8.5, 9, STEEL, [31, side * 5.5, 0], [side > 0 ? Math.PI : 0, Math.PI / 4, 0], 4).scale(1, 1, 0.3),
          tube(8.5, 7.4, 2, METALS.brightSteel, [31, side * 11, 0], [side > 0 ? 0 : Math.PI, Math.PI / 4, 0], 4).scale(1, 1, 0.3),
        ]),
        cone(2, 7, STEEL, [39, 0, 0], [0, 0, -Math.PI / 2], 5),
      ),
    },
  };
}

/** Close dark leather, a hood and mask, a long torn scarf and two curved daggers. */
function nightblade(): Upright {
  const DUSK = '#3c3357';
  const NIGHT = '#241f36';
  const RED = '#c23b5a';
  const [armL, armR] = pairOf((side) => join(tube(3, 2.6, 11, NIGHT, [0, -5, 0]), ball(4, DUSK, [0, 0.4, side], [1.1, 0.8, 1])));
  const [foreL, foreR] = pairOf(() =>
    join(tube(3, 2.4, 9, DUSK, [0, -4.5, 0]), tube(3.2, 3, 3, RED, [0, -7, 0]), ball(2.6, NIGHT, [0, -10, 0])),
  );
  const [legL, legR] = pairOf(() => join(tube(4, 3.2, 13, NIGHT, [0, -6.5, 0]), box([1.4, 5, 7.6], LEATHER, [0, -5, 0])));
  const [shinL, shinR] = pairOf(() =>
    join(tube(3.5, 2.8, 11, DUSK, [0, -5.5, 0]), box([9, 3.4, 4.6], NIGHT, [1.6, -11.2, 0])),
  );
  const dagger = () =>
    join(
      tube(1, 1, 6, LEATHER, [0, 0, 0], [0, 0, Math.PI / 2]),
      box([1.6, 2, 6], GOLD, [3.4, 0, 0]),
      box([9, 1, 3.4], METALS.brightSteel, [8.4, 0, 0]),
      cone(1.9, 8, METALS.brightSteel, [16.4, 0.7, 0], [0, 0, -Math.PI / 2 + 0.16], 4),
    );
  return {
    body: 'upright',
    tall: 66,
    fighting: 'daggers',
    scale: 0.98,
    stoop: 0.2,
    pieces: {
      torso: join(
        tube(7.4, 5.8, 17, DUSK, [0, 12, 0]),
        box([1.4, 18, 2.4], NIGHT, [6.4, 12, 0], [0.7, 0, 0.06]),
        box([1.4, 18, 2.4], NIGHT, [6.4, 12, 0], [-0.7, 0, 0.06]),
        tube(6.2, 8.4, 7, NIGHT, [0, 0, 0]),
        tube(6.5, 6.5, 2.4, RED, [0, 4.2, 0]),
        tube(5, 8, 4.6, RED, [0, 20.6, 0]),
      ),
      cape: join(
        box([1.2, 24, 4.4], RED, [-1.6, -12, -3.4], [0.08, 0, 0]),
        box([1.2, 31, 4.4], '#9c2c47', [-2.2, -15, 2.6], [-0.06, 0, 0]),
      ),
      head: join(
        ball(5.6, SKIN, [0.8, 7, 0], [0.95, 1.08, 0.9]),
        ball(6.8, NIGHT, [-1.4, 8.4, 0], [1, 1.1, 1.02]),
        cone(5, 8, NIGHT, [-5.4, 12.4, 0], [0, 0, 0.9]),
        box([5, 5.4, 9], DUSK, [3.6, 3.8, 0]),
        box([1, 1.2, 2], '#ffe08a', [6.3, 7.9, -2.1]),
        box([1, 1.2, 2], '#ffe08a', [6.3, 7.9, 2.1]),
      ),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
      toolL: dagger(),
      toolR: dagger(),
    },
  };
}

/** A long split coat, wild white hair, and lightning held in one hand. */
function stormcaller(): Upright {
  const COAT = '#28478f';
  const DEEP = '#1b2f63';
  const SPARK = '#8fe6ff';
  const HAIR = '#eef4fb';
  const [armL, armR] = pairOf((side) => join(tube(3.2, 3, 11, COAT, [0, -5, 0]), cone(5, 7, GOLD, [0, 3, side * 1.6], [side * 0.6, 0, 0], 6)));
  const [foreL, foreR] = pairOf(() =>
    join(tube(3, 4.6, 9, COAT, [0, -4, 0]), tube(4.7, 4.8, 1.4, GOLD, [0, -8.4, 0]), ball(2.6, SKIN, [0, -10, 0])),
  );
  const [legL, legR] = pairOf(() => join(tube(4, 3.3, 13, '#34394b', [0, -6.5, 0]), box([2, 17, 8.6], COAT, [-3.6, -8, 0], [0, 0, -0.1])));
  const [shinL, shinR] = pairOf(() =>
    join(tube(3.6, 3, 11, DEEP, [0, -5.5, 0]), box([9, 3.6, 5], DEEP, [1.6, -11.2, 0])),
  );
  return {
    body: 'upright',
    tall: 66,
    fighting: 'orb',
    scale: 1,
    stoop: 0.02,
    pieces: {
      torso: join(
        tube(7.4, 6.2, 18, COAT, [0, 12, 0]),
        box([1.4, 18, 4], '#e8edf6', [6.6, 12, 0]),
        box([1.8, 5, 5], SPARK, [7.4, 15, 0], [0.785, 0, 0]),
        tube(6.4, 10, 11, COAT, [0, -1.4, 0]),
        tube(6.8, 6.8, 2.4, GOLD, [0, 4.4, 0]),
        tube(8.4, 5.6, 6, DEEP, [-0.8, 22, 0]),
      ),
      cape: join(box([1.3, 33, 14], DEEP, [-1.4, -17, 0]), box([1.5, 2, 14.6], GOLD, [-1.5, -33, 0])),
      head: join(
        ball(5.7, SKIN, [0.6, 7, 0], [0.95, 1.1, 0.92]),
        ball(6, HAIR, [-1.6, 9.6, 0], [1, 0.9, 1.04]),
        ...[[-3, 17, 0, 0.35], [1.6, 17, 3, -0.2], [1.4, 16.4, -3, -0.15], [-7, 14, 3, 0.95], [-7, 13.4, -3, 1], [-7.6, 9.6, 0, 1.4]].map(
          ([x, y, z, turn]) => cone(2.7, 10, HAIR, [x!, y!, z!], [0, 0, turn!], 5),
        ),
        box([1, 1.5, 1.6], SPARK, [6.1, 7.6, -2]),
        box([1, 1.5, 1.6], SPARK, [6.1, 7.6, 2]),
      ),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
      toolR: join(
        ball(4.4, '#e6fbff', [7, 0, 0]),
        hoop(6.6, 0.6, SPARK, [7, 0, 0], [0.5, 0.3, 0]),
        hoop(6.6, 0.6, SPARK, [7, 0, 0], [-0.8, 1.2, 0]),
      ),
    },
  };
}

/** Moss and bark robes, a leaf mantle, antlers and a crook with a living tip. */
function wildkeeper(): Upright {
  const MOSS = '#5f7d3a';
  const BARK = '#6b4c31';
  const LEAF = '#8cc152';
  const BONE = '#e6d6b2';
  const [armL, armR] = pairOf((side) =>
    join(tube(3, 3.2, 11, BARK, [0, -5, 0]), cone(5.4, 8, LEAF, [0, 0, side * 2], [Math.PI + side * 0.5, 0, 0], 5)),
  );
  const [foreL, foreR] = pairOf(() => join(tube(3.1, 4.4, 9, MOSS, [0, -4, 0]), ball(2.7, SKIN, [0, -10, 0])));
  return {
    body: 'upright',
    tall: 70,
    fighting: 'staff',
    scale: 1,
    stoop: 0.06,
    pieces: {
      body: join(
        tube(6.6, 11.4, 25, BARK, [0, -12.6, 0], [0, 0, 0], 9),
        ...Array.from({ length: 7 }, (_, i) => {
          const angle = (i * Math.PI * 2) / 7;
          return cone(4.6, 17, MOSS, [Math.cos(angle) * 8, -9, Math.sin(angle) * 8], [Math.PI + Math.sin(angle) * 0.24, 0, -Math.cos(angle) * 0.24], 4);
        }),
      ),
      torso: join(
        tube(7.2, 6.4, 19, MOSS, [0, 10.5, 0]),
        tube(7, 7, 2.6, BARK, [0, 2.4, 0]),
        box([1.4, 16, 3.6], BONE, [6.8, 11, 0]),
        ...Array.from({ length: 8 }, (_, i) => {
          const angle = (i * Math.PI * 2) / 8;
          return cone(3.4, 9, LEAF, [Math.cos(angle) * 7, 17, Math.sin(angle) * 8.4], [Math.PI + Math.sin(angle) * 0.7, 0, -Math.cos(angle) * 0.7], 4);
        }),
      ),
      cape: join(box([1.4, 32, 14], '#4a6230', [-1.4, -16, 0]), box([1.4, 7, 7], '#4a6230', [-1.4, -32, 0], [0.785, 0, 0])),
      head: join(
        ball(5.7, SKIN, [0.6, 7, 0], [0.95, 1.1, 0.92]),
        ball(6.6, '#7a4a2a', [-1.8, 8.4, 0], [1, 1.06, 1.04]),
        box([4, 13, 9.6], '#7a4a2a', [-5.4, 1.4, 0], [0, 0, -0.1]),
        tube(6.6, 6.6, 2, LEAF, [-0.4, 11, 0], [0, 0, 0.1]),
        ...[-1, 1].flatMap((side) => [
          tube(0.8, 1.4, 13, BONE, [-0.6, 17, side * 6], [side * 0.55, 0, 0.1], 5),
          tube(0.6, 0.9, 8, BONE, [2.4, 20, side * 7.4], [side * 0.3, 0, -0.75], 5),
          tube(0.4, 0.8, 8, BONE, [-2.4, 25, side * 8.6], [side * -0.1, 0, 0.35], 5),
        ]),
        box([1, 1.4, 1.4], '#2c3d1c', [6.1, 7.6, -2]),
        box([1, 1.4, 1.4], '#2c3d1c', [6.1, 7.6, 2]),
      ),
      armL, armR, foreL, foreR,
      toolR: join(
        tube(1.3, 1.7, 54, BARK, [4, 0, 0], [0, 0, -Math.PI / 2], 6),
        hoop(5.4, 1.2, BARK, [35, 3, 0], [0, 0, -1.9], 4.4),
        ball(3.2, '#d6ff9c', [35, 3, 0]),
        ...[-1, 1].map((side) => cone(2.4, 8, LEAF, [27, 0, side * 3.4], [side * 1.1, 0, 0], 4)),
      ),
    },
  };
}

/** A walking tree with a leafy crown. */
function treant(): Upright {
  const BARK = '#735033';
  const DARK = '#4b3320';
  const LEAF = '#5f9a3c';
  const [armL, armR] = pairOf((side) => join(tube(3.6, 3, 12, BARK, [0, -5, 0]), ball(5.6, LEAF, [0, 2, side * 2])));
  const [foreL, foreR] = pairOf(() =>
    join(tube(3, 3.6, 12, BARK, [0, -6, 0]), ...[-3, 0, 3].map((z) => cone(1.3, 8, DARK, [1.4, -15, z], [0, 0, Math.PI - 0.25], 4))),
  );
  const [legL, legR] = pairOf(() => tube(4.4, 3.8, 13, BARK, [0, -6.5, 0], [0, 0, 0], 6));
  const [shinL, shinR] = pairOf(() =>
    join(
      tube(3.8, 5, 12, DARK, [0, -6, 0], [0, 0, 0], 6),
      ...[-0.9, 0, 0.9].map((turn) => cone(1.8, 8, DARK, [Math.cos(turn) * 5, -11.6, -Math.sin(turn) * 5], [0, turn, -Math.PI / 2], 4)),
    ),
  );
  return {
    body: 'upright',
    tall: 70,
    fighting: 'claws',
    scale: 0.95,
    stoop: 0.12,
    pieces: {
      torso: join(tube(7.4, 8.4, 25, BARK, [0, 9, 0], [0, 0, 0], 7), box([2, 13, 3], DARK, [7, 8, 3]), box([2, 9, 2.4], DARK, [7, 13, -3.4])),
      head: join(
        tube(6.6, 7.4, 11, BARK, [0, 4, 0], [0, 0, 0], 7),
        box([1.6, 3, 2.4], '#ffe37a', [6.6, 5.6, -2.8]),
        box([1.6, 3, 2.4], '#ffe37a', [6.6, 5.6, 2.8]),
        box([1.6, 1.8, 6], DARK, [6.9, 1.4, 0]),
        ball(10.5, LEAF, [-1, 15, 0], [1, 0.75, 1]),
        ball(7, '#79b84c', [3, 17, 6]),
        ball(7, '#4d8232', [-4, 17, -6]),
        ball(6, '#79b84c', [-3, 21, 2]),
      ),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
    },
  };
}

/** Slabs of rock held together by something burning inside. */
function golem(): Upright {
  const ROCK = '#6f6a66';
  const DARK = '#4a4542';
  const MOSS = '#47532f';
  const FIRE = '#ff8a2e';
  const [armL, armR] = pairOf((side) =>
    join(box([13, 11, 12], ROCK, [0, 1, side * 3], [0, 0.2, side * 0.12]), box([8, 11, 8], DARK, [0, -7, side * 2]), box([11, 2, 9], MOSS, [0, 7, side * 3], [0, 0.2, side * 0.12])),
  );
  const [foreL, foreR] = pairOf((side) =>
    join(box([11, 13, 11], ROCK, [0, -6.5, side * 2], [0, 0.1, 0]), box([13, 9, 13], DARK, [0.6, -15, side * 2], [0, -0.1, 0]), box([12, 1.6, 11.6], FIRE, [0, -11.6, side * 2])),
  );
  const [legL, legR] = pairOf((side) => box([10, 13, 9], DARK, [0, -6.5, side]));
  const [shinL, shinR] = pairOf((side) => join(box([11, 11, 10], ROCK, [0, -5, side], [0, 0.15, 0]), box([15, 4, 12], DARK, [1.6, -11, side])));
  return {
    body: 'upright',
    tall: 58,
    fighting: 'claws',
    scale: 1.75,
    stoop: 0.16,
    pieces: {
      torso: join(
        box([17, 16, 23], ROCK, [0, 15, 0], [0, 0.06, 0.05]),
        box([14, 9, 17], DARK, [0, 3, 0], [0, -0.08, 0]),
        box([2, 8, 8], FIRE, [8.4, 15, 0], [0.785, 0, 0.05]),
        box([12, 2.6, 15], MOSS, [-2, 23.6, 0], [0, 0.1, 0.05]),
        box([9, 9, 8], ROCK, [-8, 19, -5], [0.3, 0.4, 0.5]),
        box([8, 8, 7], DARK, [-8, 16, 6], [0.2, 0.7, 0.3]),
      ),
      head: join(
        box([10, 8, 10], ROCK, [6, 1, 0], [0, 0.1, 0]),
        box([8, 3, 11], DARK, [7, 5, 0]),
        box([1.6, 1.8, 2.8], FIRE, [11.2, 1.6, -2.6]),
        box([1.6, 1.8, 2.8], FIRE, [11.2, 1.6, 2.6]),
      ),
      armL, armR, foreL, foreR, legL, legR, shinL, shinR,
    },
  };
}

/** A lean hunting dog with a spined back and long jaws. */
function hound(): Beast {
  const COAT = '#4d5566';
  const DARK = '#2e3340';
  const BONE = '#efe3c2';
  const EYE = '#7dff9a';
  const [foreL, foreR] = pairOf((side) => join(tube(4, 2.8, 13, COAT, [0, -5.5, side * 0.5]), ball(5, COAT, [0, 0, 0], [0.9, 1.1, 0.7])));
  const [hindL, hindR] = pairOf(() => join(tube(4.8, 2.8, 13, COAT, [0, -5.5, 0]), ball(6.2, COAT, [-0.6, 0, 0], [1, 1.15, 0.7])));
  const paw = () => join(tube(2.4, 2, 11, DARK, [0, -5.5, 0]), box([7, 3, 4.6], DARK, [1.6, -11.4, 0]));
  return {
    body: 'beast',
    gait: 'bound',
    scale: 0.78,
    tall: 46,
    pieces: {
      body: join(
        ball(10, COAT, [9, 1.6, 0], [1.25, 1, 0.82]),
        ball(8, COAT, [-9, 1.6, 0], [1.5, 0.85, 0.8]),
        tube(5.4, 6.4, 14, COAT, [17, 6.4, 0], [0, 0, -1.05]),
        ...[14, 7, 0, -7, -14].map((x, i) => cone(1.8, 9 - i, BONE, [x, 11.4 - i * 0.7, 0], [0, 0, 0.5], 4)),
      ),
      head: join(
        ball(6.4, COAT, [4, 4, 0], [1.1, 0.95, 0.95]),
        box([12, 4, 5.4], COAT, [12, 3.4, 0], [0, 0, -0.08]),
        box([11, 2, 4.6], DARK, [11, -0.4, 0], [0, 0, -0.28]),
        ball(1.7, '#14161c', [18, 4.4, 0]),
        ...[-1, 1].flatMap((side) => [
          cone(2.4, 9, DARK, [1, 11, side * 3.8], [side * 0.25, 0, 0.35], 4),
          ball(1.3, EYE, [8.6, 6.2, side * 3]),
          cone(0.8, 3.4, BONE, [16, 0.8, side * 1.9], [Math.PI, 0, 0], 4),
        ]),
      ),
      tail: join(tube(2, 1, 17, COAT, [-7, 2.6, 0], [0, 0, 1.15]), ball(2.2, DARK, [-14.6, 6, 0], [1.6, 1, 1])),
      foreL, foreR, hindL, hindR,
      pawL: paw(), pawR: paw(), hockL: paw(), hockR: paw(),
    },
  };
}

/** A barrel of a boar with a bristling mane and great tusks. */
function tusker(): Beast {
  const HIDE = '#7b4a35';
  const DARK = '#43281e';
  const BONE = '#f2e6c4';
  const [foreL, foreR] = pairOf((side) => join(tube(6, 4.4, 13, HIDE, [0, -5.5, side]), ball(7.4, HIDE, [0, 0, side], [0.95, 1.1, 0.7])));
  const [hindL, hindR] = pairOf((side) => join(tube(6, 4.2, 13, HIDE, [0, -5.5, side]), ball(7.4, HIDE, [0, 0, side], [1, 1.1, 0.7])));
  const hoof = (side: number) => join(tube(3.7, 3.4, 9, DARK, [0, -4.5, side]), box([8, 4, 7], '#1f1613', [0.8, -11, side]));
  return {
    body: 'beast',
    gait: 'trot',
    scale: 1.02,
    tall: 50,
    pieces: {
      body: join(
        ball(15, HIDE, [6, 4, 0], [1.2, 1, 0.95]),
        ball(12.6, HIDE, [-10, 2.6, 0], [1.2, 0.95, 0.95]),
        ...[20, 13, 6, -1, -8, -15].map((x, i) => box([7, 9 - i * 0.7, 2.6], DARK, [x, 19 - Math.abs(i - 1) * 1.5, 0], [0, 0, 0.45])),
      ),
      head: join(
        ball(10.5, HIDE, [5, 1, 0], [1.05, 0.95, 0.9]),
        tube(4.6, 7, 12, HIDE, [15, -2, 0], [0, 0, -Math.PI / 2 - 0.15]),
        tube(5, 5, 2.4, '#c98a78', [21.4, -2.8, 0], [0, 0, -Math.PI / 2 - 0.15]),
        ...[-1, 1].flatMap((side) => [
          cone(2.2, 10, BONE, [17, 1.4, side * 7.4], [side * 0.35, 0, -0.5], 6),
          cone(1.6, 7, BONE, [13, 2.4, side * 7.6], [side * 0.4, 0, -0.1], 6),
          cone(3.2, 8, DARK, [0, 11, side * 6.6], [side * 0.6, 0, 0.35], 4),
          ball(1.5, '#ff5a3a', [12, 4.4, side * 5]),
        ]),
      ),
      tail: join(tube(1.3, 0.8, 11, HIDE, [-3, -3, 0], [0, 0, -0.6]), ball(2.4, DARK, [-6.4, -8.4, 0])),
      foreL, foreR, hindL, hindR,
      pawL: hoof(-1), pawR: hoof(1), hockL: hoof(-1), hockR: hoof(1),
    },
  };
}

/** A fat spider whose belly glows with venom. */
function spitter(): Spider {
  const SHELL = '#3f5a3a';
  const DARK = '#22321f';
  const VENOM = '#b8f04a';
  const leg = (side: number) =>
    join(
      tube(1.6, 2.2, 15, SHELL, [0, 4.4, side * 6], [side * 0.95, 0, 0], 6),
      ball(2.3, DARK, [0, 8.8, side * 12]),
      tube(1.7, 0.6, 27, DARK, [0, -4.4, side * 15.6], [side * -0.28, 0, 0], 6),
    );
  const legs = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`leg${i}`, leg(i < 4 ? -1 : 1)]));
  return {
    body: 'spider',
    scale: 0.95,
    tall: 38,
    pieces: {
      body: ball(8.4, SHELL, [0, 1, 0], [1.15, 0.8, 1]),
      belly: join(
        ball(12.5, SHELL, [-11, 4, 0], [1.15, 0.95, 1]),
        ...[[-6, 14, 0], [-13, 15.4, 0], [-19, 12.6, 0], [-9, 11.6, 7], [-9, 11.6, -7], [-16, 11, 7.4], [-16, 11, -7.4]].map(([x, y, z]) => ball(2.6, VENOM, [x!, y!, z!])),
        cone(2.4, 6, DARK, [-26, 4, 0], [0, 0, 1.4], 5),
      ),
      head: join(
        ball(6, DARK, [2.4, 1, 0], [1, 0.85, 1]),
        ...[-1, 1].flatMap((side) => [
          cone(1.6, 8, '#e8dcb8', [7, -4.4, side * 2.6], [Math.PI, 0, 0.3], 5),
          ball(1.7, VENOM, [7.4, 2.6, side * 1.9]),
          ball(1.2, VENOM, [6, 4.6, side * 3.6]),
        ]),
      ),
      ...legs,
    },
  };
}

const MAKERS = {
  bulwark,
  longshot,
  helper,
  guard,
  standard: () => brute('#93342e', '#4d1a1a', 0.72, 0.38),
  fast: () => brute('#b5702c', '#5e3a18', 0.58, 0.6),
  warbrand,
  nightblade,
  stormcaller,
  wildkeeper,
  treant,
  golem,
  hound,
  tusker,
  spitter,
  tough: () => brute('#6f6488', '#3d3550', 1.08, 0.3),
};
export type ModelId = keyof typeof MAKERS;

const made = new Map<ModelId, Model>();

function modelOf(id: ModelId): Model {
  let model = made.get(id);
  if (!model) {
    model = MAKERS[id]();
    made.set(id, model);
  }
  return model;
}

interface Hung<M, J extends string> {
  model: M;
  joints: Record<J, Object3D>;
}

/** One figure in the scene: a model hung on its own set of joints. */
export type Puppet = {
  root: Group;
  /** Shared by all its pieces, so the whole figure can flash or be tinted. */
  material: MeshStandardMaterial;
  height: number;
} & (Hung<Upright, UprightJoint> | Hung<Beast, BeastJoint> | Hung<Spider, SpiderJoint>);

export function makePuppet(id: ModelId): Puppet {
  const model = modelOf(id);
  const material = figureMaterial();
  const root = new Group();
  const joints: Record<string, Object3D> = {};
  const pieces: Partial<Record<string, BufferGeometry>> = model.pieces;
  for (const [name, [parent, at]] of Object.entries<[string | null, Triple]>(SKELETONS[model.body])) {
    const joint = new Group();
    joint.position.set(...at);
    (parent ? joints[parent]! : root).add(joint);
    joints[name] = joint;
    const piece = pieces[name];
    if (!piece) continue;
    const mesh = new Mesh(piece, material);
    mesh.castShadow = mesh.receiveShadow = true;
    joint.add(mesh);
  }
  root.scale.setScalar(model.scale);
  return { root, joints, material, model, height: model.tall * model.scale } as Puppet;
}
