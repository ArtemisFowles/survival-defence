import { Bone, Color, Group, Skeleton, SkinnedMesh, Sphere, Vector3, type BufferGeometry, type Matrix4, type MeshStandardMaterial, type Object3D, type ShaderMaterial } from 'three';
import { FINER } from './detail';
import { fewer } from './fewer';
import { figureMaterial } from './materials';
import { toonFigure } from './toon';
import * as bosses from './bosses';
import * as horde from './horde';
import { recoloured, type Dress } from './dress';
import * as monsters from './monsters';
import * as newcomers from './newcomers';
import * as people from './people';
import type { Sculpture } from './sculpt';
import type { Triple } from './shapes';
import { BEAST, SPIDER, uprightJoints, type BeastJoint, type Build, type Joints, type SpiderJoint, type UprightJoint } from './skeletons';

// What each figure is made of is in people.ts, newcomers.ts, monsters.ts and horde.ts, and how it moves in poses.ts.

/** How an upright figure fights, which decides how it moves its arms. */
export type Fighting = 'sword' | 'axe' | 'daggers' | 'bow' | 'claws' | 'staff' | 'orb' | 'spear';

interface Look<J extends string> {
  /** Size of the whole figure. */
  scale: number;
  /** Height at a scale of 1. */
  tall: number;
  sculpture: Sculpture<J>;
}

export interface Upright extends Look<UprightJoint> {
  body: 'upright';
  fighting: Fighting;
  /** How far it bends forward. */
  stoop: number;
  build: Build;
}

export interface Beast extends Look<BeastJoint> {
  body: 'beast';
  /** Bounds along, trots with opposite legs together, or stalks like that but on wings. */
  gait: 'bound' | 'trot' | 'stalk';
}

export interface Spider extends Look<SpiderJoint> {
  body: 'spider';
}

type Model = Upright | Beast | Spider;

const MAKERS = {
  bulwark: people.bulwark,
  longshot: people.longshot,
  berserker: people.berserker,
  nightblade: people.nightblade,
  stormcaller: people.stormcaller,
  wildkeeper: people.wildkeeper,
  wyrmsworn: newcomers.wyrmsworn,
  tidebreaker: newcomers.tidebreaker,
  duskhunter: newcomers.duskhunter,
  windlancer: newcomers.windlancer,
  frostweaver: newcomers.frostweaver,
  soulbinder: newcomers.soulbinder,
  dragon: newcomers.dragon,
  helper: people.helper,
  guard: people.guard,
  treant: people.treant,
  standard: monsters.standard,
  skeleton: horde.skeleton,
  wraith: horde.wraith,
  beetle: horde.beetle,
  overlord: horde.overlord,
  frostgiant: bosses.frostgiant,
  broodmother: bosses.broodmother,
  reaper: bosses.reaper,
  tough: monsters.tough,
  golem: monsters.golem,
  hound: monsters.hound,
  tusker: monsters.tusker,
  spitter: monsters.spitter,
};
export type ModelId = keyof typeof MAKERS;
export const MODEL_IDS = Object.keys(MAKERS) as ModelId[];

/** Fine is for the few on screen that matter most, plain for crowds, and the rest for slower computers. */
export type Detail = 'fine' | 'plain' | 'coarse' | 'rough';
/** About how far apart the points of a figure's skin are, on the map. */
const CELL: Record<'fine' | 'plain', number> = { fine: 0.62, plain: 1.15 };
const FEWER = { coarse: 2.6, rough: 5.6 };

interface Skin {
  geometry: BufferGeometry;
  /** From the figure as made to each of its joints. */
  inverses: Matrix4[];
}

const models = new Map<ModelId, Model>();
const skins = new Map<string, Skin>();

function modelOf(id: ModelId): Model {
  const model = models.get(id) ?? MAKERS[id]();
  models.set(id, model);
  return model;
}

/** Works out a figure's shape, which takes a moment the first time and is then kept. */
export function prepare(id: ModelId, detail: Detail): Skin {
  const key = `${id} ${detail}`;
  let skin = skins.get(key);
  if (!skin && (detail === 'coarse' || detail === 'rough')) {
    const { geometry, inverses } = prepare(id, 'plain');
    skin = { geometry: fewer(geometry, FEWER[detail] / Math.min(1, modelOf(id).scale)), inverses };
    skins.set(key, skin);
  }
  if (!skin) {
    const model = modelOf(id);
    const { geometry, rest } = model.sculpture.build(CELL[detail as 'plain'] / Math.min(1, model.scale) / FINER);
    skin = { geometry, inverses: rest.map((m) => m.clone().invert()) };
    skins.set(key, skin);
  }
  return skin;
}

interface Hung<M, J extends string> {
  model: M;
  joints: Record<J, Object3D>;
}

/** One figure in the scene: a skin hung on its own set of joints. */
export type Puppet = {
  id: ModelId;
  root: Group;
  /** From the figure as made to each of its joints. */
  inverses: Matrix4[];
  /** The name of its colours. */
  dress: string;
  /** Added to its colour, so that it can flash or be tinted. */
  tint: Color;
  /** Of the model, and of how large this one of its kind is. */
  scale: number;
  height: number;
  setDetail(detail: Detail, toon: boolean): void;
  /** For one drawn with its crowd: what it looks like at a level of detail. */
  shape(detail: Detail): Shape;
  dispose(): void;
} & (Hung<Upright, UprightJoint> | Hung<Beast, BeastJoint> | Hung<Spider, SpiderJoint>);

/** The skin in other colours, sharing everything but the paint. */
function dressed(id: ModelId, detail: Detail, dress?: Dress): Skin {
  const plain = prepare(id, detail);
  if (!dress?.wash) return plain;
  const key = `${id} ${detail} ${dress.name}`;
  const skin = skins.get(key) ?? { ...plain, geometry: recoloured(plain.geometry, dress.wash) };
  skins.set(key, skin);
  return skin;
}

/** What a figure of a crowd is drawn as, and a plainer one to throw its shadow. */
export interface Shape {
  body: BufferGeometry;
  shade: BufferGeometry;
}
const shapes = new Map<string, Shape>();

/** Gets a figure in some colours ready before it is first seen. */
export function shapeOf(id: ModelId, detail: Detail, dress?: Dress): Shape {
  const key = `${id} ${detail} ${dress?.name}`;
  const shape = shapes.get(key) ?? { body: dressed(id, detail, dress).geometry, shade: prepare(id, 'rough').geometry };
  shapes.set(key, shape);
  return shape;
}

/** `alone` is for one drawn by itself. The rest have only joints, and are drawn by their crowd. */
export function makePuppet(id: ModelId, { detail = 'fine', dress, alone = true, toon = false }: { detail?: Detail; dress?: Dress; alone?: boolean; toon?: boolean } = {}): Puppet {
  const model = modelOf(id);
  const scale = model.scale * (dress?.size ?? 1);
  const { geometry, inverses } = dressed(id, detail, dress);
  const tint = new Color(0, 0, 0);
  const root = new Group();
  const joints: Record<string, Bone> = {};
  const places: Joints<string> = model.body === 'upright' ? uprightJoints(model.build) : model.body === 'beast' ? BEAST : SPIDER;
  for (const [name, [parent, at]] of Object.entries<[string | null, Triple]>(places)) {
    const joint = new Bone();
    joint.position.set(...at);
    (parent ? joints[parent]! : root).add(joint);
    joints[name] = joint;
  }
  let skeleton: Skeleton | null = null;
  let mesh: SkinnedMesh | null = null;
  const looks: { real?: MeshStandardMaterial; toon?: ShaderMaterial } = {};
  const lookFor = (cartoon: boolean) => {
    if (cartoon) {
      looks.toon ??= toonFigure();
      looks.toon.uniforms.tint!.value = tint;
      return looks.toon;
    }
    looks.real ??= figureMaterial();
    looks.real.emissive = tint;
    return looks.real;
  };
  if (alone) {
    skeleton = new Skeleton(Object.values(joints), inverses);
    mesh = new SkinnedMesh(geometry, lookFor(toon));
    mesh.bind(skeleton, root.matrix.clone());
    mesh.castShadow = mesh.receiveShadow = true;
    // Large enough for any pose, as working it out from the pose is slow.
    mesh.boundingSphere = new Sphere(new Vector3(0, model.tall * 0.5, 0), model.tall * 1.1);
    root.add(mesh);
  }
  root.scale.setScalar(scale);
  return {
    id, root, joints, inverses, tint, model, scale, height: model.tall * scale, dress: dress?.name ?? '',
    setDetail(to, cartoon) {
      if (!mesh) return;
      mesh.geometry = dressed(id, to, dress).geometry;
      mesh.material = lookFor(cartoon);
    },
    shape: (to) => shapeOf(id, to, dress),
    dispose() {
      root.removeFromParent();
      skeleton?.dispose();
      looks.real?.dispose();
      looks.toon?.dispose();
    },
  } as Puppet;
}
