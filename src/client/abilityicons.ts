import type { AbilityId } from '../data/abilities';
import { painted, type Picture, type Stroke } from './paint';

// What is in the picture on each ability button, on a 48 by 48 square, back to front.

/** A blade from its base to its point, `wide` at the base. */
export function edge(x: number, y: number, tx: number, ty: number, wide: number): string {
  const long = Math.hypot(tx - x, ty - y);
  const [ux, uy] = [(tx - x) / long, (ty - y) / long];
  const [sx, sy] = [-uy * wide * 0.5, ux * wide * 0.5];
  const [nx, ny] = [x + ux * long * 0.84, y + uy * long * 0.84];
  return `M${x + sx} ${y + sy}L${nx + sx * 0.8} ${ny + sy * 0.8}L${tx} ${ty}L${nx - sx * 0.8} ${ny - sy * 0.8}L${x - sx} ${y - sy}Z`;
}

/** A dagger pointing from its grip to its point. */
export function dagger(x: number, y: number, tx: number, ty: number, wide: number, steel: 'steel' | 'bloodsteel' | 'hexsteel' | 'ice' = 'steel'): Stroke[] {
  const long = Math.hypot(tx - x, ty - y);
  const [ux, uy] = [(tx - x) / long, (ty - y) / long];
  const [gx, gy] = [x + ux * long * 0.27, y + uy * long * 0.27];
  return [
    { of: 'darkleather', path: `M${x} ${y}L${gx} ${gy}`, line: wide * 0.62 },
    { of: steel, path: edge(gx, gy, tx, ty, wide), deep: wide * 0.5 },
    { of: 'gold', path: `M${gx - uy * wide * 1.15} ${gy + ux * wide * 1.15}L${gx + uy * wide * 1.15} ${gy - ux * wide * 1.15}`, line: wide * 0.5 },
    { of: 'gold', path: `M${x} ${y}l0.01 0`, line: wide * 0.85 },
  ];
}

const arrow = (x: number, y: number, tx: number, ty: number): Stroke[] => {
  const long = Math.hypot(tx - x, ty - y);
  const [ux, uy] = [(tx - x) / long, (ty - y) / long];
  return [
    { of: 'wood', path: `M${x} ${y}L${tx - ux * 5} ${ty - uy * 5}`, line: 1.8 },
    { of: 'bone', path: edge(x + ux * 8, y + uy * 8, x - ux * 2, y - uy * 2, 5.5), deep: 1 },
    { of: 'steel', path: edge(tx - ux * 8, ty - uy * 8, tx, ty, 6.5), deep: 2.6 },
  ];
};

/** Broken ground along the bottom, with light coming up through it. */
const broken = (light: string): Stroke[] => [
  { of: 'shard', path: 'M0 48V36l8-4 9 3 7 5 8-6 9-1 7 4V48Z', deep: 4 },
  { light, path: 'M24 37l-4 4 3 7M24 37l5 4-1 7M20 41l-9 1-6 5M29 41l8 0 7 5M13 34l-6-3', soft: 3, line: 1.3, power: 1.3 },
  { of: 'shard', path: 'M10 29l5-3 3 5-5 3zM33 27l5 2-1 5-5-2zM21 23l3 1-1 4-3-1z', deep: 2 },
];

const SHIELD = 'M24 5l15 5v13c0 10-6 16-15 21C15 39 9 33 9 23V10Z';
const HEART = 'M24 42C6 29 6 18 11 12c4-5 11-4 13 3 2-7 9-8 13-3 5 6 5 17-13 30Z';

const PICTURES: Record<AbilityId | 'soothe' | 'callGuard' | 'mire' | 'recall', Picture> = {
  sweep: { behind: '#e02a18', from: [26, 20], rays: true, sparks: 12, strokes: [
    { light: '#ff5a2c', path: 'M4 38C8 14 26 4 46 10', soft: 5, line: 2.4, power: 0.8 },
    { of: 'steel', path: 'M8 5c10 3 23 17 32 33l-4 3C25 32 12 20 5 8Z', deep: 3.4 },
    { of: 'gold', path: 'M31 42l10-9', line: 3 },
    { of: 'darkleather', path: 'M38 38l7 8', line: 4 },
    { light: '#ffd9a0', path: 'M2 30C10 40 24 45 34 44', soft: 3, line: 1.1 },
  ] },
  stomp: { behind: '#e89a34', from: [24, 34], rays: true, sparks: 26, strokes: [
    { light: '#ffc861', path: 'M6 36h36', soft: 6, line: 3 },
    ...broken('#ffb63e').slice(0, 2),
    { of: 'steel', path: 'M17 2h13v17c2 4 9 4 12 9l1 5H15c-1-9 3-17 2-31Z', deep: 5 },
    { of: 'gold', path: 'M16.500 8h14M16.600 15h14.500M15 31.500h28', line: 1.8 },
  ] },
  guard: { behind: '#f0b040', from: [24, 22], rays: true, sparks: 10, strokes: [
    { light: '#ffc65a', path: SHIELD, soft: 5, power: 0.45 },
    { of: 'gold', path: SHIELD, deep: 2.4 },
    { of: 'steel', path: 'M24 8.500l12 4V23c0 8-5 13-12 17-7-4-12-9-12-17V12.500Z', deep: 9 },
    { of: 'gold', path: 'M24 13v21M17 20h14', line: 2 },
  ] },
  quake: { behind: '#f2a83c', from: [24, 30], rays: true, sparks: 30, strokes: [
    { light: '#ffd070', path: 'M19 0h10l2 36H17Z', soft: 5, power: 0.8 },
    ...broken('#ffc04a'),
    { light: '#fff0c0', path: 'M17 37h14', soft: 4, line: 3 },
  ] },
  blast: { behind: '#f0621c', from: [32, 16], rays: true, sparks: 26, strokes: [
    { light: '#ff7a26', path: 'M33 4c9 3 11 14 5 20-7 6-18 3-20-5 6 2 8-1 8-5 0-5 3-8 7-10Z', soft: 5, power: 0.7 },
    ...arrow(5, 44, 38, 11),
    { light: '#ffdc94', path: 'M38 11l0.01 0', soft: 5, line: 4 },
  ] },
  frost: { behind: '#58b6e4', from: [24, 26], sparks: 12, strokes: [
    { light: '#8fdcff', path: 'M12 42h24', soft: 6, line: 3, power: 0.7 },
    { of: 'ice', path: 'M9 44L4 27l6-7 7 9 1 15Z', deep: 4 },
    { of: 'ice', path: 'M30 44l2-19 7-8 5 10-4 17Z', deep: 4 },
    { of: 'ice', path: 'M15 45L16 16l8-13 8 14 0 28Z', deep: 6 },
    { light: '#e8fbff', path: 'M24 5v36M16 17l8 6 8-6', soft: 1.4, line: 0.5, power: 0.8 },
  ] },
  mend: { behind: '#7fc244', from: [24, 20], rays: true, sparks: 14, strokes: [
    { of: 'root', path: 'M24 46C23 36 24 30 25 22', line: 2.6 },
    { of: 'leaf', path: 'M25 25C25 12 29 6 38 3c2 11-2 19-13 22Z', deep: 5 },
    { of: 'leaf', path: 'M24 33C14 32 7 26 6 14c11 1 18 7 18 19Z', deep: 5 },
    { of: 'leaf', path: 'M25 37c3-8 9-12 18-11-1 8-7 13-18 11Z', deep: 4 },
    { light: '#dcff9c', path: 'M25 25L35 8M24 33L10 18M26 36l13-7', soft: 1.6, line: 0.6 },
  ] },
  storm: { behind: '#d8622a', from: [24, 40], sparks: 24, strokes: [
    { light: '#ff8a3a', path: 'M14 2L10 30M27 0l-3 32M42 4l-5 27', soft: 3, line: 1.6, power: 0.7 },
    ...arrow(15, 3, 11, 34), ...arrow(28, 7, 25, 43), ...arrow(42, 2, 37, 32),
    { light: '#ffc27a', path: 'M11 34l0.01 0M25 43l0.01 0M37 32l0.01 0', soft: 4, line: 2.6 },
  ] },
  chains: { behind: '#8896a4', from: [30, 16], sparks: 8, strokes: [
    { of: 'iron', path: 'M5 41c-2-3 1-6 4-9s6-3 8-1 1 5-2 8-7 5-10 2Z', line: 3.4 },
    { of: 'steel', path: 'M15 31c-2-3 1-6 4-9s6-3 8-1 1 5-2 8-7 5-10 2Z', line: 3.4 },
    { of: 'iron', path: 'M25 21c-2-3 1-6 4-9s6-3 8-1 1 5-2 8-7 5-10 2Z', line: 3.4 },
    { of: 'steel', path: 'M34 13C36 4 45 3 45 12c0 7-6 10-11 8', line: 3.2 },
    { of: 'steel', path: 'M37 15l-8 7 9 3Z', deep: 2.5 },
  ] },
  leap: { behind: '#e8a640', from: [32, 34], rays: true, sparks: 18, strokes: [
    { light: '#ffc860', path: 'M4 34C6 10 22 2 34 26', soft: 4, line: 2 },
    ...broken('#ffb040').slice(0, 2),
    { of: 'wood', path: 'M12 5l20 27', line: 3 },
    { of: 'steel', path: 'M22 32c4-9 12-13 22-12-2 8-6 15-15 19-2-1-5-4-7-7Z', deep: 4 },
  ] },
  bloodrage: { behind: '#c81a10', from: [24, 26], rays: true, sparks: 14, strokes: [
    { light: '#ff3420', path: 'M24 4c9 12 14 18 14 25a14 14 0 0 1-28 0C10 22 15 16 24 4Z', soft: 5, power: 0.35 },
    { of: 'blood', path: 'M24 4c9 12 14 18 14 25a14 14 0 0 1-28 0C10 22 15 16 24 4Z', deep: 11 },
    { light: '#ffb0a0', path: 'M17 28c0-4 2-8 4-11', soft: 1.5, line: 1.5, power: 0.8 },
    { of: 'blood', path: 'M7 12l0.01 0M41 10l0.01 0M43 40l0.01 0M5 39l0.01 0', line: 4 },
  ] },
  sunder: { behind: '#e2601c', from: [30, 34], rays: true, sparks: 22, strokes: [
    ...broken('#ff8a30').slice(0, 2),
    { of: 'wood', path: 'M4 7l28 26', line: 3.4 },
    { of: 'steel', path: 'M22 36c-2-12 5-22 18-24 5 10 4 20-6 30-4-1-9-3-12-6Z', deep: 5 },
    { of: 'iron', path: 'M26 24l9 9', line: 5 },
    { light: '#ffc070', path: 'M24 38c4 3 8 5 12 4', soft: 3, line: 1.6 },
  ] },
  flicker: { behind: '#c8406a', from: [34, 14], sparks: 10, strokes: [
    { light: '#ff6d96', path: 'M2 44L30 18M2 34l18-14M14 46l18-19', soft: 2.6, line: 1.2, power: 0.9 },
    ...dagger(10, 40, 43, 5, 7),
  ] },
  knives: { behind: '#b04a78', from: [24, 24], rays: true, sparks: 10, strokes: [
    { light: '#ff8fb4', path: 'M24 4a20 20 0 1 1-0.100 0', soft: 2.4, line: 0.8, power: 0.7 },
    ...dagger(20, 20, 4, 4, 5), ...dagger(28, 20, 44, 4, 5), ...dagger(20, 28, 4, 44, 5), ...dagger(28, 28, 44, 44, 5),
  ] },
  vanish: { behind: '#7a62b8', from: [24, 16], sparks: 6, strokes: [
    { of: 'dusk', path: 'M24 3c11 0 14 9 15 18l5 25H4L9 21C10 12 13 3 24 3Z', deep: 9 },
    { of: 'void', path: 'M24 9c7 0 9 6 9 12s-4 11-9 14c-5-3-9-8-9-14s2-12 9-12Z', deep: 3 },
    { light: '#d2a8ff', path: 'M19 21l3 1M29 21l-3 1', soft: 2, line: 1.3, power: 1.3 },
    { light: '#8a70d0', path: 'M2 40c10-6 16 4 26-1s12-1 18-4', soft: 5, line: 2, power: 0.35 },
  ] },
  cuts: { behind: '#b81c1c', from: [24, 24], sparks: 20, strokes: [
    ...dagger(9, 42, 38, 9, 6, 'bloodsteel'),
    { light: '#ff4a3a', path: 'M5 9C18 15 32 28 43 43', soft: 3, line: 1.8 },
    { light: '#ff7a64', path: 'M3 25c14-2 28 0 42 5', soft: 2.4, line: 1.3 },
    { light: '#ff5a48', path: 'M42 5C35 18 24 34 10 45', soft: 2.6, line: 1.4 },
  ] },
  fork: { behind: '#3c78d0', from: [24, 20], sparks: 12, strokes: [
    { light: '#7cc8ff', path: 'M26 0l-8 14 7 2-10 14 6 1-9 16M25 16l10 7-4 4 11 9-3 4 5 7M21 31l6 6-3 4 3 6', soft: 4, line: 1.7, power: 1.1 },
    { light: '#c8ecff', path: 'M18 14L8 19l-5 9M35 23l9-4', soft: 2, line: 0.8 },
  ] },
  field: { behind: '#3a86cc', from: [24, 30], sparks: 14, strokes: [
    { of: 'stone', path: 'M3 34a21 10 0 1 0 42 0a21 10 0 1 0-42 0Z', deep: 4 },
    { light: '#7cd0ff', path: 'M5 33a19 8.500 0 1 0 38 0a19 8.500 0 1 0-38 0Z', soft: 3, line: 1.2 },
    { light: '#a8e4ff', path: 'M10 35l3-15 5 6 3-19 6 14 4-8 3 14 4-3 1 11', soft: 3, line: 1.3 },
  ] },
  blink: { behind: '#4a9ce0', from: [30, 20], rays: true, sparks: 18, strokes: [
    { light: '#66b4f4', path: 'M4 44C10 34 16 28 24 24M3 34c6-5 10-7 16-9M13 46c4-7 8-11 14-15', soft: 3, line: 1.4, power: 0.8 },
    { light: '#b4e4ff', path: 'M31 2l3 14 13 3-13 4-3 15-4-15-12-4 12-3Z', soft: 4, power: 0.8 },
  ] },
  tempest: { behind: '#4672b0', from: [24, 30], sparks: 8, strokes: [
    { light: '#8cd0ff', path: 'M17 20l-5 12 6 1-6 14M31 20l-4 9 6 2-6 16M41 20l-3 9 4 1-4 10', soft: 3.4, line: 1.4, power: 1.1 },
    { of: 'cloud', path: 'M7 25C-1 24 1 13 8 13 9 4 20 1 25 7c6-5 15-1 15 6 8 1 8 12 0 12Z', deep: 8 },
  ] },
  thorns: { behind: '#86a83c', from: [26, 22], sparks: 6, strokes: [
    { of: 'root', path: 'M2 45C16 44 14 28 24 24S36 14 45 3', line: 4.4 },
    { of: 'root', path: 'M4 22c9 0 10 9 18 11s14 6 22 13', line: 3 },
    { of: 'bone', path: 'M13 37L8 28l9 5ZM22 26L16 15l10 8ZM33 18L30 6l8 8ZM18 38l9 7-4-11ZM30 23l13 4-10-8ZM11 24l5-7 0 10ZM33 36l8-5-4 9Z', deep: 1.6 },
  ] },
  regrowth: { behind: '#5fae3a', from: [24, 34], rays: true, sparks: 16, strokes: [
    { of: 'shard', path: 'M3 48c3-9 12-10 21-10s18 1 21 10Z', deep: 4 },
    { of: 'leaf', path: 'M24 27C10 27 6 17 7 7c12 0 18 7 17 20Z', deep: 5 },
    { of: 'leaf', path: 'M24 32c0-11 7-16 18-16 0 11-7 17-18 16Z', deep: 5 },
    { of: 'root', path: 'M24 42V26', line: 2.6 },
    { light: '#d8ffa0', path: 'M24 27L10 10M24 32l15-13', soft: 1.6, line: 0.6 },
    { light: '#baff70', path: 'M14 40h20', soft: 4, line: 1.4, power: 0.7 },
  ] },
  treants: { behind: '#7a9c3c', from: [24, 16], sparks: 6, strokes: [
    { of: 'root', path: 'M18 47c2-8 1-12 0-18l-8-7 2-2 8 4 2-8h4l2 9 8-5 1 3-8 7c-1 6 0 10 3 17Z', deep: 4 },
    { of: 'moss', path: 'M8 21C0 17 5 7 12 8 14 0 25-1 28 5c8-3 15 5 11 11 3 6-4 10-9 6-6 4-12 3-15-1-2 2-5 2-7 0Z', deep: 6 },
    { light: '#ffcf60', path: 'M20.500 31l2 1M28 31l-2 1', soft: 1.8, line: 1.4, power: 1.2 },
  ] },
  roots: { behind: '#7d8c38', from: [24, 40], sparks: 8, strokes: [
    { of: 'root', path: 'M9 48C8 34 17 32 15 20 14 13 8 14 9 20', line: 4.6 },
    { of: 'root', path: 'M38 48C41 36 32 33 35 22c2-7 8-5 7 1', line: 4.6 },
    { of: 'root', path: 'M23 48c-3-16 6-20 4-33C26 6 17 7 19 15', line: 5.6 },
    { of: 'shard', path: 'M0 48v-7l10-3 9 4 9-3 10 3 10-3v9Z', deep: 3 },
  ] },
  soothe: { behind: '#6fc04a', from: [24, 22], rays: true, sparks: 14, strokes: [
    { light: '#a4f070', path: HEART, soft: 5, power: 0.35 },
    { of: 'emerald', path: HEART, deep: 9 },
    { light: '#eaffd0', path: 'M13 20c0-4 2-6 5-6', soft: 1.6, line: 1.6, power: 0.8 },
  ] },
  callGuard: { behind: '#7a62c8', from: [24, 26], sparks: 8, strokes: [
    { of: 'steel', path: 'M10 24C10 11 16 4 24 4s14 7 14 20v8l-6 4v10H16V36l-6-4Z', deep: 9 },
    { of: 'void', path: 'M13 22h22v4l-9 1v13h-4V27l-9-1Z', deep: 1.6 },
    { light: '#b898ff', path: 'M15.500 24.200h6M26.500 24.200h6', soft: 2.4, line: 1.7, power: 1.3 },
    { of: 'gold', path: 'M24 4v14', line: 2.4 },
  ] },
  mire: { behind: '#3f8fae', from: [24, 28], sparks: 8, strokes: [
    { light: '#5fc4e8', path: 'M4 30c4-13 36-14 41-1 3 11-31 17-33 4-1-8 21-10 23-3 1 5-13 7-13 1', soft: 3.4, line: 2.2, power: 0.75 },
    { of: 'stone', path: 'M8 42l5-4 6 3-3 5H9ZM36 40l5-2 4 4-3 4h-6Z', deep: 2 },
    { light: '#d8f6ff', path: 'M7 26c6-8 24-10 33-3', soft: 1.6, line: 0.8 },
  ] },
  recall: { behind: '#8a5ad8', from: [24, 24], rays: true, sparks: 18, strokes: [
    { of: 'stone', path: 'M24 4a20 20 0 1 1-0.100 0ZM24 11a13 13 0 1 0 0.100 0Z', deep: 3 },
    { light: '#b48cff', path: 'M24 7.500a16.500 16.500 0 1 1-0.100 0', soft: 2.6, line: 0.9 },
    { light: '#c9a4ff', path: 'M33 24c0-8-14-9-15-1-1 6 9 7 9 2', soft: 3.4, line: 1.6 },
  ] },
};

export const abilityIcon = (id: keyof typeof PICTURES): HTMLCanvasElement => painted(id, PICTURES[id]);
