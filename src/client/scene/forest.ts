import { BufferAttribute, BufferGeometry, Vector3, type Group } from 'three';
import type { Level, Point } from '../../data/level';
import { distance } from '../../rules/geometry';
import { leafMaterial, stoneMaterial, timberMaterial } from './materials';
import { DETAIL, fine } from './detail';
import { fewer } from './fewer';
import { addCopies, type Copy } from './place';
import { scatter } from './scatter';
import { boulder, hewn, join, tube } from './shapes';
import { toonPine } from './toon';

/** Woodland carries on this far past the edges of the map. */
export const BEYOND = 900;

/** A picture card from `root` outwards, drooping at the tip. Lit as part of a rounded whole. */
interface Card {
  root: Vector3;
  way: Vector3;
  long: number;
  wide: number;
  droop: number;
  /** Tilts it about its own length. */
  roll: number;
}

function cards(list: Card[]): BufferGeometry {
  const at: number[] = [];
  const uv: number[] = [];
  const up: number[] = [];
  for (const { root, way, long, wide, droop, roll } of list) {
    const across = new Vector3(-way.z, 0, way.x).normalize();
    const lift = new Vector3().crossVectors(across, way).normalize();
    across.multiplyScalar(Math.cos(roll)).addScaledVector(lift, Math.sin(roll));
    // High detail curls each card downwards at its edges as well as along it.
    const parts = fine(2);
    const halves = DETAIL > 1 ? [-1, 0, 1] : [-1, 1];
    const corner = (i: number, side: number) =>
      root.clone().addScaledVector(way, (long * i) / parts).addScaledVector(across, (side * wide) / 2).add(new Vector3(0, -droop * (i / parts) ** 2 - (DETAIL > 1 ? side * side * wide * 0.13 * (i / parts) : 0), 0));
    for (let i = 0; i < parts; i++) for (let h = 1; h < halves.length; h++) {
      const [left, right] = [halves[h - 1]!, halves[h]!];
      for (const [k, side] of [[i, left], [i, right], [i + 1, right], [i, left], [i + 1, right], [i + 1, left]] as const) {
        const p = corner(k, side);
        at.push(p.x, p.y, p.z);
        uv.push(side / 2 + 0.5, k / parts);
        const out = new Vector3(p.x, 0, p.z).multiplyScalar(0.03).add(new Vector3(0, 0.9, 0)).normalize();
        up.push(out.x, out.y, out.z);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(up), 3));
  return g;
}

/** Tiers of drooping boughs round a trunk, ragged and never quite even. */
function pineBoughs(seed: number, tall: number, wide: number): BufferGeometry {
  const list: Card[] = [];
  const tiers = 9;
  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1);
    const height = tall * (0.16 + t * 0.78);
    const long = wide * (1 - t) ** 0.85 + 9;
    const count = tier < 6 ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const n = seed * 100 + tier * 11 + i;
      if (scatter(n) < 0.08) continue; // A bough is missing here and there.
      const angle = ((i + tier * 0.5) * Math.PI * 2) / count + (scatter(n + 0.2) - 0.5) * 0.5;
      const reach = long * (0.75 + scatter(n + 0.4) * 0.45);
      const slope = -0.12 + t * 0.5;
      list.push({
        root: new Vector3(0, height + (scatter(n + 0.6) - 0.5) * 7, 0),
        way: new Vector3(Math.cos(angle), slope, Math.sin(angle)).normalize(),
        long: reach,
        wide: reach * 0.74,
        droop: reach * 0.34,
        roll: (scatter(n + 0.8) - 0.5) * 0.7,
      });
    }
  }
  for (const angle of [0, Math.PI / 2]) {
    list.push({ root: new Vector3(0, tall * 0.84, 0), way: new Vector3(Math.cos(angle) * 0.02, 1, Math.sin(angle) * 0.02), long: tall * 0.2, wide: 13, droop: 0, roll: 0 });
  }
  return cards(list);
}

const tuft = (count: number, long: number, wide: number, spread: number, droop: number, seed: number) =>
  cards(
    Array.from({ length: count }, (_, i) => {
      const angle = (i * Math.PI * 2) / count + scatter(seed + i) * 0.6;
      const size = 0.75 + scatter(seed + i + 9) * 0.5;
      return {
        root: new Vector3(0, 0, 0),
        way: new Vector3(Math.cos(angle) * spread, 1, Math.sin(angle) * spread).normalize(),
        long: long * size,
        wide: wide * size,
        droop: droop * size,
        roll: 0,
      };
    }),
  );

export interface Shade extends Point {
  radius: number;
}

/** Trees, undergrowth, rocks and rubble. Returns where they darken the ground. */
export function buildForest(group: Group, level: Level, toPath: (p: Point) => number, avoid: Shade[]): Shade[] {
  const half = level.pathWidth / 2;
  const spread = (gap: number, seed: number, margin: number): (Point & { n: number })[] => {
    const places: (Point & { n: number })[] = [];
    for (let i = Math.floor(-margin / gap); i < (level.width + margin) / gap; i++) {
      for (let j = Math.floor(-margin / gap); j < (level.height + margin) / gap; j++) {
        const n = i * 131 + j * 17 + seed * 1000;
        places.push({ x: (i + scatter(n)) * gap, y: (j + scatter(n + 0.3)) * gap, n: scatter(n + 0.6) });
      }
    }
    return places.filter((p) => avoid.every((a) => distance(p, a) > a.radius));
  };
  const pick = (list: string[], n: number) => list[Math.floor(n * 997) % list.length]!;
  const turned = (list: (Point & { n: number })[], small: number, large: number, shades: string[]): Copy[] =>
    list.map((p) => ({ ...p, size: small + p.n * (large - small), turn: p.n * 40, shade: pick(shades, p.n) }));

  // --- Trees, which keep back far enough not to hide the path behind them ---
  const trees = spread(104, 6, BEYOND).filter((p) => toPath(p) > half + 62 && toPath({ x: p.x, y: p.y - 95 }) > half + 34);
  // Young ones fill the narrow strips between the paths.
  const young = spread(58, 12, 0).filter((p) => p.n > 0.3 && toPath(p) > half + 40 && toPath({ x: p.x, y: p.y - 48 }) > half + 22 && trees.every((t) => distance(t, p) > 62));
  const wood = timberMaterial();
  const leaves = leafMaterial('bough');
  const kinds = [
    { tall: 172, wide: 50 },
    { tall: 142, wide: 44 },
    { tall: 196, wide: 46 },
  ];
  // Under so low a moon their shadows would cover every path, so they cast none.
  kinds.forEach(({ tall, wide }, kind) => {
    const copies: Copy[] = turned(trees.filter((p) => Math.floor(p.n * 331) % 3 === kind), 0.72, 1.18, ['#8b9088', '#7b827c', '#979a88', '#70786f'])
      .concat(turned(young.filter((p) => Math.floor(p.n * 331) % 3 === kind), 0.36, 0.58, ['#8d9388', '#80887e']))
      .map((c) => ({ ...c, lean: (scatter(c.x) - 0.5) * 0.09 }));
    addCopies(group, pineBoughs(kind + 1, tall, wide), leaves, copies, false, { toon: toonPine(tall, wide) });
    const trunk = join(tube(1.2, 5.6, tall * 0.94, '#4a3d33', [0, tall * 0.46, 0], [0, 0, 0], 7), ...[0, 1, 2, 3].map((i) => hewn([4, 10, 4], '#43372e', [Math.cos(i * 1.6) * 5, 2, Math.sin(i * 1.6) * 5], [Math.sin(i * 1.6) * -0.7, 0, Math.cos(i * 1.6) * 0.7])));
    addCopies(group, trunk, wood, copies.map((c) => ({ ...c, shade: '#ffffff' })), false, { toon: null });
  });

  // --- Forest floor ---
  const open = (gap: number, seed: number, clear: number, margin = 420) => spread(gap, seed, margin).filter((p) => toPath(p) > half + clear);
  addCopies(group, tuft(11, 24, 10, 1.1, 11, 3), leafMaterial('fern'), turned(open(44, 7, 26).filter((p) => p.n > 0.35), 0.5, 1.15, ['#7e8a70', '#69775f', '#8e9478']), false, { thin: true, toon: null });
  const blades = leafMaterial('grass');
  addCopies(group, tuft(5, 17, 20, 0.45, 0, 5), blades, turned(open(22, 2, 14), 0.55, 1.3, ['#7a846a', '#687459', '#8f9070']), false, { thin: true, toon: null });
  // Weeds along the feet of the walls, inside.
  addCopies(group, tuft(4, 11, 13, 0.4, 0, 8), blades, turned(spread(8, 9, 0).filter((p) => Math.abs(toPath(p) - half + 9.5) < 8 && p.n > 0.25), 0.5, 1.25, ['#9a9a62', '#7c8553', '#a89560']), false, { thin: true, toon: null });

  const stone = stoneMaterial(1);
  const rocks = open(150, 5, 48).filter((p) => p.n > 0.25);
  const rock = (seed: number) => boulder(17, '#5f615c', seed * 7);
  [1, 2, 3].forEach((seed) =>
    addCopies(group, rock(seed), stone, turned(rocks.filter((p) => Math.floor(p.n * 773) % 3 === seed - 1), 0.5, 1.9, ['#ffffff', '#d5dadd', '#e6e2da']), true, { shape: fewer(rock(seed), 7) }),
  );
  const bare = stoneMaterial(0.1, 0.9);
  addCopies(group, boulder(2, '#4d4d4a', 4, 1), bare, turned(spread(27, 3, 0).filter((p) => toPath(p) < half - 26 && (p.n > 0.6 || toPath(p) > half - 42)), 0.5, 1.7, ['#ffffff', '#c9cdd0', '#b7b0a6']), false, { toon: null });
  // Fallen masonry, lost in the grass.
  addCopies(group, hewn([30, 3, 22], '#63676b', [0, 0, 0], [0.03, 0, 0.04], 2.4), bare, turned(spread(120, 8, 60).filter((p) => p.n > 0.4 && toPath(p) < half + 90 && toPath(p) > half + 24), 0.7, 1.25, ['#ffffff', '#d4d8da', '#bfc3c4']), true);

  return [...trees.map((p) => ({ ...p, radius: 46 })), ...young.map((p) => ({ ...p, radius: 24 })), ...rocks.map((p) => ({ ...p, radius: 24 + p.n * 14 }))];
}
