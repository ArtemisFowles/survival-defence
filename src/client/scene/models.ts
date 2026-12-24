import { Bone, Group, Skeleton, SkinnedMesh, Sphere, Vector3, type BufferGeometry, type Matrix4, type MeshStandardMaterial, type Object3D } from 'three';
import { FINER } from './detail';
import { fewer } from './fewer';
import { figureMaterial } from './materials';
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
  tough: monsters.tough,
  golem: monsters.golem,
  hound: monsters.hound,
  tusker: monsters.tusker,
  spitter: monsters.spitter,
};
export type ModelId = keyof typeof MAKERS;
export const MODEL_IDS = Object.keys(MAKERS) as ModelId[];

/** Fine is for the few on screen that matter most, plain for crowds, and coarse for slower computers. */
export type Detail = 'fine' | 'plain' | 'coarse';
/** About how far apart the points of a figure's skin are, on the map. */
const CELL: Record<Exclude<Detail, 'coarse'>, number> = { fine: 0.62, plain: 1.15 };
const COARSE = 2.6;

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
  if (!skin && detail === 'coarse') {
    const { geometry, inverses } = prepare(id, 'plain');
    skin = { geometry: fewer(geometry, COARSE / Math.min(1, modelOf(id).scale)), inverses };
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
  /** Its own, so that it can flash or be tinted. */
  material: MeshStandardMaterial;
  /** Of the model, and of how large this one of its kind is. */
  scale: number;
  height: number;
  setDetail(detail: Detail): void;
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

export function makePuppet(id: ModelId, detail: Detail = 'fine', dress?: Dress): Puppet {
  const model = modelOf(id);
  const scale = model.scale * (dress?.size ?? 1);
  const { geometry, inverses } = dressed(id, detail, dress);
  const material = figureMaterial();
  const root = new Group();
  const joints: Record<string, Bone> = {};
  const places: Joints<string> = model.body === 'upright' ? uprightJoints(model.build) : model.body === 'beast' ? BEAST : SPIDER;
  for (const [name, [parent, at]] of Object.entries<[string | null, Triple]>(places)) {
    const joint = new Bone();
    joint.position.set(...at);
    (parent ? joints[parent]! : root).add(joint);
    joints[name] = joint;
  }
  const skeleton = new Skeleton(Object.values(joints), inverses);
  const mesh = new SkinnedMesh(geometry, material);
  mesh.bind(skeleton, root.matrix.clone());
  mesh.castShadow = mesh.receiveShadow = true;
  // Large enough for any pose, as working it out from the pose is slow.
  mesh.boundingSphere = new Sphere(new Vector3(0, model.tall * 0.5, 0), model.tall * 1.1);
  root.add(mesh);
  root.scale.setScalar(scale);
  return {
    id, root, joints, material, model, scale, height: model.tall * scale,
    setDetail(to) {
      mesh.geometry = dressed(id, to, dress).geometry;
    },
    dispose() {
      root.removeFromParent();
      skeleton.dispose();
      material.dispose();
    },
  } as Puppet;
}
