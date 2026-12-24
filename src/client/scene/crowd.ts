import {
  Color,
  DataTexture,
  DoubleSide,
  FloatType,
  Frustum,
  Group,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  NearestFilter,
  RGBADepthPacking,
  RGBAFormat,
  Sphere,
  type BufferGeometry,
  type Material,
  type PerspectiveCamera,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { Point } from '../../data/level';
import { crowdMaterial, SHADOW_ONLY } from './materials';
import type { Puppet, Shape } from './models';
import { toonFigure } from './toon';

// Everyone of one kind is drawn in a single go, however many there are. Where all their
// joints are is written into a small picture, a row for each figure, which the graphics card reads.

/** Four numbers a dot: three dots for each joint, and one at the end for the tint. */
const PER_JOINT = 3;
/** Figures just out of sight may still throw a shadow into it. */
const MARGIN = 90;

/** What a shader needs to find its joints. */
export const CROWD_VERTEX = `
  attribute vec4 skinIndex, skinWeight;
  uniform highp sampler2D joints;
  vec4 placeX, placeY, placeZ;
  vec3 crowdTint;
  void findPlace() {
    placeX = placeY = placeZ = vec4(0.0);
    for (int k = 0; k < 4; k++) {
      float much = skinWeight[k];
      if (much == 0.0) continue;
      int at = int(skinIndex[k]) * ${PER_JOINT};
      placeX += texelFetch(joints, ivec2(at, gl_InstanceID), 0) * much;
      placeY += texelFetch(joints, ivec2(at + 1, gl_InstanceID), 0) * much;
      placeZ += texelFetch(joints, ivec2(at + 2, gl_InstanceID), 0) * much;
    }
    crowdTint = texelFetch(joints, ivec2(textureSize(joints, 0).x - 1, gl_InstanceID), 0).rgb;
  }
  vec3 inPlace(vec3 p) { vec4 q = vec4(p, 1.0); return vec3(dot(placeX, q), dot(placeY, q), dot(placeZ, q)); }
  vec3 turned(vec3 n) { return normalize(vec3(dot(placeX.xyz, n), dot(placeY.xyz, n), dot(placeZ.xyz, n))); }
`;

/** Makes one of three.js's own materials stand its figures where the picture says. */
export function crowdShader(shader: WebGLProgramParametersWithUniforms): void {
  const swap = (part: string, by: string) => (shader.vertexShader = shader.vertexShader.replace(`#include <${part}>`, by));
  swap('common', `#include <common>\n${CROWD_VERTEX}`);
  swap('beginnormal_vertex', '#include <beginnormal_vertex>\n#define HAS_PLACE\nfindPlace();\nobjectNormal = turned(objectNormal);');
  swap('begin_vertex', '#ifndef HAS_PLACE\nfindPlace();\n#endif\nvec3 transformed = inPlace(position);');
}

/** One kind of figure in one set of colours. */
class Batch {
  readonly group = new Group();
  private room = 16;
  private rows!: Float32Array;
  private readonly joints: { value: DataTexture };
  private wide: number;
  private count = 0;
  private readonly body: Mesh<InstancedBufferGeometry, Material>;
  private readonly shade: Mesh<InstancedBufferGeometry, Material>;
  private readonly real: Material;
  private cartoon: Material | null = null;
  private shape: Shape | null = null;

  constructor(jointCount: number) {
    this.wide = jointCount * PER_JOINT + 1;
    this.joints = { value: this.makeRoom() };
    this.real = crowdMaterial(this.joints);
    this.body = new Mesh(new InstancedBufferGeometry(), this.real);
    this.body.receiveShadow = true;
    // A plainer twin, seen only by the moon.
    this.shade = new Mesh(new InstancedBufferGeometry(), SHADOW_ONLY);
    this.shade.castShadow = true;
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
    depth.onBeforeCompile = (shader) => {
      shader.uniforms.joints = this.joints;
      crowdShader(shader);
    };
    this.shade.customDepthMaterial = depth;
    this.shade.onBeforeShadow = () => (this.shade.geometry.instanceCount = this.count);
    this.shade.onAfterShadow = () => (this.shade.geometry.instanceCount = 0);
    for (const mesh of [this.body, this.shade]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  private makeRoom(): DataTexture {
    this.rows = new Float32Array(this.wide * this.room * 4);
    const picture = new DataTexture(this.rows, this.wide, this.room, RGBAFormat, FloatType);
    picture.minFilter = picture.magFilter = NearestFilter;
    return picture;
  }

  private grow(): void {
    const { rows } = this;
    this.room *= 2;
    this.joints.value.dispose();
    this.joints.value = this.makeRoom();
    this.rows.set(rows);
  }

  begin(): void {
    this.count = 0;
  }

  add({ joints, inverses, tint }: Puppet, shape: Shape): void {
    if (this.shape !== shape) this.wear(shape);
    if (this.count === this.room) this.grow();
    const { rows } = this;
    let to = this.count++ * this.wide * 4;
    let i = 0;
    for (const name in joints) {
      const e = placed.multiplyMatrices((joints as Record<string, { matrixWorld: Matrix4 }>)[name]!.matrixWorld, inverses[i++]!).elements;
      for (let row = 0; row < 3; row++) {
        rows[to++] = e[row]!;
        rows[to++] = e[row + 4]!;
        rows[to++] = e[row + 8]!;
        rows[to++] = e[row + 12]!;
      }
    }
    rows[to] = tint.r;
    rows[to + 1] = tint.g;
    rows[to + 2] = tint.b;
  }

  private wear(shape: Shape): void {
    this.shape = shape;
    for (const [mesh, { attributes, index }] of [[this.body, shape.body], [this.shade, shape.shade]] as const) {
      const geometry = new InstancedBufferGeometry();
      for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute);
      geometry.setIndex(index);
      geometry.instanceCount = 0;
      mesh.geometry = geometry;
    }
  }

  end(toon: boolean): void {
    this.group.visible = this.count > 0;
    if (this.count === 0) return;
    this.body.geometry.instanceCount = this.count;
    this.body.material = toon ? (this.cartoon ??= toonFigure(this.joints)) : this.real;
    this.joints.value.needsUpdate = true;
  }
}

const placed = new Matrix4();
const NO_TURN = new Matrix4();

/** Flat things under many figures, such as rings and soft shadows. */
class Sheets {
  readonly mesh: InstancedMesh;
  constructor(shape: BufferGeometry, look: Material, room: number, height: number) {
    this.mesh = new InstancedMesh(shape, look, room);
    this.mesh.setColorAt(0, new Color(1, 1, 1));
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.position.y = height;
  }

  add({ x, y }: Point, long: number, wide: number, turn: number, colour?: Color): void {
    const { mesh } = this;
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    NO_TURN.set(c * long, 0, s * wide, x, 0, 1, 0, 0, -s * long, 0, c * wide, y, 0, 0, 0, 1);
    mesh.setMatrixAt(mesh.count, NO_TURN);
    if (colour) mesh.setColorAt(mesh.count, colour);
    mesh.count++;
  }

  begin(): void {
    this.mesh.count = 0;
  }

  end(): void {
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** Everyone who comes in numbers. Say who is there between `begin` and `end`, every frame. */
export class Crowd {
  readonly group = new Group();
  private readonly batches = new Map<string, Batch>();
  private readonly rings: Sheets;
  private readonly shadows: Sheets;
  private readonly frustum = new Frustum();
  private readonly ball = new Sphere();

  constructor(sheet: BufferGeometry, ring: Material, shadow: Material) {
    this.rings = new Sheets(sheet, ring, 400, 1.6);
    this.shadows = new Sheets(sheet, shadow, 400, 0.9);
    this.group.add(this.shadows.mesh, this.rings.mesh);
  }

  begin(camera: PerspectiveCamera): void {
    this.frustum.setFromProjectionMatrix(placed.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const batch of this.batches.values()) batch.begin();
    this.rings.begin();
    this.shadows.begin();
  }

  /** Whether any of it could be on screen. */
  sees({ x, y }: Point, height: number): boolean {
    this.ball.center.set(x, height / 2, y);
    this.ball.radius = height * 0.7 + MARGIN;
    return this.frustum.intersectsSphere(this.ball);
  }

  add(puppet: Puppet, shape: Shape): void {
    puppet.root.updateMatrixWorld(true);
    const key = `${puppet.id} ${puppet.dress}`;
    let batch = this.batches.get(key);
    if (!batch) {
      this.batches.set(key, (batch = new Batch(puppet.inverses.length)));
      this.group.add(batch.group);
    }
    batch.add(puppet, shape);
  }

  ring(at: Point, size: number, colour: Color): void {
    this.rings.add(at, size, size, 0, colour);
  }

  shadow(at: Point, long: number, wide: number, turn: number): void {
    this.shadows.add(at, long, wide, turn);
  }

  end(toon: boolean): void {
    for (const batch of this.batches.values()) batch.end(toon);
    this.rings.end();
    this.shadows.end();
  }
}
