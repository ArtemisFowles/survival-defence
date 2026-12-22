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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Every model is made of plain solids like these, coloured and joined into one piece.
// x is forward, y is up and z is to the right.

export type Triple = [x: number, y: number, z: number];

function finish(shape: BufferGeometry, colour: string, at: Triple, turn: Triple, stretch: Triple): BufferGeometry {
  const g = shape.index ? shape.toNonIndexed() : shape;
  g.deleteAttribute('uv');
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
  g.computeVertexNormals(); // Flat faces, as no corners are shared.
  return g;
}

const NONE: Triple = [0, 0, 0];
const SAME: Triple = [1, 1, 1];

export const box = (size: Triple, colour: string, at: Triple = NONE, turn: Triple = NONE) =>
  finish(new BoxGeometry(...size), colour, at, turn, SAME);

export const ball = (radius: number, colour: string, at: Triple = NONE, stretch: Triple = SAME) =>
  finish(new IcosahedronGeometry(radius, 1), colour, at, NONE, stretch);

/** An upright tube, which can narrow towards the top. */
export const tube = (top: number, bottom: number, height: number, colour: string, at: Triple = NONE, turn: Triple = NONE, sides = 8) =>
  finish(new CylinderGeometry(top, bottom, height, sides), colour, at, turn, SAME);

export const cone = (radius: number, height: number, colour: string, at: Triple = NONE, turn: Triple = NONE, sides = 7) =>
  finish(new ConeGeometry(radius, height, sides), colour, at, turn, SAME);

/** A ring, or part of one, standing in the x-y plane until turned. */
export const hoop = (radius: number, thickness: number, colour: string, at: Triple = NONE, turn: Triple = NONE, arc = Math.PI * 2) =>
  finish(new TorusGeometry(radius, thickness, 5, 18, arc), colour, at, turn, SAME);

export function join(...pieces: BufferGeometry[]): BufferGeometry {
  return mergeGeometries(pieces);
}
