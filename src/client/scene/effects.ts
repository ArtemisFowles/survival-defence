import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import type { Point } from '../../data/level';
import type { Lamps } from './lamps';
import { scatter } from './scatter';
import { blood, crater, halo } from './textures';

/** A place in the air. */
export interface Spot extends Point {
  height: number;
}

const AHEAD = new Vector3(1, 0, 0);

/** Passing sights: rings, flashes and sparks. Each removes itself when it is over. */
interface Effect {
  mesh: Group;
  materials: Material[];
  /** Negative while waiting to start. */
  age: number;
  life: number;
  update(t: number): void;
  ended?(): void;
}

/** Colours are multiplied by this to shine brighter than anything lit, so that they glow. */
const GLOW = 1.5;

const flat = (g: BufferGeometry) => g.rotateX(-Math.PI / 2);
// All are one unit across, and stretched to size.
const SHEET = flat(new PlaneGeometry(2, 2));
/** The halo's bright line lies this far out in its picture. */
export const HALO_LINE = 0.9;
const DISC = flat(new CircleGeometry(1, 48));
const COLUMN = new CylinderGeometry(1, 1, 1, 28, 1, true);
const SPARK = new IcosahedronGeometry(1, 0);
const BUBBLE = new IcosahedronGeometry(1, 3);
const ROD = new CylinderGeometry(1, 1, 1, 5).rotateZ(Math.PI / 2);
const SPIKE = new ConeGeometry(1, 1, 5).translate(0, 0.5, 0);
const SLAB = new IcosahedronGeometry(0.62, 0).scale(1, 1, 0.8);
const SLASH = sweep(0.13);
const THREAD = sweep(0.028);

/** Part of a ring, `degrees` wide and facing along x, with a crest that fades out on its inner side. */
function crest(degrees: number): BufferGeometry {
  const parts = 36;
  const half = (degrees * Math.PI) / 360;
  const at: number[] = [];
  const colours: number[] = [];
  // Across the wave: the still ground ahead, the crest, and the long slope behind it.
  const profile = [[1, 0, 0], [0.975, 1, 1], [0.93, 0.4, 0.3], [0.8, 0, 0]] as const;
  const corner = (i: number, k: number) => {
    const t = i / parts;
    const angle = (t - 0.5) * 2 * half;
    const [r, up, alpha] = profile[k]!;
    const sides = Math.min(1, Math.sin(t * Math.PI) * 3);
    at.push(Math.cos(angle) * r, up * sides, Math.sin(angle) * r);
    colours.push(1, 1, 1, alpha * sides);
  };
  for (let i = 0; i < parts; i++) {
    for (let k = 0; k < profile.length - 1; k++) {
      corner(i, k); corner(i + 1, k); corner(i + 1, k + 1);
      corner(i, k); corner(i + 1, k + 1); corner(i, k + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colours), 4));
  return g;
}
const CRESTS = new Map<number, BufferGeometry>();

/** The track of a blade: broad and bright at its head, thinning to nothing behind. */
function sweep(broad: number): BufferGeometry {
  const parts = 28;
  const at: number[] = [];
  const colours: number[] = [];
  const corner = (i: number, outer: boolean) => {
    const t = i / parts;
    const angle = -1.25 + t * 2.5;
    const thick = broad * Math.sin(Math.PI * Math.min(1, t * 0.56 + 0.02));
    const r = outer ? 1 : 1 - thick;
    at.push(Math.cos(angle) * r, 0, -Math.sin(angle) * r);
    colours.push(1, outer ? 0.9 : 0.55, outer ? 0.7 : 0.2, (outer ? 1 : 0.1) * t ** 1.6);
  };
  for (let i = 0; i < parts; i++) {
    corner(i, true); corner(i + 1, true); corner(i + 1, false);
    corner(i, true); corner(i + 1, false); corner(i, false);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colours), 4));
  return g;
}

interface Bit {
  at: Vector3;
  move: Vector3;
  age: number;
  life: number;
  size: number;
}

/** A store of small flying things, drawn together and used over and over. */
class Bits {
  readonly mesh: InstancedMesh;
  private readonly bits: (Bit | null)[];
  private next = 0;
  private readonly place = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly scale = new Vector3();

  constructor(shape: BufferGeometry, material: Material, count: number, private readonly streaks: boolean) {
    this.mesh = new InstancedMesh(shape, material, count);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: count }, () => null);
    const nowhere = new Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, nowhere);
      this.mesh.setColorAt(i, WHITE);
    }
  }

  add(bit: Omit<Bit, 'age'>, colour: Color, delay = 0): void {
    this.bits[this.next] = { ...bit, age: -delay };
    this.mesh.setColorAt(this.next, colour);
    this.mesh.instanceColor!.needsUpdate = true;
    this.next = (this.next + 1) % this.bits.length;
  }

  clear(): void {
    for (const bit of this.bits) if (bit) bit.age = Infinity;
  }

  update(dt: number): void {
    // Only as many as are flying need drawing.
    let last = -1;
    this.bits.forEach((bit, i) => {
      if (!bit) return;
      last = i;
      bit.age += dt;
      if (bit.age < 0) return;
      bit.move.y -= 260 * dt;
      bit.at.addScaledVector(bit.move, dt);
      if (bit.at.y < 1.5) {
        bit.at.y = 1.5;
        bit.move.multiplyScalar(0.4);
        bit.move.y = Math.abs(bit.move.y);
      }
      const left = Math.max(0, 1 - bit.age / bit.life);
      const size = bit.age < bit.life ? bit.size * (this.streaks ? left : Math.min(1, left * 3)) : 0;
      const fast = bit.move.length();
      this.turn.setFromUnitVectors(AHEAD, fast > 0.1 ? bit.move.clone().divideScalar(fast) : AHEAD);
      this.scale.set(this.streaks ? size * (1.5 + fast / 14) : size, size, size);
      this.mesh.setMatrixAt(i, this.place.compose(bit.at, this.turn, this.scale));
      if (bit.age >= bit.life) this.bits[i] = null;
    });
    this.mesh.count = last + 1;
    this.mesh.visible = last >= 0;
    if (last >= 0) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const WHITE = new Color('#ffffff');

/** Marks left on the ground for a while. */
const STAINS = {
  blood: { colour: '#4a070a', opacity: 0.85, roughness: 0.16 },
  crater: { colour: '#0b0908', opacity: 0.85, roughness: 0.9 },
};

export class Effects {
  readonly group = new Group();
  private list: Effect[] = [];
  private readonly halo = halo();
  private readonly pictures: Record<keyof typeof STAINS, Texture> = { blood: blood(), crater: crater() };
  private readonly embers = new Bits(SPARK, new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending }), 420, true);
  private readonly debris = new Bits(SPARK, new MeshStandardMaterial({ roughness: 0.6 }), 260, false);
  /** Fewer marks left behind, and those plainer. */
  simple = false;
  private stains = 0;
  private seed = 0;

  constructor(private readonly lamps: Lamps) {
    this.group.add(this.embers.mesh, this.debris.mesh);
  }

  clear(): void {
    this.embers.clear();
    this.debris.clear();
    this.stains = 0;
    for (const effect of this.list) this.remove(effect);
    this.list = [];
  }

  update(dt: number): void {
    this.embers.update(dt);
    this.debris.update(dt);
    this.list = this.list.filter((effect) => {
      effect.age += dt;
      if (effect.age >= effect.life) {
        this.remove(effect);
        effect.ended?.();
        return false;
      }
      effect.mesh.visible = effect.age >= 0;
      if (effect.age >= 0) effect.update(effect.age / effect.life);
      return true;
    });
  }

  private remove({ mesh }: Effect): void {
    // Its materials are not disposed of: the last one to go would take its shader with it,
    // which would then be built again, with a hitch, for the next effect like it. They hold nothing else.
    this.group.remove(mesh);
  }

  private add(at: Point, life: number, delay = 0) {
    const mesh = new Group();
    mesh.position.set(at.x, 0, at.y);
    const effect: Effect = { mesh, materials: [], age: -delay, life, update: () => {} };
    mesh.visible = false;
    this.group.add(mesh);
    this.list.push(effect);
    const piece = (shape: BufferGeometry, color: string, bright = false, map: Texture | null = null) => {
      const material = new MeshBasicMaterial({
        map,
        color: new Color(color).multiplyScalar(bright ? GLOW : 1),
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        ...(bright ? { blending: AdditiveBlending } : {}),
      });
      const part = new Mesh(shape, material);
      part.renderOrder = 5;
      effect.materials.push(material);
      mesh.add(part);
      return { part, material };
    };
    return { effect, piece };
  }

  /** A ring closing in on a chosen place. */
  mark(at: Point, colour: string): void {
    const { effect, piece } = this.add(at, 0.4);
    const { part, material } = piece(SHEET, colour, true, this.halo);
    part.position.y = 2;
    effect.update = (t) => {
      const size = 24 * (1 - t) + 4;
      part.scale.set(size, 1, size);
      material.opacity = 1 - t * 0.6;
    };
  }

  /** A wave spreading over an area. */
  wave(at: Point, colour: string, radius: number, delay = 0): void {
    const { effect, piece } = this.add(at, 0.5, delay);
    if (delay === 0) this.lamps.flash(at, 45, colour, Math.min(1.6, radius / 90), 0.5);
    const ring = piece(SHEET, colour, true, this.halo);
    const disc = piece(DISC, colour, true);
    ring.part.position.y = 3;
    disc.part.position.y = 2;
    effect.update = (t) => {
      const size = radius * (0.35 + 0.65 * Math.sqrt(t));
      ring.part.scale.set(size / HALO_LINE, 1, size / HALO_LINE);
      disc.part.scale.set(size, 1, size);
      ring.material.opacity = 1 - t;
      disc.material.opacity = (1 - t) * 0.1;
    };
  }

  /** A column of light. */
  column(at: Point, colour: string, radius: number, height = 110): void {
    const { effect, piece } = this.add(at, 0.8);
    this.lamps.flash(at, 60, colour, 1.2, 0.8);
    const { part, material } = piece(COLUMN, colour, true);
    part.position.y = height / 2;
    effect.update = (t) => {
      const size = radius * (1 - t * 0.5);
      part.scale.set(size, height, size);
      material.opacity = 0.22 * (1 - t);
    };
  }

  /** Bits thrown up and falling back: glowing sparks if the colour is a bright one, else rubble. */
  burst(at: Point, colour: string, count: number, power: number, delay = 0, height = 20): void {
    const shade = new Color(colour);
    const bright = shade.r * 0.2 + shade.g * 0.7 + shade.b * 0.1 > 0.42;
    if (bright) shade.multiplyScalar(GLOW);
    for (let i = 0; i < count; i++) {
      const n = this.seed++;
      const angle = scatter(n) * Math.PI * 2;
      const speed = power * (0.5 + scatter(n + 0.3) * 1.3);
      (bright ? this.embers : this.debris).add(
        {
          at: new Vector3(at.x, height, at.y),
          move: new Vector3(Math.cos(angle) * speed, power * (0.9 + scatter(n + 0.6) * 1.5), Math.sin(angle) * speed),
          life: 0.45 + scatter(n + 0.9) * 0.45,
          size: bright ? 1.5 : 1.3 + scatter(n + 0.1) * 2.2,
        },
        shade,
        delay,
      );
    }
  }

  /** Hot sparks struck off in one direction, as from a blade. */
  sparks(at: Point, height: number, facing: number, count = 14): void {
    const shade = new Color('#ffb04a').multiplyScalar(3.4);
    this.lamps.flash(at, height + 8, '#ffb25a', 0.55, 0.16);
    for (let i = 0; i < count; i++) {
      const n = this.seed++;
      const angle = facing + (scatter(n) - 0.5) * 2.2;
      const speed = 70 + scatter(n + 0.3) * 190;
      this.embers.add(
        {
          at: new Vector3(at.x, height, at.y),
          move: new Vector3(Math.cos(angle) * speed, 20 + scatter(n + 0.6) * 130, Math.sin(angle) * speed),
          life: 0.18 + scatter(n + 0.9) * 0.32,
          size: 0.9 + scatter(n + 0.2) * 0.7,
        },
        shade,
      );
    }
  }

  /** Blood or broken ground that stays for a few seconds. */
  stain(kind: keyof typeof STAINS, at: Point, size: number, life = 7): void {
    if (this.stains >= (this.simple ? 12 : 40)) return;
    this.stains++;
    const { colour, opacity, roughness } = STAINS[kind];
    const mesh = new Group();
    const look = { map: this.pictures[kind], color: colour, transparent: true, depthWrite: false };
    const material = this.simple ? new MeshBasicMaterial(look) : new MeshStandardMaterial({ ...look, roughness });
    const part = new Mesh(SHEET, material);
    part.scale.set(size, 1, size);
    part.rotation.y = scatter(at.x + at.y) * 6;
    part.position.y = 0.5 + (this.seed++ % 20) * 0.02;
    part.receiveShadow = true;
    mesh.position.set(at.x, 0, at.y);
    mesh.add(part);
    this.group.add(mesh);
    const effect: Effect = { mesh, materials: [material], age: 0, life, update: () => {} };
    effect.update = (t) => (material.opacity = opacity * Math.min(1, (1 - t) * 3));
    effect.ended = () => this.stains--;
    this.list.push(effect);
  }

  /** A ball of fire. */
  blast(at: Point, radius: number): void {
    const { effect, piece } = this.add(at, 0.35);
    this.lamps.flash(at, 40, '#ff8a3c', 1.1, 0.45);
    this.stain('crater', at, radius * 0.9);
    const outer = piece(BUBBLE, '#ff7a2c', true);
    const inner = piece(BUBBLE, '#ffd98a', true);
    effect.update = (t) => {
      const size = radius * (0.3 + 0.55 * Math.sqrt(t));
      outer.part.scale.set(size, size * 0.7, size);
      inner.part.scale.set(size * 0.7, size * 0.6, size * 0.7);
      outer.material.opacity = (1 - t) ** 1.5 * 0.2;
      inner.material.opacity = (1 - t) ** 2 * 0.3;
    };
  }

  /** The track of a blade across the front of a figure. */
  slash(at: Point, facing: number, reach: number, height: number, whole = false): void {
    const { effect, piece } = this.add(at, whole ? 0.42 : 0.24);
    const parts = (whole ? [0, 1, 2] : [0]).flatMap((i) => [
      // The cut, and fine threads of light trailing inside and outside it.
      { i, out: 1, faint: 1, lag: 0 },
      { i, out: 1.1, faint: 0.45, lag: 0.16 },
      { i, out: 0.86, faint: 0.5, lag: 0.28 },
    ]).map(({ i, out, faint, lag }) => {
      const { part, material } = piece(out === 1 ? SLASH : THREAD, '#ffa63e', true);
      material.vertexColors = true;
      // Tilted, so it reads as a cut and not a ring.
      part.rotation.order = 'YXZ';
      part.rotation.x = whole ? 0.06 : 0.3;
      return { part, material, turn: (i * Math.PI * 2) / 3 + lag, out, faint };
    });
    effect.update = (t) => {
      const swept = 1 - (1 - t) ** 3;
      for (const { part, material, turn, out, faint } of parts) {
        part.position.y = height;
        part.rotation.y = -facing + turn + (whole ? swept * 5 : -1.5 + swept * 1.9);
        part.scale.set(reach * out, 1, reach * out);
        material.opacity = faint * (1 - t) ** 1.4;
      }
    };
  }

  /** A glowing line between two places in the air, bent out of true by `wild`. */
  beam(from: Spot, to: Spot, colour: string, { wild = 0, thick = 2, life = 0.22, delay = 0 } = {}): void {
    const { effect, piece } = this.add({ x: 0, y: 0 }, life, delay);
    const start = new Vector3(from.x, from.height, from.y);
    const end = new Vector3(to.x, to.height, to.y);
    const count = wild > 0 ? Math.max(3, Math.ceil(start.distanceTo(end) / 26)) : 1;
    const seed = this.seed++ * 17;
    if (life < 0.4) this.lamps.flash(to, 40, colour, 0.9, life);
    const corners = Array.from({ length: count + 1 }, (_, i) => {
      const corner = start.clone().lerp(end, i / count);
      if (i === 0 || i === count) return corner;
      const off = (n: number) => (scatter(seed + i * 5 + n) - 0.5) * 2 * wild;
      return corner.add(new Vector3(off(0), off(1), off(2)));
    });
    for (let i = 0; i < count; i++) {
      const [a, b] = [corners[i]!, corners[i + 1]!];
      const way = b.clone().sub(a);
      for (const [width, shade] of [[thick * 2.6, colour], [thick, '#ffffff']] as const) {
        const { part } = piece(ROD, shade, true);
        part.position.copy(a).lerp(b, 0.5);
        part.scale.set(way.length(), width, width);
        part.quaternion.setFromUnitVectors(AHEAD, way.clone().normalize());
      }
    }
    effect.update = (t) => {
      effect.materials.forEach((m, i) => (m.opacity = (1 - t) * (i % 2 ? 1 : 0.45)));
    };
  }

  /** Spikes breaking out of the ground one after another along a strip. */
  spikes(from: Point, to: Point, width: number, colours: string[], height: number): void {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const { effect, piece } = this.add(from, 0.9);
    const along = Math.atan2(to.y - from.y, to.x - from.x);
    const count = Math.ceil(length / 13);
    const parts = Array.from({ length: count }, (_, i) => {
      const n = from.x + i * 11;
      const { part, material } = piece(SPIKE, colours[i % colours.length]!, colours[i % colours.length] === '#ff9a4a');
      const away = ((i + 0.7) / count) * length;
      const aside = (scatter(n) - 0.5) * width * 0.85;
      part.position.set(Math.cos(along) * away - Math.sin(along) * aside, 0, Math.sin(along) * away + Math.cos(along) * aside);
      part.rotation.set((scatter(n + 1) - 0.5) * 0.9, 0, (scatter(n + 2) - 0.5) * 0.9);
      return { part, material, start: (i / count) * 0.3, tall: height * (0.6 + scatter(n + 3) * 0.7) };
    });
    effect.update = (t) => {
      for (const { part, material, start, tall } of parts) {
        const age = t - start;
        part.visible = age > 0;
        const grown = Math.min(1, age / 0.08) * (1 - Math.max(0, (age - 0.4) / 0.3));
        part.scale.set(tall * 0.2, Math.max(0.01, tall * grown), tall * 0.2);
        material.opacity = Math.min(1, (1 - t) * 4);
      }
    };
  }

  /** Shockwaves rolling out one after another through a wedge of ground, heaving up the stones they pass. */
  ripple(at: Point, facing: number, degrees: number, reach: number, colour: string, delay = 0): void {
    const shape = CRESTS.get(degrees) ?? crest(degrees);
    CRESTS.set(degrees, shape);
    const { effect, piece } = this.add(at, 1.15, delay);
    effect.mesh.rotation.y = -facing;
    const waves = [0, 0.14, 0.28, 0.42].map((start, i) => {
      const dust = piece(shape, '#3d342a');
      const light = piece(shape, colour, true);
      for (const { material } of [dust, light]) material.vertexColors = true;
      return { dust, light, start, tall: 17 - i * 3 };
    });
    const stone = new MeshStandardMaterial({ color: '#4a4640', roughness: 0.95, flatShading: true });
    effect.materials.push(stone);
    const half = (degrees * Math.PI) / 360;
    const slabs = Array.from({ length: 90 }, (_, i) => {
      const n = this.seed++ * 3;
      const part = new Mesh(SLAB, stone);
      const away = reach * (0.14 + 0.84 * Math.sqrt((i + scatter(n)) / 90));
      const angle = (scatter(n + 0.4) * 2 - 1) * half * 0.94;
      part.position.set(Math.cos(angle) * away, 0, Math.sin(angle) * away);
      part.castShadow = true;
      effect.mesh.add(part);
      return { part, away: away / reach, angle, size: 9 + scatter(n + 0.7) ** 2 * 20, lean: 0.5 + scatter(n + 0.9) * 0.7 };
    });
    const ROLL = 0.5; // Share of the time each wave takes to cross.
    effect.update = (t) => {
      for (const { dust, light, start, tall } of waves) {
        const gone = (t - start) / ROLL;
        const seen = gone > 0 && gone < 1;
        const size = reach * (0.08 + 0.92 * Math.max(0, gone));
        for (const { part, material } of [dust, light]) {
          part.visible = seen;
          part.scale.set(size, tall * (1 - gone * 0.45), size);
          material.opacity = (1 - gone) ** 0.6 * (part === light.part ? 0.3 : 0.85);
        }
        light.part.position.y = 2;
      }
      for (const { part, away, angle, size, lean } of slabs) {
        // Thrown up as the first wave comes by, and dropped again after the last.
        const since = t - away * ROLL;
        const up = since <= 0 ? 0 : Math.min(1, since / 0.06) * (1 - Math.max(0, (since - 0.34) / 0.16));
        part.visible = up > 0;
        const shake = Math.abs(Math.sin(since * 22)) * 0.35 + 0.65;
        part.scale.set(size, size * 0.8, size * 0.9);
        part.position.y = up * shake * size * 0.75 - size * 0.2;
        part.rotation.set(0, -angle, up * lean);
      }
    };
    for (let i = 1; i <= 5; i++) {
      for (const side of [-0.6, 0, 0.6]) {
        const angle = facing + side * half;
        const spot = { x: at.x + Math.cos(angle) * reach * i * 0.19, y: at.y + Math.sin(angle) * reach * i * 0.19 };
        this.burst(spot, '#5d5348', 6, 75, delay + i * 0.11, 4);
        if (side === 0 || i > 2) this.stain('crater', spot, 22 + i * 9, 5);
      }
    }
  }

  /** A flurry of arrows loosed all at once, spreading out as they go. */
  flurry(arrow: BufferGeometry, trail: BufferGeometry, at: Spot, facing: number, degrees: number, reach: number): void {
    const { effect, piece } = this.add(at, 0.62);
    this.lamps.flash(at, 44, '#ffc27a', 1, 0.3);
    const wood = new MeshStandardMaterial({ vertexColors: true, emissive: '#6a4a22', roughness: 0.6 });
    effect.materials.push(wood);
    const count = 27;
    const half = (degrees * Math.PI) / 360;
    const shots = Array.from({ length: count }, (_, i) => {
      const n = this.seed++ * 7;
      const angle = facing + ((i + 0.5) / count - 0.5) * 2 * half;
      const part = new Mesh(arrow, wood);
      const { part: streak, material } = piece(trail, '#ffc78a', true);
      part.rotation.set(0, -angle, 0, 'YZX');
      streak.removeFromParent();
      streak.scale.set(1.1, 1, 0.9);
      part.add(streak);
      part.scale.setScalar(1.25);
      effect.mesh.add(part);
      const far = reach * (0.74 + scatter(n) * 0.26);
      const end = { x: at.x + Math.cos(angle) * far, y: at.y + Math.sin(angle) * far };
      const start = scatter(n + 0.3) * 0.22;
      this.burst(end, i % 3 ? '#5d5348' : '#ffb35c', 3, 38, 0.62 * (start + 0.5), 3);
      return { part, material, angle, far, start, high: 8 + scatter(n + 0.6) * 22 };
    });
    effect.update = (t) => {
      for (const { part, material, angle, far, start, high } of shots) {
        const gone = Math.min(1, Math.max(0, (t - start) / 0.5));
        part.visible = t > start;
        part.position.set(Math.cos(angle) * far * gone, at.height * (1 - gone) + Math.sin(gone * Math.PI) * high + 3, Math.sin(angle) * far * gone);
        part.rotation.z = Math.atan2(Math.cos(gone * Math.PI) * Math.PI * high - at.height, far);
        // Stays stuck in the ground for a moment.
        material.opacity = gone < 1 ? 0.4 : 0;
        if (gone === 1) part.rotation.z = -0.5;
      }
    };
  }

  /** Dark puffs rising and thinning. */
  smoke(at: Point, colour: string): void {
    const { effect, piece } = this.add(at, 0.7);
    const puffs = Array.from({ length: 9 }, (_, i) => ({ ...piece(BUBBLE, colour), angle: (i * Math.PI * 2) / 9, height: 8 + scatter(i) * 44 }));
    effect.update = (t) => {
      for (const { part, material, angle, height } of puffs) {
        const away = 8 + t * 26;
        part.position.set(Math.cos(angle) * away, height + t * 14, Math.sin(angle) * away);
        part.scale.setScalar(9 + t * 9);
        material.opacity = (1 - t) * 0.5;
      }
    };
  }
}
