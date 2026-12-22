import {
  AdditiveBlending,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type BufferGeometry,
} from 'three';
import type { Point } from '../../data/level';
import { scatter } from './scatter';

/** Passing sights: rings, flashes and sparks. Each removes itself when it is over. */
interface Effect {
  mesh: Group;
  materials: MeshBasicMaterial[];
  /** Negative while waiting to start. */
  age: number;
  life: number;
  update(t: number): void;
}

const flat = (g: BufferGeometry) => g.rotateX(-Math.PI / 2);
// All are one unit across, and stretched to size.
const RING = flat(new RingGeometry(0.93, 1, 56));
const DISC = flat(new CircleGeometry(1, 48));
const COLUMN = new CylinderGeometry(1, 1, 1, 28, 1, true);
const SPARK = new IcosahedronGeometry(1, 0);
const SLASH = flat(new RingGeometry(0.45, 1, 20, 1, -1.05, 2.1));

export class Effects {
  readonly group = new Group();
  private list: Effect[] = [];

  clear(): void {
    for (const effect of this.list) this.remove(effect);
    this.list = [];
  }

  update(dt: number): void {
    this.list = this.list.filter((effect) => {
      effect.age += dt;
      if (effect.age >= effect.life) {
        this.remove(effect);
        return false;
      }
      effect.mesh.visible = effect.age >= 0;
      if (effect.age >= 0) effect.update(effect.age / effect.life);
      return true;
    });
  }

  private remove({ mesh, materials }: Effect): void {
    this.group.remove(mesh);
    for (const material of materials) material.dispose();
  }

  private add(at: Point, life: number, delay = 0) {
    const mesh = new Group();
    mesh.position.set(at.x, 0, at.y);
    const effect: Effect = { mesh, materials: [], age: -delay, life, update: () => {} };
    mesh.visible = false;
    this.group.add(mesh);
    this.list.push(effect);
    const piece = (shape: BufferGeometry, color: string, bright = false) => {
      const material = new MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        ...(bright ? { blending: AdditiveBlending } : {}),
      });
      const part = new Mesh(shape, material);
      effect.materials.push(material);
      mesh.add(part);
      return { part, material };
    };
    return { effect, piece };
  }

  /** A ring closing in on a chosen place. */
  mark(at: Point, colour: string): void {
    const { effect, piece } = this.add(at, 0.4);
    const { part, material } = piece(RING, colour);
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
    const ring = piece(RING, colour);
    const disc = piece(DISC, colour);
    ring.part.position.y = 3;
    disc.part.position.y = 2;
    effect.update = (t) => {
      const size = radius * (0.35 + 0.65 * Math.sqrt(t));
      ring.part.scale.set(size, 1, size);
      disc.part.scale.set(size, 1, size);
      ring.material.opacity = 1 - t;
      disc.material.opacity = (1 - t) * 0.35;
    };
  }

  /** A column of light. */
  column(at: Point, colour: string, radius: number, height = 110): void {
    const { effect, piece } = this.add(at, 0.8);
    const { part, material } = piece(COLUMN, colour, true);
    part.position.y = height / 2;
    effect.update = (t) => {
      const size = radius * (1 - t * 0.5);
      part.scale.set(size, height, size);
      material.opacity = 0.6 * (1 - t);
    };
  }

  /** Bits thrown up and falling back. */
  burst(at: Point, colour: string, count: number, power: number, delay = 0, height = 20): void {
    const { effect, piece } = this.add(at, 0.6, delay);
    const bits = Array.from({ length: count }, (_, i) => {
      const n = at.x + at.y * 3 + i * 7;
      const angle = scatter(n) * Math.PI * 2;
      const speed = power * (0.4 + scatter(n + 1) * 0.6);
      return { ...piece(SPARK, colour), angle, speed, up: power * (0.6 + scatter(n + 2) * 0.8), size: 2 + scatter(n + 3) * 3.4 };
    });
    effect.update = (t) => {
      for (const { part, material, angle, speed, up, size } of bits) {
        part.position.set(Math.cos(angle) * speed * t, Math.max(1, height + up * t - up * 1.9 * t * t), Math.sin(angle) * speed * t);
        part.scale.setScalar(size * (1 - t * 0.6));
        material.opacity = 1 - t * t;
      }
    };
  }

  /** A ball of fire. */
  blast(at: Point, radius: number): void {
    const { effect, piece } = this.add(at, 0.35);
    const outer = piece(SPARK, '#ff8a3c');
    const inner = piece(SPARK, '#ffe9a8');
    effect.update = (t) => {
      const size = radius * (0.3 + 0.55 * Math.sqrt(t));
      outer.part.scale.set(size, size * 0.7, size);
      inner.part.scale.set(size * 0.7, size * 0.6, size * 0.7);
      outer.material.opacity = (1 - t) * 0.6;
      inner.material.opacity = 1 - t;
    };
  }

  /** The track of a blade across the front of a figure. */
  slash(at: Point, facing: number, reach: number, height: number, whole = false): void {
    const { effect, piece } = this.add(at, whole ? 0.4 : 0.2);
    const parts = whole ? [0, 1, 2].map((i) => ({ turn: (i * Math.PI * 2) / 3, ...piece(SLASH, '#ffffff') })) : [{ turn: 0, ...piece(SLASH, '#ffffff') }];
    effect.update = (t) => {
      for (const { part, material, turn } of parts) {
        part.position.y = height;
        part.rotation.y = -facing + turn + (whole ? t * 5 : 0.7 - t * 1.4);
        part.scale.set(reach, 1, reach);
        material.opacity = (1 - t) * 0.5;
      }
    };
  }
}
