import { Group, Mesh, MeshLambertMaterial, type BufferGeometry, type Object3D } from 'three';
import { ball, box, cone, hoop, join, tube, type Triple } from './shapes';

// Every figure hangs on the same skeleton, so one set of movements suits them all.
// Pieces are placed relative to their own joint, with limbs hanging straight down.

export type Joint =
  | 'body' | 'torso' | 'head' | 'cape'
  | 'armL' | 'armR' | 'foreL' | 'foreR' | 'toolL' | 'toolR'
  | 'legL' | 'legR' | 'shinL' | 'shinR';

export const HIP = 26;

const SKELETON: Record<Joint, [parent: Joint | null, at: Triple]> = {
  body: [null, [0, HIP, 0]],
  torso: ['body', [0, 0, 0]],
  head: ['torso', [0, 22, 0]],
  cape: ['torso', [-6.5, 19, 0]],
  armL: ['torso', [0, 18, -11]],
  armR: ['torso', [0, 18, 11]],
  foreL: ['armL', [0, -10, 0]],
  foreR: ['armR', [0, -10, 0]],
  toolL: ['foreL', [0, -10, 0]],
  toolR: ['foreR', [0, -10, 0]],
  legL: ['body', [0, 0, -5]],
  legR: ['body', [0, 0, 5]],
  shinL: ['legL', [0, -13, 0]],
  shinR: ['legR', [0, -13, 0]],
};

/** How a figure fights, which decides how it moves its arms. */
export type Fighting = 'sword' | 'bow' | 'claws' | 'staff';

export interface Model {
  fighting: Fighting;
  /** Size of the whole figure. 1 is about 66 tall. */
  scale: number;
  /** How far it bends forward. */
  stoop: number;
  pieces: Partial<Record<Joint, BufferGeometry>>;
}

const SKIN = '#e2b48c';
const STEEL = '#b9c4cf';
const DARK_STEEL = '#76828f';
const LEATHER = '#7a4e2c';
const DARK_LEATHER = '#4d321f';
const GOLD = '#dcae45';

/** An arm or leg: upper part, then lower part with a hand or foot. */
const pairOf = <T>(make: (side: -1 | 1) => T): [T, T] => [make(-1), make(1)];

/** Plate armour, a crested helmet, a long sword and a shield. */
function bulwark(): Model {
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
        box([27, 1.2, 4.6], '#e9eff4', [17.5, 0, 0]),
        cone(2.3, 6, '#e9eff4', [33.8, 0, 0], [0, 0, -Math.PI / 2], 4),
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
function longshot(): Model {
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
function helper(): Model {
  const PURPLE = '#6d4bb0';
  const DEEP = '#4a3180';
  const [armL, armR] = pairOf(() => tube(3, 3.4, 11, PURPLE, [0, -5, 0]));
  const [foreL, foreR] = pairOf(() =>
    join(tube(3.3, 5, 9, PURPLE, [0, -4, 0]), ball(2.7, SKIN, [0, -10, 0])),
  );
  return {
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
function guard(): Model {
  const STONE = '#a3adba';
  const DARK = '#6f7988';
  const [armL, armR] = pairOf((side) => join(tube(3.8, 3.4, 11, STONE, [0, -5, 0]), box([10, 7, 8], DARK, [0, 1.5, side])));
  const [foreL, foreR] = pairOf(() => box([7, 11, 7], STONE, [0, -5.5, 0]));
  const [legL, legR] = pairOf(() => box([8, 13, 8], DARK, [0, -6.5, 0]));
  const [shinL, shinR] = pairOf(() => join(box([7.4, 12, 7.4], STONE, [0, -6, 0]), box([11, 4, 8], DARK, [1.6, -11, 0])));
  return {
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
function brute(skin: string, dark: string, scale: number, stoop: number): Model {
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

const MAKERS = {
  bulwark,
  longshot,
  helper,
  guard,
  standard: () => brute('#9a4a56', '#5e2733', 0.72, 0.38),
  fast: () => brute('#d08a2c', '#7c4a14', 0.58, 0.6),
  tough: () => brute('#64509a', '#382a62', 1.08, 0.3),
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

/** One figure in the scene: a model hung on its own set of joints. */
export interface Puppet {
  root: Group;
  joints: Record<Joint, Object3D>;
  /** Shared by all its pieces, so the whole figure can flash or be tinted. */
  material: MeshLambertMaterial;
  model: Model;
  height: number;
}

export function makePuppet(id: ModelId): Puppet {
  const model = modelOf(id);
  const material = new MeshLambertMaterial({ vertexColors: true });
  const root = new Group();
  const joints = {} as Record<Joint, Object3D>;
  // Parents are listed before their children.
  for (const name of Object.keys(SKELETON) as Joint[]) {
    const [parent, at] = SKELETON[name];
    const joint = new Group();
    joint.position.set(...at);
    (parent ? joints[parent] : root).add(joint);
    joints[name] = joint;
    const piece = model.pieces[name];
    if (!piece) continue;
    const mesh = new Mesh(piece, material);
    mesh.castShadow = mesh.receiveShadow = true;
    joint.add(mesh);
  }
  root.scale.setScalar(model.scale);
  return { root, joints, material, model, height: 66 * model.scale };
}
