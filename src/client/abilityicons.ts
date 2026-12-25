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
  volley: { behind: '#e0702c', from: [6, 24], rays: true, sparks: 18, strokes: [
    { light: '#ff9a4a', path: 'M4 24L46 3C48 14 48 34 46 45Z', soft: 6, power: 0.3 },
    ...arrow(8, 21, 38, 4), ...arrow(9, 23, 45, 14), ...arrow(9, 24, 47, 25), ...arrow(9, 26, 45, 35), ...arrow(8, 28, 37, 44),
  ] },
  frost: { behind: '#58b6e4', from: [24, 26], sparks: 12, strokes: [
    { light: '#8fdcff', path: 'M12 42h24', soft: 6, line: 3, power: 0.7 },
    { of: 'ice', path: 'M9 44L4 27l6-7 7 9 1 15Z', deep: 4 },
    { of: 'ice', path: 'M30 44l2-19 7-8 5 10-4 17Z', deep: 4 },
    { of: 'ice', path: 'M15 45L16 16l8-13 8 14 0 28Z', deep: 6 },
    { light: '#e8fbff', path: 'M24 5v36M16 17l8 6 8-6', soft: 1.4, line: 0.5, power: 0.8 },
  ] },
  farshot: { behind: '#7a9a5c', from: [36, 14], rays: true, sparks: 8, strokes: [
    { of: 'wood', path: 'M9 5C24 9 39 24 43 39', line: 3.4 },
    { light: '#ffe9b0', path: 'M9 5L13 35 43 39', soft: 1.2, line: 0.8 },
    ...arrow(12, 36, 44, 4),
    { light: '#d8ffa8', path: 'M44 4l0.01 0', soft: 5, line: 4 },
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
  whirlwind: { behind: '#e05a1c', from: [24, 24], rays: true, sparks: 24, strokes: [
    { light: '#ff8a3a', path: 'M24 3C37 3 46 13 45 25M24 45C11 45 2 35 3 23', soft: 4, line: 3.4 },
    { light: '#ffd0a0', path: 'M24 10c9 0 15 7 14 15M24 38c-9 0-15-7-14-15', soft: 2.4, line: 1.6 },
    { of: 'wood', path: 'M12 36L36 12', line: 3 },
    { of: 'steel', path: 'M27 11c4-7 11-9 17-7 2 6 0 13-7 17-1-4-5-9-10-10ZM21 37c-4 7-11 9-17 7-2-6 0-13 7-17 1 4 5 9 10 10Z', deep: 4 },
  ] },
  flicker: { behind: '#c8406a', from: [34, 14], sparks: 10, strokes: [
    { light: '#ff6d96', path: 'M2 44L30 18M2 34l18-14M14 46l18-19', soft: 2.6, line: 1.2, power: 0.9 },
    ...dagger(10, 40, 43, 5, 7),
  ] },
  knives: { behind: '#b04a78', from: [24, 24], rays: true, sparks: 10, strokes: [
    { light: '#ff8fb4', path: 'M24 4a20 20 0 1 1-0.100 0', soft: 2.4, line: 0.8, power: 0.7 },
    ...dagger(20, 20, 4, 4, 5), ...dagger(28, 20, 44, 4, 5), ...dagger(20, 28, 4, 44, 5), ...dagger(28, 28, 44, 44, 5),
  ] },
  evasion: { behind: '#7a62b8', from: [24, 16], sparks: 6, strokes: [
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
  ball: { behind: '#3a86d8', from: [24, 24], rays: true, sparks: 26, strokes: [
    { light: '#6fc4ff', path: 'M24 24L4 5l9 4-3-7M24 24L45 7l-3 9 5 3M24 24L6 44l2-9-6-1M24 24l19 19-9-2 1 6', soft: 3, line: 1.8 },
    { light: '#4aa8ff', path: 'M24 9a15 15 0 1 1-0.100 0', soft: 6, power: 0.55 },
    { light: '#e6f6ff', path: 'M24 16a8 8 0 1 1-0.100 0', soft: 5, power: 0.9 },
    { light: '#ffffff', path: 'M14 20l7 2-3 5 9-2-2 7 9-5', soft: 1.6, line: 1.1 },
  ] },
  tangle: { behind: '#8a6a34', from: [24, 30], sparks: 8, strokes: [
    { of: 'basalt', path: 'M0 40h48v8H0Z', deep: 2 },
    { of: 'root', path: 'M2 40C10 24 16 44 24 30S38 40 46 24', line: 5 },
    { of: 'root', path: 'M3 28C12 38 18 18 27 26s12 14 19 8', line: 4 },
    { of: 'root', path: 'M8 46C10 30 4 20 12 10c4-5 10-1 7 4M34 46c4-12-4-20 2-32 3-6 10-4 8 2', line: 3.6 },
    { of: 'leaf', path: 'M19 14c2-5 6-6 9-5-1 4-4 7-9 5ZM36 14c-4-2-5-6-4-9 4 1 6 4 4 9Z', deep: 2 },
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
  // --- Wyrmsworn ---
  cinder: { behind: '#f05a18', from: [30, 28], rays: true, sparks: 26, strokes: [
    { light: '#ff7a26', path: 'M3 14C16 6 38 12 45 40 34 26 20 20 3 14Z', soft: 5, power: 0.8 },
    { of: 'iron', path: 'M12 45L34 9l8-6-2 10-21 34Z', deep: 4 },
    { light: '#ffb35c', path: 'M17 42L38 8', soft: 2, line: 1.2, power: 1.2 },
    { of: 'bone', path: 'M9 34l14 10', line: 3 },
  ] },
  challenge: { behind: '#e0561c', from: [24, 24], rays: true, sparks: 14, strokes: [
    { light: '#ff7a2a', path: SHIELD, soft: 6, power: 0.5 },
    { of: 'iron', path: SHIELD, deep: 6 },
    { of: 'bone', path: 'M14 13l7 9-6-2ZM34 13l-7 9 6-2ZM15 28l18 0-3 7-3-4-3 5-3-5-3 4Z', deep: 1.6 },
    { light: '#ffa04a', path: 'M17 22l4 2M31 22l-4 2', soft: 2.4, line: 1.8, power: 1.4 },
  ] },
  scales: { behind: '#c8401c', from: [24, 30], sparks: 14, strokes: [
    { light: '#ff7a2a', path: 'M2 46h44M6 30h36M4 15h40', soft: 5, line: 2, power: 0.7 },
    ...[[12, 6], [24, 6], [36, 6], [6, 18], [18, 18], [30, 18], [42, 18], [12, 30], [24, 30], [36, 30]].map(([x, y]): Stroke => ({ of: 'bloodsteel', path: `M${x! - 6} ${y! - 4}h12v8l-6 9-6-9Z`, deep: 4 })),
  ] },
  dragon: { behind: '#ff5a14', from: [34, 30], rays: true, sparks: 24, strokes: [
    { of: 'bone', path: 'M17 17C12 10 6 7 1 8 8 11 9 17 13 23ZM23 14C21 7 16 2 9 1 14 6 15 11 18 18Z', deep: 2 },
    { of: 'bloodsteel', path: 'M12 21c5-9 15-9 22-3l12 7-3 5-13-1-4 3 14 2-3 6c-9 2-14 0-18-4-2 5-1 8 0 12H4c0-11 3-20 8-27Z', deep: 6 },
    { of: 'bone', path: 'M43 30l-2 5-2-5ZM37 29.500l-2 4-1.500-4Z', deep: 1 },
    { light: '#ffc040', path: 'M25 20l4 1.500', soft: 2.6, line: 2, power: 1.5 },
    { light: '#ff8a30', path: 'M32 33l14 1', soft: 4, line: 1.4 },
  ] },
  breath: { behind: '#ff5a14', from: [14, 24], rays: true, sparks: 34, strokes: [
    { light: '#ff5a18', path: 'M2 24C14 20 24 4 47 5 42 12 45 17 47 24 43 30 45 38 46 44 24 44 14 28 2 24Z', soft: 6, power: 0.22 },
    { light: '#ffc45a', path: 'M4 24C16 22 24 15 40 13M4 24c14 0 22 1 38 0M4 24c12 2 20 9 36 12M14 22c10-6 14-10 24-14M14 26c10 6 14 10 24 14', soft: 4, line: 1.8, power: 0.9 },
  ] },
  wings: { behind: '#c8481c', from: [24, 40], rays: true, sparks: 14, strokes: [
    ...[-1, 1].map((k): Stroke => ({ of: 'bloodsteel', path: `M24 32C${24 + k * 4} 18 ${24 + k * 10} 7 ${24 + k * 22} 4c${k * -2} 8 ${k * -2} 12 ${k * 1} 20l${k * -7} -2 ${k * -1} 9 ${k * -6} -3 ${k * -4} 9Z`, deep: 5 })),
    { of: 'bone', path: 'M24 32C20 18 14 9 3 5M24 32C28 18 34 9 45 5', line: 2 },
    { light: '#ffb35c', path: 'M8 44h32', soft: 5, line: 2 },
  ] },

  // --- Tidebreaker ---
  anchor: { behind: '#4aa0a0', from: [24, 34], rays: true, sparks: 18, strokes: [
    { light: '#9ff0ea', path: 'M4 42h40', soft: 5, line: 2 },
    { of: 'oldiron', path: 'M24 14v28', line: 5 },
    { of: 'oldiron', path: 'M14 17h20', line: 4 },
    { of: 'oldiron', path: 'M24 3a5 5 0 1 1-0.100 0', line: 3 },
    { of: 'oldiron', path: 'M7 27C8 38 15 43 24 44c9-1 16-6 17-17', line: 5 },
    { of: 'oldiron', path: 'M2 32l5-10 7 8ZM46 32l-5-10-7 8Z', deep: 2.6 },
  ] },
  undertow: { behind: '#2f8a98', from: [24, 32], sparks: 14, strokes: [
    { of: 'darkleather', path: 'M18 2h11v22c2 4 9 4 11 8l0 5H17c-1-8 2-14 1-35Z', deep: 5 },
    { of: 'ice', path: 'M10 47C4 38 9 31 16 34c-3-8 5-12 9-6-2 5 1 7 4 5 0 6 8 6 9 0 6 4 5 11 0 14Z', deep: 5 },
    { light: '#9ff0f4', path: 'M4 42c8-5 13 2 20-1s12-3 20 0', soft: 3, line: 1.3 },
  ] },
  swing: { behind: '#5f9a98', from: [20, 28], sparks: 8, strokes: [
    { light: '#9fe8e0', path: 'M4 12C20 2 42 8 45 32', soft: 4, line: 2.6 },
    { light: '#d8fffa', path: 'M9 19C21 11 36 16 38 34', soft: 3, line: 1.4 },
    { of: 'oldiron', path: 'M8 45L30 23', line: 4 },
    { of: 'oldiron', path: 'M21 14C32 13 39 20 39 31', line: 4.600 },
    { of: 'oldiron', path: 'M18 20l1-11 9 6ZM33 34l11-1-5-9Z', deep: 2 },
  ] },
  maelstrom: { behind: '#2a8fa0', from: [24, 24], sparks: 20, strokes: [
    { light: '#5cd0d8', path: 'M24 24c3-4 9 0 7 5-3 8-17 7-19-3C10 13 25 5 36 11c12 7 11 24 0 32M24 24c-3 4-9 0-7-5', soft: 4, line: 3 },
    { light: '#d8fffa', path: 'M31 29c-3 7-16 6-18-3C11 14 25 7 35 13', soft: 2, line: 1 },
    { of: 'void', path: 'M24 20a4 4 0 1 1-0.100 0', deep: 2 },
  ] },

  // --- Duskhunter ---
  heartseeker: { behind: '#d02a3a', from: [32, 18], rays: true, sparks: 16, strokes: [
    { of: 'blood', path: 'M30 32C18 24 18 15 22 11c4-4 9-2 10 3 2-5 8-6 11-2 4 5 1 13-13 20Z', deep: 7 },
    ...arrow(4, 45, 40, 8),
    { light: '#ffb0a8', path: 'M6 43L22 27', soft: 3, line: 1.2 },
  ] },
  mark: { behind: '#8a3ab8', from: [24, 24], rays: true, sparks: 10, strokes: [
    { light: '#d07aff', path: 'M24 7a17 17 0 1 1-0.100 0', soft: 3.4, line: 2.2 },
    { light: '#e8b8ff', path: 'M24 1v12M24 35v12M1 24h12M35 24h12', soft: 2.4, line: 1.8 },
    { of: 'bone', path: 'M16 19c0-10 16-10 16 0 0 4-2 5-2 8h-12c0-3-2-4-2-8Z', deep: 4 },
    { of: 'void', path: 'M20 20l0.01 0M28 20l0.01 0', line: 4 },
  ] },
  split: { behind: '#6a78a8', from: [10, 24], sparks: 8, strokes: [
    ...arrow(4, 26, 42, 5), ...arrow(4, 24, 46, 24), ...arrow(4, 22, 42, 43),
  ] },
  bloodmoon: { behind: '#c01c24', from: [26, 20], rays: true, sparks: 16, strokes: [
    { light: '#ff4a40', path: 'M26 5a16 16 0 1 1-0.100 0', soft: 6, power: 0.5 },
    { of: 'ruby', path: 'M26 5a16 16 0 1 1-0.100 0', deep: 12 },
    { of: 'void', path: 'M0 48V37l6-4 3 5 5-8 5 9 6-5 5 6 6-9 5 6 7-4v15Z', deep: 3 },
  ] },

  // --- Windlancer ---
  skewer: { behind: '#5ab0ac', from: [32, 16], rays: true, sparks: 12, strokes: [
    { light: '#b8fff2', path: 'M2 34L34 2M14 46L46 14', soft: 3, line: 1.4 },
    { of: 'wood', path: 'M3 45L30 18', line: 3 },
    { of: 'steel', path: edge(28, 20, 46, 2, 10), deep: 4 },
    { of: 'gold', path: 'M24 17l7 7', line: 3 },
  ] },
  tailwind: { behind: '#3f9a94', from: [18, 24], sparks: 10, strokes: [
    { light: '#a8fff0', path: 'M2 16h26c8 0 8-11 1-11-4 0-5 4-3 6M2 25h36c9 0 9 12 1 12-4 0-5-4-3-6M2 34h20c7 0 7 10 1 10-4 0-4-3-3-5', soft: 3, line: 2.2 },
    { of: 'steel', path: edge(18, 30, 46, 14, 5), deep: 2 },
  ] },
  frenzy: { behind: '#4aa89a', from: [40, 10], rays: true, sparks: 14, strokes: [
    ...[0, 1, 2].flatMap((i): Stroke[] => [
      { light: '#8ff5e6', path: `M${2 + i * 7} ${30 + i * 7}L${22 + i * 7} ${10 + i * 7}`, soft: 2.4, line: 1 },
      { of: 'steel', path: edge(8 + i * 7, 24 + i * 7, 27 + i * 8, 4 + i * 8, 6), deep: 2.4 },
    ]),
  ] },
  stormride: { behind: '#3aa0a0', from: [30, 14], rays: true, sparks: 20, strokes: [
    { light: '#8ff5e6', path: 'M3 42L17 26 13 21 32 17 27 11 45 5', soft: 4, line: 2.4, power: 1.2 },
    { of: 'steel', path: edge(24, 24, 46, 4, 8), deep: 3 },
    { light: '#d8fff8', path: 'M17 26l0.01 0M32 17l0.01 0M4 41l0.01 0', soft: 4, line: 4 },
  ] },

  // --- Frostweaver ---
  icelance: { behind: '#4aa8e0', from: [32, 16], rays: true, sparks: 16, strokes: [
    { light: '#9fdcf5', path: 'M2 46L30 18', soft: 4, line: 2 },
    { of: 'ice', path: 'M8 42L22 18 46 2 30 26Z', deep: 6 },
    { of: 'ice', path: 'M4 30l8-10 6 1-6 9ZM18 44l10-8 2-6-10 6Z', deep: 2.6 },
    { light: '#f0fcff', path: 'M10 40L44 4', soft: 1.4, line: 0.6 },
  ] },
  deepfreeze: { behind: '#3f98d0', from: [24, 24], sparks: 18, strokes: [
    { light: '#9fe0ff', path: 'M24 2v44M5 13l38 22M43 13L5 35', soft: 4, line: 2.2 },
    { of: 'ice', path: 'M24 2v44M5 13l38 22M43 13L5 35', line: 3 },
    { of: 'ice', path: 'M17 5l7 7 7-7M17 43l7-7 7 7M4 22l10-3-3-10M44 26l-10 3 3 10M44 22l-10-3 3-10M4 26l10 3-3 10', line: 2.2 },
  ] },
  gathering: { behind: '#3f86c8', from: [24, 40], sparks: 16, strokes: [
    { light: '#8fd4ff', path: 'M6 44h36', soft: 5, line: 2 },
    { of: 'ice', path: 'M4 44l3-10 5 10Z', deep: 2 },
    { of: 'ice', path: 'M13 44l4-20 6 20Z', deep: 3 },
    { of: 'ice', path: 'M24 44L32 4l12 40Z', deep: 5 },
    { light: '#f0fcff', path: 'M7 28L15 18 29 2', soft: 2, line: 1 },
  ] },
  winterbreath: { behind: '#58b0e0', from: [8, 40], sparks: 24, strokes: [
    { light: '#8fd8ff', path: 'M6 42L48 14V-8L22 -6Z', soft: 7, power: 0.3 },
    { light: '#7cc4e8', path: 'M7 41L48 8V-2L36 -4Z', soft: 3 },
    { light: '#ffffff', path: 'M6 42L44 0M14 42q12-2 32-20M6 34q2-14 14-32', soft: 1.6, line: 1.2 },
    { of: 'ice', path: 'M30 30l5-1 2 4-4 3-4-2ZM38 40l3-1 2 3-3 2ZM14 14l4-1 1 4-3 2-3-2Z', deep: 2 },
    { of: 'ice', path: 'M0 48V36l8 2 5 5-1 5Z', deep: 4 },
  ] },

  // --- Soulbinder ---
  soulburst: { behind: '#2fae74', from: [24, 24], rays: true, sparks: 28, strokes: [
    { light: '#5cffb0', path: 'M24 2l5 13 14-6-7 13 11 6-13 3 2 14-11-9-10 10 1-14-14-2 11-8-5-13 12 7Z', soft: 5, power: 0.7 },
    { of: 'bone', path: 'M15 21c0-11 18-11 18 0 0 5-2 6-3 10H18c-1-4-3-5-3-10Z', deep: 5 },
    { of: 'void', path: 'M20 22l0.01 0M28 22l0.01 0M24 27l0.01 0', line: 4.4 },
  ] },
  gravity: { behind: '#1f7a58', from: [24, 24], sparks: 14, strokes: [
    { light: '#5cffb0', path: 'M2 6c12 0 18 6 19 14M46 6c-12 0-18 6-19 14M2 42c12 0 18-6 19-14M46 42c-12 0-18-6-19-14', soft: 3.4, line: 1.8 },
    { light: '#a8ffd6', path: 'M24 12a12 12 0 1 1-0.100 0', soft: 3, line: 1.8 },
    { of: 'void', path: 'M24 14a10 10 0 1 1-0.100 0', deep: 5 },
  ] },
  feast: { behind: '#2a9a68', from: [24, 16], sparks: 16, strokes: [
    { light: '#5cffb0', path: 'M24 2c-4 8 5 10 0 18M14 6c-3 7 5 8 3 14M34 6c3 7-5 8-3 14', soft: 3.6, line: 2 },
    { of: 'oldiron', path: 'M6 21h36c0 9-6 15-14 16v5h7v4H13v-4h7v-5C12 36 6 30 6 21Z', deep: 6 },
    { light: '#8dffc6', path: 'M9 22h30', soft: 3, line: 2 },
  ] },
  unbound: { behind: '#36c484', from: [24, 16], rays: true, sparks: 22, strokes: [
    { light: '#6dffb4', path: 'M24 3c6 0 8 5 7 9 9 3 12 11 13 22-6-5-9-6-12-5 2 7-3 12-9 17-1-6-3-9-7-12-2 0-7 0-12 4C4 24 8 15 17 12c-1-4 1-9 7-9Z', soft: 5, power: 0.8 },
    { of: 'void', path: 'M20.500 10l0.01 0M27.500 10l0.01 0', line: 2.600 },
    { of: 'oldiron', path: 'M3 45c3-4 7-4 10 0M35 45c3-4 7-4 10 0', line: 3 },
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
