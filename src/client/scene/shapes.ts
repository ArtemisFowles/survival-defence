import {
  BoxGeometry,
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Matrix4,
  Euler,
  Quaternion,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { scatter } from './scatter';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Every model is made of plain solids like these, coloured and joined into one piece.
// x is forward, y is up and z is to the right.

export type Triple = [x: number, y: number, z: number];

/** Colours that are polished metal. */
export const METALS = {
  steel: '#b9c4cf',
  darkSteel: '#76828f',
  brightSteel: '#e9eff4',
  gold: '#dcae45',
};
const METALLIC = new Set<string>(Object.values(METALS));

/** Texture repeats every this many units. */
const REPEAT = 80;

/** Lays a texture over every face from the side it faces most, before the piece is turned. */
function coverFaces(g: BufferGeometry, offset: number): void {
  const at = g.getAttribute('position');
  const uv = new Float32Array(at.count * 2);
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < at.count; i += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(at, i + k));
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    [a, b, c].forEach((v, k) => {
      const [u, w] = y > x && y > z ? [v.x, v.z] : x > z ? [v.z, v.y] : [v.x, v.y];
      uv.set([u / REPEAT + offset, w / REPEAT + offset * 3.7], (i + k) * 2);
    });
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
}

function finish(shape: BufferGeometry, colour: string, at: Triple, turn: Triple, stretch: Triple, flat = false): BufferGeometry {
  const g = shape.index ? shape.toNonIndexed() : shape;
  coverFaces(g, scatter(at[0] * 1.3 + at[1] * 2.7 + at[2] * 5.1));
  g.applyMatrix4(
    new Matrix4().compose(
      new Vector3(...at),
      new Quaternion().setFromEuler(new Euler(...turn)),
      new Vector3(...stretch),
    ),
  );
  const { r, g: green, b } = new Color(colour);
  const count = g.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colours.set([r, green, b], i * 3);
  g.setAttribute('color', new BufferAttribute(colours, 3));
  g.setAttribute('metal', new BufferAttribute(new Float32Array(count).fill(METALLIC.has(colour) ? 1 : 0), 1));
  if (flat) g.computeVertexNormals();
  return g;
}

const NONE: Triple = [0, 0, 0];
const SAME: Triple = [1, 1, 1];

export const box = (size: Triple, colour: string, at: Triple = NONE, turn: Triple = NONE) =>
  finish(new BoxGeometry(...size), colour, at, turn, SAME);

export const ball = (radius: number, colour: string, at: Triple = NONE, stretch: Triple = SAME) =>
  finish(new IcosahedronGeometry(radius, radius > 4.5 ? 2 : 1), colour, at, NONE, stretch);

/** An upright tube, which can narrow towards the top. */
export const tube = (top: number, bottom: number, height: number, colour: string, at: Triple = NONE, turn: Triple = NONE, sides = 12) =>
  finish(new CylinderGeometry(top, bottom, height, sides), colour, at, turn, SAME, sides < 7);

export const cone = (radius: number, height: number, colour: string, at: Triple = NONE, turn: Triple = NONE, sides = 8) =>
  finish(new ConeGeometry(radius, height, sides), colour, at, turn, SAME, sides < 7);

/** A ring, or part of one, standing in the x-y plane until turned. */
export const hoop = (radius: number, thickness: number, colour: string, at: Triple = NONE, turn: Triple = NONE, arc = Math.PI * 2) =>
  finish(new TorusGeometry(radius, thickness, 5, 18, arc), colour, at, turn, SAME);

/** A block or plank with every corner knocked a little out of true. */
export function hewn(size: Triple, colour: string, at: Triple = NONE, turn: Triple = NONE, rough = 1.2): BufferGeometry {
  const g = new BoxGeometry(...size).toNonIndexed();
  const corners = g.getAttribute('position');
  for (let i = 0; i < corners.count; i++) {
    const [x, y, z] = [corners.getX(i), corners.getY(i), corners.getZ(i)];
    const n = x * 3.1 + y * 7.7 + z * 13.3 + at[0] * 1.9 + at[1] * 4.3 + at[2] * 2.3;
    corners.setXYZ(i, x + (scatter(n) - 0.5) * 2 * rough, y + (scatter(n + 1) - 0.5) * 2 * rough, z + (scatter(n + 2) - 0.5) * 2 * rough);
  }
  return finish(g, colour, at, turn, SAME, true);
}

/** A boulder: a ball dented at random and flattened underneath. */
export function boulder(radius: number, colour: string, seed: number, detail = 2): BufferGeometry {
  const g = new IcosahedronGeometry(radius, detail);
  const at = g.getAttribute('position');
  const v = new Vector3();
  // A few flat cuts make it look broken off, not blown up.
  const cuts = Array.from({ length: 9 }, (_, i) => ({
    way: new Vector3(scatter(seed + i) - 0.5, scatter(seed + i + 20) - 0.35, scatter(seed + i + 40) - 0.5).normalize(),
    at: radius * (0.62 + scatter(seed + i + 60) * 0.25),
  }));
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    for (const cut of cuts) {
      const over = v.dot(cut.way) - cut.at;
      if (over > 0) v.addScaledVector(cut.way, -over);
    }
    at.setXYZ(i, v.x, v.y * 0.75, v.z);
  }
  return finish(g, colour, NONE, NONE, SAME, true);
}

export function join(...pieces: BufferGeometry[]): BufferGeometry {
  return mergeGeometries(pieces);
}
