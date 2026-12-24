import { BufferAttribute, BufferGeometry, Color } from 'three';
import { monsterType, type MonsterTypeId } from '../../data/units';
import { setOf } from '../../data/waves';

// The same monsters come back every ten waves, in other colours and a little larger or smaller.

export interface Wash {
  /** Everything is drawn towards this, keeping what was light light and what was dark dark. */
  colour: string;
  /** How far, from 0 to 1. */
  much: number;
  /** What shone by itself now shines like this. */
  glow: string;
  /** Multiplies how light it is. */
  light: number;
}

export interface Dress {
  /** Goes before the monster's own name. */
  name: string;
  size: number;
  /** Left out for a monster as it was made. */
  wash?: Wash;
}

/** One for each set of ten waves. */
export const DRESSES: Dress[] = [
  { name: '', size: 1 },
  { name: 'Frozen', size: 1.08, wash: { colour: '#6ea6cf', much: 0.8, glow: '#7fd4ff', light: 1.35 } },
  { name: 'Blighted', size: 0.93, wash: { colour: '#79a03c', much: 0.78, glow: '#c6ff3a', light: 1.15 } },
  { name: 'Shadow', size: 1.12, wash: { colour: '#7650b8', much: 0.8, glow: '#d05cff', light: 0.72 } },
  { name: 'Burning', size: 1.18, wash: { colour: '#d9791f', much: 0.82, glow: '#ffd23a', light: 1.2 } },
];
/** The last of all is like no other, a hero's own dragon included. */
const LAST: Dress = { name: '', size: 1.85, wash: { colour: '#59506e', much: 0.9, glow: '#ff3a5c', light: 0.8 } };

export function dressOf({ type, wave }: { type: MonsterTypeId; wave: number }): Dress {
  if (type === 'dragon') return LAST;
  // Every boss has a look of its own, and only grows.
  if (monsterType(type).boss) return { name: '', size: 1 + setOf(wave) * 0.08 };
  return DRESSES[setOf(wave) % DRESSES.length]!;
}

/** What to call a monster. */
export function titleOf(monster: { type: MonsterTypeId; wave: number }): string {
  const { name } = monsterType(monster.type);
  const dress = dressOf(monster).name;
  return dress ? `${dress} ${name.toLowerCase()}` : name;
}

const brightness = ({ r, g, b }: Color) => r * 0.2126 + g * 0.7152 + b * 0.0722;
/** A colour as bright as white, so that it can be dimmed to match any other. */
const pure = (colour: string) => {
  const c = new Color(colour);
  return c.multiplyScalar(1 / brightness(c));
};

export function recoloured(shape: BufferGeometry, { colour, much, glow, light }: Wash): BufferGeometry {
  const g = new BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) g.setAttribute(name, attribute);
  g.setIndex(shape.index);
  const from = shape.getAttribute('color');
  const feel = shape.getAttribute('feel');
  const paint = new Float32Array(from.count * 3);
  const [body, shine] = [pure(colour), pure(glow)];
  const own = new Color();
  const washed = new Color();
  for (let i = 0; i < from.count; i++) {
    own.fromBufferAttribute(from as BufferAttribute, i);
    const shines = feel.getW(i) > 0.05;
    washed.copy(shines ? shine : body).multiplyScalar(brightness(own));
    own.lerp(washed, shines ? 0.95 : much).multiplyScalar(shines ? 1 : light);
    paint.set([Math.min(1, own.r), Math.min(1, own.g), Math.min(1, own.b)], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(paint, 3));
  return g;
}
