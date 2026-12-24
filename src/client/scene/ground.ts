import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector2,
  type BufferGeometry,
  type Object3D,
  type Material,
  type Texture,
} from 'three';
import type { Level, Point, Stock, Wares } from '../../data/level';
import { distance, pointAlong, progressAlong } from '../../rules/geometry';
import { goalOf } from '../../rules/world';
import { fine } from './detail';
import { BEYOND, buildForest } from './forest';
import { LightField } from './field';
import type { Land } from './floor';
import type { Lamp } from './lamps';
import { landMaterial, stoneMaterial, timberMaterial } from './materials';
import { UNMIRRORED } from './mirror';
import { addCopies, type Copy } from './place';
import { noise, scatter } from './scatter';
import { cloth } from './sculpt';
import { ball, boulder, cone, finish, hewn, hoop, join, METALS, tube, type Triple } from './shapes';
import { contact, field, runes } from './textures';
import { buildWalls, FIRE_HEIGHT, WALL } from './walls';
import { mist } from './weather';

/** The map of paths and shade runs this far past the edges. */
const MARGIN = 420;

interface Stand extends Point {
  stock: Stock;
  wares?: Wares;
  turn: number;
}

export interface Ground {
  group: Group;
  /** Where the stalls stand, which is outside the walls. */
  stalls: Stand[];
  lamps: Lamp[];
  /** The ground itself, as worked out in full, and what is needed to paint a picture of it. */
  land: Mesh;
  toPaint: Land;
  /** Sheets of mist, lowest first. */
  haze: Object3D[];
  /** Soft dark under what stands about. */
  marks: Object3D;
  /** `active` are the routes whose spawns should be alight. */
  update(seconds: number, active: readonly number[]): void;
}

const flat = (g: BufferGeometry) => g.rotateX(-Math.PI / 2);

/** Everything that stands still: land, walls, forest, the goal, spawns, pads and shop. Stops now and then, for how far it is to be shown. */
export function* buildGround(level: Level): Generator<void, Ground> {
  const group = new Group();
  const lines = [...level.routes, ...level.yards];
  // Routes share stretches, so each is kept once, whichever way it runs.
  const stretches = lines
    .flatMap((line) => line.slice(1).map((b, i) => ({ a: line[i]!, b })))
    .filter(({ a, b }, i, all) => all.findIndex((s) => (distance(s.a, a) < 1 && distance(s.b, b) < 1) || (distance(s.a, b) < 1 && distance(s.b, a) < 1)) === i);
  const toPath = (p: Point) =>
    Math.min(...stretches.map(({ a, b }) => distance(p, pointAlong(a, b, progressAlong(p, a, b)))));
  const half = level.pathWidth / 2;
  const goal = goalOf(level);
  // A row looks down the map. One by itself stands just beyond the rounded end of its path, looking in over the wall.
  const stalls = level.shops.flatMap(({ x, y, stock, stalls: row }): Stand[] =>
    row ? row.map((stall) => ({ ...stall, stock, turn: -Math.PI / 2 })) : [x < level.width / 2 ? { x: x - half - WALL - 44, y, stock, turn: -0.42 } : { x: x + half + WALL + 44, y, stock, turn: Math.PI + 0.42 }]);

  const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const stone = stoneMaterial(0.5);
  const lay = (shape: BufferGeometry, material: Material, { x, y }: Point, height: number, turn = 0) => {
    const mesh = new Mesh(shape, material);
    mesh.position.set(x, height, y);
    mesh.rotation.y = turn;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const stand = (shape: BufferGeometry, p: Point, turn = 0, material: Material = solid) => {
    const mesh = lay(shape, material, p, 0, turn);
    mesh.castShadow = true;
    return mesh;
  };

  const { fires, standing } = buildWalls(group, level, stretches, toPath);
  const walls = [...group.children];
  yield;
  const walled = group.children.length;
  const shaded = buildForest(group, level, toPath, [
    { ...level.helperSpot, radius: 105 },
    ...stalls.map((stall) => ({ ...stall, radius: 95 })),
  ]);

  yield;

  // --- Land ---
  const origin = new Vector2(-MARGIN, -MARGIN);
  const extent = new Vector2(level.width + MARGIN * 2, level.height + MARGIN * 2);
  // Sorted into squares, so that each spot is held only against what might reach it, not every tree there is.
  const SQUARE = 100;
  const near = new Map<string, typeof shaded>();
  for (const s of shaded) {
    for (let i = Math.floor((s.x - s.radius) / SQUARE); i <= (s.x + s.radius) / SQUARE; i++) {
      for (let j = Math.floor((s.y - s.radius) / SQUARE); j <= (s.y + s.radius) / SQUARE; j++) {
        const key = `${i},${j}`;
        if (!near.get(key)?.push(s)) near.set(key, [s]);
      }
    }
  }
  const ways = field(Math.round(extent.x / 4), Math.round(extent.y / 4), (u, v) => {
    const p = { x: origin.x + u * extent.x, y: origin.y + v * extent.y };
    const inside = half - toPath(p);
    // Dark at the foot of the walls, on both sides, and under trees and rocks.
    // Almost black where they meet the ground, and fading over a stride or two.
    const away = Math.max(0, Math.abs(inside + WALL / 2) - WALL / 2);
    let light = (1 - 0.8 * Math.exp(-away / 6)) * (1 - 0.42 * Math.exp(-away / 24));
    if (inside < -WALL) {
      for (const s of near.get(`${Math.floor(p.x / SQUARE)},${Math.floor(p.y / SQUARE)}`) ?? []) {
        const away = distance(p, s);
        if (away < s.radius) light *= 0.45 + (0.55 * away) / s.radius;
      }
    }
    return [inside / 200 + 0.5, light];
  });
  yield;
  const middle = { x: level.width / 2, y: level.height / 2 };
  const size = new Vector2(level.width + BEYOND * 4, level.height + BEYOND * 4);
  const trees = new Set(group.children.slice(walled));
  const land = lay(flat(new PlaneGeometry(size.x, size.y)), landMaterial(ways, origin, extent), middle, 0);
  const haze = mist(ways, origin, extent, size, middle);
  group.add(haze);
  // Drawing the walls again in the puddles would cost far more than it shows.
  for (const thing of [...trees, ...walls, land, ...haze.children]) thing.layers.set(UNMIRRORED);

  // Soft dark under everything that stands on the ground, whatever the lights are doing.
  const stains = new MeshBasicMaterial({ color: '#000000', map: contact(), transparent: true, opacity: 0.88, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const footed: Copy[] = [
    ...standing,
    ...shaded.map((p) => ({ x: p.x, y: p.y, size: p.radius * 0.62 })),
    ...stalls.map((p) => ({ x: p.x, y: p.y, size: 78, turn: p.turn })),
    { ...level.helperSpot, size: 92 },
    ...[goal, ...level.teleports.flat()].map((p, i) => ({ ...p, size: (i ? level.padRadius + 5 : level.goalRadius + 17) * 1.16 })),
    ...level.routes.flatMap(([p]) => [-60, 60].map((x) => ({ x: p!.x + x, y: p!.y - 36, size: 34 }))),
  ];
  const marks = new Group();
  addCopies(marks, flat(new PlaneGeometry(2, 2)), stains, footed.map((p) => ({ ...p, height: 0.5 })), false);
  for (const mark of marks.children) mark.layers.set(UNMIRRORED);
  group.add(marks);

  // --- Places ---
  const glow = (shade: string, opacity = 1, map: Texture | null = null) =>
    new MeshBasicMaterial({
      color: new Color(shade).multiplyScalar(1.7),
      map,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
  const circle = (p: Point, radius: number, shade: string, points: number, height: number, opacity = 1) => {
    const mesh = lay(flat(new PlaneGeometry(radius * 2, radius * 2)), glow(shade, opacity, runes(points)), p, height);
    turning.push(mesh);
    return mesh;
  };
  const turning: Mesh[] = [];
  const lamps: Lamp[] = fires.map((p) => ({ ...p, height: FIRE_HEIGHT + 14, colour: '#ff9446', power: 1.9, fire: true }));
  const slab = (p: Point, radius: number, height: number) =>
    stand(join(tube(radius, radius + 5, height, '#5c6064', [0, height / 2, 0], [0, 0, 0], 20)), p, 0, stone);

  const { goalRadius } = level;
  slab(goal, goalRadius + 12, 1.6);
  circle(goal, goalRadius + 8, '#c98a3a', 6, 2.2, 0.3);
  lamps.push({ ...goal, height: 40, colour: '#ffb04a', power: 0.55 });
  // Torn banners on iron poles.
  for (const side of [-1, 1]) {
    const flag = (from: number, wide: number, long: number, colour: string, out: number) =>
      finish(cloth({ top: wide / 2, bottom: wide / 2 - 1, long, folds: 2, deep: 2.6, torn: 0.35, seed: side + 3 }), colour, [side * 13, from, out], [0, -Math.PI / 2, 0], [1, 1, 1]);
    stand(
      join(
        tube(1.2, 1.8, 94, '#3b3d40', [0, 47, 0], [0, 0, side * 0.03]),
        tube(0.9, 0.9, 30, '#3b3d40', [side * 13, 88, 0], [0, 0, Math.PI / 2]),
        cone(2, 8, '#3b3d40', [side * -1.4, 97, 0]),
        flag(88, 24, 54, '#4d1513', 0),
        flag(87, 6, 40, '#6a5330', 1.8),
      ),
      { x: goal.x + side * 74, y: goal.y - half - WALL - 6 },
    );
  }

  const spawns = level.routes.map(([spawn]) => {
    const at = { x: spawn!.x, y: spawn!.y - 36 };
    // An arch of rough blocks.
    const blocks = Array.from({ length: 13 }, (_, i) => {
      const angle = -0.35 + (i / 12) * (Math.PI + 0.7);
      return hewn([22, 17, 22], i % 2 ? '#62676c' : '#4f5459', [Math.cos(angle) * 58, 34 + Math.sin(angle) * 58, 0], [0, 0, angle], 1.8);
    });
    stand(join(...blocks, ...[-1, 1].map((s) => hewn([34, 30, 34], '#575c61', [s * 60, 12, 0], [0, 0, 0], 2))), at, 0, stone);
    lamps.push({ x: spawn!.x, y: spawn!.y + 10, height: 40, colour: '#45ff8a', power: 0.5 });
    const portal = new Mesh(new PlaneGeometry(104, 104), glow('#2fd06a', 0.75, runes(7)));
    portal.position.set(at.x, 34, at.y);
    group.add(portal);
    const pool = lay(flat(new CircleGeometry(54, 32)), glow('#2fd06a', 0.14), spawn!, 0.9);
    return { portal, pool };
  });

  for (const pad of level.teleports.flat()) {
    slab(pad, level.padRadius, 1.6);
    circle(pad, level.padRadius, '#8a5cd8', 5, 2.2, 0.42);
    lamps.push({ ...pad, height: 34, colour: '#9a6cf0', power: 0.38 });
  }

  const wood = timberMaterial();
  // Rough boards under a sagging, patched canvas.
  const board = (size: Triple, n: number, at: Triple, turn: Triple = [0, 0, 0]) => hewn(size, ['#4b3828', '#594330', '#3c2d21', '#63503b'][n % 4]!, at, turn, 0.8);
  const canvas = new BoxGeometry(80, 1.4, 104, fine(16), 1, fine(22));
  const sheet = canvas.getAttribute('position');
  for (let i = 0; i < sheet.count; i++) {
    const [x, y, z] = [sheet.getX(i), sheet.getY(i), sheet.getZ(i)];
    // Tight over the poles, hanging between them and at the front edge.
    const sag = 7 * (1 - (z / 52) ** 2) * (0.4 + 0.6 * (1 - Math.abs(x) / 40)) + Math.max(0, x - 30) * 0.7;
    sheet.setY(i, y - x * 0.24 - sag + (noise(x / 11, z / 11, 1) - 0.5) * 4);
  }
  canvas.computeVertexNormals();
  const glass = (z: number, colour: string) => [ball(3.6, colour, [24, 35, z]), tube(1, 1.4, 5, '#6d7672', [24, 40, z]), tube(1.1, 1.1, 1.6, '#4b3828', [24, 43, z])];
  const bottles = () => [...glass(-34, '#7a1d19'), ...glass(-26, '#27487d'), ...glass(-17, '#7a1d19'), ...glass(-9, '#3c6a35')];
  const blades = () => [
    hewn([24, 1.2, 4], METALS.brightSteel, [22, 32, 22], [0, 0.5, 0], 0.4),
    hewn([22, 1.2, 3.4], METALS.darkSteel, [22, 32, 34], [0, -0.3, 0], 0.4),
  ];
  /** A round shield propped up to face the buyer. */
  const shield = (z: number, colour: string) => [tube(11, 11, 2, colour, [25, 41, z], [0, 0, -1.25], 14), ball(3.4, METALS.brightSteel, [27, 42, z])];
  const GOODS: Record<Wares | 'middle' | 'grand', { canvas: string; light: string; power: number; goods: () => BufferGeometry[] }> = {
    grand: { canvas: '#2c2747', light: '#c79bff', power: 1.2, goods: () => [...bottles(), ...blades()] },
    middle: { canvas: '#3d5563', light: '#a8dcff', power: 1.1, goods: () => [...blades(), ...shield(-30, METALS.brightSteel), ...shield(32, METALS.brightSteel)] },
    potions: {
      canvas: '#23483a',
      light: '#9dffb0',
      power: 0.7,
      goods: () => [...bottles(), ...glass(3, '#27487d'), ...glass(12, '#7a1d19'), ...glass(21, '#3c6a35'), ...glass(30, '#27487d'), ball(8, '#3a3d40', [18, 38, 41], [1, 0.8, 1])],
    },
    basic: {
      canvas: '#57301f',
      light: '#ffb35c',
      power: 0.8,
      goods: () => [...blades(), ...shield(-30, '#5a2f22'), hewn([9, 7, 6], '#5b4028', [23, 35, -10]), hewn([9, 7, 6], '#5b4028', [23, 35, -2])],
    },
    tomes: {
      canvas: '#5a2440',
      light: '#ffb0c8',
      power: 0.8,
      goods: () => [
        // Books in piles, and one open.
        ...[[-34, 4], [-20, 2], [30, 5]].flatMap(([z, many], k) =>
          Array.from({ length: many! }, (_, i) => hewn([13, 3, 10], ['#6e241c', '#2a4a7a', '#2f5a35', '#6a4a22'][(i + k) % 4]!, [21, 32.6 + i * 3.2, z!], [0, scatter(i + k * 7) * 0.6 - 0.3, 0], 0.3))),
        hewn([12, 1.6, 9], '#c9bd9a', [24, 33, 0], [0, 0, 0], 0.3),
        hewn([12, 1.6, 9], '#c9bd9a', [24, 33, 9], [0.12, 0, 0], 0.3),
        tube(1.6, 1.8, 7, '#d8cfb0', [16, 35, 17]),
        ball(1.7, '#ffd48a', [16, 40, 17], [1, 1.6, 1]),
      ],
    },
    combined: {
      canvas: '#2b3f5e',
      light: '#9cc4ff',
      power: 0.8,
      goods: () => [
        ...shield(-30, METALS.brightSteel),
        ...shield(32, '#8a6a2a'),
        // An anvil with a hammer on it.
        hewn([8, 7, 9], METALS.darkSteel, [22, 34, 0]),
        hewn([12, 5, 24], METALS.darkSteel, [22, 40, 0]),
        hewn([6, 5, 9], METALS.brightSteel, [22, 45, 3]),
        tube(1, 1, 18, '#4b3828', [22, 45, -8], [Math.PI / 2, 0, 0]),
      ],
    },
  };
  for (const stall of stalls) {
    const kind = GOODS[stall.wares ?? (stall.stock === 'grand' ? 'grand' : 'middle')];
    const [along, across] = [Math.cos(stall.turn), Math.sin(stall.turn)];
    lamps.push({ x: stall.x + along * 46 + across * 6, y: stall.y - across * 46 + along * 6, height: 62, colour: kind.light, power: kind.power });
    stand(
      join(
        ...Array.from({ length: 6 }, (_, i) => board([3, 27, 14.6], i, [31, 14, -37.5 + i * 15])),
        ...[0, 1, 2].map((i) => board([8.6, 3, 98], i + 1, [13.4 + i * 9, 29.5, 0])),
        ...Array.from({ length: 6 }, (_, i) => board([3, 68 + (i % 3) * 3, 14.6], i + 2, [-26, 34, -37.5 + i * 15])),
        ...[-46, 46].map((z) => tube(2.2, 2.8, 80, '#4b3828', [32, 38, z], [0, 0, z * 0.0006], 9)),
        ...[-46, 46].map((z) => tube(2.2, 2.8, 98, '#4b3828', [-28, 47, z], [0, 0, 0], 9)),
        finish(canvas.clone(), kind.canvas, [4, 87, 0], [0, 0, 0], [1, 1, 1]),
        ...kind.goods(),
        ball(3.6, '#ffd48a', [38, 60, 0], [1, 1.3, 1]),
        hoop(3.8, 0.5, '#33363a', [38, 56, 0], [Math.PI / 2, 0, 0]),
        hoop(3.8, 0.5, '#33363a', [38, 64, 0], [Math.PI / 2, 0, 0]),
        ...[0, 1, 2, 3].map((i) => board([26, 5.6, 26], i, [14, 3 + i * 6, 66], [0, 0.02 * i, 0])),
        ...Array.from({ length: 7 }, (_, i) => hewn([9, 5, 8], '#8b7a58', [8 + (i % 3) * 6, 26 + (i > 4 ? 4 : 0), 60 + (i % 2) * 11], [0, i, 0], 2)),
      ),
      stall,
      stall.turn,
      wood,
    );
  }

  // The helper's dais: worn steps, a circle of signs, and leaning stones about it.
  const spot = level.helperSpot;
  stand(
    join(...[[70, 3], [60, 6.5], [50, 10]].map(([radius, top]) => tube(radius! - 2, radius!, top!, '#62676c', [0, top! / 2, 0], [0, 0, 0], 11))),
    spot,
    0,
    stone,
  );
  [-2.5, -1.7, -0.7, 0.35].forEach((angle, i) => {
    const tall = 58 - (i % 2) * 20;
    const at = { x: spot.x + Math.cos(angle) * 74, y: spot.y + Math.sin(angle) * 74 };
    stand(join(hewn([18, tall, 11], '#565b60', [0, tall / 2 - 2, 0], [0.09, 0, i % 2 ? 0.12 : -0.07], 3), boulder(11, '#5b6064', i + 50).translate(12, 2, 8)), at, -angle + Math.PI / 2, stone);
  });
  circle(spot, 48, '#9a58f0', 7, 10.6, 0.75);
  lamps.push({ ...spot, height: 46, colour: '#a060ff', power: 1.3 });

  yield;
  const light = new LightField(level, (p) => Math.abs(toPath(p) - half - WALL / 2) < WALL / 2, lamps);

  return {
    group,
    stalls,
    lamps,
    land,
    toPaint: { ways, origin, extent, size, middle, lamps, field: light },
    haze: haze.children,
    marks,
    update(seconds, active) {
      spawns.forEach(({ portal, pool }, i) => {
        const on = active.includes(i);
        const pulse = 0.5 + Math.sin(seconds * 3) * 0.12;
        (portal.material as MeshBasicMaterial).opacity = on ? pulse + 0.3 : 0.08;
        (pool.material as MeshBasicMaterial).opacity = on ? pulse * 0.35 : 0.06;
      });
      turning.forEach((mesh, i) => (mesh.rotation.y = seconds * (i % 2 ? 0.25 : -0.25)));
    },
  };
}
