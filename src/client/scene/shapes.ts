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
  BufferGeometry,
} from 'three';
import { DETAIL, fine, FINER } from './detail';
import { noise, scatter } from './scatter';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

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
const REPEAT = 56;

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

/** Gives any shape a colour and texture, and puts it in its place. */
export function finish(shape: BufferGeometry, colour: string, at: Triple, turn: Triple, stretch: Triple, flat = false): BufferGeometry {
  const g = shape.index ? shape.toNonIndexed() : shape;
  g.deleteAttribute('shade');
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
  finish(new IcosahedronGeometry(radius, fine(radius > 4.5 ? 3 : 2) - 1), colour, at, NONE, stretch);

/** An upright tube, which can narrow towards the top. */
export const tube = (top: number, bottom: number, height: number, colour: string, at: Triple = NONE, turn: Triple = NONE, sides = 12) =>
  finish(new CylinderGeometry(top, bottom, height, fine(sides), Math.round(FINER)), colour, at, turn, SAME, sides < 7);

export const cone = (radius: number, height: number, colour: string, at: Triple = NONE, turn: Triple = NONE, sides = 8) =>
  finish(new ConeGeometry(radius, height, fine(sides), Math.round(FINER)), colour, at, turn, SAME, sides < 7);

/** A ring, or part of one, standing in the x-y plane until turned. */
export const hoop = (radius: number, thickness: number, colour: string, at: Triple = NONE, turn: Triple = NONE, arc = Math.PI * 2) =>
  finish(new TorusGeometry(radius, thickness, fine(5), fine(18), arc), colour, at, turn, SAME);

/** Joins points that share a place, so that light runs smoothly over them. */
function smoothed(g: BufferGeometry): BufferGeometry {
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const merged = mergeVertices(g, 1e-3);
  merged.computeVertexNormals();
  return merged.toNonIndexed();
}

/** The high-detail kind of worn block: properly rounded, with a pitted face. */
function rounded(size: Triple, at: Triple, rough: number): BufferGeometry {
  const steps = Math.max(4, fine(3));
  const g = new BoxGeometry(2, 2, 2, steps, steps, steps);
  const p = g.getAttribute('position');
  const seed = at[0] * 1.9 + at[1] * 4.3 + at[2] * 2.3 + size[0];
  const round = Math.min(2.3, Math.min(...size) * 0.3);
  const spot = new Vector3();
  const inner = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const place = [p.getX(i), p.getY(i), p.getZ(i)].map((u, k) => {
      const half = size[k]! / 2;
      const fromEdge = Math.round(((1 - Math.abs(u)) * steps) / 2);
      // Two rows of points make the bend, and the rest share the flat part.
      const far = fromEdge === 0 ? half : fromEdge === 1 ? half - round * 0.45 : ((half - round) * Math.abs(u)) / (1 - 4 / steps);
      return Math.sign(u) * far;
    });
    spot.set(place[0]!, place[1]!, place[2]!);
    inner.set(...(place.map((v, k) => Math.min(size[k]! / 2 - round, Math.max(round - size[k]! / 2, v))) as Triple));
    spot.sub(inner);
    if (spot.lengthSq() > 0) spot.setLength(round);
    const out = spot.clone().normalize();
    spot.add(inner);
    const n = (scale: number) => noise(spot.x / scale + seed, spot.y / scale + seed * 0.7, spot.z / scale) - 0.5;
    spot.addScaledVector(out, (n(5) * 1.7 + n(1.7) * 0.8) * rough);
    p.setXYZ(i, spot.x, spot.y, spot.z);
  }
  return g;
}

let simple = false;
/** Makes something from as few faces as will do, for slower computers. */
export function simply<T>(make: () => T): T {
  simple = true;
  try {
    return make();
  } finally {
    simple = false;
  }
}

/** A block or plank with worn edges, and nothing quite true. */
export function hewn(size: Triple, colour: string, at: Triple = NONE, turn: Triple = NONE, rough = 1.2): BufferGeometry {
  if (simple) return finish(new BoxGeometry(size[0] - 0.4, size[1] - 0.2, size[2] - 0.4), colour, at, turn, SAME);
  if (DETAIL > 1) return finish(smoothed(rounded(size, at, rough)), colour, at, turn, SAME);
  const g = new BoxGeometry(2, 2, 2, 3, 3, 3);
  const p = g.getAttribute('position');
  const seed = at[0] * 1.9 + at[1] * 4.3 + at[2] * 2.3 + size[0];
  const worn = Math.min(1.5, Math.min(...size) * 0.24);
  for (let i = 0; i < p.count; i++) {
    const unit = [p.getX(i), p.getY(i), p.getZ(i)];
    const outer = unit.filter((u) => Math.abs(u) > 0.9).length;
    // Edges are drawn in and corners more so.
    const pull = worn * [0, 0, 0.42, 0.75][outer]!;
    const place = unit.map((u, k) => {
      const half = size[k]! / 2;
      return Math.abs(u) > 0.9 ? Math.sign(u) * (half - pull) : Math.sign(u) * (half - Math.min(worn * 1.5, half * 0.6));
    });
    const n = Math.round(place[0]! * 10) * 0.31 + Math.round(place[1]! * 10) * 0.77 + Math.round(place[2]! * 10) * 1.33 + seed;
    p.setXYZ(i, place[0]! + (scatter(n) - 0.5) * 1.5 * rough, place[1]! + (scatter(n + 1) - 0.5) * 1.5 * rough, place[2]! + (scatter(n + 2) - 0.5) * 1.5 * rough);
  }
  return finish(smoothed(g), colour, at, turn, SAME);
}

/** The seen side of a small stone set in a wall, facing z: a chipped face standing out from the joints round it. */
export function brick([wide, tall, deep]: Triple, colour: string, at: Triple, turn: Triple = NONE): BufferGeometry {
  const seed = at[0] * 1.9 + at[1] * 4.3 + at[2] * 2.3 + wide;
  const n = (i: number) => scatter(seed + i * 0.37);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  // Now and then a corner has broken off.
  const face = corners.map(([x, y], i) => {
    const cut = 0.5 + n(i) * 0.55 + (n(i + 20) > 0.86 ? 1.1 : 0);
    return [x * (wide / 2 - cut), y * (tall / 2 - cut * 0.8), deep + (n(i + 9) - 0.5) * 0.9];
  });
  const rim = corners.map(([x, y], i) => [x * (wide / 2 - n(i + 30) * 0.2), y * (tall / 2 - n(i + 40) * 0.2), deep - 1.1 - n(i + 50) * 0.5]);
  const root = corners.map(([x, y]) => [(x * wide) / 2, (y * tall) / 2, 0]);
  const points: number[] = [];
  const quad = (...q: number[][]) => [0, 1, 2, 0, 2, 3].forEach((k) => points.push(...q[k]!));
  quad(face[0]!, face[1]!, face[2]!, face[3]!);
  // From above, only the face and the top are ever seen.
  if (simple) quad(face[3]!, face[2]!, root[2]!, root[3]!);
  for (let i = 0; i < 4 && !simple; i++) {
    const j = (i + 1) % 4;
    quad(rim[i]!, rim[j]!, face[j]!, face[i]!);
    if (i > 0) quad(root[i]!, root[j]!, rim[j]!, rim[i]!);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  g.computeVertexNormals();
  return finish(g, colour, at, turn, SAME);
}

/** A boulder: a ball dented at random and flattened underneath. */
export function boulder(radius: number, colour: string, seed: number, detail = 6): BufferGeometry {
  const g = new IcosahedronGeometry(radius, fine(detail + 1) - 1);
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
    const dent = 1 + (noise(v.x / radius * 2 + seed, v.y / radius * 2, v.z / radius * 2) - 0.5) * 0.22 + (noise(v.x / radius * 6, v.y / radius * 6, v.z / radius * 6 + seed) - 0.5) * 0.08 + (DETAIL > 1 ? (noise(v.x / radius * 15, v.y / radius * 15 + seed, v.z / radius * 15) - 0.5) * 0.05 : 0);
    at.setXYZ(i, v.x * dent, v.y * 0.75 * dent, v.z * dent);
  }
  return finish(smoothed(g), colour, NONE, NONE, SAME);
}

export function join(...pieces: BufferGeometry[]): BufferGeometry {
  return mergeGeometries(pieces);
}
