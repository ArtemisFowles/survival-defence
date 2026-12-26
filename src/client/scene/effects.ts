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
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Vector3,
  type Material,
  type Texture,
  Euler,
  TorusGeometry,
} from 'three';
import type { Point } from '../../data/level';
import type { Lamps } from './lamps';
import { Crystals, now, Puffs, Ribbons, shaftMaterial, sweepMaterial, sweepShape, wakeMaterial, waveMaterial, type Passing, type PuffKind, type WaveKind } from './magic';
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
const COLUMN = new CylinderGeometry(1, 1.15, 1, 28, 1, true);
const SPARK = new IcosahedronGeometry(1, 0);
const SLAB = new IcosahedronGeometry(0.62, 0).scale(1, 1, 0.8);
const SLASH = sweepShape(0.42);
const THREAD = sweepShape(0.16);
const LINK = new TorusGeometry(2.3, 0.75, 5, 10).scale(1.45, 1, 1);
const UP = new Vector3(0, 1, 0);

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

/** How a cloud comes about. */
interface Cloud {
  count: number;
  spread?: number;
  out?: number;
  up?: number;
  way?: Point;
  /** How big each is at first, and how many times as big at the end. */
  size?: number;
  grow?: number;
  life?: number;
  strength?: number;
  lift?: number;
  delay?: number;
  /** Seconds over which they go on appearing. */
  over?: number;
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
      this.scale.set(this.streaks ? size * (1.4 + fast / 24) : size, size, size);
      this.mesh.setMatrixAt(i, this.place.compose(bit.at, this.turn, this.scale));
      if (bit.age >= bit.life) this.bits[i] = null;
    });
    this.mesh.count = last + 1;
    this.mesh.visible = last >= 0;
    if (last >= 0) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const WHITE = new Color('#ffffff');
const IRON = new MeshStandardMaterial({ color: '#8b939b', roughness: 0.38, metalness: 0.75 });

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
  private readonly puffs = new Puffs(1500);
  private readonly ribbons = new Ribbons(9000);
  private readonly crystals = new Crystals(420);
  /** Fewer marks left behind, and those plainer. */
  simple = false;
  /** Whether something may grow out of the ground at a place, and not out of a wall or the forest. */
  isOpen: (at: Point) => boolean = () => true;
  private stains = 0;
  private seed = 0;

  constructor(private readonly lamps: Lamps) {
    this.group.add(this.embers.mesh, this.debris.mesh, this.crystals.mesh, this.puffs.mesh, this.ribbons.mesh);
  }

  clear(): void {
    for (const pool of [this.puffs, this.ribbons, this.crystals]) pool.clear();
    this.embers.clear();
    this.debris.clear();
    this.stains = 0;
    for (const effect of this.list) this.remove(effect);
    this.list = [];
  }

  update(dt: number): void {
    now.value += dt;
    for (const pool of [this.puffs, this.ribbons, this.crystals]) pool.update();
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
    /** The same with a surface of its own, told how far along it is. */
    const surface = (shape: BufferGeometry, material: Passing) => {
      const part = new Mesh(shape, material);
      part.renderOrder = 5;
      mesh.add(part);
      return { part, material };
    };
    return { effect, piece, surface };
  }

  /**
   * Soft things in the air: flames, smoke, mist, sparks of light, leaves or drops. They start within `spread` of a place, and are
   * thrown `out` to all sides, `up`, and along `way`.
   */
  cloud(kind: PuffKind, at: Spot, colour: string, how: Cloud): void {
    const { count, spread = 0, out = 0, up = 0, way, size = 12, grow = 2, life = 0.7, strength = 1, lift = 0, delay = 0, over = 0 } = how;
    const shade = new Color(colour);
    const many = this.simple ? Math.ceil(count * 0.55) : count;
    for (let i = 0; i < many; i++) {
      const n = this.seed++ * 1.61;
      const angle = scatter(n) * Math.PI * 2;
      const away = spread * Math.sqrt(scatter(n + 0.11));
      const speed = out * (0.4 + scatter(n + 0.23) * 0.9);
      const wide = size * (0.7 + scatter(n + 0.37) * 0.6);
      this.puffs.add({
        kind,
        at: new Vector3(at.x + Math.cos(angle) * away, at.height + (scatter(n + 0.41) - 0.3) * size * 0.6, at.y + Math.sin(angle) * away),
        move: new Vector3(Math.cos(angle) * speed + (way?.x ?? 0), up * (0.5 + scatter(n + 0.53)), Math.sin(angle) * speed + (way?.y ?? 0)),
        life: life * (0.65 + scatter(n + 0.67) * 0.7),
        from: wide,
        to: wide * grow,
        colour: shade,
        strength,
        lift,
        delay: delay + over * (i / many),
      });
    }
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

  /** A wave spreading over an area, of force, rime, dust, fire or water. */
  wave(at: Point, colour: string, radius: number, delay = 0, kind: WaveKind = 'power'): void {
    const { effect, surface } = this.add(at, kind === 'frost' ? 2.6 : kind === 'water' ? 0.9 : 0.62, delay);
    if (delay === 0) this.lamps.flash(at, 45, colour, Math.min(1.3, radius / 100), 0.5);
    const { part, material } = surface(SHEET, waveMaterial(colour, kind, scatter(this.seed++)));
    part.position.y = 2 + (this.seed % 7) * 0.12;
    part.scale.set(radius * 1.05, 1, radius * 1.05);
    effect.update = (t) => (material.uniforms.t.value = t);
    const low = { ...at, height: 6 };
    const count = Math.min(26, Math.ceil(radius / 7));
    if (kind === 'frost') this.cloud('mist', low, '#a9d4ea', { count, spread: radius * 0.8, out: radius * 0.4, up: 8, size: 17, life: 1.3, strength: 0.5, delay });
    if (kind === 'dust') this.cloud('smoke', low, '#4d443a', { count, spread: radius * 0.35, out: radius * 2, up: 22, size: 13, grow: 2.4, life: 0.9, strength: 0.55, delay });
    if (kind === 'fire') this.cloud('flame', low, '#ff8a34', { count, spread: radius * 0.4, out: radius * 1.7, up: 34, size: 13, life: 0.55, strength: 0.8, delay });
    if (kind === 'water') this.cloud('mist', low, '#7fb4ba', { count, spread: radius * 0.7, out: radius * 0.5, up: 40, size: 9, life: 0.7, strength: 0.55, delay });
  }

  /** Light streaming upwards, with motes rising in it. */
  column(at: Point, colour: string, radius: number, height = 110): void {
    const { effect, surface } = this.add(at, 0.95);
    this.lamps.flash(at, 60, colour, 0.9, 0.8);
    const { part, material } = surface(COLUMN, shaftMaterial(colour, scatter(this.seed++)));
    part.position.y = height / 2;
    effect.update = (t) => {
      const size = radius * (0.8 + t * 0.35);
      part.scale.set(size, height, size);
      material.uniforms.t.value = t;
    };
    this.cloud('glow', { ...at, height: 6 }, colour, { count: Math.min(26, 8 + radius / 4), spread: radius, up: height * 1.1, size: 2.4, grow: 0.5, life: 0.9, over: 0.3 });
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

  /** A ball of fire, rolling up into smoke. */
  blast(at: Point, radius: number): void {
    this.lamps.flash(at, 40, '#ff8a3c', 1.1, 0.45);
    this.stain('crater', at, radius * 0.9);
    this.wave(at, '#ff8a3c', radius, 0, 'fire');
    const middle = { ...at, height: 16 };
    const count = Math.min(30, 9 + radius / 6);
    this.cloud('smoke', middle, '#1d1a19', { count: count * 0.6, spread: radius * 0.3, out: radius * 0.8, up: 60, size: radius * 0.22, grow: 2.2, life: 1.3, strength: 0.7, lift: 16, delay: 0.08 });
    this.cloud('flame', middle, '#ff8a30', { count, spread: radius * 0.2, out: radius * 1.7, up: 80, size: radius * 0.24, grow: 1.7, life: 0.6 });
    this.burst(at, '#ffb35c', 10, 90);
  }

  /** The air torn by a blade across the front of a figure, or all round it. */
  slash(at: Point, facing: number, reach: number, height: number, whole = false, colour = '#ffc58a'): void {
    const { effect, surface } = this.add(at, whole ? 0.46 : 0.27);
    const parts = (whole ? [0, 1, 2] : [0]).flatMap((i) => [
      // The cut, and a thinner wisp trailing outside it.
      { i, shape: SLASH, out: 1, faint: 0.85, lag: 0 },
      { i, shape: THREAD, out: 1.09, faint: 0.4, lag: 0.2 },
    ]).map(({ i, shape, out, faint, lag }) => {
      const { part, material } = surface(shape, sweepMaterial(colour, scatter(this.seed++), faint));
      // Tilted, so it reads as a cut and not a ring.
      part.rotation.order = 'YXZ';
      part.rotation.x = whole ? 0.06 + i * 0.05 : 0.3;
      return { part, material, turn: (i * Math.PI * 2) / 3 + lag, out };
    });
    effect.update = (t) => {
      const swept = 1 - (1 - t) ** 3;
      for (const { part, material, turn, out } of parts) {
        part.position.y = height;
        part.rotation.y = -facing + turn + (whole ? swept * 5 : -1.5 + swept * 1.9);
        part.scale.set(reach * out, 1, reach * out);
        material.uniforms.t.value = t;
      }
    };
  }

  /** Lightning between two places in the air, jagged and forked by `wild`. Without that, a streak that thins out behind. */
  beam(from: Spot, to: Spot, colour: string, { wild = 0, thick = 2, life = 0.22, delay = 0, bend = 0 } = {}): void {
    const seed = (this.seed++ * 17) % 997;
    const [start, end] = [new Vector3(from.x, from.height, from.y), new Vector3(to.x, to.height, to.y)];
    if (wild === 0) return this.ribbons.streak(start, end, new Color(colour), { thick, life, delay, seed, bend });
    if (life < 0.4) this.lamps.flash(to, 40, colour, 0.7, life);
    this.ribbons.bolt(start, end, new Color(colour), { wild, thick, life, delay, seed });
    if (thick > 0.9) this.cloud('glow', to, colour, { count: 1, size: thick * 13, grow: 0.6, life: life * 0.9, strength: 0.7, delay });
  }

  /** Darts of wind flying out from one place in a wedge, spreading as they go. Those they reach at `struck` are blown at. */
  gust(at: Spot, facing: number, degrees: number, reach: number, colour: string, struck: Point[]): void {
    const half = (degrees * Math.PI) / 360;
    const CROSSING = 0.2; // Seconds from one end to the other.
    const [lines, parts] = this.simple ? [5, 2] : [7, 3];
    for (let i = 0; i < lines; i++) {
      const aside = (i / (lines - 1)) * 2 - 1;
      const n = this.seed++ * 2.3;
      const angle = facing + aside * half * 0.94;
      const far = reach * (i % 2 ? 0.8 + scatter(n) * 0.12 : 0.94 + scatter(n) * 0.06);
      const height = at.height + (scatter(n + 0.4) - 0.5) * 16;
      const along = (t: number): Spot => ({ x: at.x + Math.cos(angle) * far * t, y: at.y + Math.sin(angle) * far * t, height: height - t * 8 });
      // Each part shows a little after the one before, so that the whole flies.
      for (let k = 0; k < parts; k++) {
        const middle = i === (lines - 1) / 2;
        this.beam(along(Math.max(0.06, k / parts - 0.08)), along((k + 1) / parts), middle ? '#86cfc2' : colour, { thick: (middle ? 4.2 : 2.6) * (1 + k * 0.2), life: 0.26, delay: (k / parts) * CROSSING, bend: 5 });
      }
    }
    const [x, y] = [Math.cos(facing), Math.sin(facing)];
    this.cloud('mist', at, '#6fb8ac', { count: 5, spread: 10, out: 40, up: 12, way: { x: x * 260, y: y * 260 }, size: 9, grow: 2.6, life: 0.42, strength: 0.5 });
    for (const spot of struck.slice(0, 8)) {
      this.burst(spot, '#e8fffb', 5, 60, (Math.min(1, Math.sqrt((spot.x - at.x) ** 2 + (spot.y - at.y) ** 2) / reach)) * CROSSING, 26);
    }
  }

  /** An iron chain pulled tight between two places. */
  chain(from: Spot, to: Spot, life: number): void {
    const { effect } = this.add({ x: 0, y: 0 }, life);
    const [start, end] = [new Vector3(from.x, from.height, from.y), new Vector3(to.x, to.height, to.y)];
    const count = Math.max(2, Math.ceil(start.distanceTo(end) / 5.4));
    const links = new InstancedMesh(LINK, IRON, count);
    links.frustumCulled = false;
    links.castShadow = true;
    effect.mesh.add(links);
    const way = new Quaternion().setFromUnitVectors(AHEAD, end.clone().sub(start).normalize());
    const place = new Matrix4();
    const quarter = new Quaternion().setFromAxisAngle(AHEAD, Math.PI / 2);
    const size = new Vector3();
    effect.update = (t) => {
      // It whips a little, and is gone from the far end first.
      for (let i = 0; i < count; i++) {
        const k = (i + 0.5) / count;
        const at = start.clone().lerp(end, k);
        at.y += Math.sin(k * 9 + t * 24) * 3 * (1 - t) * Math.sin(k * Math.PI);
        const turn = i % 2 ? way.clone().multiply(quarter) : way;
        links.setMatrixAt(i, place.compose(at, turn, size.setScalar(t > 0.6 && k > 1 - (t - 0.6) / 0.4 ? 0 : 1)));
      }
      links.instanceMatrix.needsUpdate = true;
    };
    effect.ended = () => links.dispose();
  }

  /** Crystals of ice, or broken rock, breaking out of the ground one after another along a strip. */
  spikes(from: Point, to: Point, width: number, colours: string[], height: number, stuff: 'ice' | 'rock' = 'ice', stands = 1.1): void {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const along = Math.atan2(to.y - from.y, to.x - from.x);
    const count = Math.ceil(length / (this.simple ? 17 : 11));
    const lean = new Quaternion();
    const shades = colours.map((c) => new Color(c));
    for (let i = 0; i < count; i++) {
      const n = this.seed++ * 2.3;
      const away = ((i + 0.3 + scatter(n + 4) * 0.8) / count) * length;
      const aside = (scatter(n) - 0.5) * width * 0.9;
      const at = new Vector3(from.x + Math.cos(along) * away - Math.sin(along) * aside, -1, from.y + Math.sin(along) * away + Math.cos(along) * aside);
      if (!this.isOpen({ x: at.x, y: at.z })) continue;
      // Tallest along the middle, and leaning the way it came.
      const tall = height * (0.45 + scatter(n + 3) * 0.75) * (1.15 - Math.abs(aside / width) * 0.9);
      lean.setFromEuler(new Euler((scatter(n + 1) - 0.5) * 0.8 + Math.sin(along) * 0.3, 0, (scatter(n + 2) - 0.5) * 0.8 - Math.cos(along) * 0.3));
      lean.multiply(new Quaternion().setFromAxisAngle(UP, scatter(n + 5) * 6));
      const delay = (away / Math.max(length, 1)) * 0.22;
      this.crystals.add(at, lean, tall * (0.15 + scatter(n + 6) * 0.07) + 1.2, tall, shades[i % shades.length]!, stuff, stands * (0.75 + scatter(n + 7) * 0.5), delay);
      if (i % 2) continue;
      const foot = { x: at.x, y: at.z, height: 5 };
      if (stuff === 'ice') this.cloud('mist', foot, '#b5dcef', { count: 1, up: 14, size: 13, grow: 2.2, life: 0.9, strength: 0.5, delay });
      else this.cloud('smoke', foot, '#4a4238', { count: 1, up: 20, size: 12, grow: 2.2, life: 0.8, strength: 0.5, delay });
    }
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
        this.cloud('smoke', { ...spot, height: 6 }, '#4d443a', { count: 3, spread: 14 + i * 5, out: 40, up: 30, size: 15, grow: 2.3, life: 0.9, strength: 0.6, delay: delay + i * 0.11 });
        if (side === 0 || i > 2) this.stain('crater', spot, 22 + i * 9, 5);
      }
    }
  }

  /** A flurry of arrows loosed all at once, spreading out as they go. */
  flurry(arrow: BufferGeometry, trail: BufferGeometry, at: Spot, facing: number, degrees: number, reach: number): void {
    const { effect } = this.add(at, 0.62);
    const air = wakeMaterial('#ffd9a8', 'air', 1);
    this.lamps.flash(at, 44, '#ffc27a', 1, 0.3);
    const wood = new MeshStandardMaterial({ vertexColors: true, emissive: '#6a4a22', roughness: 0.6 });
    effect.materials.push(wood);
    const count = 27;
    const half = (degrees * Math.PI) / 360;
    const shots = Array.from({ length: count }, (_, i) => {
      const n = this.seed++ * 7;
      const angle = facing + ((i + 0.5) / count - 0.5) * 2 * half;
      const part = new Mesh(arrow, wood);
      const streak = new Mesh(trail, air);
      streak.renderOrder = 5;
      part.rotation.set(0, -angle, 0, 'YZX');
      streak.scale.set(1.2, 1, 1.1);
      part.add(streak);
      part.scale.setScalar(1.25);
      effect.mesh.add(part);
      const far = reach * (0.74 + scatter(n) * 0.26);
      const end = { x: at.x + Math.cos(angle) * far, y: at.y + Math.sin(angle) * far };
      const start = scatter(n + 0.3) * 0.22;
      this.burst(end, i % 3 ? '#5d5348' : '#ffb35c', 3, 38, 0.62 * (start + 0.5), 3);
      return { part, streak, angle, far, start, high: 8 + scatter(n + 0.6) * 22 };
    });
    effect.update = (t) => {
      for (const { part, streak, angle, far, start, high } of shots) {
        const gone = Math.min(1, Math.max(0, (t - start) / 0.5));
        part.visible = t > start;
        part.position.set(Math.cos(angle) * far * gone, at.height * (1 - gone) + Math.sin(gone * Math.PI) * high + 3, Math.sin(angle) * far * gone);
        part.rotation.z = Math.atan2(Math.cos(gone * Math.PI) * Math.PI * high - at.height, far);
        // Stays stuck in the ground for a moment.
        streak.visible = gone < 1;
        if (gone === 1) part.rotation.z = -0.5;
      }
    };
  }

  /** Dark smoke rolling up and thinning. */
  smoke(at: Point, colour: string): void {
    this.cloud('smoke', { ...at, height: 18 }, colour, { count: 15, spread: 12, out: 38, up: 48, size: 13, grow: 2.2, life: 0.9, strength: 0.85, lift: 8 });
  }
}
