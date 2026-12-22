import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import type { Level, Point } from '../../data/level';
import { distance, pointAlong, progressAlong } from '../../rules/geometry';
import { goalOf } from '../../rules/world';
import { ball, box, cone, hoop, join, tube } from './shapes';
import { scatter } from './scatter';

/** Woodland carries on this far past the edges of the map. */
const BEYOND = 900;
const WALL = 18;

export interface Ground {
  group: Group;
  /** Where the stall stands, which is outside the walls. */
  stall: Point;
  /** `active` is the route whose spawn should be alight. */
  update(seconds: number, active: number): void;
}

const flat = (g: BufferGeometry) => g.rotateX(-Math.PI / 2);
const solid = new MeshLambertMaterial({ vertexColors: true });

/** Everything that stands still: grass, paths, walls, trees, the goal, spawns, pads and shop. */
export function buildGround(level: Level): Ground {
  const group = new Group();
  const lines = [...level.routes, ...level.yards];
  const stretches = lines.flatMap((line) => line.slice(1).map((b, i) => ({ a: line[i]!, b })));
  const toPath = (p: Point) =>
    Math.min(...stretches.map(({ a, b }) => distance(p, pointAlong(a, b, progressAlong(p, a, b)))));
  const half = level.pathWidth / 2;

  const lay = (shape: BufferGeometry, material: Material, { x, y }: Point, height: number, turn = 0) => {
    const mesh = new Mesh(shape, material);
    mesh.position.set(x, height, y);
    mesh.rotation.y = turn;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const stand = (shape: BufferGeometry, p: Point, turn = 0) => {
    const mesh = lay(shape, solid, p, 0, turn);
    mesh.castShadow = true;
    return mesh;
  };

  // --- Land ---
  const middle = { x: level.width / 2, y: level.height / 2 };
  const grass = new MeshLambertMaterial({ color: '#4c8a4f' });
  lay(flat(new PlaneGeometry(level.width + BEYOND * 4, level.height + BEYOND * 4)), grass, middle, -1);

  const dirt = new MeshLambertMaterial({ color: '#c9ab72' });
  const ends: Point[] = [];
  for (const { a, b } of stretches) {
    const shape = flat(new PlaneGeometry(distance(a, b), level.pathWidth));
    lay(shape, dirt, pointAlong(a, b, 0.5), 0, -Math.atan2(b.y - a.y, b.x - a.x));
    for (const p of [a, b]) if (!ends.some((e) => e.x === p.x && e.y === p.y)) ends.push(p);
  }
  const round = flat(new CircleGeometry(half, 40));
  for (const p of ends) lay(round, dirt, p, 0);

  // --- Things there are many of ---
  const dummy = new Object3D();
  const colour = new Color();
  interface Copy extends Point {
    size: number;
    turn: number;
    shade: string;
    height?: number;
    stretch?: number;
  }
  const many = (shape: BufferGeometry, copies: Copy[], shadows: boolean) => {
    const mesh = new InstancedMesh(shape, new MeshLambertMaterial(), copies.length);
    copies.forEach((c, i) => {
      dummy.position.set(c.x, c.height ?? 0, c.y);
      dummy.rotation.set(0, c.turn, 0);
      dummy.scale.set(c.size, c.size * (c.stretch ?? 1), c.size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, colour.set(c.shade));
    });
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    // It spreads over the whole map, so some of it is always in view.
    mesh.frustumCulled = false;
    group.add(mesh);
  };
  /** Places spread evenly over the land, the same ones every time. */
  const spread = (gap: number, seed: number, margin: number): (Point & { n: number })[] => {
    const places: (Point & { n: number })[] = [];
    for (let i = Math.floor(-margin / gap); i < (level.width + margin) / gap; i++) {
      for (let j = Math.floor(-margin / gap); j < (level.height + margin) / gap; j++) {
        const n = i * 131 + j * 17 + seed * 1000;
        places.push({ x: (i + scatter(n)) * gap, y: (j + scatter(n + 0.3)) * gap, n: scatter(n + 0.6) });
      }
    }
    return places;
  };
  const pick = (list: string[], n: number) => list[Math.floor(n * 997) % list.length]!;

  // Walls follow the outer edge of the paths. A stone goes wherever its place is
  // half a path from the nearest centre line, so none lands on a junction.
  const stones: Copy[] = [];
  const reach = half + WALL / 2;
  /** `give` lets a straight wall run on into an inside corner, to close it. */
  const addStone = (p: Point, turn: number, give: number) => {
    if (toPath(p) < reach - give) return;
    const n = scatter(p.x * 0.37 + p.y * 1.71);
    stones.push({
      ...p,
      turn: turn + (n - 0.5) * 0.16,
      size: 1,
      stretch: 0.85 + n * 0.45,
      shade: pick(['#9a968c', '#8a877f', '#a8a397', '#7f7c76'], n),
    });
  };
  for (const { a, b } of stretches) {
    const length = distance(a, b);
    const along = Math.atan2(b.y - a.y, b.x - a.x);
    const count = Math.round(length / 24);
    for (let i = 0; i <= count; i++) {
      const p = pointAlong(a, b, i / count);
      for (const side of [-1, 1]) {
        addStone({ x: p.x - Math.sin(along) * reach * side, y: p.y + Math.cos(along) * reach * side }, -along, 6);
      }
    }
  }
  for (const p of ends) {
    for (let i = 0; i < 22; i++) {
      const angle = (i * Math.PI * 2) / 22;
      // The straight walls already cover the four square directions.
      if (i % 5.5 === 0) continue;
      addStone({ x: p.x + Math.cos(angle) * reach, y: p.y + Math.sin(angle) * reach }, -angle + Math.PI / 2, 0.5);
    }
  }
  many(new CylinderGeometry(WALL * 0.6, WALL * 0.74, 44, 4).rotateY(Math.PI / 4).scale(1.05, 1, 1), stones, true);

  many(
    flat(new CircleGeometry(1, 9)),
    spread(95, 1, BEYOND).map((p) => ({ ...p, size: 18 + p.n * 40, turn: p.n * 6, shade: p.n > 0.5 ? '#559657' : '#437d49', height: -0.6 })),
    false,
  );
  const wild = (gap: number, seed: number, clear: number, margin = 250) =>
    spread(gap, seed, margin).filter((p) => toPath(p) > half + clear);
  many(
    join(...[-0.35, 0, 0.35].map((lean) => cone(1.6, 13, '#ffffff', [lean * 9, 5, lean * 4], [0, 0, -lean], 3))),
    wild(44, 2, 26).map((p) => ({ ...p, size: 0.8 + p.n * 0.7, turn: p.n * 6, shade: pick(['#6bb062', '#5c9f58', '#7dbf6a'], p.n) })),
    false,
  );
  many(
    ball(3.4, '#ffffff', [0, 6, 0]),
    wild(130, 4, 26).map((p) => ({ ...p, size: 0.7 + p.n * 0.5, turn: 0, shade: pick(['#f6e27a', '#f3c4e2', '#ffffff', '#f29b7a'], p.n) })),
    false,
  );
  many(
    ball(11, '#ffffff', [0, 3, 0], [1.2, 0.8, 1]),
    wild(210, 5, 45).map((p) => ({ ...p, size: 0.6 + p.n * 1.1, turn: p.n * 6, shade: pick(['#8d918c', '#a09f96'], p.n) })),
    true,
  );
  many(
    flat(new CircleGeometry(1, 7)),
    spread(46, 3, 0)
      .filter((p) => toPath(p) < half - 14)
      .map((p) => ({ ...p, size: 2.5 + p.n * 5, turn: p.n * 6, shade: p.n > 0.6 ? '#b3945d' : '#d9be88', height: 0.3 })),
    false,
  );
  // Trees keep well clear of the paths, so they never hide what happens there.
  const trees = spread(150, 6, BEYOND).filter((p) => toPath(p) > half + 100 && distance(p, level.helperSpot) > 130);
  const leaves = ['#2f7044', '#3a8250', '#28623e', '#4c8f4a'];
  const treeCopies = (shadeOf: (n: number) => string): Copy[] =>
    trees.map((p) => ({ ...p, size: 0.8 + p.n * 0.7, turn: p.n * 6, shade: shadeOf(p.n) }));
  many(tube(5, 7, 30, '#ffffff', [0, 14, 0]), treeCopies(() => '#6b4a30'), true);
  many(
    join(cone(34, 48, '#ffffff', [0, 46, 0]), cone(26, 42, '#ffffff', [0, 74, 0]), cone(17, 34, '#ffffff', [0, 100, 0])),
    treeCopies((n) => pick(leaves, n)),
    true,
  );

  // --- Places ---
  const glow = (shade: string, opacity = 1) =>
    new MeshBasicMaterial({ color: shade, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: DoubleSide });
  /** A soft column of light, open at both ends. */
  const beam = (p: Point, radius: number, height: number, shade: string) => {
    const mesh = new Mesh(new CylinderGeometry(radius, radius, height, 32, 1, true), glow(shade, 0.13));
    mesh.position.set(p.x, height / 2, p.y);
    group.add(mesh);
    return mesh;
  };

  const goal = goalOf(level);
  const { goalRadius } = level;
  lay(flat(new CircleGeometry(goalRadius + 12, 40)), new MeshLambertMaterial({ color: '#8a6d1c' }), goal, 0.6);
  lay(flat(new CircleGeometry(goalRadius + 6, 40)), new MeshLambertMaterial({ color: '#f2cb45', emissive: '#5a4300' }), goal, 0.9);
  lay(flat(new RingGeometry(goalRadius * 0.55, goalRadius * 0.66, 6)), glow('#fff2b8'), goal, 1.2);
  beam(goal, goalRadius + 8, 70, '#ffdf70');
  for (const side of [-1, 1]) {
    stand(
      join(
        tube(2.4, 3, 92, '#7a5230', [0, 46, 0]),
        ball(4.6, '#f2cb45', [0, 94, 0]),
        box([26, 46, 1.6], '#d9a92c', [side * 14, 62, 0]),
        box([26, 6, 2], '#8a6d1c', [side * 14, 42, 0]),
        ball(6, '#fff2b8', [side * 14, 64, 1], [1, 1, 0.3]),
      ),
      { x: goal.x + side * 74, y: goal.y - half - WALL - 6 },
    );
  }

  const spawns = level.routes.map(([spawn]) => {
    const at = { x: spawn!.x, y: spawn!.y - 36 };
    stand(join(hoop(52, 9, '#7d8087', [0, 34, 0]), ...[-1, 1].map((s) => box([24, 26, 26], '#6a6d75', [s * 54, 8, 0]))), at);
    const portal = new Mesh(new CircleGeometry(48, 32), glow('#3fe07a', 0.75));
    portal.position.set(at.x, 34, at.y);
    group.add(portal);
    const pool = lay(flat(new CircleGeometry(54, 32)), glow('#3fe07a', 0.25), spawn!, 0.6);
    return { portal, pool };
  });

  const rings: Mesh[] = [];
  const arcs = [0, 1, 2].map((i) => flat(new RingGeometry(level.padRadius * 0.55, level.padRadius * 0.68, 16, 1, (i * Math.PI * 2) / 3, 1.2)));
  for (const pad of level.teleports.flat()) {
    lay(flat(new CircleGeometry(level.padRadius, 36)), new MeshLambertMaterial({ color: '#3a2563' }), pad, 0.6);
    lay(flat(new RingGeometry(level.padRadius * 0.88, level.padRadius, 36)), glow('#a56bf0'), pad, 0.9);
    for (const arc of arcs) rings.push(lay(arc, glow('#e0c8ff'), pad, 1));
    beam(pad, level.padRadius * 0.9, 60, '#a56bf0');
  }

  // The stall stands just beyond the rounded end of the yard, looking in over the wall.
  const stall = { x: level.shop.x - half - WALL - 44, y: level.shop.y };
  const stripe = (i: number) => (i % 2 ? '#f3ead2' : '#d1502f');
  stand(
    join(
      box([20, 28, 92], '#8a5a2f', [22, 14, 0]),
      box([26, 4, 98], '#b98046', [22, 29, 0]),
      box([5, 70, 92], '#5f3d22', [-26, 35, 0]),
      ...[-43, 43].map((z) => tube(2.6, 2.6, 78, '#5f3d22', [30, 39, z])),
      ...[-3, -2, -1, 0, 1, 2, 3].map((i) => box([76, 3, 14.4], stripe(i + 4), [6, 84, i * 14.4], [0, 0, -0.24])),
      ...[-3, -2, -1, 0, 1, 2, 3].map((i) => box([3, 10, 14.4], stripe(i + 4), [43, 71, i * 14.4])),
      ...['#e2413b', '#3f86f0', '#e2413b', '#6fc25a'].map((c, i) => join(ball(4.6, c, [24, 36, -34 + i * 12]), tube(1.4, 1.4, 5, '#e6eef2', [24, 42, -34 + i * 12]))),
      box([22, 2, 5], '#e9eff4', [22, 33, 24], [0, 0.5, 0]),
      box([26, 24, 26], '#9b6a3a', [14, 12, 66]),
      ball(9, '#e0b84e', [14, 26, 66], [1, 0.6, 1]),
    ),
    stall,
    -0.42,
  );

  stand(
    join(tube(40, 46, 10, '#8b8f96', [0, 4, 0], [0, 0, 0], 12), tube(34, 34, 2, '#a5a9b0', [0, 10, 0], [0, 0, 0], 12)),
    level.helperSpot,
  );
  lay(flat(new RingGeometry(28, 31, 32)), glow('#c9a6ff'), level.helperSpot, 11.4);

  return {
    group,
    stall,
    update(seconds, active) {
      spawns.forEach(({ portal, pool }, i) => {
        const on = i === active;
        const pulse = 0.5 + Math.sin(seconds * 3) * 0.12;
        (portal.material as MeshBasicMaterial).opacity = on ? pulse + 0.25 : 0.12;
        (pool.material as MeshBasicMaterial).opacity = on ? pulse * 0.6 : 0.06;
      });
      for (const ring of rings) ring.rotation.y = -seconds * 1.1;
    },
  };
}
