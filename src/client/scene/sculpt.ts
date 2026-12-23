import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Shape,
  Vector3,
} from 'three';
import { DETAIL, fine, FINER } from './detail';
import { noise, scatter } from './scatter';
import type { Triple } from './shapes';
import type { Joints } from './skeletons';

// Figures are sculpted like clay: overlapping lumps are melted together into one
// skin, which is then covered with a fine net of triangles. Each point of the net
// follows the joints of the lumps nearest to it, so the skin bends without gaps.
// Thin things, like blades and cloth, are made directly and join the same net.

/** What a surface feels like, which decides how it is roughened and lit. */
export const GRAIN = { skin: 0, cloth: 1, leather: 2, metal: 3, stone: 4, fur: 5, bone: 6, bark: 7, mail: 8 };

export interface Look {
  colour: string;
  /** A second colour that comes through in patches. */
  deep?: string;
  grain: keyof typeof GRAIN;
  rough: number;
  metal?: number;
  /** Shines by itself, this much. */
  glow?: number;
  /** Height of the lumps in its surface, and their size. */
  bumps?: number;
  size?: number;
  /** Glowing cracks of this colour. */
  veins?: string;
}

interface Lump {
  kind: 'limb' | 'ball' | 'slab' | 'ring';
  cut: boolean;
  /** How softly it melts into what is already there. */
  melt: number;
  look: number;
  joint: number;
  /** From the figure's space to the lump's own: nine turns and three moves. */
  to: Float64Array;
  a: number;
  b: number;
  c: number;
  d: number;
  /** A sphere that holds it all. */
  x: number;
  y: number;
  z: number;
  reach: number;
}

// --- Noise ---

const rough2 = (x: number, y: number, z: number) => noise(x, y, z) * 0.67 + noise(x * 2.3 + 7, y * 2.3, z * 2.3) * 0.33;
/** Sharp-edged noise: 1 along winding lines, falling away to 0. */
const cracks = (x: number, y: number, z: number) => 1 - Math.min(1, Math.abs(rough2(x, y, z) - 0.5) * 9);

const clamp = (t: number) => Math.min(1, Math.max(0, t));

interface Part {
  geometry: BufferGeometry;
  joint: number;
  look: number;
  /** Which joints hold each point, for things that bend. */
  hold?: (p: Vector3, out: [joint: number, weight: number][]) => void;
}

export interface Lie {
  /** How softly it melts into what it touches. */
  melt?: number;
  turn?: Triple;
  /** Cuts into what is already there instead of adding to it. */
  cut?: boolean;
}

const UP = new Vector3(0, 1, 0);

export class Sculpture<J extends string> {
  private readonly names: J[];
  /** Where each joint is while the figure is being made. */
  private readonly rest: Matrix4[];
  private readonly lumps: Lump[] = [];
  private readonly looks: Look[] = [];
  private readonly parts: Part[] = [];
  private joint = 0;
  private look = 0;

  /** `spread` turns joints while the figure is made, to keep limbs clear of the body. */
  constructor(joints: Joints<J>, spread: Partial<Record<J, Triple>> = {}) {
    this.names = Object.keys(joints) as J[];
    this.rest = [];
    for (const name of this.names) {
      const [parent, at] = joints[name];
      const own = new Matrix4().compose(
        new Vector3(...at),
        new Quaternion().setFromEuler(new Euler(...(spread[name] ?? [0, 0, 0]), 'YXZ')),
        new Vector3(1, 1, 1),
      );
      this.rest.push(parent ? this.rest[this.names.indexOf(parent)]!.clone().multiply(own) : own);
    }
  }

  /** What follows belongs to this joint and is placed relative to it. */
  on(joint: J): this {
    this.joint = this.names.indexOf(joint);
    return this;
  }

  /** What follows is made of this. */
  of(look: Look): this {
    this.look = this.looks.indexOf(look);
    if (this.look < 0) this.look = this.looks.push(look) - 1;
    return this;
  }

  private add(kind: Lump['kind'], own: Matrix4, size: [number, number, number, number], middle: Vector3, reach: number, { melt = 0.6, cut = false }: Lie): this {
    const whole = this.rest[this.joint]!.clone().multiply(own);
    const centre = middle.applyMatrix4(whole);
    const e = whole.invert().elements;
    this.lumps.push({
      kind, cut, melt, look: this.look, joint: this.joint,
      to: Float64Array.of(e[0]!, e[4]!, e[8]!, e[12]!, e[1]!, e[5]!, e[9]!, e[13]!, e[2]!, e[6]!, e[10]!, e[14]!),
      a: size[0], b: size[1], c: size[2], d: size[3],
      x: centre.x, y: centre.y, z: centre.z, reach,
    });
    return this;
  }

  /** A rounded length from one place to another, `wide` times as thick along z as along x. */
  limb(from: Triple, to: Triple, r1: number, r2: number, lie: Lie & { wide?: number } = {}): this {
    const [a, b] = [new Vector3(...from), new Vector3(...to)];
    const long = a.distanceTo(b);
    const way = b.clone().sub(a).normalize();
    const own = new Matrix4().compose(a, new Quaternion().setFromUnitVectors(UP, way), new Vector3(1, 1, 1));
    const { wide = 1 } = lie;
    return this.add('limb', own, [long, r1, r2, wide], new Vector3(0, long / 2, 0), long / 2 + Math.max(r1, r2) * Math.max(1, wide), lie);
  }

  private at(place: Triple, turn: Triple = [0, 0, 0]): Matrix4 {
    return new Matrix4().compose(new Vector3(...place), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1));
  }

  ball(at: Triple, radii: Triple | number, lie: Lie = {}): this {
    const [x, y, z] = typeof radii === 'number' ? [radii, radii, radii] : radii;
    return this.add('ball', this.at(at, lie.turn), [x, y, z, 0], new Vector3(), Math.max(x, y, z), lie);
  }

  /** A block with rounded edges. */
  slab(at: Triple, size: Triple, round = 0.5, lie: Lie = {}): this {
    const [x, y, z] = size.map((s) => s / 2) as Triple;
    return this.add('slab', this.at(at, lie.turn), [x - round, y - round, z - round, round], new Vector3(), Math.hypot(x, y, z), lie);
  }

  /** A band round the upright, `flat` times as wide along z as along x. */
  ring(at: Triple, radius: number, thick: number, lie: Lie & { wide?: number } = {}): this {
    const { wide = 1 } = lie;
    return this.add('ring', this.at(at, lie.turn), [radius, thick, wide, 0], new Vector3(), radius * Math.max(1, wide) + thick, lie);
  }

  /** Something already made, fixed to the joint. */
  fix(geometry: BufferGeometry, at: Triple = [0, 0, 0], turn: Triple = [0, 0, 0]): this {
    this.parts.push({ geometry: geometry.applyMatrix4(this.at(at, turn)), joint: this.joint, look: this.look });
    return this;
  }

  /** A small, perfectly smooth ball, for eyes and gems. */
  bead(at: Triple, radii: Triple | number): this {
    const g = new IcosahedronGeometry(1, fine(4) - 1);
    g.deleteAttribute('uv');
    return this.fix(g.scale(...(typeof radii === 'number' ? ([radii, radii, radii] as const) : radii)), at);
  }

  /** Something that bends with several joints. `hold` says which, from places relative to this joint. */
  drape(geometry: BufferGeometry, hold: (p: Vector3) => Partial<Record<J, number>>): this {
    this.parts.push({
      geometry, joint: this.joint, look: this.look,
      hold: (p, out) => {
        for (const [name, weight] of Object.entries(hold(p)) as [J, number][]) out.push([this.names.indexOf(name), weight]);
      },
    });
    return this;
  }

  // --- From lumps to a skin ---

  private distanceTo(l: Lump, x: number, y: number, z: number): number {
    const t = l.to;
    let px = t[0]! * x + t[1]! * y + t[2]! * z + t[3]!;
    let py = t[4]! * x + t[5]! * y + t[6]! * z + t[7]!;
    let pz = t[8]! * x + t[9]! * y + t[10]! * z + t[11]!;
    let d: number;
    switch (l.kind) {
      case 'limb': {
        const along = py < 0 ? 0 : py > l.a ? l.a : py;
        py -= along;
        pz /= l.d;
        d = (Math.sqrt(px * px + py * py + pz * pz) - (l.b + ((l.c - l.b) * along) / l.a)) * Math.min(1, l.d);
        break;
      }
      case 'ball': {
        px /= l.a;
        py /= l.b;
        pz /= l.c;
        const k = Math.sqrt(px * px + py * py + pz * pz);
        px /= l.a;
        py /= l.b;
        pz /= l.c;
        const g = Math.sqrt(px * px + py * py + pz * pz);
        d = g < 1e-6 ? -Math.min(l.a, l.b, l.c) : (k * (k - 1)) / g;
        break;
      }
      case 'slab': {
        px = Math.abs(px) - l.a;
        py = Math.abs(py) - l.b;
        pz = Math.abs(pz) - l.c;
        const [ox, oy, oz] = [Math.max(px, 0), Math.max(py, 0), Math.max(pz, 0)];
        d = Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(px, py, pz), 0) - l.d;
        break;
      }
      default: {
        const out = Math.sqrt(px * px + (pz * pz) / (l.c * l.c)) - l.a;
        d = Math.sqrt(out * out + py * py) - l.b;
      }
    }
    const { bumps, size = 5, grain } = this.looks[l.look]!;
    if (bumps && !l.cut && d < 2.5 && d > -2.5) {
      if (grain === 'bark') d -= (cracks(x / size, y / (size * 4.5), z / size) - 0.4) * -bumps;
      else if (grain === 'fur') d -= (rough2(x / size, y / (size * 3), z / size) - 0.5) * 2 * bumps;
      else if (grain === 'stone') d += cracks(x / size, y / size, z / size) ** 3 * bumps * 0.6 - (Math.abs(rough2(x / size + 9, y / size, z / size) - 0.5) - 0.12) * 2.4 * bumps;
      else d -= (rough2(x / size, y / size, z / size) - 0.5) * 2 * bumps;
    }
    return d;
  }

  private field(list: readonly Lump[], x: number, y: number, z: number): number {
    let d = 1e3;
    for (const l of list) {
      const own = this.distanceTo(l, x, y, z);
      const k = l.melt;
      if (l.cut) {
        const h = Math.max(k - Math.abs(d + own), 0) / k;
        d = Math.max(d, -own) + h * h * k * 0.25;
      } else {
        const h = Math.max(k - Math.abs(d - own), 0) / k;
        d = Math.min(d, own) - h * h * k * 0.25;
      }
    }
    return d;
  }

  /** Covers the sculpture with triangles about `cell` units across. */
  build(cell: number): { geometry: BufferGeometry; rest: Matrix4[]; names: J[] } {
    const { lumps } = this;
    const B = 8;
    const at: number[] = [];
    const up: number[] = [];
    const index: number[] = [];
    const near: (readonly Lump[])[] = [];
    if (lumps.length) {
      const low = [0, 1, 2].map((k) => Math.min(...lumps.map((l) => [l.x, l.y, l.z][k]! - l.reach)) - cell * 3);
      const high = [0, 1, 2].map((k) => Math.max(...lumps.map((l) => [l.x, l.y, l.z][k]! + l.reach)) + cell * 3);
      const blocks = low.map((from, k) => Math.ceil((high[k]! - from) / cell / B));
      const [bx, by, bz] = blocks as Triple;
      const [nx, ny] = [bx * B + 1, by * B + 1];
      const nz = bz * B + 1;
      const values = new Float32Array(nx * ny * nz).fill(1e3);
      const half = (B * cell) / 2;
      const corner = half * Math.sqrt(3);
      const active: { i: number; j: number; k: number; list: Lump[] }[] = [];
      for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
        const [x, y, z] = [low[0]! + i * B * cell + half, low[1]! + j * B * cell + half, low[2]! + k * B * cell + half];
        const close = lumps.filter((l) => Math.hypot(x - l.x, y - l.y, z - l.z) - l.reach < corner + 5);
        if (!close.length) continue;
        const d = this.field(close, x, y, z);
        const slack = corner * 1.35 + 1.5;
        if (Math.abs(d) > slack) {
          if (d < 0) for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) {
            const n = i * B + a + nx * (j * B + b + ny * (k * B + c));
            if (values[n] === 1e3) values[n] = -1e2;
          }
          continue;
        }
        active.push({ i, j, k, list: close.filter((l) => this.distanceTo(l, x, y, z) < (l.cut ? 0 : Math.max(0, d)) + corner * 2.4 + l.melt) });
      }
      for (const { i, j, k, list } of active) {
        for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) {
          values[i * B + a + nx * (j * B + b + ny * (k * B + c))] =
            this.field(list, low[0]! + (i * B + a) * cell, low[1]! + (j * B + b) * cell, low[2]! + (k * B + c) * cell);
        }
      }
      // One point in every cell the skin passes through, then a square between every four.
      const points = new Int32Array(nx * ny * nz).fill(-1);
      const steps = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
      const e = 0.3;
      for (const { i, j, k, list } of active) {
        for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
          const [gx, gy, gz] = [i * B + a, j * B + b, k * B + c];
          const n = gx + nx * (gy + ny * gz);
          let inside = 0;
          for (const s of steps) if (values[n + s]! < 0) inside++;
          if (inside === 0 || inside === 8) continue;
          let [x, y, z, count] = [0, 0, 0, 0];
          for (let from = 0; from < 8; from++) for (const bit of [1, 2, 4]) {
            if (from & bit) continue;
            const [va, vb] = [values[n + steps[from]!]!, values[n + steps[from | bit]!]!];
            if (va < 0 === vb < 0) continue;
            const t = va / (va - vb);
            x += (from & 1) + (bit === 1 ? t : 0);
            y += ((from >> 1) & 1) + (bit === 2 ? t : 0);
            z += (from >> 2) + (bit === 4 ? t : 0);
            count++;
          }
          x = low[0]! + (gx + x / count) * cell;
          y = low[1]! + (gy + y / count) * cell;
          z = low[2]! + (gz + z / count) * cell;
          let d = this.field(list, x, y, z);
          // Its slope, from four places round about.
          const s1 = this.field(list, x + e, y - e, z - e);
          const s2 = this.field(list, x - e, y - e, z + e);
          const s3 = this.field(list, x - e, y + e, z - e);
          const s4 = this.field(list, x + e, y + e, z + e);
          let dx = s1 - s2 - s3 + s4;
          let dy = -s1 - s2 + s3 + s4;
          let dz = -s1 + s2 - s3 + s4;
          const long = Math.hypot(dx, dy, dz) || 1;
          dx /= long;
          dy /= long;
          dz /= long;
          d = Math.max(-cell * 0.4, Math.min(cell * 0.4, d));
          points[n] = at.length / 3;
          at.push(x - dx * d, y - dy * d, z - dz * d);
          up.push(dx, dy, dz);
          near.push(list);
        }
      }
      const square = (n: number, s: number, t: number, flip: boolean) => {
        const [a, b, c, d] = [points[n]!, points[n - s]!, points[n - s - t]!, points[n - t]!];
        if (a < 0 || b < 0 || c < 0 || d < 0) return;
        if (flip) index.push(a, c, b, a, d, c);
        else index.push(a, b, c, a, c, d);
      };
      for (const { i, j, k } of active) {
        for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
          const n = i * B + a + nx * (j * B + b + ny * (k * B + c));
          const here = values[n]! < 0;
          if (here !== values[n + 1]! < 0) square(n, nx, nx * ny, !here);
          if (here !== values[n + nx]! < 0) square(n, nx * ny, 1, !here);
          if (here !== values[n + nx * ny]! < 0) square(n, 1, nx, !here);
        }
      }
    }
    return { geometry: this.finish(at, up, index, near), rest: this.rest, names: this.names };
  }

  /** Colours every point, ties it to its joints, and adds the parts made directly. */
  private finish(at: number[], up: number[], index: number[], near: (readonly Lump[])[]): BufferGeometry {
    const count = at.length / 3;
    // How far each point sticks out from those around it, for worn edges and dirty hollows.
    const sum = new Float32Array(count * 4);
    for (let i = 0; i < index.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const [a, b] = [index[i + k]!, index[i + ((k + 1) % 3)]!];
        for (let c = 0; c < 3; c++) {
          sum[a * 4 + c]! += at[b * 3 + c]!;
          sum[b * 4 + c]! += at[a * 3 + c]!;
        }
        sum[a * 4 + 3]!++;
        sum[b * 4 + 3]!++;
      }
    }
    const colour: number[] = [];
    const feel: number[] = [];
    const grain: number[] = [];
    const joints: number[] = [];
    const weights: number[] = [];
    const paint = new Color();
    const other = new Color();
    const shades = this.looks.map((l) => ({
      colour: new Color(l.colour), deep: new Color(l.deep ?? l.colour), veins: l.veins ? new Color(l.veins) : null,
    }));
    const dress = (n: number, x: number, y: number, z: number, edge: number, open: number) => {
      const look = this.looks[n]!;
      const shade = shades[n]!;
      paint.copy(shade.colour).lerp(shade.deep, clamp(rough2(x / 7 + 3, y / 7, z / 7) * 2.6 - 0.8));
      let { rough, glow = 0 } = look;
      if (look.metal) {
        // Bright where it is rubbed, dull where damp gets in.
        paint.multiplyScalar(1 + clamp(edge * 2.4) * 0.7 - clamp(-edge * 2) * 0.55);
        rough += clamp(-edge * 2) * 0.3 + (rough2(x / 2.4, y / 2.4, z / 2.4) - 0.5) * 0.3;
      } else if (!glow) {
        paint.multiplyScalar(1 + clamp(edge * 1.6) * 0.45 - clamp(-edge * 1.8) * 0.5);
      }
      if (shade.veins) {
        const size = look.size ?? 5;
        const hot = clamp((cracks(x / size, y / size, z / size) - 0.7) * 4);
        paint.lerp(other.copy(shade.veins), hot);
        glow = hot * 2.2;
      }
      if (glow === 0) paint.multiplyScalar(0.42 + open * 0.58);
      colour.push(paint.r, paint.g, paint.b);
      feel.push(look.metal ?? 0, clamp(rough), open, glow);
      grain.push(GRAIN[look.grain]);
    };
    const tie = (held: [number, number][]) => {
      held.sort((a, b) => b[1] - a[1]);
      const kept = held.slice(0, 4);
      const total = kept.reduce((s, [, w]) => s + w, 0) || 1;
      for (let i = 0; i < 4; i++) {
        joints.push(kept[i]?.[0] ?? 0);
        weights.push((kept[i]?.[1] ?? 0) / total);
      }
    };
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!];
      const [ux, uy, uz] = [up[i * 3]!, up[i * 3 + 1]!, up[i * 3 + 2]!];
      const list = near[i]!;
      let best = Infinity;
      let look = 0;
      const pull = new Map<number, number>();
      const away: number[] = [];
      for (const l of list) {
        const d = l.cut ? Infinity : this.distanceTo(l, x, y, z);
        away.push(d);
        if (d <= best + 0.02) {
          best = Math.min(best, d);
          look = l.look;
        }
      }
      list.forEach((l, k) => {
        const w = Math.exp((best - away[k]!) / 1.5);
        if (w > 0.02) pull.set(l.joint, Math.max(pull.get(l.joint) ?? 0, w));
      });
      const n = sum[i * 4 + 3] || 1;
      const edge = -((sum[i * 4]! / n - x) * ux + (sum[i * 4 + 1]! / n - y) * uy + (sum[i * 4 + 2]! / n - z) * uz);
      let shut = 0;
      for (const [reach, share] of [[1.6, 0.4], [4.2, 0.35], [8, 0.25]] as const) {
        const d = this.field(list, x + ux * reach, y + uy * reach, z + uz * reach);
        shut += clamp((reach - d) / reach) * share;
      }
      dress(look, x, y, z, edge, clamp(1 - shut * 1.35));
      tie([...pull]);
    }
    for (const part of this.parts) {
      const first = at.length / 3;
      const g = part.geometry;
      const place = g.getAttribute('position');
      const normal = g.getAttribute('normal');
      const rest = this.rest[part.joint]!;
      const p = new Vector3();
      for (let i = 0; i < place.count; i++) {
        p.fromBufferAttribute(place, i);
        const held: [number, number][] = [];
        if (part.hold) part.hold(p, held);
        else held.push([part.joint, 1]);
        const own = p.clone();
        p.applyMatrix4(rest);
        at.push(p.x, p.y, p.z);
        // Cloth is painted by its own folds, so that both of its faces match.
        const shade = g.getAttribute('shade')?.getX(i) ?? 1;
        dress(part.look, own.x + part.joint * 17, own.y, own.z, 0, shade);
        p.fromBufferAttribute(normal, i).transformDirection(rest);
        up.push(p.x, p.y, p.z);
        tie(held);
      }
      const order = g.getIndex();
      if (order) for (let i = 0; i < order.count; i++) index.push(first + order.getX(i));
      else for (let i = 0; i < place.count; i++) index.push(first + i);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(up), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3));
    g.setAttribute('feel', new BufferAttribute(new Float32Array(feel), 4));
    g.setAttribute('grain', new BufferAttribute(new Float32Array(grain), 1));
    g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(joints), 4));
    g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(weights), 4));
    g.setIndex(index);
    return g;
  }
}

// --- Thin things, made directly ---

export interface Station {
  at: Triple;
  /** Half its size across, and up and down. */
  w: number;
  h?: number;
}

/** A skin stretched over cross-sections along a line: horns, blades, hafts, claws. */
export function loft(corners: Station[], edges = 10, sharp = false): BufferGeometry {
  // In high detail there are more cross-sections, and they are rounder unless meant to have edges.
  const steps = Math.round(FINER);
  const stations = corners.flatMap((s, i) => {
    const next = corners[i + 1];
    if (!next) return [s];
    return Array.from({ length: steps }, (_, k) => {
      const mix = (a: number, b: number) => a + ((b - a) * k) / steps;
      return { at: s.at.map((v, c) => mix(v, next.at[c]!)) as Triple, w: mix(s.w, next.w), h: mix(s.h ?? s.w, next.h ?? next.w) };
    });
  });
  const sides = sharp ? edges * steps : fine(edges);
  const rows = stations.map(({ at }) => new Vector3(...at));
  const place: number[] = [];
  const side = new Vector3();
  let last = new Vector3(0, 0, 1);
  stations.forEach(({ w, h = w }, i) => {
    const way = rows[Math.min(i + 1, rows.length - 1)]!.clone().sub(rows[Math.max(i - 1, 0)]!).normalize();
    side.copy(last).addScaledVector(way, -last.dot(way)).normalize();
    last = side.clone();
    const rise = new Vector3().crossVectors(side, way);
    for (let k = 0; k <= sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      let [out, over] = [Math.cos(angle), Math.sin(angle)];
      if (sharp) {
        // Straight from one edge to the next.
        const [from, part] = [Math.floor(k / steps), (k % steps) / steps];
        const [a, b] = [(from / edges) * Math.PI * 2, ((from + 1) / edges) * Math.PI * 2];
        out = Math.cos(a) + (Math.cos(b) - Math.cos(a)) * part;
        over = Math.sin(a) + (Math.sin(b) - Math.sin(a)) * part;
      } else if (DETAIL > 1) {
        const rough = 1 + (noise(rows[i]!.x * 0.9 + (k % sides) * 0.8, rows[i]!.y * 0.9, rows[i]!.z * 0.9) - 0.5) * 0.12;
        out *= rough;
        over *= rough;
      }
      const p = rows[i]!.clone().addScaledVector(side, out * w).addScaledVector(rise, over * h);
      place.push(p.x, p.y, p.z);
    }
  });
  const index: number[] = [];
  const wide = sides + 1;
  for (let i = 0; i < stations.length - 1; i++) for (let k = 0; k < sides; k++) {
    const a = i * wide + k;
    index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
  }
  // Closed ends.
  for (const [row, flip] of [[0, true], [stations.length - 1, false]] as const) {
    const middle = place.length / 3;
    place.push(...rows[row]!.toArray());
    for (let k = 0; k < sides; k++) {
      const a = row * wide + k;
      index.push(middle, ...(flip ? [a + 1, a] : [a, a + 1]));
    }
  }
  let g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  g.setIndex(index);
  if (sharp) g = g.toNonIndexed();
  g.computeVertexNormals();
  return outward(g);
}

/** Turns a closed shape the right way out if it was made inside out. */
function outward(g: BufferGeometry): BufferGeometry {
  const p = g.getAttribute('position');
  const order = g.getIndex();
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let volume = 0;
  const count = order ? order.count : p.count;
  const pick = (i: number) => (order ? order.getX(i) : i);
  for (let i = 0; i < count; i += 3) {
    volume += a.fromBufferAttribute(p, pick(i)).dot(b.fromBufferAttribute(p, pick(i + 1)).cross(c.fromBufferAttribute(p, pick(i + 2))));
  }
  if (volume >= 0) return g;
  const flipped = Array.from({ length: count }, (_, i) => pick(i - (i % 3) + [0, 2, 1][i % 3]!));
  g.setIndex(flipped);
  const n = g.getAttribute('normal');
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}

/** A flat shape cut from plate `thick` deep with ground edges. Drawn in x and y, facing z. */
export function plate(outline: [number, number][], thick: number, bevel = 0.5): BufferGeometry {
  const shape = new Shape();
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const g = new ExtrudeGeometry(shape, { depth: Math.max(0.01, thick - bevel * 2), bevelEnabled: true, bevelSize: bevel * 1.8, bevelThickness: bevel, bevelOffset: -bevel * 1.8, bevelSegments: Math.round(DETAIL), steps: 1 });
  g.translate(0, 0, -thick / 2 + bevel);
  g.deleteAttribute('uv');
  return g;
}

export interface Cloth {
  /** Half its width at the top and at the bottom. */
  top: number;
  bottom: number;
  long: number;
  folds: number;
  /** How deep the folds are at the bottom. */
  deep: number;
  /** How ragged the bottom edge is. */
  torn?: number;
  /** How far the sides curve forward, to wrap what is under it. */
  wrap?: number;
  seed?: number;
  /** Hangs this much further out at the bottom. */
  flare?: number;
}

/** A hanging sheet with folds, facing back along -x, from the origin down. */
export function cloth({ top, bottom, long, folds, deep, torn = 0, wrap = 0, seed = 1, flare = 0 }: Cloth): BufferGeometry {
  const [across, down] = [fine(folds * 6 + 2), fine(22)];
  const place: number[] = [];
  const shade: number[] = [];
  const index: number[] = [];
  for (const face of [0, 1]) {
    const first = place.length / 3;
    for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
      const [u, v] = [(i / across) * 2 - 1, j / down];
      const wave = Math.sin(u * folds * Math.PI + seed + Math.sin(v * 3 + seed) * 0.7) + noise(u * 4 + seed, v * 3, seed) - 0.5 + (DETAIL > 1 ? (noise(u * folds * 5, v * 9 + seed, seed) - 0.5) * 0.4 : 0);
      const half = top + (bottom - top) * v ** 0.8;
      const end = 1 - torn * (0.35 * noise(u * folds * 1.6 + 9, seed, 0) + 0.65 * noise(u * folds * 5, seed, 3)) * v ** 3;
      const fold = wave * deep * (0.25 + v * 0.75);
      place.push(-flare * v - fold * 0.5 + wrap * u * u + face * 0.55, -long * v * end, half * u);
      shade.push(clamp(0.62 - (face ? -wave : -wave) * 0.3 * (0.4 + v)));
    }
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
      const a = first + j * (across + 1) + i;
      const [b, c, d] = [a + 1, a + across + 1, a + across + 2];
      if (face) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  g.setAttribute('shade', new BufferAttribute(new Float32Array(shade), 1));
  g.setIndex(index);
  g.computeVertexNormals();
  // The first face looks back; if it came out looking forward, both are turned over.
  const n = g.getAttribute('normal');
  let sum = 0;
  for (let i = 0; i < (across + 1) * (down + 1); i++) sum += n.getX(i);
  if (sum > 0) {
    const order = g.getIndex()!;
    for (let i = 0; i < order.count; i += 3) {
      const b = order.getX(i + 1);
      order.setX(i + 1, order.getX(i + 2));
      order.setX(i + 2, b);
    }
    g.computeVertexNormals();
  }
  return g;
}

/** Many small tapering points over a rounded lump: fur, hair, feathers or, when `wide`, leaves. */
export function tufts(centre: Triple, radii: Triple, tufty: number, long: number, thickness: number, { hang = 0.8, wide = 1, from = -1, seed = 3 } = {}): BufferGeometry {
  // High detail has more and finer strands.
  const [count, thick] = [Math.round(tufty * DETAIL), thickness / DETAIL ** 0.4];
  const place: number[] = [];
  const normals: number[] = [];
  const shade: number[] = [];
  const index: number[] = [];
  const [out, way, side, root] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count;
    if (y < from) continue;
    const angle = i * 2.39996 + scatter(i + seed) * 0.5;
    const r = Math.sqrt(1 - y * y);
    out.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    root.set(centre[0] + out.x * radii[0], centre[1] + out.y * radii[1], centre[2] + out.z * radii[2]);
    out.set(out.x / radii[0], out.y / radii[1], out.z / radii[2]).normalize();
    way.copy(out).add(new Vector3(scatter(i * 3 + seed) - 0.5, -hang * 1.4, scatter(i * 5 + seed) - 0.5)).normalize();
    side.crossVectors(way, out).normalize();
    const length = long * (0.6 + scatter(i * 7 + seed) * 0.8);
    const first = place.length / 3;
    const tone = 0.45 + scatter(i * 11 + seed) * 0.55;
    const push = (along: number, across: number, lift: number) => {
      const p = root.clone().addScaledVector(way, length * along).addScaledVector(side, thick * wide * across).addScaledVector(out, thick * lift);
      place.push(p.x, p.y, p.z);
      const n = out.clone().addScaledVector(side, across * 0.7).normalize();
      normals.push(n.x, n.y, n.z);
      shade.push(tone * (0.6 + along * 0.4));
    };
    push(-0.15, 0, -0.5);
    push(0.35, -1, 0.1);
    push(0.35, 0, 0.8);
    push(0.35, 1, 0.1);
    push(1, 0, 0);
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 4, 3], [0, 3, 1], [1, 3, 4]] as const) index.push(first + a, first + b, first + c);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  g.setAttribute('shade', new BufferAttribute(new Float32Array(shade), 1));
  g.setIndex(index);
  return g;
}
