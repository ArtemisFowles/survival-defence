import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Ray,
  Raycaster,
  RingGeometry,
  ACESFilmicToneMapping,
  AdditiveBlending,
  CanvasTexture,
  EquirectangularReflectionMapping,
  MeshStandardMaterial,
  PMREMGenerator,
  SRGBColorSpace,
  type Material,
  type Texture,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ABILITIES, CLEAVE_REACH, PIERCE, type Ability, type AbilityId } from '../data/abilities';
import { HELPER } from '../data/helper';
import { SUMMONS } from '../data/summons';
import type { Level, Point, Stock, Wares } from '../data/level';
import { HEROES, MONSTERS, monsterType, type MonsterTypeId, type HeroTypeId } from '../data/units';
import { beamOf, beamTarget, DASH_TICKS } from '../rules/abilities';
import { distance } from '../rules/geometry';
import { clearLine, fits } from '../rules/terrain';
import { PING_LASTS, type Ping } from './herocolours';
import { formOf, guardStats, heroStats, monsterStats, shootsMoving } from '../rules/stats';
import { routeOfWave } from '../rules/step';
import { goalOf, TICKS_PER_SECOND, type GameEvent, type Hero, type Monster, type Unit, type World, type Zone } from '../rules/world';
import { abilityIcon } from './abilityicons';
import { troubles, underWay, type Trouble, type UnderWay } from './underway';
import { AIM, archery, ARROW_LONG, REST } from './scene/archery';
import { Effects, HALO_LINE, type Spot } from './scene/effects';
import { buildGround, type Ground } from './scene/ground';
import { Crowd } from './scene/crowd';
import { MOON } from './scene/field';
import { floorMaterial, paintFloor, type Style } from './scene/floor';
import { Lamps } from './scene/lamps';
import { jetMaterial, jetShape, orbMaterial, poolMaterial, shardMaterial, shardShape, wakeMaterial, wakeShape, type WaveKind } from './scene/magic';
import { replaced, toonScenery } from './scene/toon';
import { Pace } from './pace';
import { canvasFor, FilmPass, ShadePass } from './scene/lens';
import { clock, lighten } from './scene/materials';
import { Mirror, UNMIRRORED } from './scene/mirror';
import { drawLess } from './scene/place';
import { DRESSES, dressOf, type Dress } from './scene/dress';
import { makePuppet, MODEL_IDS, prepare, shapeOf, type Detail, type Fighting, type ModelId, type Puppet, type Upright } from './scene/models';
import { GESTURE_SECONDS, pose, type Gesture, type Motion } from './scene/poses';
import { tangle } from './scene/roots';
import { scatter } from './scene/scatter';
import type { UprightJoint } from './scene/skeletons';
import { halo, runes, contact } from './scene/textures';
import { Rain } from './scene/weather';
import { cone, box, join, tube } from './scene/shapes';

// The rules work on a flat map. Here map x is x, map y is z, and y is height, with
// one map pixel to one unit.

const COLOURS = {
  sky: '#0b1217',
  text: '#f4ecd6',
  shield: '#a9dcff',
  frost: '#9fdcf5',
  aim: '#ffe28a',
  chasing: '#e8b878',
  mine: '#6fb0ee',
  mate: '#5fc47c',
  foe: '#a89a84',
  good: '#74d680',
  bad: '#ff6b57',
  gold: '#ffd766',
  magic: '#c9a6ff',
};

/** About how much of the map fits on screen, at the hero's distance. Everyone sees much the same. */
const VIEW = { width: 860, height: 465 };
/** How many times as far across the player can see with the wheel turned all the way. */
const WIDEST = 1.3;
const WIDEST_SMALL = 1.7;
const USUAL_SMALL = 1.3;
/** What one notch of the wheel changes that by. */
const NOTCH = 0.1;
const LENS = 34;
/** How fast the arrow keys move the camera, in map units a second. */
const LOOK_SPEED = 950;
/** Ticks between two damage numbers of a beam. */
const BEAM_WORDS = 10;
const JET = jetShape();
/** Degrees the camera looks down. 90 would be straight down. */
const TILT = 45;
/** How much light comes from the sky all round. Metal gets more of it, in its own shader. */
const DIM = 0.4;

const MOONLIGHT = { colour: '#b9cdec', power: 4.6 };

/** The abilities that are cast. Passives are never seen by themselves. */
type Cast = { [K in AbilityId]: (typeof ABILITIES)[K] extends { passive: unknown } ? never : K }[AbilityId];

/** How each ability is acted out: a movement, or a shot from the bow. And its colour. */
const CAST_LOOKS: Record<Cast, { act: Gesture | 'shoot'; colour: string }> = {
  sweep: { act: 'spin', colour: '#ffab5e' },
  stomp: { act: 'slam', colour: COLOURS.gold },
  guard: { act: 'raise', colour: COLOURS.shield },
  quake: { act: 'slam', colour: COLOURS.gold },
  volley: { act: 'shoot', colour: '#ffab5e' },
  frost: { act: 'shoot', colour: COLOURS.frost },
  storm: { act: 'shoot', colour: '#ffab5e' },
  chains: { act: 'thrust', colour: '#c9d3dd' },
  leap: { act: 'raise', colour: COLOURS.gold },
  bloodrage: { act: 'raise', colour: '#ff4a3c' },
  whirlwind: { act: 'spin', colour: '#ff8a4a' },
  flicker: { act: 'spin', colour: '#ff7d9c' },
  knives: { act: 'spin', colour: '#ff9db3' },
  cuts: { act: 'spin', colour: '#ff7d9c' },
  fork: { act: 'thrust', colour: '#6fd4ff' },
  field: { act: 'thrust', colour: '#6fd4ff' },
  blink: { act: 'raise', colour: '#6fd4ff' },
  ball: { act: 'thrust', colour: '#8fd8ff' },
  tangle: { act: 'thrust', colour: '#b98a4a' },
  regrowth: { act: 'raise', colour: COLOURS.good },
  treants: { act: 'raise', colour: '#9be05a' },
  roots: { act: 'thrust', colour: '#9be05a' },
  cinder: { act: 'chop', colour: '#ff8a3a' },
  challenge: { act: 'raise', colour: '#ff8a3a' },
  dragon: { act: 'raise', colour: '#ff7a2a' },
  breath: { act: 'thrust', colour: '#ff8a3a' },
  wings: { act: 'raise', colour: '#ff8a3a' },
  anchor: { act: 'chop', colour: '#8fd0c8' },
  undertow: { act: 'thrust', colour: '#4fb0b8' },
  maelstrom: { act: 'spin', colour: '#5cc4cc' },
  heartseeker: { act: 'shoot', colour: '#ff6a6a' },
  mark: { act: 'shoot', colour: '#c06ae0' },
  bloodmoon: { act: 'raise', colour: '#ff5a5a' },
  skewer: { act: 'thrust', colour: '#b8fff2' },
  tailwind: { act: 'raise', colour: '#8ff5e6' },
  stormride: { act: 'thrust', colour: '#8ff5e6' },
  icelance: { act: 'thrust', colour: '#9fdcf5' },
  deepfreeze: { act: 'raise', colour: '#9fdcf5' },
  winterbreath: { act: 'thrust', colour: '#9fdcf5' },
  soulburst: { act: 'thrust', colour: '#6dffb4' },
  gravity: { act: 'thrust', colour: '#46c48c' },
  unbound: { act: 'raise', colour: '#6dffb4' },
};

/** What the wave of each ability is made of, where it is not plain force. */
const ELEMENTS: Partial<Record<AbilityId, WaveKind>> = {
  stomp: 'dust', quake: 'dust', leap: 'dust', chains: 'dust', tangle: 'dust', frost: 'frost', deepfreeze: 'frost', winterbreath: 'frost', icelance: 'frost',
  anchor: 'water', undertow: 'water', maelstrom: 'water', dragon: 'fire', wings: 'fire', challenge: 'fire', storm: 'fire',
};

const LOOKS = CAST_LOOKS as Record<AbilityId, (typeof CAST_LOOKS)[Cast]>;

/** What a hero under the effect of each of these shines with. */
const UNDER: Partial<Record<AbilityId, string>> = {
  bloodrage: '#7a1408',
  regrowth: '#1f5a1c',
  bloodmoon: '#5e0d18',
  tailwind: '#15504c',
  unbound: '#177a4e',
};

/** When a slam comes back to earth. */
const LANDING = GESTURE_SECONDS.slam * 0.35;

/** Ticks before an attack at which a figure starts getting ready for it. */
const WIND_UP_TICKS = 9;
const ARROW_HEIGHT = 40;

type Tones = readonly [light: string, main: string, deep: string];
/** Dried blood, moss and old brass. */
const BARS = {
  foe: ['#a8503c', '#7f2a20', '#4c1511'],
  hero: ['#8d9a5c', '#5f6e35', '#36411d'],
  friend: ['#b3a06a', '#85713f', '#4d4022'],
} as const satisfies Record<string, Tones>;

interface Quality {
  /** Dots drawn for each dot of the page, at most. */
  sharpness: number;
  /** More than one smooths edges. */
  samples: number;
  mirror: boolean;
  /** Soft dark in corners. The dark under things is there either way. */
  shade: boolean;
  bloom: boolean;
  /** Dots across the shadow map, or none, and how many frames each one serves. */
  shadows: number;
  every: number;
  /** The full shapes, or simpler ones with far fewer faces. */
  shapes: 'full' | 'simple';
  /** Worked out in full for every dot, or with the ground and all lamplight done when the game loads, or drawn flat like a cartoon. */
  style: 'live' | 'painted' | 'toon';
  /** Share of the grass and ferns. */
  growth: number;
  /** Sheets of mist, and whether it rains. */
  mist: number;
  rain: boolean;
}

const TOON = { samples: 0, mirror: false, shade: false, bloom: false, shadows: 0, every: 1, shapes: 'simple', style: 'toon', growth: 0, mist: 0, rain: false } as const;
/** From the finest to the quickest. */
const QUALITY: Quality[] = [
  { sharpness: 1.5, samples: 2, mirror: true, shade: true, bloom: true, shadows: 3072, every: 1, shapes: 'full', style: 'live', growth: 1, mist: 3, rain: true },
  { sharpness: 1.25, samples: 2, mirror: false, shade: true, bloom: true, shadows: 2048, every: 1, shapes: 'full', style: 'painted', growth: 1, mist: 2, rain: true },
  { sharpness: 1, samples: 2, mirror: false, shade: false, bloom: true, shadows: 2048, every: 2, shapes: 'simple', style: 'painted', growth: 0.7, mist: 1, rain: true },
  { sharpness: 0.85, samples: 0, mirror: false, shade: false, bloom: true, shadows: 1536, every: 2, shapes: 'simple', style: 'painted', growth: 0.4, mist: 1, rain: true },
  { sharpness: 0.7, samples: 0, mirror: false, shade: false, bloom: false, shadows: 1024, every: 3, shapes: 'simple', style: 'painted', growth: 0.2, mist: 0, rain: false },
  // Better a clear drawing than a blurred photograph.
  { ...TOON, sharpness: 1 },
  { ...TOON, sharpness: 0.7 },
];
/** Phones and tablets, which have far more dots than they can fill, are always drawn. */
const QUALITY_TOUCH: Quality[] = [2, 1.5, 1.15, 0.85, 0.65].map((sharpness) => ({ ...TOON, sharpness }));
/** Where to begin on a computer not seen before. */
const FIRST_STEP = 2;

const rememberedAs = (touch: boolean) => `survival-defence picture ${touch ? 'touch' : 'desktop'} 2`;

function lastStep(steps: Quality[], touch: boolean): number {
  try {
    const step = Number(localStorage.getItem(rememberedAs(touch)) ?? FIRST_STEP);
    return steps[step] ? step : FIRST_STEP;
  } catch {
    return FIRST_STEP; // Storage can be turned off.
  }
}

export interface AimPreview {
  heroId: number;
  /** Null when it reaches everywhere. */
  range: number | null;
  radius: number;
  at: Point | null;
  /** The one monster it would strike. */
  targetId?: number;
  /** Width of a strip from the hero to the place. */
  strip?: number;
  /** Degrees of a wedge from the hero towards the place. */
  cone?: number;
}

export interface Mouse {
  clientX: number;
  clientY: number;
}

/** A unit as it is drawn, with where it is in each of its movements. */
interface Figure extends Omit<Motion, 'time'> {
  puppet: Puppet;
  facing: number;
  at: Point;
  sinceStruck: number;
  /** Drawn together with its kind, with these under it. Not so for heroes. */
  crowd?: { grounded: boolean; seen: boolean; ring: Color; ringSize: number };
  shadow?: Mesh;
  ring?: Mesh<BufferGeometry, MeshBasicMaterial>;
  bubble?: Mesh;
  /** What shows that it burns all around it. */
  heat?: { group: Group; edge: Mesh; nextEmber: number };
  stars?: Group;
  /** What pours from its hands: which way and how far, and seconds until the next flakes. */
  jet?: { mesh: Mesh<BufferGeometry, ReturnType<typeof jetMaterial>>; way: number; long: number; spray: number };
  /** In mid leap, with its shadow left on the ground. */
  airborne?: boolean;
  bow?: { string: Line; arrow: Mesh };
  /** What the drawing hand should be doing by the time of the next shot. */
  reload: number;
  leisure: number;
}

interface ShownZone {
  group: Group;
  pieces: InstancedMesh | null;
  /** Streaks behind falling pieces. */
  streaks: InstancedMesh | null;
  nextBolt: number;
  born: number;
  /** A ball of lightning: its glowing layers. */
  ball?: Mesh[];
  /** Roots over a strip of ground. */
  roots?: { vines: Mesh; earth: Mesh<BufferGeometry, MeshBasicMaterial>; border: Mesh<BufferGeometry, MeshBasicMaterial>; withered: boolean };
}

interface Words extends Point {
  text: string;
  height: number;
  size: number;
  colour: string;
  age: number;
  life: number;
}

/** The routes in use, or during a break the one the next wave will take. */
function nextRoutes({ level, waves, wave, spawning }: World): number[] {
  const coming = spawning.length > 0 ? spawning.map((s) => s.wave) : [Math.min(wave + 1, waves.length)];
  return coming.map((n) => routeOfWave(level, n));
}

const flat = (g: BufferGeometry) => g.rotateX(-Math.PI / 2);
const SHEET = flat(new PlaneGeometry(2, 2));
const THIN_RING = flat(new RingGeometry(0.985, 1, 72));
const DISC = flat(new CircleGeometry(1, 56));
/** From the origin along x. */
const STRIP = flat(new PlaneGeometry(1, 1)).translate(0.5, 0, 0);
const DASHES = flat(
  mergeGeometries(
    Array.from({ length: 40 }, (_, i) => new RingGeometry(0.985, 1, 3, 1, (i * Math.PI) / 20, 0.09)),
  ),
);
/** Its point is at the origin, facing along x: a barbed steel head bound to an ash shaft, three feathers and a nock. */
const ARROW = join(
  tube(0.42, 0.5, 25, '#9a744a', [-17, 0, 0], [0, 0, Math.PI / 2], 6),
  cone(0.75, 6.4, '#dfe6ec', [-3.2, 0, 0], [0, 0, -Math.PI / 2], 4),
  box([4.6, 0.35, 3.5], '#aeb7bf', [-5, 0, 0], [0, Math.PI / 4, 0]),
  box([1.6, 0.3, 4.8], '#7d868e', [-7.2, 0, 0]),
  tube(0.72, 0.72, 2.2, '#3a2a1c', [-8.6, 0, 0], [0, 0, Math.PI / 2], 6),
  tube(0.68, 0.68, 1.2, '#b03a2c', [-20.6, 0, 0], [0, 0, Math.PI / 2], 6),
  tube(0.68, 0.68, 1.4, '#d8cdb0', [-29.6, 0, 0], [0, 0, Math.PI / 2], 6),
  ...[0, 1, 2].flatMap((i) => {
    const [y, z] = [Math.cos(i * 2.094), Math.sin(i * 2.094)];
    const shade = i ? '#d9d2bf' : '#a03226';
    // Cut on the slant, low at the front.
    return [[-22.8, 0.9, 3], [-25.2, 1.3, 3], [-27.6, 1.7, 2.6]].map(([x, tall, long]) => box([long!, tall! * 1.5, 0.22], shade, [x!, y * tall!, z * tall!], [i * 2.094, 0, 0]));
  }),
);
/** Colours shine this much brighter than anything lit, so that they glow. */
const GLOW = 1.3;

const see = (color: string, opacity: number, map: Texture | null = null) =>
  new MeshBasicMaterial({
    color: new Color(color).multiplyScalar(GLOW),
    map,
    transparent: true,
    opacity,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });

const SHAFTS = new MeshStandardMaterial({ vertexColors: true, emissive: '#4a3a24', roughness: 0.6 });

/** Its point is at the origin, facing along x. */
const KNIFE = join(
  box([12, 1, 3], '#e9f0f7', [-9, 0, 0]),
  cone(1.7, 6, '#e9f0f7', [-3, 0, 0], [0, 0, -Math.PI / 2], 4),
  box([5, 1.4, 1.6], '#6b2438', [-17, 0, 0]),
);
/** A clawing root, growing up from the ground. */
const ROOT = join(
  tube(2.2, 3.4, 16, '#5d4027', [0, 8, 0], [0, 0, 0.15], 5),
  tube(1.2, 2.2, 13, '#6f4d2f', [1, 21, 0], [0, 0, -0.55], 5),
  cone(1.2, 11, '#87623d', [8.4, 27.6, 0], [0, 0, -1.5], 5),
  cone(2, 6, '#8cc152', [-3, 15, 0], [0, 0, 1], 4),
);
/** What goes on inside a lasting area. Pieces fall, circle or grow; bolts flicker over the ground. */
const ZONE_LOOKS: Partial<
  Record<AbilityId, { pieces?: BufferGeometry; motion?: 'fall' | 'circle' | 'grow'; count?: number; bolts?: 'ground'; pool?: 'whirl' | 'charged' }>
> = {
  storm: { pieces: ARROW, motion: 'fall', count: 190 },
  cuts: { pieces: KNIFE, motion: 'circle' },
  roots: { pieces: ROOT, motion: 'grow' },
  field: { bolts: 'ground', pool: 'charged' },
  maelstrom: { pool: 'whirl' },
};

/** Over the stalls of the basic shop. */
const SIGNS: Record<Wares, string> = { potions: 'Potions', basic: 'Basic items', combined: 'Combined', tomes: 'Tomes' };

/** Dots drawn for each dot of a letter. */
const LETTERING = 1.5;

interface Shot {
  shape: BufferGeometry;
  look: Material;
  wake: Material;
  /** How long and how wide what it leaves behind is. */
  wakes: [long: number, wide: number];
  /** A fainter skin round it, this many times its size. */
  halo?: { look: Material; size: number };
  /** Given off on the way, and where it strikes. */
  sheds(effects: Effects, at: Spot, colour: string): void;
  bursts(effects: Effects, at: Spot, colour: string): void;
  colour: string;
}
const GLOBE = new IcosahedronGeometry(1, 3);
const globe = (size: number) => GLOBE.clone().scale(size, size, size);
/** What each ranged fighter sends flying. Anything not here shoots arrows. */
const GLOWING: Partial<Record<ModelId, Shot>> = {
  stormcaller: {
    shape: globe(5.5),
    look: orbMaterial('#2f8fe0', '#d8f4ff', 1.2),
    wake: wakeMaterial('#4fb4f0', 'power', 0.8),
    wakes: [46, 7],
    halo: { look: orbMaterial('#1c62b0', '#6fc4ff', 0.4), size: 1.7 },
    colour: '#6fd4ff',
    sheds(effects, at, colour) {
      const n = at.x * 3.7 + at.y;
      const end = { x: at.x + (scatter(n) - 0.5) * 34, y: at.y + (scatter(n + 1) - 0.5) * 34, height: at.height + (scatter(n + 2) - 0.5) * 26 };
      effects.beam(at, end, colour, { wild: 5, thick: 0.45, life: 0.1 });
    },
    bursts(effects, at, colour) {
      for (const k of [0, 1, 2]) effects.beam(at, { x: at.x + Math.cos(k * 2.1 + at.x) * 30, y: at.y + Math.sin(k * 2.1 + at.x) * 30, height: 4 }, colour, { wild: 7, thick: 0.6, life: 0.2 });
      effects.cloud('glow', at, colour, { count: 1, size: 20, grow: 1.4, life: 0.2, strength: 0.7 });
    },
  },
  wildkeeper: {
    shape: join(cone(2.6, 11, '#6d4a2a', [-3, 0, 0], [0, 0, -Math.PI / 2], 6), ...[0, 1, 2, 3].map((i) => cone(2, 9, i % 2 ? '#7fae45' : '#a5d45c', [-9, Math.cos(i * 1.57) * 2.4, Math.sin(i * 1.57) * 2.4], [0, 0, Math.PI / 2 + 0.3], 3))),
    look: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: '#2c4a12' }),
    wake: wakeMaterial('#8fdc4a', 'power', 0.45),
    wakes: [40, 5],
    colour: '#a4d65e',
    sheds: (effects, at, colour) => effects.cloud('leaf', at, colour, { count: 1, spread: 4, out: 14, up: 6, size: 4.4, grow: 0.9, life: 0.6, lift: -26 }),
    bursts: (effects, at, colour) => effects.cloud('leaf', at, colour, { count: 7, spread: 5, out: 80, up: 50, size: 4.6, grow: 0.9, life: 0.7, lift: -60 }),
  },
  frostweaver: {
    shape: shardShape(),
    look: shardMaterial('#7cc3ea'),
    wake: wakeMaterial('#7fc0e4', 'power', 0.5),
    wakes: [44, 6],
    colour: '#a9d8f0',
    sheds: (effects, at, colour) => effects.cloud('mist', at, colour, { count: 1, spread: 3, out: 6, size: 6, grow: 2.2, life: 0.6, strength: 0.6, lift: -4 }),
    bursts(effects, at, colour) {
      effects.burst(at, '#cfeeff', 7, 60, 0, at.height);
      effects.cloud('mist', at, colour, { count: 5, spread: 6, out: 40, size: 12, grow: 2, life: 0.6, strength: 0.7 });
    },
  },
  soulbinder: {
    shape: globe(5),
    look: orbMaterial('#1f9c62', '#c9ffe4', 1.1),
    wake: wakeMaterial('#46d692', 'power', 0.8),
    wakes: [58, 8],
    halo: { look: orbMaterial('#0f6a44', '#5cf0ac', 0.35), size: 1.8 },
    colour: '#58d69c',
    sheds: (effects, at, colour) => effects.cloud('mist', at, colour, { count: 1, spread: 4, out: 9, up: 8, size: 6, grow: 1.9, life: 0.6, strength: 0.6 }),
    bursts: (effects, at, colour) => effects.cloud('mist', at, colour, { count: 7, spread: 5, out: 40, up: 46, size: 9, grow: 1.8, life: 0.75, strength: 0.8 }),
  },
  dragon: {
    shape: globe(9),
    look: orbMaterial('#e04a10', '#ffd070', 1.2),
    wake: wakeMaterial('#ff7a26', 'fire', 1),
    wakes: [84, 15],
    halo: { look: orbMaterial('#a02a06', '#ff8a30', 0.4), size: 1.6 },
    colour: '#ff8430',
    sheds(effects, at, colour) {
      effects.cloud('flame', at, colour, { count: 2, spread: 5, out: 16, up: 18, size: 10, grow: 1.4, life: 0.4, strength: 0.8 });
      effects.cloud('smoke', at, '#1c1816', { count: 1, spread: 4, up: 16, size: 9, grow: 2.2, life: 0.8, strength: 0.4, delay: 0.12 });
    },
    bursts: (effects, at) => effects.blast(at, 58),
  },
  spitter: {
    shape: globe(5).scale(1.25, 0.9, 0.9),
    look: orbMaterial('#6f9c1c', '#d8f070', 1),
    wake: wakeMaterial('#86ac2a', 'power', 0.35),
    wakes: [30, 5],
    colour: '#a6cc3c',
    sheds: (effects, at, colour) => effects.cloud('drop', at, colour, { count: 1, spread: 3, out: 6, size: 2.4, grow: 0.8, life: 0.5, lift: -90 }),
    bursts(effects, at, colour) {
      effects.cloud('drop', at, colour, { count: 9, spread: 5, out: 80, up: 60, size: 3, grow: 0.7, life: 0.5, lift: -130 });
      effects.cloud('mist', at, '#7e9a34', { count: 3, spread: 6, out: 14, up: 12, size: 11, life: 0.7, strength: 0.5 });
    },
  },
};

/** Draws the world in 3D. Reads game state, never changes it. */
export class Renderer {
  private readonly gl: WebGLRenderer;
  private readonly pen: CanvasRenderingContext2D;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(LENS, 1, 100, 5000);
  private readonly sun = new DirectionalLight(MOONLIGHT.colour, MOONLIGHT.power);
  private readonly lamps = new Lamps(8);
  private readonly effects = new Effects(this.lamps);
  private readonly rain = new Rain();
  private readonly composer: EffectComposer;
  private readonly mirror = new Mirror();
  private readonly shade = new ShadePass(this.camera);
  private readonly bloom = new UnrealBloomPass(new Vector2(256, 256), 0.3, 0.45, 1);
  private readonly halo = halo();
  private readonly signs = runes(6);
  private readonly underfoot = new MeshBasicMaterial({ color: '#000000', map: contact(), transparent: true, opacity: 0.95, depthWrite: false });
  private readonly caster = new Raycaster();
  private ground: (Ground & { level: Level; live: Material; toon?: Group; floors: Partial<Record<Style, Material>>; painted?: Style }) | null = null;
  private readonly crowd = new Crowd(SHEET, see('#ffffff', 1, this.halo), this.underfoot);

  /** Positions one tick ago, so movement can be drawn smoothly between ticks. */
  private previous = new Map<number, Point>();
  private facing = new Map<number, number>();
  private figures = new Map<number, Figure>();
  /** The dead, until they are gone from sight. */
  private fallen: { figure: Figure; lies: number }[] = [];
  private readonly helper: Figure;
  private arrows = new Map<number, { mesh: Mesh; total: number; born: number; from: Vector3 | null; sheds: Shot | undefined; next: number }>();
  private zones = new Map<number, ShownZone>();
  private words: Words[] = [];
  /** Times the usual width of the view: now, and where it is heading. */
  private wide = 1;
  private wideGoal = 1;
  private widest = WIDEST;
  private readonly aim = {
    reach: new Mesh(DASHES, see(COLOURS.aim, 0.95)),
    edge: new Mesh(THIN_RING, see(COLOURS.aim, 1)),
    area: new Mesh(DISC, see(COLOURS.aim, 0.07)),
    strip: new Mesh(STRIP, see(COLOURS.aim, 0.1)),
    cone: new Mesh(DISC, see(COLOURS.aim, 0.13)),
  };
  private seconds = 0;

  /** Chooses how finely to draw. */
  readonly pace: Pace;
  private readonly steps: Quality[];
  /** What draws the picture, as the browser tells it. */
  readonly card: string;
  private lastDrawn = 0;
  private frames = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** Lies over the 3D view, for bars and words. */
    private readonly overlay: HTMLCanvasElement,
    /** On a phone or tablet. */
    private readonly touch = false,
  ) {
    this.steps = touch ? QUALITY_TOUCH : QUALITY;
    this.pace = new Pace(this.steps.length, lastStep(this.steps, touch));
    this.pen = overlay.getContext('2d')!;
    this.gl = new WebGLRenderer({ canvas, antialias: touch, alpha: true, powerPreference: 'high-performance' });
    const context = this.gl.getContext();
    const names = context.getExtension('WEBGL_debug_renderer_info');
    this.card = String(context.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : context.RENDERER));
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = PCFShadowMap;
    const { scene, sun } = this;
    this.camera.layers.enable(UNMIRRORED);
    this.rain.lines.layers.set(UNMIRRORED);
    scene.background = new Color(COLOURS.sky);
    scene.fog = new Fog(COLOURS.sky, 900, 1900);
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.toneMappingExposure = 1.5;
    scene.environment = nightSky(this.gl);
    scene.environmentIntensity = DIM;
    scene.add(new HemisphereLight('#6f8096', '#1d2229', 0.55), sun, sun.target, this.effects.group, this.lamps.group, this.rain.lines, this.crowd.group);
    // More than one sample smooths edges, which drawing to a texture would otherwise lose.
    this.composer = new EffectComposer(this.gl, canvasFor());
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.composer.addPass(this.shade);
    // Glow is soft, so half as many dots will do.
    const { bloom } = this;
    const full = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => full(Math.ceil(w / 2), Math.ceil(h / 2));
    this.composer.addPass(bloom);
    this.composer.addPass(new FilmPass());
    sun.shadow.autoUpdate = false;
    Object.assign(sun.shadow.camera, { left: -680, right: 680, top: 680, bottom: -680, near: 100, far: 2100 });
    sun.shadow.normalBias = 1.5;
    for (const mesh of Object.values(this.aim)) scene.add(mesh);
    // Anything written before its letters had loaded is written again.
    document.fonts?.addEventListener('loadingdone', () => this.lettering.clear());
    this.helper = this.makeFigure('helper', { x: 0, y: 0 }, Math.PI / 2, { alone: true });
    scene.add(this.helper.puppet.root);
    this.setQuality();
  }

  // --- From the screen to the map ---

  private rayAt({ clientX, clientY }: Mouse): Ray {
    const box = this.canvas.getBoundingClientRect();
    const spot = new Vector2(
      ((clientX - box.left) / box.width) * 2 - 1,
      1 - ((clientY - box.top) / box.height) * 2,
    );
    this.caster.setFromCamera(spot, this.camera);
    return this.caster.ray;
  }

  /** The place on the ground under the mouse. */
  toMap(mouse: Mouse): Point {
    const hit = this.rayAt(mouse).intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    return hit ? { x: hit.x, y: hit.z } : { x: 0, y: 0 };
  }

  /** The monster under the mouse, being generous about near misses, by `slack`. Its whole body counts. */
  monsterAt(world: World, mouse: Mouse, alpha: number, slack = 8): number | null {
    const ray = this.rayAt(mouse);
    let best: number | null = null;
    let least = 1;
    for (const m of world.monsters) {
      const { radius } = MONSTERS[m.type];
      const height = this.figures.get(m.id)?.puppet.height ?? 0;
      const miss = missBy(ray, this.drawnAt(m, alpha), height) / (radius + slack);
      if (miss < least) {
        best = m.id;
        least = miss;
      }
    }
    return best;
  }

  /** The shop whose stall is under the mouse. */
  shopAt(mouse: Mouse): { stock: Stock; wares?: Wares } | null {
    const ray = this.rayAt(mouse);
    return this.ground?.stalls.find((stall) => missBy(ray, stall, 80) < 55) ?? null;
  }

  /** The four corners of the ground now on screen, in order round the edge. */
  view(): Point[] {
    const { left, top, right, bottom } = this.canvas.getBoundingClientRect();
    return [
      { clientX: left, clientY: top },
      { clientX: right, clientY: top },
      { clientX: right, clientY: bottom },
      { clientX: left, clientY: bottom },
    ].map((corner) => this.toMap(corner));
  }

  // --- Following the game ---

  /** Forgets everything on screen, for a new game. */
  reset(): void {
    for (const { puppet } of [...this.figures.values(), ...this.fallen.map((f) => f.figure)]) this.discard(puppet);
    for (const { mesh } of this.arrows.values()) this.scene.remove(mesh);
    for (const { group } of this.zones.values()) this.scene.remove(group);
    for (const { stars, jet } of this.figures.values()) {
      stars?.removeFromParent();
      jet?.mesh.removeFromParent();
    }
    for (const map of [this.previous, this.facing, this.figures, this.arrows, this.zones]) map.clear();
    this.fallen = [];
    this.words = [];
    this.effects.clear();
    this.underBeam.clear();
    this.free = null;
    this.astray = { x: 0, y: 0 };
  }

  // --- Looking about ---

  /** Where the camera has been taken, once it is let go of the hero. */
  private free: Point | null = null;
  /** How far it still is from the hero on its way back. */
  private astray: Point = { x: 0, y: 0 };
  private looked = 0;

  get locked(): boolean {
    return this.free === null;
  }

  lockCamera(on: boolean): void {
    if (on === this.locked) return;
    if (this.free) this.astray = { x: this.free.x - this.mine.x, y: this.free.y - this.mine.y };
    this.free = on ? null : { x: this.mine.x + this.astray.x, y: this.mine.y + this.astray.y };
  }

  /** At once, without a flight across the map. */
  snapToHero(): void {
    this.free = null;
    this.astray = { x: 0, y: 0 };
  }

  /** Call once a frame with the direction to move the camera in, which lets go of the hero. Works while the game is stopped as well. */
  look({ dx, dy }: { dx: number; dy: number }): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.looked) / 1000);
    this.looked = now;
    const back = Math.exp(-dt * 11);
    this.astray = { x: this.astray.x * back, y: this.astray.y * back };
    if (dx === 0 && dy === 0) return;
    this.lockCamera(false);
    const step = (LOOK_SPEED * this.wide * dt) / Math.hypot(dx, dy);
    this.moveCamera(dx * step, dy * step);
  }

  /** Takes the camera somewhere, away from the hero, and shows so many times the usual width. */
  showPlace(at: Point, wide: number): void {
    this.free = { ...at };
    this.wideGoal = Math.min(this.widest, wide);
  }

  /** Moves the camera so that the ground stays under the fingers drawing it along. */
  dragMap(from: Mouse, to: Mouse): void {
    const [a, b] = [this.toMap(from), this.toMap(to)];
    this.lockCamera(false);
    this.moveCamera(a.x - b.x, a.y - b.y);
  }

  private moveCamera(dx: number, dy: number): void {
    const { width, height } = this.ground!.level;
    const { x, y } = this.free!;
    this.free = { x: Math.min(width, Math.max(0, x + dx)), y: Math.min(height, Math.max(0, y + dy)) };
  }

  /** Where the player's hero was last drawn. */
  private mine: Point = { x: 0, y: 0 };

  mark(kind: 'moveMark' | 'attackMark', p: Point): void {
    this.effects.mark(p, kind === 'moveMark' ? COLOURS.good : COLOURS.bad);
  }

  /** Places pointed out a moment ago. */
  pings: Ping[] = [];

  /** Someone points out a place, or sends bots there. */
  ping(at: Point, colour: string, name: string): void {
    // One for each player is enough to look at.
    this.pings = [...this.pings.filter((p) => p.name !== name || p.colour !== colour), { at, colour, name, since: performance.now() }];
    this.effects.mark(at, colour);
    // Dark, as the glow brightens it.
    this.effects.wave(at, `#${new Color(colour).multiplyScalar(0.3).getHexString()}`, 130);
  }

  /** Call just before each tick. */
  beforeTick(world: World): void {
    this.previous.clear();
    for (const u of [...world.heroes, ...world.guards, ...world.monsters, ...world.arrows, ...world.spits]) {
      this.previous.set(u.id, { x: u.x, y: u.y });
    }
  }

  /** Call just after each tick, with what happened in it. */
  afterTick(world: World, events: readonly GameEvent[]): void {
    const { effects } = this;
    for (const u of [...world.heroes, ...world.guards, ...world.monsters]) {
      const was = this.previous.get(u.id);
      // One that shoots as it walks looks at what it shoots.
      const shooting = 'buffs' in u && shootsMoving(u) && (this.figures.get(u.id)?.sinceAttack ?? 9) < 0.45;
      if (was && distance(was, u) > 0.3 && !shooting && !this.casting(u.id)) this.facing.set(u.id, Math.atan2(u.y - was.y, u.x - was.x));
    }
    this.countBeams(world);
    for (const e of events) {
      switch (e.type) {
        case 'attack': {
          const from = this.previous.get(e.attackerId);
          const to = this.previous.get(e.targetId);
          if (from && to && !this.casting(e.attackerId)) this.facing.set(e.attackerId, Math.atan2(to.y - from.y, to.x - from.x));
          this.strike(e.attackerId);
          break;
        }
        case 'hurt': {
          if (this.underBeam.has(e.targetId)) {
            // Ten numbers a second on top of each other could not be read.
            this.underBeam.get(e.targetId)!.damage += e.damage;
            break;
          }
          const figure = this.figures.get(e.targetId);
          if (figure && e.damage > 0) figure.sinceStruck = 0;
          const at = this.previous.get(e.targetId);
          if (at && figure && ![...world.heroes, ...world.guards].some((u) => u.id === e.targetId)) {
            this.say(at, String(e.damage), figure.puppet.height, 26, COLOURS.text, 0.7);
            effects.burst(at, '#5a0a10', 5, 30, 0, figure.puppet.height * 0.6);
            effects.stain('blood', at, 13 + Math.min(22, e.damage / 9));
          }
          break;
        }
        case 'cast':
          this.showCast(e.heroId, e.ability, e, e.from);
          break;
        case 'chain': {
          const hero = world.heroes.find((h) => h.id === e.heroId);
          if (!hero) break;
          if (e.ability === 'stormride') {
            this.runThrough(hero, e.points[0]!, e.from ?? hero);
            break;
          }
          let from: Spot = e.from ? { ...e.from, height: 24 } : { x: hero.x, y: hero.y, height: 44 };
          e.points.forEach((p, i) => {
            const to = { ...p, height: 24 };
            const { colour } = LOOKS[e.ability ?? 'fork'];
            const lightning = e.ability === undefined || e.ability === 'fork';
            effects.beam(from, to, colour, { wild: lightning ? 9 : 0, thick: lightning ? 1.5 : 5, life: lightning ? 0.34 : 0.45, delay: i * 0.05 });
            effects.burst(p, lightning ? '#c9f3ff' : colour, 6, 40, i * 0.05, 24);
            from = to;
          });
          break;
        }
        case 'whirl': {
          const { radius = 60 } = ABILITIES[e.ability] as Ability;
          const at = world.heroes.find((h) => h.id === e.heroId);
          if (!at) break;
          effects.slash(at, this.seconds * 9, radius, 32, true, LOOKS[e.ability].colour);
          effects.burst(at, '#5d5348', 5, 60, 0, 3);
          effects.cloud('smoke', { ...pick(at), height: 5 }, '#4d443a', { count: 4, spread: radius * 0.6, out: 60, up: 14, size: 11, grow: 2.2, life: 0.6, strength: 0.4 });
          break;
        }
        case 'zap': {
          const zone = world.zones.find((z) => z.id === e.zoneId) ?? null;
          const from = zone ?? this.zones.get(e.zoneId)?.group.position;
          if (!from) break;
          const centre = { x: from.x, y: 'z' in from ? from.z : from.y, height: BALL_HEIGHT };
          e.points.forEach((p, i) => {
            // Past a handful, the rest only show where they land.
            if (i < 8) effects.beam(centre, { ...p, height: 24 }, LOOKS.ball.colour, { wild: 11, thick: 0.8, life: 0.26 });
            effects.burst(p, '#d6f2ff', 5, 45, 0.04, 24);
          });
          break;
        }
        case 'cleave':
          effects.slash(e, (this.facing.get(e.heroId) ?? 0) + 0.5, CLEAVE_REACH, 26);
          break;
        case 'pierce':
          effects.gust({ x: e.x, y: e.y, height: 30 }, Math.atan2(e.to.y - e.y, e.to.x - e.x), PIERCE.degrees, PIERCE.reach, '#4d9f93', e.struck);
          break;
        case 'pulled': {
          const hero = world.heroes.find((h) => h.id === e.heroId);
          const monster = world.monsters.find((m) => m.id === e.monsterId);
          if (!hero || !monster || e.ability !== 'chains') break;
          effects.chain({ ...pick(hero), height: 38 }, { ...pick(monster), height: 20 }, 0.5);
          break;
        }
        case 'landed': {
          const { radius = 60 } = ABILITIES[e.ability] as Ability;
          effects.wave(e, LOOKS[e.ability].colour, radius, 0, ELEMENTS[e.ability]);
          effects.burst(e, '#5d5348', 26, radius * 0.8, 0, 4);
          effects.stain('crater', e, radius * 0.95);
          const figure = this.figures.get(e.heroId);
          // Picks up the slam from where it touches down.
          if (figure) Object.assign(figure, { gesture: 'slam', sinceGesture: LANDING });
          break;
        }
        case 'helperCast': {
          const { radius = 60, heal, slow, guard } = HELPER.spells[e.slot]!;
          const colour = heal ? COLOURS.good : slow ? COLOURS.frost : COLOURS.magic;
          effects.wave(e, colour, radius, 0, slow ? 'frost' : 'power');
          if (heal || guard) effects.column(e, colour, 30);
          effects.wave(world.level.helperSpot, colour, 60);
          Object.assign(this.helper, { gesture: 'raise', sinceGesture: 0 });
          break;
        }
        case 'guardGone':
          effects.burst(e, '#a3adba', 12, 45, 0, 30);
          break;
        case 'monsterKilled':
          this.fell(e.monsterId, 1.1);
          break;
        case 'critical':
          this.say(e, 'Critical', 92, 22, COLOURS.gold, 0.7);
          effects.burst(e, '#a06a18', 10, 60, 0, 30);
          break;
        case 'killingBlow':
          // Only for whoever struck it, and above the numbers of the others that were hit.
          if (e.heroId === this.me) this.say(e, 'Killing blow!', 112, 34, '#ff4338', 1.4);
          break;
        case 'evaded': {
          const at = world.heroes.find((h) => h.id === e.heroId);
          if (!at) break;
          effects.smoke(at, '#3a3452');
          this.say(at, 'Miss', 66, 24, '#c9b8ff', 0.6);
          break;
        }
        case 'heroDied':
          this.fell(e.heroId, 2.5);
          break;
        case 'leak':
          effects.wave(goalOf(world.level), COLOURS.bad, 80);
          effects.column(goalOf(world.level), COLOURS.bad, 40);
          break;
        case 'levelUp': {
          const hero = world.heroes.find((h) => h.id === e.heroId);
          if (!hero) break;
          effects.column(hero, COLOURS.gold, 34, 150);
          effects.wave(hero, COLOURS.gold, 70);
          this.say(hero, `Level ${e.level}`, 84, 30, COLOURS.gold, 1.1);
          break;
        }
        case 'teleported':
          for (const at of [e.from, e.to]) effects.column(at, '#b886ff', 42, 140);
          break;
        case 'heroReturned':
          effects.column(goalOf(world.level), COLOURS.good, 36, 140);
          break;
      }
    }
  }

  /** One blow of a ride: the wind that carried it behind a monster, and the spear back through it. */
  private runThrough(hero: Hero, at: Point, from: Point): void {
    const { effects } = this;
    const { colour } = LOOKS.stormride;
    const way = distance(at, hero) > 1 ? Math.atan2(at.y - hero.y, at.x - hero.x) : (this.facing.get(hero.id) ?? 0);
    const [x, y] = [Math.cos(way), Math.sin(way)];
    this.facing.set(hero.id, way);
    this.strike(hero.id);
    // It is fast, so the way it came stays to be seen for a while.
    const was = this.rideFrom.get(hero.id) ?? from;
    this.rideFrom.set(hero.id, { x: hero.x, y: hero.y });
    effects.beam({ ...pick(was), height: 34 }, { ...pick(hero), height: 34 }, colour, { thick: 7, life: 0.5 });
    effects.beam({ ...pick(was), height: 44 }, { ...pick(hero), height: 26 }, '#ffffff', { thick: 1.8, life: 0.35, bend: 8 });
    effects.slash(at, way, 58, 30, false, colour);
    effects.burst(at, '#e8fffb', 14, 90, 0, 30);
    effects.cloud('mist', { ...pick(at), height: 20 }, '#8fd8cc', { count: 5, spread: 8, out: 50, up: 30, way: { x: x * 120, y: y * 120 }, size: 11, grow: 2.2, life: 0.6, strength: 0.7 });
  }
  /** Where a riding hero was when it last struck. */
  private readonly rideFrom = new Map<number, Point>();

  /** What each monster in a beam has lost since that was last shown. */
  private readonly underBeam = new Map<number, { damage: number; ticks: number }>();

  /** Shows the damage of beams about three times a second, and at once when one moves on. */
  private countBeams(world: World): void {
    const now = new Set(world.heroes.map((h) => ({ h, beam: beamOf(h) })).map(({ h, beam }) => beam && beamTarget(world, h, beam.ability, beam.facing)?.id));
    for (const [id, sum] of this.underBeam) {
      sum.ticks++;
      if (now.has(id) && sum.ticks < BEAM_WORDS) continue;
      const [at, figure] = [this.previous.get(id), this.figures.get(id)];
      if (at && figure && sum.damage > 0) {
        this.say(at, String(sum.damage), figure.puppet.height, 26, COLOURS.frost, 0.7);
        figure.sinceStruck = 0;
      }
      this.underBeam.delete(id);
    }
    for (const id of now) if (id && !this.underBeam.has(id)) this.underBeam.set(id, { damage: 0, ticks: 0 });
  }

  /** Someone in the middle of an ability keeps facing where it was sent. */
  private casting(id: number): boolean {
    const figure = this.figures.get(id);
    return figure?.gesture != null && figure.sinceGesture < 0.35;
  }

  private strike(id: number): void {
    const figure = this.figures.get(id);
    if (!figure) return;
    figure.sinceAttack = 0;
    figure.windUp = 0;
    figure.reload = 0;
    figure.leftHand = !figure.leftHand;
    const facing = this.facing.get(id) ?? figure.facing;
    const reach = figure.puppet.id === 'dragon' ? 92 : SLASHES[fightingOf(figure.puppet)];
    if (reach) {
      this.effects.slash(figure.at, facing, reach, 34);
      const edge = { x: figure.at.x + Math.cos(facing) * reach * 0.7, y: figure.at.y + Math.sin(facing) * reach * 0.7 };
      this.effects.sparks(edge, 34, facing);
    }
    if (fightingOf(figure.puppet) === 'spear') {
      const tip = (away: number) => ({ x: figure.at.x + Math.cos(facing) * away, y: figure.at.y + Math.sin(facing) * away, height: 38 });
      this.effects.beam(tip(30), tip(82), '#d8fff6', { thick: 2.2, life: 0.2 });
      this.effects.sparks(tip(76), 38, facing, 8);
    }
  }

  private showCast(heroId: number, id: AbilityId, at: Point, from: Point): void {
    const { effects } = this;
    const ability: Ability = ABILITIES[id];
    const figure = this.figures.get(heroId);
    const { act, colour } = LOOKS[id];
    if (figure) {
      if (act === 'shoot') Object.assign(figure, { sinceAttack: 0, windUp: 0, reload: 0 });
      else Object.assign(figure, { gesture: act, sinceGesture: 0 });
      if (distance(from, at) > 1) this.facing.set(heroId, Math.atan2(at.y - from.y, at.x - from.x));
    }
    if (ability.dash === 'leap') {
      effects.burst(from, '#5d5348', 12, 40, 0, 4);
      return; // The rest is shown on landing.
    }
    const { radius = 60 } = ability;
    const facing = Math.atan2(at.y - from.y, at.x - from.x);
    const delay = act === 'slam' ? LANDING : 0;
    if (ability.radius || ability.shield || ability.summon) effects.wave(at, colour, radius, delay, ELEMENTS[id]);
    if (act === 'slam') {
      const under = ability.cone ? from : at;
      effects.burst(under, '#5d5348', 24, radius * 0.7, delay, 4);
      effects.stain('crater', under, radius * 0.95);
    }
    if (act === 'raise' && !ability.shared) effects.column(at, colour, 30);
    if (ability.beam) return; // The jet itself is drawn for as long as it lasts.
    if (ELEMENTS[id] === 'frost') effects.burst(at, '#e6f8ff', 20, radius * 0.9, 0, 6);
    /** Spikes growing up all over a round area. */
    const spread = (deep: string, light: string, height: number) => {
      for (const [across, wide] of [[-0.55, 0.75], [0, 1], [0.55, 0.75]] as const) {
        const y = at.y + across * radius;
        effects.spikes({ x: at.x - radius * wide * 0.9, y }, { x: at.x + radius * wide * 0.9, y }, radius * 0.6, [deep, light], height);
      }
    };
    switch (id) {
      case 'sweep':
      case 'knives':
        effects.slash(at, 0, radius, 30, true, colour);
        break;
      case 'quake':
        effects.ripple(from, facing, ability.cone!.degrees, ability.castRange!, colour, delay);
        break;
      case 'volley':
        effects.flurry(ARROW, TRAIL, { ...pick(from), height: ARROW_HEIGHT }, facing, ability.cone!.degrees, ability.castRange!);
        break;
      case 'storm':
        // Up out of sight first, then they come down.
        for (let i = 0; i < 16; i++) {
          const aside = (scatter(i) - 0.5) * 90;
          const up = { x: from.x + (at.x - from.x) * 0.3 + aside, y: from.y + (at.y - from.y) * 0.3 + (scatter(i + 20) - 0.5) * 60, height: 420 };
          effects.beam({ ...pick(from), height: ARROW_HEIGHT }, up, '#ff9a3c', { thick: 2, life: 0.4, delay: i * 0.012 });
        }
        effects.column(at, '#ff9a3c', radius * 0.9, 320);
        break;
      case 'ball':
        effects.burst(at, '#d6f2ff', 40, 150, 0, BALL_HEIGHT);
        effects.beam({ ...pick(from), height: 44 }, { ...pick(at), height: BALL_HEIGHT }, colour, { wild: 14, thick: 1.2, life: 0.35 });
        break;
      case 'tangle':
        for (const t of [0.15, 0.35, 0.55, 0.75, 0.95]) {
          const spot = { x: from.x + (at.x - from.x) * t, y: from.y + (at.y - from.y) * t };
          effects.burst(spot, '#4a3826', 12, 55, t * 0.35, 3);
          effects.cloud('smoke', { ...spot, height: 5 }, '#43372a', { count: 4, spread: 20, out: 30, up: 24, size: 13, grow: 2.2, life: 0.9, strength: 0.6, delay: t * 0.35 });
          effects.cloud('leaf', { ...spot, height: 12 }, '#7f9a3e', { count: 3, spread: 20, out: 40, up: 60, size: 4.4, grow: 1, life: 1, lift: -40, delay: t * 0.35 });
        }
        break;
      case 'regrowth':
        effects.cloud('leaf', { ...pick(at), height: 8 }, '#9fd05c', { count: 26, spread: radius * 0.7, out: 24, up: 90, size: 4.8, grow: 1, life: 1.5, lift: -14, over: 0.4 });
        effects.cloud('glow', { ...pick(at), height: 6 }, '#b6f27c', { count: 24, spread: radius * 0.8, up: 70, size: 3, grow: 0.5, life: 1.2, over: 0.5 });
        break;
      case 'flicker':
        effects.beam({ ...pick(from), height: 30 }, { ...pick(at), height: 30 }, colour, { thick: 7, life: 0.45 });
        effects.smoke(from, '#3a2030');
        effects.slash(at, 0, 60, 30, true, colour);
        break;
      case 'blink':
        effects.column(from, colour, 26);
        effects.beam({ ...pick(from), height: 34 }, { ...pick(at), height: 34 }, colour, { wild: 14, life: 0.3 });
        break;
      case 'treants':
        effects.burst(at, '#4a3826', 14, 60, 0, 4);
        effects.cloud('leaf', { ...pick(at), height: 10 }, '#8fbf4a', { count: 22, spread: 30, out: 70, up: 90, size: 5, grow: 1, life: 1.2, lift: -40 });
        break;
      case 'cinder':
      case 'breath': {
        const way = Math.atan2(at.y - from.y, at.x - from.x);
        const long = distance(from, at);
        const along = (t: number, aside: number): Point => ({
          x: from.x + Math.cos(way) * long * t - Math.sin(way) * aside,
          y: from.y + Math.sin(way) * long * t + Math.cos(way) * aside,
        });
        const half = ability.line!.width / 2;
        for (const t of [0.3, 0.55, 0.8, 1]) {
          for (const side of [-0.6, 0, 0.6]) effects.burst(along(t, side * half * t), side ? '#ff7a2a' : '#ffd08a', 9, 60, t * 0.14, 14);
        }
        if (id === 'breath') {
          // Flame pouring from the jaws, spreading as it goes and rolling up into smoke.
          const mouth = { ...along(0.12, 0), height: 46 };
          for (const side of [-0.9, -0.55, -0.2, 0.2, 0.55, 0.9]) {
            const end = along(1, side * half);
            // The air stops it at about a third of the speed it sets out with.
            const flow = { x: (end.x - mouth.x) * 3, y: (end.y - mouth.y) * 3 };
            effects.cloud('flame', mouth, side % 0.4 ? '#ff7a24' : '#ff9a3a', { count: 13, spread: 5, out: 26, up: -34, way: flow, size: 9, grow: 3.6, life: 0.75, over: 0.3 });
            effects.cloud('smoke', { ...along(0.75, side * half * 0.8), height: 16 }, '#1d1918', { count: 3, spread: 26, up: 26, size: 20, grow: 2, life: 1.3, strength: 0.55, lift: 14, delay: 0.3 });
          }
          effects.stain('crater', along(0.8, 0), half);
        } else {
          for (const [reach, height] of [[190, 34], [150, 22], [110, 44]] as const) effects.slash(from, way, reach, height, false, '#ff9a48');
          for (const t of [0.35, 0.6, 0.85]) effects.cloud('flame', { ...along(t, 0), height: 12 }, '#ff8630', { count: 8, spread: half * t, out: 24, up: 46, size: 14, grow: 1.6, life: 0.7, delay: t * 0.14 });
        }
        break;
      }
      case 'dragon':
        effects.blast(at, 130);
        effects.wave(at, colour, 200, 0.05, 'fire');
        effects.burst(at, '#ffb35c', 40, 150, 0, 40);
        break;
      case 'anchor':
        effects.burst(at, '#5d5348', 24, radius * 0.8, 0.12, 4);
        effects.cloud('drop', { ...pick(at), height: 6 }, '#8fd0d4', { count: 24, spread: 14, out: radius * 1.5, up: 150, size: 3.2, grow: 0.8, life: 0.8, lift: -170, delay: 0.1 });
        effects.stain('crater', at, radius * 0.9);
        break;
      case 'undertow':
        // The sea comes up through the ground, and runs back to the middle.
        for (let i = 0; i < 14; i++) {
          const angle = i * 0.449;
          const [x, y] = [Math.cos(angle), Math.sin(angle)];
          const rim = { x: at.x + x * radius * 0.92, y: at.y + y * radius * 0.92, height: 8 };
          effects.cloud('mist', rim, '#6fb0b8', { count: 3, spread: 12, up: 40, way: { x: -x * radius * 1.7, y: -y * radius * 1.7 }, size: 13, grow: 1.7, life: 0.9, strength: 0.75, over: 0.2 });
          effects.cloud('drop', rim, '#9fdde2', { count: 2, up: 130, way: { x: -x * radius * 1.4, y: -y * radius * 1.4 }, size: 3, grow: 0.8, life: 0.8, lift: -150, over: 0.15 });
        }
        break;
      case 'bloodmoon':
      case 'bloodrage':
        effects.cloud('mist', { ...pick(at), height: 12 }, '#c8281e', { count: 18, spread: 16, out: 50, up: 90, size: 13, grow: 2, life: 0.9, strength: 0.7, over: 0.2 });
        break;
      case 'tailwind':
        for (let i = 0; i < 9; i++) {
          const [x, y] = [Math.cos(i * 0.7), Math.sin(i * 0.7)];
          const start = { x: at.x + x * 30, y: at.y + y * 30, height: 6 + i * 7 };
          effects.beam(start, { x: at.x - y * 44, y: at.y + x * 44, height: 16 + i * 8 }, colour, { thick: 3, life: 0.5, delay: i * 0.03 });
        }
        break;
      case 'challenge':
        effects.cloud('flame', { ...pick(at), height: 10 }, '#ff8630', { count: 16, spread: 20, out: 40, up: 90, size: 13, life: 0.7, over: 0.15 });
        break;
      case 'mark':
        effects.cloud('smoke', { ...pick(at), height: 30 }, '#2a1236', { count: 10, spread: 14, out: 20, up: 30, size: 12, life: 0.9, strength: 0.7 });
        effects.column(at, colour, 40);
        break;
      case 'skewer':
        effects.beam({ ...pick(from), height: 36 }, { ...pick(at), height: 36 }, colour, { thick: 5, life: 0.36 });
        effects.beam({ ...pick(from), height: 40 }, { ...pick(at), height: 33 }, '#ffffff', { thick: 1.6, life: 0.24, bend: 5 });
        effects.burst(at, '#e8fffb', 10, 60, 0.05, 34);
        break;
      case 'stormride':
        effects.column(from, colour, 26);
        break;
      case 'icelance':
        effects.beam({ ...pick(from), height: 26 }, { ...pick(at), height: 14 }, '#8cc8e8', { thick: 7, life: 0.4 });
        effects.spikes(from, at, ability.line!.width * 0.8, ['#7cc4e8', '#5fa9d6', '#a4d8f0'], 44);
        effects.burst(at, '#d8f2ff', 14, 80, 0.2, 14);
        break;
      case 'deepfreeze':
        effects.burst(at, '#e6f8ff', 30, radius, 0, 8);
        spread('#6fb8de', '#9ad2ee', 40);
        break;
      case 'soulburst':
        effects.column(at, colour, radius * 0.4, 90);
        effects.cloud('mist', { ...pick(at), height: 14 }, '#4fd69a', { count: 22, spread: radius * 0.3, out: radius * 1.5, up: 70, size: 14, grow: 2, life: 0.9, strength: 0.8 });
        effects.cloud('glow', { ...pick(at), height: 14 }, '#a8ffd6', { count: 18, spread: radius * 0.3, out: radius * 1.6, up: 90, size: 3, grow: 0.5, life: 0.9 });
        effects.stain('crater', at, radius * 0.7);
        break;
      case 'gravity':
        effects.wave(at, colour, radius * 0.45, 0.18);
        // Dark mist and lost souls dragged in from all round.
        for (let i = 0; i < 12; i++) {
          const [x, y] = [Math.cos(i * 0.524), Math.sin(i * 0.524)];
          const rim = { x: at.x + x * radius, y: at.y + y * radius, height: 14 };
          const way = { x: -x * radius * 2.4, y: -y * radius * 2.4 };
          effects.cloud('smoke', rim, '#0d2a1e', { count: 2, spread: 8, up: 12, way, size: 15, grow: 1.4, life: 0.8, strength: 0.8, over: 0.15 });
          effects.cloud('mist', rim, colour, { count: 1, spread: 8, up: 12, way, size: 9, grow: 1.6, life: 0.8 });
        }
        break;
      case 'unbound':
        effects.cloud('mist', { ...pick(at), height: 20 }, '#4fd69a', { count: 20, spread: 16, out: 60, up: 110, size: 14, grow: 1.9, life: 1, strength: 0.8, over: 0.2 });
        break;
    }
  }

  /** Takes a unit's figure out of play and lets it drop. */
  private fell(id: number, lies: number): void {
    const figure = this.figures.get(id);
    if (!figure) return;
    this.figures.delete(id);
    figure.sinceDeath = 0;
    figure.gesture = null;
    figure.whirling = false;
    if (figure.crowd) figure.crowd.grounded = false;
    for (const extra of [figure.shadow, figure.ring, figure.bubble, figure.stars, figure.jet?.mesh]) extra?.removeFromParent();
    if (figure.bow) figure.bow.arrow.visible = false;
    this.fallen.push({ figure, lies });
  }

  private say(p: Point, text: string, height: number, size: number, colour: string, life: number): void {
    this.words.push({ x: p.x, y: p.y, text, height, size, colour, age: 0, life });
  }

  private drawnAt(u: Point & { id: number }, alpha: number): Point {
    const was = this.previous.get(u.id);
    // A big jump is a teleport (returning after death), not movement.
    if (!was || distance(was, u) > (this.rideFrom.has(u.id) ? 400 : 60)) return { x: u.x, y: u.y };
    return { x: was.x + (u.x - was.x) * alpha, y: was.y + (u.y - was.y) * alpha };
  }

  // --- Drawing a frame ---

  /**
   * @param alpha how far we are from the last tick to the next, 0 to 1
   * @param dt seconds since the last frame (0 while paused)
   */
  draw(world: World, alpha: number, dt: number, hoveredId: number | null, aim: AimPreview | null): void {
    this.seconds += dt;
    this.wide += (this.wideGoal - this.wide) * 0.2;
    if (this.ground?.level !== world.level) this.setGround(world.level);
    this.ground!.update(this.seconds, nextRoutes(world));
    this.fitToWindow();
    const mine = world.heroes.find((h) => h.id === this.me) ?? world.heroes[0]!;
    this.mine = this.drawnAt(mine, alpha);
    const middle = this.free ?? { x: this.mine.x + this.astray.x, y: this.mine.y + this.astray.y };
    this.pointCamera(middle);

    this.crowd.begin(this.camera);
    this.drawUnits(world, alpha, dt, hoveredId, aim?.targetId);
    this.drawFallen(dt);
    this.gather();
    this.moveFigure(this.helper, world.level.helperSpot, dt, Math.PI / 2 + Math.sin(this.seconds * 0.5) * 0.3);
    this.helper.puppet.root.position.y = 11;
    this.drawArrows(world, alpha);
    this.drawZones(world, alpha);
    this.drawAim(world, aim, alpha);
    this.effects.update(dt);
    this.lamps.update(middle, this.seconds, dt);
    this.rain.follow(middle);
    clock.value = this.seconds;
    const { mirror, every, style } = this.quality;
    if (this.frames++ % every === 0) this.sun.shadow.needsUpdate = true;
    if (style === 'toon') {
      this.gl.setRenderTarget(null);
      this.gl.render(this.scene, this.camera);
    } else {
      this.mirror.draw(this.gl, this.scene, this.camera, mirror);
      this.composer.render();
    }
    this.drawOverlay(world, alpha, dt, aim?.targetId);
    this.watchSpeed(dt > 0);
  }

  private building: { level: Level; steps: ReturnType<typeof buildGround>; ready?: Ground } | null = null;

  /** Makes the land, walls and forest ahead of the first picture, a part with each call. */
  build(level: Level): void {
    this.building ??= { level, steps: buildGround(level) };
    const { done, value } = this.building.steps.next();
    if (done && value) this.building.ready = value;
  }

  /** What has been built already, or all of it now. */
  private builtGround(level: Level): Ground {
    const { building } = this;
    this.building = null;
    const begun = building?.level === level ? building : null;
    if (begun?.ready) return begun.ready;
    const steps = begun?.steps ?? buildGround(level);
    for (;;) {
      const { done, value } = steps.next();
      if (done) return value;
    }
  }

  private setGround(level: Level): void {
    if (this.ground) this.scene.remove(this.ground.group);
    const ground = this.builtGround(level);
    this.effects.isOpen = (at) => fits(level, at, 4);
    this.ground = { ...ground, level, live: ground.land.material as Material, floors: {} };
    this.scene.add(ground.group);
    this.dressGround();
    this.lamps.set(this.ground.lamps);
  }

  /** Gives the ground and scenery the look of the present quality, painting what has to be painted first. */
  private dressGround(): void {
    const { ground } = this;
    if (!ground) return;
    const { style, shapes, growth, mist } = this.quality;
    const toon = style === 'toon';
    drawLess(ground.group, shapes === 'simple', growth);
    if (toon) ground.toon ??= toonScenery(ground.group, ground.toPaint.field);
    if (ground.toon) {
      if (toon) this.scene.add(ground.toon);
      else ground.toon.removeFromParent();
      ground.group.traverse((thing) => {
        if (thing === ground.land || !replaced(thing)) return;
        thing.userData.layers ??= thing.layers.mask;
        thing.layers.mask = toon ? 0 : (thing.userData.layers as number);
      });
    }
    ground.haze.forEach((sheet, i) => (sheet.visible = i < mist));
    ground.marks.visible = !toon;
    if (style === 'live') {
      ground.land.material = ground.live;
      return;
    }
    const want: Style = toon ? 'toon' : 'real';
    if (ground.painted !== want) {
      const wide = Math.min(this.gl.capabilities.maxTextureSize, toon && this.touch ? 2048 : 4096);
      paintFloor(this.gl, this.scene.environment, DIM, MOONLIGHT, MOON, ground.toPaint, want, wide);
      ground.painted = want;
    }
    ground.land.material = ground.floors[want] ??= floorMaterial(want);
  }

  /** The size of the canvas on the page, asked for once a frame, as asking is slow. */
  private page = { w: 1, h: 1 };

  private fitToWindow(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.page = { w, h };
    const ratio = Math.min(this.quality.sharpness, window.devicePixelRatio || 1);
    const size = this.gl.getSize(new Vector2());
    if (size.x !== w || size.y !== h || this.gl.getPixelRatio() !== ratio) {
      this.gl.setPixelRatio(ratio);
      this.gl.setSize(w, h, false);
      this.composer.setPixelRatio(ratio);
      this.composer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    const sharp = Math.min(window.devicePixelRatio || 1, this.quality.sharpness < 0.8 ? 1 : this.touch ? 1.5 : 2);
    const { overlay } = this;
    if (overlay.width !== Math.round(w * sharp) || overlay.height !== Math.round(h * sharp)) {
      overlay.width = Math.round(w * sharp);
      overlay.height = Math.round(h * sharp);
    }
    this.pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    this.pen.clearRect(0, 0, w, h);
  }

  zoomBy(notches: number): void {
    this.wideGoal = Math.min(this.widest, Math.max(1, this.wideGoal + notches * NOTCH));
  }

  showUsual(): void {
    this.wideGoal = this.usualWidth;
  }

  get usualWidth(): number {
    return this.widest === WIDEST_SMALL ? USUAL_SMALL : 1;
  }

  /** A phone shows less of the map, so its player may see further, and begins that way. */
  setSmall(on: boolean): void {
    this.widest = on ? WIDEST_SMALL : WIDEST;
    this.wideGoal = on ? USUAL_SMALL : 1;
  }

  /** Screen pixels to one map pixel, at the hero's distance. */
  private get zoom(): number {
    const { w, h } = this.page;
    return Math.max(w / VIEW.width, h / VIEW.height) / this.wide;
  }

  /** Behind and above the hero, looking down at it. */
  private pointCamera({ x, y }: Point): void {
    const { camera, sun } = this;
    const away = this.page.h / this.zoom / (2 * Math.tan((LENS * Math.PI) / 360));
    const tilt = (TILT * Math.PI) / 180;
    // Aims a little below the hero, to keep it clear of the bars along the bottom.
    const south = y + 36;
    camera.position.set(x, 24 + Math.sin(tilt) * away, south + Math.cos(tilt) * away);
    camera.lookAt(x, 24, south);
    camera.updateMatrixWorld();
    // The light keeps up in jumps, as sliding would make the edges of shadows shimmer.
    const jump = 20;
    sun.target.position.set(Math.round(x / jump) * jump, 0, Math.round(y / jump) * jump);
    sun.position.copy(sun.target.position).add(new Vector3(...MOON));
  }

  private detailOf(id: ModelId): Detail {
    // Heroes are few and watched closely. Everything else comes in crowds.
    const close = id in HEROES || id === 'helper' || (id in MONSTERS && !!monsterType(id as MonsterTypeId).boss);
    if (this.quality.style === 'toon') return close ? 'coarse' : 'rough';
    return this.quality.shapes === 'simple' ? (close ? 'plain' : 'coarse') : close ? 'fine' : 'plain';
  }

  private makeFigure(id: ModelId, at: Point, facing: number, { dress, alone = false }: { dress?: Dress; alone?: boolean } = {}): Figure {
    const puppet = makePuppet(id, { detail: this.detailOf(id), dress, alone, toon: this.quality.style === 'toon' });
    let shadow: Mesh | undefined;
    if (alone) {
      shadow = new Mesh(SHEET, this.underfoot);
      shadow.position.y = 0.9 / puppet.scale;
      const [long, wide] = FOOTPRINTS[puppet.model.body];
      shadow.scale.set(long, 1, wide);
      puppet.root.add(shadow);
    }
    const figure: Figure = {
      puppet,
      shadow,
      ...(!alone && { crowd: { grounded: true, seen: true, ring: new Color(0, 0, 0), ringSize: 0 } }),
      facing,
      at: { ...at },
      stride: scatter(at.x + at.y) * 6,
      walking: 0,
      sinceAttack: 99,
      leftHand: false,
      windUp: 0,
      aiming: 0,
      reload: 1,
      leisure: 1,
      whirling: false,
      gesture: null,
      sinceGesture: 99,
      sinceDeath: null,
      sinceStruck: 99,
    };
    if (puppet.model.body === 'upright' && puppet.model.fighting === 'bow') {
      const shape = new BufferGeometry();
      shape.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
      const string = new Line(shape, new LineBasicMaterial({ color: '#fdf6e3' }));
      string.frustumCulled = false;
      const arrow = new Mesh(ARROW, SHAFTS);
      arrow.castShadow = true;
      const joints = puppet.joints as Record<UprightJoint, Object3D>;
      joints.toolL.add(string);
      joints.torso.add(arrow);
      figure.bow = { string, arrow };
    }
    return figure;
  }

  private discard(puppet: Puppet): void {
    puppet.dispose();
  }

  private figureFor(unit: Unit, model: ModelId, facing: number, look: { dress?: Dress; alone?: boolean }): Figure {
    let figure = this.figures.get(unit.id);
    if (figure && figure.puppet.id !== model) {
      // Has turned into something else, or back again.
      this.discard(figure.puppet);
      figure.puppet.root.removeFromParent();
      this.effects.smoke(unit, '#3a1a10');
      this.effects.burst(unit, '#ffb35c', 24, 90, 0, 40);
      figure = undefined;
    }
    if (!figure) {
      figure = this.makeFigure(model, unit, this.facing.get(unit.id) ?? facing, look);
      this.figures.set(unit.id, figure);
      if (look.alone) this.scene.add(figure.puppet.root);
    }
    return figure;
  }

  private drawUnits(world: World, alpha: number, dt: number, hoveredId: number | null, targetId?: number): void {
    const present = new Set<number>();
    const show = (unit: Unit, model: ModelId, facing: number, look: { dress?: Dress; alone?: boolean } = {}): Figure => {
      present.add(unit.id);
      const figure = this.figureFor(unit, model, facing, look);
      this.getReady(figure, unit, alpha, dt, figure.bow !== undefined && world.monsters.some((m) => distance(m, unit) < HEROES.longshot.attackRange * 1.25));
      this.moveFigure(figure, this.drawnAt(unit, alpha), dt, this.facing.get(unit.id) ?? facing);
      return figure;
    };
    for (const hero of world.heroes) {
      if (hero.respawnIn > 0) continue;
      const form = formOf(hero.buffs);
      const figure = show(hero, (form?.form.model as ModelId | undefined) ?? hero.type, Math.PI / 2, { alone: true });
      this.ringUnder(figure, hero.id === this.me ? COLOURS.mine : COLOURS.mate, HEROES[hero.type].radius + (form ? 30 : 12), 1);
      figure.whirling = hero.holding !== null && !hero.holding.beam;
      this.blow(world, hero, figure, dt);
      if (!hero.ride) this.rideFrom.delete(hero.id);
      else if (!this.rideFrom.has(hero.id)) this.rideFrom.set(hero.id, this.previous.get(hero.id) ?? pick(hero));
      this.tint(figure, hero.buffs.map((b) => UNDER[b.ability]).find((colour) => colour) ?? null);
      const { burn, burnRadius } = heroStats(hero);
      this.showBurning(figure, burn > 0, burnRadius);
      if (hero.dash?.landing) {
        const gone = 1 - (hero.dash.ticksLeft - alpha) / DASH_TICKS;
        const up = Math.sin(Math.min(1, Math.max(0, gone)) * Math.PI) * 80;
        figure.puppet.root.position.y = up;
        for (const flat of [figure.shadow, figure.ring]) if (flat) flat.position.y = 1.2 - up / figure.puppet.scale;
        figure.airborne = true;
      } else if (figure.airborne) {
        figure.airborne = false;
        if (figure.shadow) figure.shadow.position.y = 0.9 / figure.puppet.scale;
        if (figure.ring) figure.ring.position.y = 1.6 / figure.puppet.scale;
      }
      if (hero.shield > 0 && !figure.bubble) {
        figure.bubble = new Mesh(new IcosahedronGeometry(42, 3), see(COLOURS.shield, 0.07));
        figure.bubble.position.y = 34;
        figure.puppet.root.add(figure.bubble);
      }
      if (figure.bubble) figure.bubble.visible = hero.shield > 0;
    }
    for (const guard of world.guards) {
      const figure = show(guard, guard.kind, 0);
      this.tint(figure, guard.mending ? UNDER.regrowth! : null);
      // Sinks away as its time runs out.
      figure.puppet.root.position.y = -Math.max(0, 1 - guard.leavesIn / 15) * figure.puppet.height;
    }
    for (const monster of world.monsters) {
      const figure = show(monster, monster.type, Math.PI / 2, { dress: dressOf(monster) });
      const chasing = monster.mood.type === 'chase';
      const hovered = monster.id === hoveredId;
      const { radius } = MONSTERS[monster.type];
      const targeted = monster.id === targetId;
      this.ringUnder(figure, targeted ? COLOURS.aim : hovered ? '#ffffff' : chasing ? COLOURS.chasing : COLOURS.foe, radius + (targeted ? 14 : 7), targeted || hovered ? 0.95 : 0.42);
      this.tint(figure, targeted ? '#5c3606' : monster.vulnerableFor > 0 ? '#6f2596' : monster.rootedFor > 0 ? '#1c7a70' : monster.slowedFor > 0 ? '#0a2636' : monster.hamperedFor > 0 ? '#5a4326' : hovered ? '#5a2018' : null);
      this.showStars(figure, monster);
    }
    for (const [id, figure] of this.figures) {
      if (present.has(id)) continue;
      figure.stars?.removeFromParent();
      this.discard(figure.puppet);
      this.figures.delete(id);
    }
  }

  /** Heat round a hero whose very presence burns. */
  private showBurning(figure: Figure, burning: boolean, radius: number): void {
    if (!burning && !figure.heat) return;
    if (!figure.heat) {
      const heat = new Group();
      const reach = (radius + 18) / figure.puppet.scale;
      const glow = new Mesh(SHEET, poolMaterial('#ff5a1c', 'embers'));
      const edge = new Mesh(SHEET, see('#ff5a1c', 0.09, this.signs));
      glow.scale.set(reach, 1, reach);
      edge.scale.set(reach * 1.06, 1, reach * 1.06);
      glow.position.y = 1.8 / figure.puppet.scale;
      edge.position.y = 2.1 / figure.puppet.scale;
      heat.add(glow, edge);
      figure.puppet.root.add(heat);
      figure.heat = { group: heat, edge, nextEmber: 0 };
    }
    const { group, edge } = figure.heat;
    group.visible = burning;
    if (!burning) return;
    edge.rotation.y = this.seconds * 0.4;
    if (this.seconds < figure.heat.nextEmber) return;
    figure.heat.nextEmber = this.seconds + 0.09;
    const spot = this.somewhereIn(figure.at, radius, 7);
    this.effects.burst(spot, '#ffb35c', 2, 34, 0, 3);
    this.effects.cloud('flame', { ...spot, height: 5 }, '#ff8630', { count: 1, up: 30, size: 8, grow: 1.5, life: 0.6, strength: 0.7 });
  }

  /** Raises a weapon as the next attack comes near, and lowers it again if none comes. */
  private getReady(figure: Figure, unit: Unit, alpha: number, dt: number, wary: boolean): void {
    const fighting = figure.sinceAttack < 2;
    const left = unit.cooldown - alpha;
    if (fighting && unit.cooldown > 0 && left < WIND_UP_TICKS) {
      figure.windUp = Math.max(figure.windUp, 1 - Math.max(0, left) / WIND_UP_TICKS);
    } else {
      figure.windUp *= Math.max(0, 1 - dt * 8);
    }
    const ready = wary || figure.sinceAttack < 1.3 ? 1 : 0;
    figure.aiming += (ready - figure.aiming) * Math.min(1, dt * (figure.sinceAttack < 0.3 ? 30 : 7));
    if (!figure.bow || dt === 0) return;
    // The next arrow is on the string just as the next shot falls due.
    const time = Math.max(0, left) / TICKS_PER_SECOND;
    if (figure.reload < 0.02) figure.leisure = Math.min(1, Math.max(0, (time - 0.25) / 0.35));
    figure.reload = Math.min(1, figure.reload + dt * Math.min(1 / 0.28, Math.max((1 - figure.reload) / Math.max(time, dt), 1 / 1.1)));
  }

  /** Puts a figure somewhere, stepping its legs by how far it has come. */
  private moveFigure(figure: Figure, at: Point, dt: number, facing: number): void {
    const { puppet } = figure;
    const moved = distance(figure.at, at);
    figure.at = at;
    if (dt > 0) {
      const speed = moved > 60 ? 0 : moved / dt;
      figure.walking += (Math.min(1, speed / 45) - figure.walking) * Math.min(1, dt * 12);
      if (moved < 60) figure.stride += (moved * Math.PI * 2) / (STRIDES[puppet.model.body] * puppet.scale);
      const turn = Math.atan2(Math.sin(facing - figure.facing), Math.cos(facing - figure.facing));
      figure.facing += turn * Math.min(1, dt * 16);
      figure.sinceAttack += dt;
      figure.sinceStruck += dt;
      figure.sinceGesture += dt;
    }
    puppet.root.position.set(at.x, 0, at.y);
    puppet.root.rotation.y = -figure.facing;
    // Nobody sees how the ones off screen are standing.
    if (figure.crowd && !(figure.crowd.seen = this.crowd.sees(at, puppet.height))) return;
    pose(puppet, figure, this.seconds);
    if (figure.bow) this.bendBow(figure, figure.bow);
  }

  /** The jet of an ability that is a beam, from the caster's hands to whatever it reaches. */
  private blow(world: World, hero: Hero, figure: Figure, dt: number): void {
    const beam = beamOf(hero);
    if (!beam) {
      if (figure.jet) figure.jet.mesh.visible = false;
      return;
    }
    const target = beamTarget(world, hero, beam.ability, beam.facing);
    const { castRange } = beam.ability;
    // To the middle of the monster it is on, or as far as it goes before a wall.
    let long = target ? distance(hero, target) : castRange!;
    if (!target) while (long > 40 && !clearLine(world.level, hero, { x: hero.x + Math.cos(beam.facing) * long, y: hero.y + Math.sin(beam.facing) * long }, 0)) long -= 12;
    const way = target ? Math.atan2(target.y - hero.y, target.x - hero.x) : beam.facing;
    let { jet } = figure;
    if (!jet) {
      jet = figure.jet = { mesh: new Mesh(JET, jetMaterial()), way, long: 0, spray: 0 };
      jet.mesh.renderOrder = 7;
      jet.mesh.frustumCulled = false;
      this.scene.add(jet.mesh);
    }
    if (!jet.mesh.visible) Object.assign(jet, { way, long: 0 });
    // Swings and stretches rather than jumping between two monsters.
    const turn = Math.atan2(Math.sin(way - jet.way), Math.cos(way - jet.way));
    jet.way += turn * Math.min(1, dt * 28);
    jet.long += (long - jet.long) * Math.min(1, dt * 18);
    this.facing.set(hero.id, jet.way);
    Object.assign(figure, { gesture: 'thrust', sinceGesture: GESTURE_SECONDS.thrust * 0.5 });

    const [cos, sin] = [Math.cos(jet.way), Math.sin(jet.way)];
    const start = { x: figure.at.x + cos * 20, y: figure.at.y + sin * 20, height: 34 };
    const end = { x: figure.at.x + cos * jet.long, y: figure.at.y + sin * jet.long, height: target ? 24 : 16 };
    const reach = Math.max(1, Math.hypot(end.x - start.x, end.y - start.y, end.height - start.height));
    const { mesh } = jet;
    mesh.visible = true;
    mesh.position.set(start.x, start.height, start.y);
    mesh.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), new Vector3(end.x - start.x, end.height - start.height, end.y - start.y).normalize());
    mesh.scale.set(reach, 21, 21);
    mesh.material.uniforms.reach!.value = reach;

    jet.spray -= dt;
    if (dt === 0 || jet.spray > 0) return;
    jet.spray = 0.045;
    const { effects } = this;
    const speed = { x: cos * 520, y: sin * 520 };
    effects.cloud('mist', start, '#a9d4ea', { count: 2, spread: 5, out: 20, way: speed, size: 7, grow: 3.2, life: 0.5, strength: 0.6 });
    effects.cloud('glow', start, '#dff4ff', { count: 2, spread: 6, out: 45, up: 20, way: speed, size: 2, grow: 0.7, life: 0.6 });
    // Breaks on what it hits, and falls as snow beyond.
    effects.cloud('mist', end, '#a9d4ea', { count: 2, spread: 8, out: 90, up: 40, way: { x: cos * 70, y: sin * 70 }, size: 11, grow: 2.2, life: 0.7, strength: 0.6 });
    effects.cloud('glow', end, '#e8f8ff', { count: 3, spread: 8, out: 130, up: 90, size: 2.2, grow: 0.6, life: 0.7, lift: -90 });
  }

  private bendBow({ puppet, reload, leisure, aiming }: Figure, { string, arrow }: NonNullable<Figure['bow']>): void {
    const { hand, arrow: way, string: middle } = archery((puppet.model as Upright).build, reload, leisure);
    const points = string.geometry.getAttribute('position') as BufferAttribute;
    points.setXYZ(0, 0, 7.6, -22.8);
    points.setXYZ(1, 0, 9.4 + (middle - 9.4) * aiming, -REST * aiming * Math.min(1, Math.max(0, (middle - 9.4) / 4)));
    points.setXYZ(2, 0, 7.6, 22.8);
    points.needsUpdate = true;
    arrow.visible = way !== null && aiming > 0.6;
    if (way) {
      arrow.position.copy(hand).addScaledVector(way, ARROW_LONG);
      arrow.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), way);
    }
  }

  /** Where a figure's shots leave it: the bow, the casting hand or the jaws. */
  private muzzleOf(figure: Figure | undefined): Vector3 | null {
    if (!figure) return null;
    const { puppet } = figure;
    puppet.root.updateMatrixWorld(true);
    if (puppet.model.body !== 'upright') return (puppet.joints as Record<'head', Object3D>).head.getWorldPosition(new Vector3());
    const joints = puppet.joints as Record<UprightJoint, Object3D>;
    if (!figure.bow) return joints.toolR.getWorldPosition(new Vector3());
    const { back, shoulder, arm, fore } = puppet.model.build;
    return joints.torso.localToWorld(new Vector3(0, back, -shoulder).addScaledVector(AIM, arm + fore + 22).setY(back + REST));
  }

  private ringUnder(figure: Figure, colour: string, radius: number, opacity: number): void {
    const shine = colour === COLOURS.foe ? 0.5 : colour === COLOURS.chasing ? 0.85 : 1.5;
    if (figure.crowd) {
      figure.crowd.ring.set(colour).multiplyScalar((shine * opacity) / GLOW);
      figure.crowd.ringSize = radius / HALO_LINE;
      return;
    }
    if (!figure.ring) {
      figure.ring = new Mesh(SHEET, see(colour, opacity, this.halo));
      this.scene.add(figure.ring);
      figure.puppet.root.add(figure.ring);
      figure.ring.position.y = 1.6 / figure.puppet.scale;
      const size = radius / HALO_LINE / figure.puppet.scale;
      figure.ring.scale.set(size, 1, size);
    }
    figure.ring.visible = opacity > 0;
    figure.ring.material.color.set(colour).multiplyScalar(shine);
    figure.ring.material.opacity = opacity;
  }

  private tint(figure: Figure, colour: string | null): void {
    const { tint } = figure.puppet;
    if (figure.sinceStruck < 0.08) tint.set('#2e1712');
    else if (colour) tint.set(colour);
    else tint.setRGB(0, 0, 0);
  }

  /** Stars going round the head of a stunned monster. */
  private showStars(figure: Figure, monster: Monster): void {
    if (monster.stunnedFor > 0 && !figure.stars) {
      figure.stars = new Group();
      for (let i = 0; i < 3; i++) {
        const star = new Mesh(new IcosahedronGeometry(3, 0), new MeshBasicMaterial({ color: new Color(COLOURS.gold).multiplyScalar(1.3) }));
        const angle = (i * Math.PI * 2) / 3;
        star.position.set(Math.cos(angle) * 17, 0, Math.sin(angle) * 17);
        figure.stars.add(star);
      }
      this.scene.add(figure.stars);
    }
    if (!figure.stars) return;
    figure.stars.visible = monster.stunnedFor > 0;
    figure.stars.position.set(figure.at.x, figure.puppet.height, figure.at.y);
    figure.stars.rotation.y = this.seconds * 5;
  }

  /** Hands everyone who comes in numbers over to be drawn together. */
  private gather(): void {
    const { crowd } = this;
    const all = [...this.figures.values(), ...this.fallen.map((f) => f.figure)];
    for (const { puppet, crowd: way, at, facing } of all) {
      if (!way?.seen) continue;
      crowd.add(puppet, puppet.shape(this.detailOf(puppet.id)));
      if (!way.grounded) continue;
      const [long, wide] = FOOTPRINTS[puppet.model.body];
      crowd.shadow(at, long * puppet.scale, wide * puppet.scale, -facing);
      if (way.ringSize > 0) crowd.ring(at, way.ringSize, way.ring);
    }
    crowd.end(this.quality.style === 'toon');
  }

  private drawFallen(dt: number): void {
    this.fallen = this.fallen.filter(({ figure, lies }) => {
      figure.sinceDeath! += dt;
      const sinking = figure.sinceDeath! - lies;
      this.moveFigure(figure, figure.at, dt, figure.facing);
      this.tint(figure, null);
      if (sinking <= 0) return true;
      figure.puppet.root.position.y = -sinking * 40;
      if (sinking < 0.8) return true;
      this.discard(figure.puppet);
      return false;
    });
  }

  /** Everything in flight, from both sides. */
  private drawArrows(world: World, alpha: number): void {
    const flying = [
      ...world.arrows.map((a) => ({ ...a, by: ((a.form && (ABILITIES[a.form] as Ability).form?.model) ?? world.heroes.find((h) => h.id === a.heroId)?.type) as ModelId | undefined })),
      ...world.spits.map((s) => ({ ...s, by: 'spitter' as const })),
    ];
    const targets = [...world.monsters, ...world.heroes, ...world.guards];
    for (const arrow of flying) {
      const target = targets.find((m) => m.id === arrow.targetId);
      const at = this.drawnAt(arrow, alpha);
      const left = target ? distance(at, this.drawnAt(target, alpha)) : 0;
      let shown = this.arrows.get(arrow.id);
      if (!shown) {
        const glowing = arrow.by && GLOWING[arrow.by];
        const mesh = new Mesh(glowing ? glowing.shape : ARROW, glowing ? glowing.look : SHAFTS);
        mesh.castShadow = !glowing;
        const trail = new Mesh(glowing ? WAKE : TRAIL, glowing ? glowing.wake : TRAIL_LOOK);
        if (glowing) trail.scale.set(glowing.wakes[0], 1, glowing.wakes[1]);
        else mesh.scale.setScalar(1.15);
        trail.renderOrder = 5;
        mesh.add(trail);
        if (glowing?.halo) {
          const halo = new Mesh(glowing.shape, glowing.halo.look);
          halo.scale.setScalar(glowing.halo.size);
          mesh.add(halo);
        }
        this.scene.add(mesh);
        const shooter = 'heroId' in arrow ? arrow.heroId : arrow.monsterId;
        shown = { mesh, total: Math.max(1, left), born: this.seconds, from: this.muzzleOf(this.figures.get(shooter)), sheds: glowing || undefined, next: 0 };
        this.arrows.set(arrow.id, shown);
      }
      this.fly(shown, arrow, at, left, target);
      if (shown.sheds && this.seconds >= shown.next) {
        shown.next = this.seconds + 0.035;
        shown.sheds.sheds(this.effects, spotOf(shown.mesh), shown.sheds.colour);
      }
    }
    for (const [id, { mesh, sheds, born }] of this.arrows) {
      if (flying.some((a) => a.id === id)) continue;
      const at = spotOf(mesh);
      if (sheds) sheds.bursts(this.effects, at, sheds.colour);
      else if (this.seconds > born) this.effects.cloud('smoke', at, '#5a5148', { count: 2, out: 14, size: 5, grow: 2, life: 0.35, strength: 0.4 });
      this.scene.remove(mesh);
      this.arrows.delete(id);
    }
  }

  /** An arrow rises a little and drops again on its way. */
  private fly({ mesh, total, born, from: start }: { mesh: Mesh; total: number; born: number; from: Vector3 | null }, arrow: Point & { id: number }, at: Point, left: number, target?: Point): void {
    const along = 1 - Math.min(1, left / total);
    const rise = total * 0.07;
    mesh.position.set(at.x, ARROW_HEIGHT - along * 14 + Math.sin(along * Math.PI) * rise, at.y);
    // The rules send it from the middle of the shooter, but it is seen to leave the bow or hand.
    if (start) {
      const late = Math.max(0, 1 - (this.seconds - born) / 0.22);
      if (late === 1) mesh.position.copy(start);
      else mesh.position.lerp(start, late * late * Math.max(0, 1 - along * 1.6));
    }
    const was = this.previous.get(arrow.id);
    const to = target ?? arrow;
    const from = target ? at : (was ?? at);
    const slope = (-14 + Math.cos(along * Math.PI) * Math.PI * rise) / total;
    mesh.rotation.set(0, -Math.atan2(to.y - from.y, to.x - from.x), Math.atan(slope), 'YZX');
  }

  private drawZones({ zones, heroes, tick }: World, alpha: number): void {
    for (const zone of zones) {
      const look = ZONE_LOOKS[zone.ability] ?? {};
      const { colour } = LOOKS[zone.ability];
      let shown = this.zones.get(zone.id);
      if (!shown) {
        shown = zone.strip ? this.layRoots(zone, zone.strip) : this.markZone(zone);
        this.scene.add(shown.group);
        this.zones.set(zone.id, shown);
      }
      const hero = zone.follows ? heroes.find((h) => h.id === zone.heroId) : undefined;
      const at = hero ? this.drawnAt(hero, alpha) : zone;
      shown.group.position.set(at.x, 0, at.y);
      const secondsLeft = ((zone.pulsesLeft - 1) * zone.ticksBetween + zone.nextPulseIn - alpha) / TICKS_PER_SECOND;
      if (shown.roots) this.growRoots(shown, shown.roots, zone, secondsLeft);
      if (shown.ball) this.crackle(shown, shown.ball, at, secondsLeft);
      const signs = shown.group.getObjectByName('signs');
      if (signs) signs.rotation.y = this.seconds * 0.5;
      if (shown.pieces) placePieces(shown.pieces, shown.streaks, look.motion!, zone.radius, tick + alpha);
      if (this.seconds < shown.nextBolt) continue;
      if (look.bolts) {
        shown.nextBolt = this.seconds + 0.09;
        this.throwBolt(at, zone.radius, colour);
      }
      if (zone.ability === 'maelstrom') {
        shown.nextBolt = this.seconds + 0.05;
        // Spray, thrown the way the water turns.
        const spot = this.somewhereIn(at, zone.radius * 0.9, 3);
        const way = { x: (at.y - spot.y) * -1.3, y: (at.x - spot.x) * 1.3 };
        this.effects.cloud('mist', { ...spot, height: 6 }, '#8fc4ca', { count: 1, up: 22, way, size: 11, grow: 2, life: 0.7, strength: 0.6 });
        this.effects.cloud('drop', { ...spot, height: 5 }, '#9fdde2', { count: 2, spread: 10, out: 20, up: 90, way, size: 2.6, grow: 0.8, life: 0.7, lift: -120 });
      }
      if (zone.ability === 'storm') {
        shown.nextBolt = this.seconds + 0.06;
        const spot = this.somewhereIn(at, zone.radius, 1);
        this.effects.burst(spot, '#5d5348', 5, 55, 0, 3);
        this.effects.burst(spot, '#ffb35c', 5, 60, 0, 5);
        this.effects.cloud('flame', { ...spot, height: 6 }, '#ff8630', { count: 2, spread: 5, up: 26, size: 8, life: 0.5, strength: 0.8 });
      }
    }
    for (const [id, { group, pieces, streaks }] of this.zones) {
      if (zones.some((z) => z.id === id)) continue;
      this.scene.remove(group);
      pieces?.dispose();
      streaks?.dispose();
      this.zones.delete(id);
    }
  }

  /** A round area, with whatever goes on inside it. */
  private markZone(zone: Zone): ShownZone {
    const look = ZONE_LOOKS[zone.ability] ?? {};
    const { colour } = LOOKS[zone.ability];
    const { ball: orb }: Ability = ABILITIES[zone.ability];
    const group = new Group();
    const area = new Mesh(SHEET, poolMaterial(colour, look.pool ?? 'still'));
    const edge = new Mesh(SHEET, see(colour, 0.38, this.signs));
    for (const mesh of [area, edge]) mesh.scale.set(zone.radius, 1, zone.radius);
    edge.scale.multiplyScalar(1.06);
    edge.name = 'signs';
    area.position.y = 2;
    edge.position.y = 2.4;
    group.add(area, edge);
    const several = (shape: BufferGeometry, material: Material) => {
      const pieces = new InstancedMesh(shape, material, look.count ?? 40);
      pieces.frustumCulled = false;
      group.add(pieces);
      return pieces;
    };
    const pieces = look.pieces ? several(look.pieces, SHAFTS) : null;
    if (pieces) pieces.castShadow = true;
    const streaks = look.motion === 'fall' ? several(TRAIL, STREAK_LOOK) : look.pieces === KNIFE ? several(TRAIL, KNIFE_LOOK) : null;
    let ball: Mesh[] | undefined;
    if (orb) {
      ball = ([[0.72, '#2f8fe0', '#e6f8ff', 1.1], [1, '#1c62b0', '#6fc4ff', 0.7], [1.35, '#124a90', '#2f8fe0', 0.25]] as const).map(([size, skin, heart, much]) => {
        const layer = new Mesh(ORB, orbMaterial(skin, heart, much));
        layer.scale.setScalar(orb.size * size);
        layer.userData.size = orb.size * size;
        layer.position.y = BALL_HEIGHT;
        group.add(layer);
        return layer;
      });
    }
    return { group, pieces, streaks, nextBolt: 0, born: this.seconds, ...(ball && { ball }) };
  }

  /** Swells into being, seethes, throws small arcs over its own skin, and shrinks away at the end. */
  private crackle(shown: ShownZone, layers: Mesh[], at: Point, secondsLeft: number): void {
    const size = Math.min(1, (this.seconds - shown.born) / 0.25) * Math.min(1, Math.max(0.05, secondsLeft / 0.8));
    layers.forEach((layer, i) => {
      const seethe = 1 + Math.sin(this.seconds * (17 + i * 6) + i * 2) * 0.05;
      layer.scale.setScalar((layer.userData.size as number) * size * seethe);
      layer.rotation.set(this.seconds * (1 + i), this.seconds * (2 - i), 0);
    });
    if (this.seconds < shown.nextBolt) return;
    shown.nextBolt = this.seconds + 0.08;
    const n = this.seconds * 611;
    const outer = (layers[1]!.userData.size as number) * size * 1.05;
    const onSkin = (k: number): Spot => {
      const round = scatter(n + k) * Math.PI * 2;
      const up = scatter(n + k + 0.5) * 2 - 1;
      const wide = Math.sqrt(1 - up * up) * outer;
      return { x: at.x + Math.cos(round) * wide, y: at.y + Math.sin(round) * wide, height: BALL_HEIGHT + up * outer };
    };
    this.effects.beam(onSkin(1), onSkin(2), '#bfe8ff', { wild: 9, thick: 0.8, life: 0.12 });
    // And one that earths itself close by.
    if (scatter(n) < 0.4) this.effects.beam(onSkin(3), { ...this.somewhereIn(at, outer * 2, 4), height: 1 }, '#6fc4ff', { wild: 8, thick: 0.7, life: 0.14 });
  }

  /** Roots over a strip of ground, on dark broken earth with a clear border. */
  private layRoots(zone: Zone, { to, width }: NonNullable<Zone['strip']>): ShownZone {
    const long = distance(zone, to);
    const group = new Group();
    group.rotation.y = -Math.atan2(to.y - zone.y, to.x - zone.x);
    const vines = new Mesh(tangle(long, width), BARK);
    vines.castShadow = true;
    vines.receiveShadow = true;
    const earth = new Mesh(STRIP, new MeshBasicMaterial({ color: '#1d120a', transparent: true, opacity: 0, depthWrite: false }));
    const border = new Mesh(borderOf(long, width), see('#c98f45', 0));
    earth.position.y = 1.4;
    border.position.y = 2.2;
    group.add(earth, border, vines);
    earth.scale.set(long, 1, width);
    return { group, pieces: null, streaks: null, nextBolt: 0, born: this.seconds, roots: { vines, earth, border, withered: false } };
  }

  /** They shoot out along the ground, stir while they last, and sink away all at once at the end. */
  private growRoots(shown: ShownZone, roots: NonNullable<ShownZone['roots']>, zone: Zone, secondsLeft: number): void {
    const { vines, earth, border } = roots;
    const grown = 1 - (1 - Math.min(1, (this.seconds - shown.born) / 0.45)) ** 3;
    const going = Math.min(1, Math.max(0, secondsLeft / 0.7));
    vines.scale.set(Math.max(0.02, grown), Math.max(0.02, grown * (1 + Math.sin(this.seconds * 2.4) * 0.05)), 0.5 + grown * 0.5);
    vines.position.y = -(1 - going) * 26;
    earth.scale.x = distance(zone, zone.strip!.to) * grown;
    earth.material.opacity = 0.55 * going * grown;
    // The border blinks for the last two seconds.
    const blink = secondsLeft < 2 ? 0.55 + 0.45 * Math.cos(secondsLeft * Math.PI * 4) : 1;
    border.material.opacity = 0.5 * going * grown * blink;
    if (secondsLeft > 0.7 || roots.withered) return;
    roots.withered = true;
    const { to } = zone.strip!;
    for (let i = 0; i < 8; i++) {
      this.effects.burst({ x: zone.x + (to.x - zone.x) * (i + 0.5) / 8, y: zone.y + (to.y - zone.y) * (i + 0.5) / 8 }, '#5a4228', 7, 45, i * 0.03, 6);
    }
  }

  /** Somewhere in an area, different from one moment to the next and for each `k`. */
  private somewhereIn(centre: Point, radius: number, k: number): Point {
    const n = this.seconds * 911 + k;
    const angle = scatter(n) * Math.PI * 2;
    const away = radius * Math.sqrt(scatter(n + 0.5));
    return { x: centre.x + Math.cos(angle) * away, y: centre.y + Math.sin(angle) * away };
  }

  /** One flash somewhere across the ground of an area. */
  private throwBolt(centre: Point, radius: number, colour: string): void {
    const [from, to] = [this.somewhereIn(centre, radius, 2), this.somewhereIn(centre, radius, 1)];
    this.effects.beam({ ...from, height: 6 }, { ...to, height: 6 }, colour, { wild: 10, thick: 1 });
  }

  private drawAim(world: World, aim: AimPreview | null, alpha: number): void {
    const { reach, edge, area, strip, cone } = this.aim;
    const hero = aim && world.heroes.find((h) => h.id === aim.heroId);
    const lay = (mesh: Mesh, p: Point | null | undefined, radius: number, height: number) => {
      mesh.visible = !!p;
      if (!p) return;
      mesh.position.set(p.x, height, p.y);
      mesh.scale.set(radius, 1, radius);
    };
    lay(reach, hero && aim.range !== null ? this.drawnAt(hero, alpha) : null, aim?.range ?? 0, 3);
    lay(edge, aim?.at, aim?.radius ?? 0, 3.2);
    lay(area, aim?.at, aim?.radius ?? 0, 2.8);
    strip.visible = !!(hero && aim.strip && aim.at);
    if (hero && aim.strip && aim.at) {
      const from = this.drawnAt(hero, alpha);
      strip.position.set(from.x, 2.6, from.y);
      strip.rotation.y = -Math.atan2(aim.at.y - from.y, aim.at.x - from.x);
      strip.scale.set(distance(from, aim.at), 1, aim.strip);
    }
    cone.visible = !!(hero && aim.cone && aim.at);
    if (hero && aim.cone && aim.at) {
      const from = this.drawnAt(hero, alpha);
      cone.geometry = wedge(aim.cone);
      cone.position.set(from.x, 2.7, from.y);
      cone.rotation.y = -Math.atan2(aim.at.y - from.y, aim.at.x - from.x);
      cone.scale.set(aim.range ?? 0, 1, aim.range ?? 0);
    }
  }

  // --- Bars and words, drawn flat over the top ---

  private onScreen(p: Point, height: number): Point {
    const spot = new Vector3(p.x, height, p.y).project(this.camera);
    const { w, h } = this.page;
    return { x: ((spot.x + 1) / 2) * w, y: ((1 - spot.y) / 2) * h };
  }

  private readonly pictures = new Map<AbilityId, HTMLCanvasElement>();
  /** The hero of the player at this screen, which the camera follows. */
  me = 1;
  /** What the players are called, by hero. */
  names: ReadonlyMap<number, string> = new Map();

  /** Places bots were sent to guard, and which. */
  posts: readonly { at: Point; name: string; colour: string }[] = [];

  /** Whether rain is drawn, which it is not in the simplest pictures. */
  get raining(): boolean {
    return this.rain.lines.visible;
  }


  private drawOverlay(world: World, alpha: number, dt: number, targetId?: number): void {
    const bar = (u: Unit, halfWidth: number, fraction: number, look: keyof typeof BARS, hunting = false) => {
      const height = this.figures.get(u.id)?.puppet.height ?? 60;
      this.drawBar(this.onScreen(this.drawnAt(u, alpha), height + 14), halfWidth * this.zoom, fraction, BARS[look], hunting);
    };
    for (const m of world.monsters) {
      const stats = monsterStats(m);
      if (m.health < stats.health) bar(m, stats.radius, m.health / stats.health, 'foe', m.mood.type === 'chase');
    }
    this.small = [];
    const seen = new Map<string, number>();
    for (const m of world.monsters) {
      if (!(m.stunnedFor || m.rootedFor || m.vulnerableFor || m.hamperedFor || m.slowedFor)) continue;
      const over = this.onScreen(this.drawnAt(m, alpha), (this.figures.get(m.id)?.puppet.height ?? 60) + 14);
      if (over.x > -40 && over.y > -40 && over.x < this.page.w + 40 && over.y < this.page.h + 80) this.drawTroubles(m, over, seen);
    }
    this.longest = seen;
    const target = world.monsters.find((m) => m.id === targetId);
    if (target) {
      // An arrow over its head, so that it can be told apart in a crowd.
      const height = this.figures.get(target.id)?.puppet.height ?? 60;
      const { x, y } = this.onScreen(this.drawnAt(target, alpha), height + 26);
      const { pen } = this;
      const tip = y - 3 - Math.abs(Math.sin(performance.now() / 180)) * 6;
      pen.beginPath();
      pen.moveTo(x, tip);
      pen.lineTo(x - 11, tip - 17);
      pen.lineTo(x + 11, tip - 17);
      pen.closePath();
      pen.fillStyle = COLOURS.aim;
      pen.strokeStyle = '#000';
      pen.lineWidth = 3;
      pen.stroke();
      pen.fill();
    }
    this.posts.forEach(({ at, name, colour }, i) => {
      // Several at one place share a flag, with their names one over the other.
      const above = this.posts.slice(0, i).filter((p) => p.at.x === at.x && p.at.y === at.y).length;
      const foot = this.onScreen(at, 0);
      if (above === 0) this.drawFlag(foot, colour);
      this.write(name, foot.x + 8, foot.y - 46 - above * 16, 13, colour, 1);
    });
    for (const g of world.guards) {
      bar(g, SUMMONS[g.kind].radius + 4, g.health / guardStats(g).health, 'friend');
      if (!g.mending) continue;
      const { ability, rank, ticksLeft } = g.mending;
      const secondsLeft = ticksLeft / TICKS_PER_SECOND;
      const share = secondsLeft / (ABILITIES[ability] as Ability).buff!.seconds[rank]!;
      const over = this.onScreen(this.drawnAt(g, alpha), (this.figures.get(g.id)?.puppet.height ?? 60) + 14);
      const size = 17;
      const [x, y] = [over.x - size / 2, over.y - size - 5];
      this.drawSmall(ability, x, y, size, share, COLOURS.good);
      this.write(String(Math.ceil(secondsLeft)), over.x, y + size * 0.72, size * 0.6, COLOURS.text, 1);
      this.small.push({ x, y, size, buff: { ability, secondsLeft, share } });
    }
    for (const h of world.heroes) {
      if (h.respawnIn > 0) continue;
      bar(h, HEROES[h.type].radius + 8, h.health / heroStats(h).health, 'hero');
      const over = this.onScreen(this.drawnAt(h, alpha), (this.figures.get(h.id)?.puppet.height ?? 60) + 14);
      if (h.id === this.me) this.drawUnderWay(world, h, over);
      else this.write(this.names.get(h.id) ?? '', over.x, over.y - 10, 15, COLOURS.mate, 1);
    }
    this.pings = this.pings.filter((p) => performance.now() - p.since < PING_LASTS);
    for (const p of this.pings) this.drawPing(p);
    for (const w of this.words) w.age += dt;
    this.words = this.words.filter((w) => w.age < w.life);
    for (const w of this.words) {
      const t = w.age / w.life;
      const { x, y } = this.onScreen(w, w.height + 24 * t);
      this.write(w.text, x, y, w.size, w.colour, 1 - t * t);
    }
    for (const stall of this.ground!.stalls) {
      const sign = this.onScreen(stall, 118);
      this.write(stall.wares ? SIGNS[stall.wares] : stall.stock === 'grand' ? 'Grand shop' : 'Middle shop', sign.x, sign.y, stall.wares ? 15 : 18, COLOURS.text, 1);
    }
  }

  /** Rings on the ground with an arrow over them, or an arrow at the edge of the screen for a place out of sight. */
  private drawPing({ at, colour, name, since }: Ping): void {
    const { pen } = this;
    const age = performance.now() - since;
    const { w, h } = this.page;
    const spot = this.onScreen(at, 0);
    pen.globalAlpha = Math.min(1, (PING_LASTS - age) / 800);
    // Clear of the bars at the top and the foot.
    const edge = { left: 40, right: w - 40, top: 90, bottom: h - (h < 500 ? 70 : 230) };
    const [x, y] = [Math.min(edge.right, Math.max(edge.left, spot.x)), Math.min(edge.bottom, Math.max(edge.top, spot.y))];
    const seen = spot.x > 0 && spot.x < w && spot.y > 0 && spot.y < h;
    const outlined = (path: () => void, fill: boolean) => {
      pen.beginPath();
      path();
      pen.strokeStyle = '#000';
      pen.lineWidth = 6;
      pen.stroke();
      pen.strokeStyle = pen.fillStyle = colour;
      pen.lineWidth = 3;
      if (fill) pen.fill();
      else pen.stroke();
    };
    if (seen) {
      for (const lag of [0, 0.5]) {
        const t = (age / 1100 + lag) % 1;
        const size = (14 + 46 * t) * this.zoom;
        pen.globalAlpha = Math.min(1, (PING_LASTS - age) / 800) * (1 - t);
        outlined(() => pen.ellipse(spot.x, spot.y, size, size * 0.7, 0, 0, Math.PI * 2), false);
      }
      pen.globalAlpha = Math.min(1, (PING_LASTS - age) / 800);
    }
    const way = seen ? Math.PI / 2 : Math.atan2(spot.y - y, spot.x - x);
    const bob = Math.abs(Math.sin(age / 200)) * 9;
    const tip = seen ? { x: spot.x, y: spot.y - 8 - bob } : { x: x - Math.cos(way) * bob, y: y - Math.sin(way) * bob };
    const corner = (back: number, side: number): [number, number] => [tip.x - Math.cos(way) * back - Math.sin(way) * side, tip.y - Math.sin(way) * back + Math.cos(way) * side];
    outlined(() => {
      pen.moveTo(tip.x, tip.y);
      pen.lineTo(...corner(26, 15));
      pen.lineTo(...corner(26, -15));
      pen.closePath();
    }, true);
    const [nameX, nameY] = seen ? [spot.x, spot.y - 50] : corner(44, 0);
    this.write(name, nameX, nameY, 17, colour, pen.globalAlpha);
    pen.globalAlpha = 1;
  }

  private drawFlag({ x, y }: Point, colour: string): void {
    const { pen } = this;
    pen.lineWidth = 4;
    pen.strokeStyle = '#000';
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x, y - 38);
    pen.stroke();
    pen.lineWidth = 2;
    pen.strokeStyle = colour;
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x, y - 38);
    pen.lineTo(x + 20, y - 31);
    pen.lineTo(x, y - 24);
    pen.closePath();
    pen.strokeStyle = '#000';
    pen.stroke();
    pen.fill();
  }

  /** A row of small pictures over a hero's bar, one for each thing at work on it, darkening as its time runs out. */
  private drawUnderWay(world: World, hero: Hero, over: Point): void {
    const all = underWay(world, hero);
    const [size, apart] = [26, 32];
    const y = over.y - size - 20;
    all.forEach((what, i) => {
      const { ability, secondsLeft, share, count } = what;
      const x = over.x + (i - (all.length - 1) / 2) * apart - size / 2;
      this.drawSmall(ability, x, y, size, share, secondsLeft < 2 ? COLOURS.bad : COLOURS.gold);
      this.write(secondsLeft < 2 ? secondsLeft.toFixed(1) : String(Math.ceil(secondsLeft)), x + size / 2, y + size + 13, 13, COLOURS.text, 1);
      if (count) this.write(`x${count}`, x + size / 2, y - 4, 12, COLOURS.gold, 1);
      this.small.push({ x, y, size, buff: what });
    });
  }

  /** The same over a monster, smaller, with the seconds on the picture as there may be a crowd. */
  private drawTroubles(monster: Monster, over: Point, seen: Map<string, number>): void {
    const all = troubles(monster);
    const size = monsterType(monster.type).boss ? 24 : 17;
    all.forEach((what, i) => {
      const { ability, name, secondsLeft } = what;
      // How long it was to begin with, which the rules do not keep.
      const key = `${monster.id} ${name}`;
      const whole = Math.max(secondsLeft, this.longest.get(key) ?? 0);
      seen.set(key, whole);
      const x = over.x + (i - (all.length - 1) / 2) * (size + 3) - size / 2;
      const y = over.y - size - 5;
      this.drawSmall(ability, x, y, size, secondsLeft / whole, COLOURS.foe);
      this.write(String(Math.ceil(secondsLeft)), x + size / 2, y + size * 0.72, size * 0.6, COLOURS.text, 1);
      this.small.push({ x, y, size, trouble: what });
    });
  }

  /** How long each trouble of each monster lasts in all, as far as has been seen. */
  private longest = new Map<string, number>();
  /** Where the small pictures over heads now are, to tell which the mouse is on. */
  private small: { x: number; y: number; size: number; buff?: UnderWay; trouble?: Trouble }[] = [];

  /** What the small picture under the mouse stands for. */
  smallAt(mouse: Mouse): { buff?: UnderWay; trouble?: Trouble } | null {
    const box = this.canvas.getBoundingClientRect();
    const [x, y] = [mouse.clientX - box.left, mouse.clientY - box.top];
    const over = (from: number, size: number, at: number) => at >= from - 2 && at <= from + size + 2;
    return this.small.filter((s) => over(s.x, s.size, x) && over(s.y, s.size, y)).at(-1) ?? null;
  }

  private drawSmall(ability: AbilityId, x: number, y: number, size: number, share: number, edge: string): void {
    const { pen } = this;
    let picture = this.pictures.get(ability);
    if (!picture) this.pictures.set(ability, (picture = abilityIcon(ability)));
    pen.save();
    pen.fillStyle = '#0a0705';
    pen.fillRect(x - 2, y - 2, size + 4, size + 4);
    pen.drawImage(picture, x, y, size, size);
    pen.beginPath();
    pen.rect(x, y, size, size);
    pen.clip();
    // The part already gone, sweeping round like the hand of a clock.
    const top = -Math.PI / 2;
    pen.beginPath();
    pen.moveTo(x + size / 2, y + size / 2);
    pen.arc(x + size / 2, y + size / 2, size, top, top + (1 - share) * Math.PI * 2);
    pen.closePath();
    pen.fillStyle = '#000000a8';
    pen.fill();
    pen.restore();
    pen.strokeStyle = edge;
    pen.lineWidth = 1.5;
    pen.strokeRect(x - 1, y - 1, size + 2, size + 2);
  }

  /** Words already drawn once, as soft shadows are slow to draw. */
  private readonly lettering = new Map<string, HTMLCanvasElement>();

  private write(text: string, x: number, y: number, size: number, colour: string, opacity: number): void {
    if (text === '' || opacity <= 0) return;
    const { pen } = this;
    const key = `${size} ${colour} ${text}`;
    const picture = this.lettering.get(key) ?? this.letter(text, size, colour);
    // The last used stay longest.
    this.lettering.delete(key);
    this.lettering.set(key, picture);
    if (this.lettering.size > 400) this.lettering.delete(this.lettering.keys().next().value!);
    const [w, h] = [picture.width / LETTERING, picture.height / LETTERING];
    pen.globalAlpha = opacity;
    pen.drawImage(picture, x - w / 2, y - h * 0.65, w, h);
    pen.globalAlpha = 1;
  }

  private letter(text: string, size: number, colour: string): HTMLCanvasElement {
    const picture = document.createElement('canvas');
    const pen = picture.getContext('2d')!;
    const font = `600 ${size * 1.12}px Cinzel, serif`;
    pen.font = font;
    const [w, h] = [pen.measureText(text).width + size, size * 2.2];
    picture.width = Math.ceil(w * LETTERING);
    picture.height = Math.ceil(h * LETTERING);
    pen.scale(LETTERING, LETTERING);
    const [x, y] = [w / 2, h * 0.65];
    pen.font = font;
    pen.textAlign = 'center';
    // Engraved letters with a soft shadow, not outlined ones.
    pen.shadowColor = '#000';
    pen.shadowBlur = size * 0.32 * LETTERING;
    pen.shadowOffsetY = size * 0.06 * LETTERING;
    pen.fillStyle = '#0a0705';
    pen.fillText(text, x, y);
    pen.fillText(text, x, y + 1);
    pen.shadowColor = 'transparent';
    const face = pen.createLinearGradient(0, y - size * 0.85, 0, y);
    face.addColorStop(0, '#fffdf4');
    face.addColorStop(0.45, colour);
    face.addColorStop(1, colour);
    pen.fillStyle = face;
    pen.fillText(text, x, y);
    return picture;
  }

  /** A slim bar in a dark metal frame. Monsters on the hunt carry a claw mark beside theirs. */
  private drawBar({ x, y }: Point, halfWidth: number, fraction: number, [light, main, deep]: Tones, hunting: boolean): void {
    const { pen } = this;
    const [left, wide, tall] = [x - halfWidth, halfWidth * 2, 4.5];
    pen.fillStyle = '#000000a0';
    pen.fillRect(left - 2, y - 1.5, wide + 4, tall + 4);
    pen.fillStyle = '#4a4236';
    pen.fillRect(left - 1.5, y - 1.5, wide + 3, tall + 3);
    pen.fillStyle = '#120e0b';
    pen.fillRect(left - 0.5, y - 0.5, wide + 1, tall + 1);
    // Three plain strips, as a smooth blend this small cannot be told from them.
    [light, main, deep].forEach((shade, i) => {
      pen.fillStyle = shade;
      pen.fillRect(left, y + (i * tall) / 3, wide * fraction, tall / 3);
    });
    if (fraction < 1) {
      pen.fillStyle = `${light}90`;
      pen.fillRect(left + wide * fraction - 1, y, 1, tall);
    }
    if (!hunting) return;
    const [cx, cy, r] = [left - 7.5, y + tall / 2, 5.5];
    pen.beginPath();
    pen.arc(cx, cy, r, 0, Math.PI * 2);
    pen.fillStyle = '#15100c';
    pen.fill();
    pen.lineWidth = 1.3;
    pen.strokeStyle = '#75684f';
    pen.stroke();
    pen.lineWidth = 1.1;
    pen.strokeStyle = '#d8c39a';
    for (const k of [-1, 0, 1]) {
      pen.beginPath();
      pen.moveTo(cx + k * 2 + 0.9, cy - 2.8 + Math.abs(k) * 0.6);
      pen.quadraticCurveTo(cx + k * 2 + 0.3, cy, cx + k * 2 - 1.1, cy + 2.8 - Math.abs(k) * 0.6);
      pen.stroke();
    }
  }

  /** Gives up sharpness, then reflections, then glow, then shadows, on a computer that cannot keep up. */
  private get quality(): Quality {
    return this.steps[this.pace.step]!;
  }

  private watchSpeed(moving: boolean): void {
    const now = performance.now();
    const took = now - this.lastDrawn;
    this.lastDrawn = now;
    if (!moving) this.pace.rest();
    else if (this.pace.frame(took)) this.setQuality();
  }

  /** Draws more finely or more simply by hand, or goes back to choosing by speed. */
  choosePicture(way: 'finer' | 'simpler' | 'automatic'): void {
    this.pace.automatic = way === 'automatic';
    if (way !== 'automatic' && this.pace.go(this.pace.step + (way === 'finer' ? -1 : 1))) this.setQuality();
  }

  private setQuality(): void {
    const { samples, shade, bloom, shadows, style, rain } = this.quality;
    this.shade.enabled = shade;
    this.bloom.enabled = bloom;
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      if (target.samples === samples) continue;
      target.samples = samples;
      target.dispose();
    }
    const { sun } = this;
    sun.castShadow = shadows > 0;
    if (shadows > 0 && sun.shadow.mapSize.x !== shadows) {
      sun.shadow.mapSize.set(shadows, shadows);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    this.frames = 0;
    this.lamps.limit(style === 'live' ? 8 : 0);
    lighten(style !== 'live');
    this.rain.lines.visible = rain;
    this.effects.simple = style === 'toon';
    this.dressGround();
    for (const { puppet } of [this.helper, ...this.figures.values(), ...this.fallen.map((f) => f.figure)]) puppet.setDetail(this.detailOf(puppet.id), style === 'toon');
    try {
      localStorage.setItem(rememberedAs(this.touch), String(this.pace.step));
    } catch {
      // Then it is worked out again next time.
    }
  }

  /** Gets a figure's shapes ready, in all its colours, both the one to be used now and the ones for if that changes. */
  prepare(id: ModelId): void {
    const now = this.detailOf(id);
    if (now === 'fine') prepare(id, 'fine');
    for (const detail of ['plain', 'coarse', 'rough'] as const) prepare(id, detail);
    if (!(id in MONSTERS)) return;
    for (const dress of DRESSES) shapeOf(id, now, dress);
  }

  /**
   * Draws one of everything behind the choice screen: each monster, ability and effect. The graphics card
   * needs a moment for whatever it has not met before, and this way that moment is not in the middle of a fight.
   */
  rehearse(world: World): void {
    const was = this.pace.automatic;
    this.pace.automatic = false;
    const hero = world.heroes[0]!;
    const to = { x: hero.x + 90, y: hero.y };
    for (const [i, id] of MODEL_IDS.filter((id) => !(id in HEROES)).entries()) {
      const figure = this.makeFigure(id, { x: hero.x + (i % 6) * 40 - 100, y: hero.y - 60 + Math.floor(i / 6) * 40 }, 0);
      this.fallen.push({ figure, lies: 0 });
      figure.sinceDeath = 0;
    }
    const zones: Zone[] = [];
    (Object.keys(LOOKS) as AbilityId[]).forEach((ability, i) => {
      this.showCast(hero.id, ability, to, hero);
      const { pulses, radius = 60, line, ball: orb } = ABILITIES[ability] as Ability;
      if (!pulses && !orb) return;
      zones.push({ id: -1 - i, ability, heroId: hero.id, ...to, radius, pulsesLeft: 3, ticksBetween: 20, nextPulseIn: 5, ...(line && { strip: { to, width: line.width } }) } as unknown as Zone);
    });
    this.effects.stain('blood', to, 20);
    this.effects.blast(to, 40);
    this.effects.mark(to, COLOURS.good);
    this.effects.slash(to, 0, 50, 30);
    // An arrow and something glowing, on their way.
    const shot = { id: -200, x: hero.x + 30, y: hero.y + 30, targetId: hero.id, damage: 0, speed: 0 };
    // And a jet.
    const slot = 3;
    const caster = { ...hero, type: 'frostweaver' as const, abilities: hero.abilities.map((a) => ({ ...a, rank: 1 })), holding: { slot, nextPulseIn: 1, beam: { facing: 0, wanted: 0, ticksLeft: 9 } } };
    const staged: World = { ...world, heroes: [caster], zones, arrows: [{ ...shot, heroId: 0 }], spits: [{ ...shot, id: -201, monsterId: 0 }] };
    this.draw(staged, 0, 0.02, null, null);
    this.draw(staged, 0, 0.3, null, null);
    this.reset();
    this.pace.automatic = was;
  }

  /** Draws a hero on the choice screen. */
  portrait(canvas: HTMLCanvasElement, type: HeroTypeId): void {
    const [w, h] = [360, 380];
    canvas.width = w;
    canvas.height = h;
    const scene = new Scene();
    scene.environment = this.scene.environment;
    scene.environmentIntensity = DIM;
    const light = new DirectionalLight('#ffd9a8', 3.4);
    light.position.set(90, 110, 120);
    const back = new DirectionalLight('#7fb0ff', 3);
    back.position.set(-120, 90, -90);
    const figure = this.makeFigure(type, { x: 0, y: 0 }, 0, { alone: true });
    const archer = figure.bow !== undefined;
    Object.assign(figure, { stride: 0, aiming: archer ? 1 : 0 });
    this.moveFigure(figure, { x: 0, y: 0 }, 0, 0);
    figure.puppet.root.rotation.y = fightingOf(figure.puppet) === 'axe' ? -1.15 : -0.75;
    const floor = new Mesh(DISC, see('#2b3f55', 0.25));
    floor.scale.set(34, 1, 34);
    scene.add(new HemisphereLight('#a9bdd8', '#33302b', 0.9), light, back, figure.puppet.root, floor);
    const camera = new PerspectiveCamera(27, w / h, 10, 1000);
    camera.position.set(0, 88, 226);
    camera.lookAt(0, 43, 0);
    // Drawn at twice the size and shrunk, for smooth edges.
    this.gl.setPixelRatio(2);
    this.gl.setSize(w, h, false);
    this.gl.setClearColor(0, 0);
    this.gl.render(scene, camera);
    canvas.getContext('2d')!.drawImage(this.canvas, 0, 0, w, h);
    this.discard(figure.puppet);
  }
}

/** The air an arrow leaves behind it. */
const TRAIL = wakeShape().scale(62, 1, 3.4).translate(-7, 0, 0);
const TRAIL_LOOK = wakeMaterial('#fff0d0', 'air', 0.9);
/** For the burning arrows of a storm, and the knives of a flurry. */
const STREAK_LOOK = wakeMaterial('#ff8a30', 'fire', 0.7);
const KNIFE_LOOK = wakeMaterial('#ff9db3', 'air', 1.8);
const WAKE = wakeShape();
const ORB = new IcosahedronGeometry(1, 4);
/** Height of the middle of a ball of lightning. */
const BALL_HEIGHT = 38;
const BARK = new MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#0c0703' });

const WEDGES = new Map<number, BufferGeometry>();
/** A slice of a disc facing along x. */
function wedge(degrees: number): BufferGeometry {
  const angle = (degrees * Math.PI) / 180;
  const shape = WEDGES.get(degrees) ?? flat(new CircleGeometry(1, 40, -angle / 2, angle));
  WEDGES.set(degrees, shape);
  return shape;
}

const BORDERS = new Map<string, BufferGeometry>();
/** A thin frame round a strip that runs from the origin along x. */
function borderOf(long: number, width: number): BufferGeometry {
  const key = `${Math.round(long)} ${width}`;
  const line = 2.6;
  const shape =
    BORDERS.get(key) ??
    flat(
      mergeGeometries([
        new PlaneGeometry(long, line).translate(long / 2, width / 2, 0),
        new PlaneGeometry(long, line).translate(long / 2, -width / 2, 0),
        new PlaneGeometry(line, width).translate(0, 0, 0),
        new PlaneGeometry(line, width).translate(long, 0, 0),
      ]),
    );
  BORDERS.set(key, shape);
  return shape;
}

/** How long and wide the soft dark under each kind of body is. */
const FOOTPRINTS = { upright: [23, 23], beast: [40, 23], spider: [38, 34] } as const;

const pick = ({ x, y }: Point): Point => ({ x, y });

/** How far each kind of body goes in one round of steps. */
const STRIDES = { upright: 74, beast: 96, spider: 44 };

/** Reach of the track a blade leaves in the air. */
const SLASHES: Partial<Record<Fighting, number>> = { sword: 58, axe: 76, daggers: 44 };

/** Where something in the scene is, as the rules and effects see it. */
const spotOf = ({ position: { x, y, z } }: Object3D): Spot => ({ x, y: z, height: y });

const fightingOf = ({ model }: Puppet): Fighting => (model.body === 'upright' ? model.fighting : 'claws');

/** Sets out the bits and pieces that fill a lasting area. */
function placePieces(pieces: InstancedMesh, streaks: InstancedMesh | null, motion: 'fall' | 'circle' | 'grow', radius: number, tick: number): void {
  const place = new Object3D();
  for (let i = 0; i < pieces.count; i++) {
    if (motion === 'fall') {
      // Each falls, sticks for a moment, then falls somewhere else.
      const time = tick / 16 + i / pieces.count;
      const n = i * 7 + Math.floor(time) * 131;
      const away = radius * Math.sqrt(scatter(n));
      const angle = scatter(n + 0.5) * Math.PI * 2;
      const height = Math.max(0, 1 - (time % 1) * 2.4) * 380;
      place.position.set(Math.cos(angle) * away - height * 0.24, height + 3, Math.sin(angle) * away);
      place.rotation.set(0, 0, -Math.PI / 2 + 0.24);
      place.scale.setScalar(1.15);
      if (streaks) {
        place.updateMatrix();
        const matrix = place.matrix.clone();
        if (height === 0) matrix.makeScale(0, 0, 0);
        else matrix.scale(new Vector3(2.4, 1, 2));
        streaks.setMatrixAt(i, matrix);
      }
    } else if (motion === 'circle') {
      const away = radius * (0.35 + 0.65 * scatter(i));
      const angle = scatter(i + 50) * Math.PI * 2 + tick * (0.34 - (away / radius) * 0.12);
      place.position.set(Math.cos(angle) * away, 14 + scatter(i + 90) * 42, Math.sin(angle) * away);
      place.rotation.set(0, -angle - Math.PI / 2, 0);
      place.updateMatrix();
      streaks?.setMatrixAt(i, place.matrix);
    } else {
      const away = radius * Math.sqrt(scatter(i + 3));
      const angle = i * 2.4;
      const reach = 1 + Math.sin(tick * 0.3 + i) * 0.12;
      place.position.set(Math.cos(angle) * away, 0, Math.sin(angle) * away);
      place.rotation.set(0, i * 1.7 + Math.sin(tick * 0.12 + i) * 0.3, 0);
      place.scale.setScalar((0.8 + scatter(i) * 0.7) * reach);
    }
    place.updateMatrix();
    pieces.setMatrixAt(i, place.matrix);
  }
  pieces.instanceMatrix.needsUpdate = true;
  if (streaks) streaks.instanceMatrix.needsUpdate = true;
}

/** What wet stone and metal reflect: cloud lit from behind by the moon, above black trees. */
export function nightSky(gl: WebGLRenderer): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const pen = canvas.getContext('2d')!;
  const sky = pen.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#2b333b');
  sky.addColorStop(0.32, '#434e58');
  sky.addColorStop(0.47, '#20272c');
  sky.addColorStop(0.53, '#060809');
  sky.addColorStop(1, '#14100c');
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 512, 256);
  const glow = (x: number, y: number, r: number, colour: string) => {
    // Drawn twice, so that nothing is cut off where the picture's ends meet.
    for (const at of [x, x - 512, x + 512]) {
      const patch = pen.createRadialGradient(at, y, 0, at, y, r);
      patch.addColorStop(0, colour);
      patch.addColorStop(1, `${colour.slice(0, 7)}00`);
      pen.fillStyle = patch;
      pen.fillRect(0, 0, 512, 256);
    }
  };
  for (let i = 0; i < 70; i++) {
    glow(scatter(i) * 512, 6 + scatter(i + 50) * 100, 10 + scatter(i + 99) * 34, i % 5 < 2 ? '#aebdc955' : '#06090d88');
  }
  // Breaks in the cloud, and torches along the walls: polished steel needs light and dark to show.
  glow(120, 52, 44, '#f4f8ffff');
  glow(150, 64, 30, '#e6effaee');
  glow(385, 70, 34, '#c4d3e2cc');
  for (const x of [30, 96, 205, 290, 345, 470]) glow(x, 119 + scatter(x) * 8, 9 + scatter(x + 1) * 6, '#ffa14cff');
  const picture = new CanvasTexture(canvas);
  picture.mapping = EquirectangularReflectionMapping;
  picture.colorSpace = SRGBColorSpace;
  const maker = new PMREMGenerator(gl);
  const { texture } = maker.fromEquirectangular(picture);
  maker.dispose();
  picture.dispose();
  return texture;
}

/** How far a line of sight passes from an upright body, at its closest. */
function missBy(ray: Ray, { x, y }: Point, height: number): number {
  const feet = new Vector3(x, 0, y);
  const top = new Vector3(x, height, y);
  // A perfect hit can come out a hair below 0, which has no square root.
  return Math.sqrt(Math.max(0, ray.distanceSqToSegment(feet, top)));
}
