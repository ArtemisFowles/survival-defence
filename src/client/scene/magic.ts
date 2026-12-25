import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Float32BufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InstancedMesh,
  InterleavedBufferAttribute,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOON } from './field';
import { scatter } from './scatter';
import { patches } from './textures';

// What spells and shots are made of: fire, smoke, mist, lightning, ice, and the air a blade cuts.
// Everything that is alike is drawn together, and moved by the graphics card, so a big spell costs
// little more than a small one. Colours go a little above 1 where something is truly bright.

/** Seconds since the start, for everything here. */
export const now = { value: 0 };
let clouds: Texture | null = null;
/** Drifting noise: four layers of it, repeating at the edges. */
const patchMap = { get value() { return (clouds ??= patches()); } };
const shared = () => ({ now, patchMap });

/** Ends every shader here, for when it is drawn straight to the screen. */
const END = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

// --- Puffs: anything soft ---

export const PUFFS = { flame: 0, smoke: 1, mist: 2, glow: 3, leaf: 4, drop: 5 } as const;
export type PuffKind = keyof typeof PUFFS;

export interface Puff {
  kind: PuffKind;
  at: Vector3;
  move: Vector3;
  life: number;
  /** Its size when it appears, and at the end. */
  from: number;
  to: number;
  colour: Color;
  strength: number;
  /** Pulls it up, or down if below zero. */
  lift: number;
  delay: number;
}

const PUFF_PARTS = 16;

/** Pictures that always face the camera, each with a life of its own. */
export class Puffs {
  readonly mesh: Mesh;
  private readonly data: InstancedInterleavedBuffer;
  private next = 0;
  private until = -1;

  constructor(private readonly count: number) {
    const sheet = new PlaneGeometry(2, 2);
    const shape = new InstancedBufferGeometry();
    shape.index = sheet.index;
    shape.setAttribute('position', sheet.getAttribute('position'));
    this.data = new InstancedInterleavedBuffer(new Float32Array(count * PUFF_PARTS).fill(-1), PUFF_PARTS).setUsage(DynamicDrawUsage) as InstancedInterleavedBuffer;
    ['aAt', 'aMove', 'aLook', 'aTint'].forEach((name, i) => shape.setAttribute(name, new InterleavedBufferAttribute(this.data, 4, i * 4)));
    shape.instanceCount = count;
    this.mesh = new Mesh(shape, puffMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
  }

  add({ kind, at, move, life, from, to, colour, strength, lift, delay }: Puff): void {
    const i = this.next * PUFF_PARTS;
    this.data.array.set([at.x, at.y, at.z, now.value + delay, move.x, move.y, move.z, life, from, to, PUFFS[kind], strength, colour.r, colour.g, colour.b, lift], i);
    this.data.addUpdateRange(i, PUFF_PARTS);
    this.data.needsUpdate = true;
    this.next = (this.next + 1) % this.count;
    this.until = Math.max(this.until, now.value + delay + life);
  }

  update(): void {
    this.mesh.visible = now.value < this.until;
  }

  clear(): void {
    this.data.array.fill(-1);
    // All of it by name, or whatever is added before the next picture would be all that is sent.
    this.data.clearUpdateRanges();
    this.data.addUpdateRange(0, this.data.array.length);
    this.data.needsUpdate = true;
    this.until = -1;
  }
}

const puffMaterial = () =>
  new ShaderMaterial({
    uniforms: shared(),
    transparent: true,
    depthWrite: false,
    // Fire only adds light, smoke only hides, and one way of mixing does both.
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec4 aAt, aMove, aLook, aTint;
      uniform float now;
      varying vec2 vAt;
      varying vec3 vTint;
      varying vec4 vHow;
      void main() {
        float age = now - aAt.w, t = age / aMove.w;
        if (age < 0.0 || t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float seed = fract(aAt.w * 7.13 + aAt.x * 0.37 + aAt.z * 0.73 + aMove.x * 0.11);
        // The air slows it down.
        vec3 at = aAt.xyz + aMove.xyz * (1.0 - exp(-2.6 * age)) / 2.6 + vec3(0.0, aTint.w * age * (aTint.w < 0.0 ? age : 1.0), 0.0);
        at.y = max(at.y, 1.0);
        float size = mix(aLook.x, aLook.y, 1.0 - (1.0 - t) * (1.0 - t));
        float turn = seed * 6.283 + (seed - 0.5) * age * (aLook.z == 4.0 ? 16.0 : 2.4);
        vec4 eye = viewMatrix * vec4(at, 1.0);
        vec2 corner = position.xy;
        if (aLook.z == 4.0) corner *= vec2(1.0, 0.45 + 0.4 * sin(age * 13.0 + seed * 9.0));
        eye.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * corner * size;
        // Brought forward, so that the ground does not cut it off in a straight line.
        eye.z += size * 0.6;
        gl_Position = projectionMatrix * eye;
        vAt = position.xy;
        vTint = aTint.rgb;
        vHow = vec4(aLook.z, t, seed, aLook.w);
      }`,
    fragmentShader: `
      uniform sampler2D patchMap;
      uniform float now;
      varying vec2 vAt;
      varying vec3 vTint;
      varying vec4 vHow;
      void main() {
        float kind = vHow.x, t = vHow.y, seed = vHow.z, much = vHow.w;
        float d = length(vAt);
        if (d > 1.0) discard;
        vec4 n = clamp((texture2D(patchMap, vAt * 0.3 + vec2(seed * 7.0, seed * 3.0 - t * 0.2)) - 0.5) * 2.6 + 0.5, 0.0, 1.0);
        vec4 fine = clamp((texture2D(patchMap, vAt * 0.95 + vec2(seed * 5.0 + t * 0.15, seed)) - 0.5) * 2.4 + 0.5, 0.0, 1.0);
        float rough = n.r * 0.65 + fine.g * 0.35;
        vec4 c;
        if (kind < 0.5) {
          // Burns from the inside out, and leaves a little soot.
          float body = smoothstep(0.0, 0.85, 1.0 - d - (1.0 - rough) * 0.8 - t * 0.5 + 0.22);
          float hot = smoothstep(0.25, 1.0, body * (1.25 - t) + (rough - 0.5) * 0.5);
          vec3 fire = mix(vTint * vec3(0.5, 0.16, 0.08), mix(vTint, vec3(1.0, 0.8, 0.4), 0.4) * 1.15, hot * hot);
          c = vec4(fire * body * (1.0 - t * t), body * 0.72 * (1.0 - t * t));
        } else if (kind < 2.5) {
          float soft = kind < 1.5 ? 0.62 : 0.4;
          float body = smoothstep(0.0, soft, 1.0 - d - (1.0 - rough) * 0.95 + 0.12);
          float a = body * min(1.0, t * 7.0) * (1.0 - t) * (1.0 - t * 0.4);
          // Lit from above, darker where it is thick.
          float light = 0.62 + 0.75 * fine.b * (0.6 + 0.5 * n.a);
          c = kind < 1.5 ? vec4(vTint * light * a, a) : vec4(vTint * light * a * 0.6, a * 0.4);
        } else if (kind < 3.5) {
          float a = pow(1.0 - d, 2.6) + smoothstep(0.24, 0.0, d) * 0.9;
          c = vec4(vTint * a * (1.0 - t) * (0.8 + 0.2 * sin(now * 31.0 + seed * 40.0)), 0.0);
        } else if (kind < 4.5) {
          // A leaf, with its rib.
          float side = abs(vAt.y) - 0.42 * (1.0 - vAt.x * vAt.x);
          float a = smoothstep(0.06, -0.06, side) * min(1.0, (1.0 - t) * 3.0);
          c = vec4(vTint * (0.7 + 0.6 * fine.r) * (abs(vAt.y) < 0.06 ? 1.5 : 1.0) * a, a);
        } else {
          float rim = smoothstep(0.45, 0.95, d), a = smoothstep(1.0, 0.8, d) * (1.0 - t * t);
          float glint = smoothstep(0.3, 0.0, length(vAt - vec2(-0.3, 0.38)));
          c = vec4(vTint * (0.35 + rim * 0.9) * a + glint * a, a * (0.35 + rim * 0.4));
        }
        gl_FragColor = c * much;
        ${END}
      }`,
  });

// --- Ribbons: lightning, and streaks of light or air ---

const RIBBON_KINDS = { bolt: 0, streak: 1 } as const;

interface Strand {
  points: Vector3[];
  /** Half its width at the start and at the end, glow included. */
  wide: number;
  narrow: number;
  strength: number;
}

/** Bands that always turn their broad side to the camera. */
export class Ribbons {
  readonly mesh: Mesh;
  private readonly parts: BufferAttribute[];
  private readonly shape = new BufferGeometry();
  private next = 0;
  private until = -1;

  constructor(private readonly most: number) {
    const sizes = { position: 3, aWay: 4, aLook: 4, aTint: 4, aTime: 2 };
    this.parts = Object.entries(sizes).map(([name, size]) => {
      const part = new BufferAttribute(new Float32Array(most * size), size).setUsage(DynamicDrawUsage) as BufferAttribute;
      this.shape.setAttribute(name, part);
      return part;
    });
    this.shape.setIndex(new BufferAttribute(new Uint16Array(most * 3), 1).setUsage(DynamicDrawUsage) as BufferAttribute);
    this.mesh = new Mesh(this.shape, ribbonMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 7;
  }

  private add(kind: keyof typeof RIBBON_KINDS, { points, wide, narrow, strength }: Strand, colour: Color, life: number, delay: number, shake: number, seed: number): void {
    const count = points.length;
    if (this.next + count * 2 > this.most) this.next = 0;
    const [position, way, look, tint, time] = this.parts as [BufferAttribute, BufferAttribute, BufferAttribute, BufferAttribute, BufferAttribute];
    const index = this.shape.index!;
    const first = this.next;
    const along = new Vector3();
    points.forEach((p, i) => {
      along.subVectors(points[Math.min(count - 1, i + 1)]!, points[Math.max(0, i - 1)]!).normalize();
      const t = i / (count - 1);
      for (const side of [-1, 1]) {
        const v = this.next++;
        position.setXYZ(v, p.x, p.y, p.z);
        // The ends stay where they are, however much the rest shakes.
        way.setXYZW(v, along.x, along.y, along.z, shake * Math.min(1, Math.sin(Math.PI * t) * 3));
        look.setXYZW(v, side, t, wide + (narrow - wide) * t, seed + i * 1.7);
        tint.setXYZW(v, colour.r * strength, colour.g * strength, colour.b * strength, RIBBON_KINDS[kind]);
        time.setXY(v, now.value + delay, life);
      }
      const v = first + i * 2;
      const corners = i < count - 1 ? [v, v + 1, v + 2, v + 1, v + 3, v + 2] : [0, 0, 0, 0, 0, 0];
      corners.forEach((c, k) => index.setX(v * 3 + k, c));
    });
    for (const part of [...this.parts, index]) {
      const size = part === index ? 3 : part.itemSize;
      part.addUpdateRange(first * size, count * 2 * size);
      part.needsUpdate = true;
    }
    this.until = Math.max(this.until, now.value + delay + life);
  }

  /** Forked lightning: a jagged main stroke, with thinner ones splitting off it. */
  bolt(from: Vector3, to: Vector3, colour: Color, { wild, thick, life, delay, seed }: { wild: number; thick: number; life: number; delay: number; seed: number }): void {
    const long = from.distanceTo(to);
    if (long < 1) return;
    const main = jagged(from, to, Math.min(long * 0.13, wild * 1.7), seed);
    this.add('bolt', { points: main, wide: thick * 7, narrow: thick * 6, strength: 1 }, colour, life, delay, wild * 0.22, seed);
    const forks = long < 40 ? 1 : Math.min(5, 2 + Math.floor(long / 70));
    const way = to.clone().sub(from).normalize();
    for (let k = 0; k < forks; k++) {
      const n = seed + 31 * (k + 1);
      const start = main[1 + Math.floor(scatter(n) * (main.length - 2))]!;
      const off = new Vector3(scatter(n + 0.2) - 0.5, (scatter(n + 0.4) - 0.6) * 0.8, scatter(n + 0.6) - 0.5).multiplyScalar(1.9);
      const end = start.clone().addScaledVector(way.clone().add(off).normalize(), Math.min(70, long * 0.35) * (0.4 + scatter(n + 0.8) * 0.6));
      end.y = Math.max(1, end.y);
      this.add('bolt', { points: jagged(start, end, wild * 0.9, n), wide: thick * 4, narrow: thick * 1.2, strength: 0.6 }, colour, life * (0.5 + scatter(n + 0.7) * 0.4), delay, wild * 0.3, n);
    }
  }

  /** A streak through the air that thins out behind. */
  streak(from: Vector3, to: Vector3, colour: Color, { thick, life, delay, seed, bend = 0 }: { thick: number; life: number; delay: number; seed: number; bend?: number }): void {
    const points = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const p = from.clone().lerp(to, t);
      p.y += Math.sin(t * Math.PI) * bend;
      return p;
    });
    this.add('streak', { points, wide: thick * 2.4, narrow: thick * 3.4, strength: 1 }, colour, life, delay, 0, seed);
  }

  update(): void {
    this.mesh.visible = now.value < this.until;
  }

  clear(): void {
    const time = this.parts[4]!;
    time.array.fill(-1);
    time.clearUpdateRanges();
    time.addUpdateRange(0, time.array.length);
    time.needsUpdate = true;
    this.until = -1;
  }
}

/** A line broken again and again halfway along, each time by less. */
function jagged(from: Vector3, to: Vector3, wild: number, seed: number): Vector3[] {
  let points = [from.clone(), to.clone()];
  const rounds = Math.min(5, Math.max(2, Math.ceil(Math.log2(from.distanceTo(to) / 9))));
  let n = seed;
  for (let round = 0; round < rounds; round++) {
    points = points.flatMap((p, i) => {
      const after = points[i + 1];
      if (!after) return [p];
      n += 1.37;
      const middle = p.clone().lerp(after, 0.38 + scatter(n) * 0.24);
      middle.add(new Vector3(scatter(n + 0.1) - 0.5, (scatter(n + 0.2) - 0.5) * 0.8, scatter(n + 0.3) - 0.5).multiplyScalar(wild * 2));
      middle.y = Math.max(0.8, middle.y);
      return [p, middle];
    });
    wild *= 0.52;
  }
  return points;
}

const ribbonMaterial = () =>
  new ShaderMaterial({
    uniforms: shared(),
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec4 aWay, aLook, aTint;
      attribute vec2 aTime;
      uniform float now;
      varying vec2 vAt;
      varying vec4 vTint;
      varying vec2 vWhen;
      vec3 stir(float n) { return fract(sin(vec3(n, n + 3.1, n + 7.7) * 12.9898) * 43758.5453) - 0.5; }
      void main() {
        float age = now - aTime.x, t = age / aTime.y;
        if (age < 0.0 || t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        // Lightning leaps to a slightly different path many times a second.
        vec3 at = position + stir(aLook.w + floor(age * 26.0) * 5.3) * aWay.w * 2.0;
        vec4 eye = viewMatrix * vec4(at, 1.0);
        vec3 way = mat3(viewMatrix) * aWay.xyz;
        vec2 aside = normalize(vec2(-way.y, way.x) + vec2(1e-4));
        eye.xy += aside * aLook.x * aLook.z;
        gl_Position = projectionMatrix * eye;
        vAt = aLook.xy;
        vTint = aTint;
        vWhen = vec2(t, aLook.w);
      }`,
    fragmentShader: `
      uniform sampler2D patchMap;
      uniform float now;
      varying vec2 vAt;
      varying vec4 vTint;
      varying vec2 vWhen;
      void main() {
        float x = abs(vAt.x), t = vWhen.x;
        vec3 c;
        if (vTint.a < 0.5) {
          float flicker = 0.62 + 0.38 * sin(now * 90.0 + vWhen.y * 0.01) * sin(now * 57.0);
          float left = (1.0 - t) * (t < 0.12 ? 1.6 : flicker);
          float core = smoothstep(0.2, 0.05, x), near = smoothstep(0.42, 0.0, x), halo = pow(1.0 - x, 3.0);
          c = (mix(vTint.rgb, vec3(1.0), 0.75) * core * 1.5 + vTint.rgb * (near * 0.6 + halo * 0.13)) * left;
        } else {
          // Torn into threads, thickest just behind the point.
          float threads = texture2D(patchMap, vec2(vAt.y * 0.5 - t * 0.6, vAt.x * 0.55 + vWhen.y * 0.31)).r;
          float torn = smoothstep(0.35, 0.75, threads + (1.0 - x) * 0.32 - t * 0.35);
          float shape = pow(1.0 - x, 1.5) * smoothstep(0.0, 0.7, vAt.y) * smoothstep(1.0, 0.93, vAt.y);
          c = (vTint.rgb * torn * 1.1 + mix(vTint.rgb, vec3(1.0), 0.6) * smoothstep(0.2, 0.0, x) * 0.8) * shape * (1.0 - t) * (1.0 - t);
        }
        gl_FragColor = vec4(c, 1.0);
        ${END}
      }`,
  });

// --- Crystals: ice and broken rock ---

/** A six-sided crystal one unit tall, with a slanting point and a smaller one at its foot. */
function crystalShape(): BufferGeometry {
  const one = (wide: number, tall: number, lean: number, x: number, turn: number) => {
    const column = new CylinderGeometry(wide * 0.86, wide, tall * 0.66, 6, 1, true).translate(0, tall * 0.33, 0);
    const point = new ConeGeometry(wide * 0.86, tall * 0.34, 6, 1, true).translate(0, tall * 0.83, 0);
    const both = mergeGeometries([column, point].map((g) => g.toNonIndexed()));
    const at = both.getAttribute('position') as BufferAttribute;
    // The tip leans, so that no two faces catch the same light.
    for (let i = 0; i < at.count; i++) if (at.getY(i) > tall * 0.99) at.setX(i, at.getX(i) + wide * 0.5);
    return both.rotateY(turn).rotateZ(lean).translate(x, 0, 0);
  };
  return mergeGeometries([one(1, 1, 0, 0, 0.3), one(0.62, 0.6, -0.42, 0.7, 1.1), one(0.5, 0.42, 0.5, -0.75, 2)])!;
}

const CRYSTAL_LOOK = `
  uniform sampler2D patchMap;
  varying vec3 vEye, vAt;
  varying vec4 vStuff;
  vec4 crystal(float thinned) {
    vec3 n = normalize(cross(dFdx(vEye), dFdy(vEye)));
    if (!gl_FrontFacing) n = -n;
    vec3 look = normalize(-vEye);
    vec3 moon = normalize(mat3(viewMatrix) * vec3(${MOON.join('.0, ')}.0));
    float lit = max(0.0, dot(n, moon)), rim = pow(1.0 - abs(dot(n, look)), 2.5);
    float shine = pow(max(0.0, dot(reflect(-moon, n), look)), 26.0);
    vec4 grain = texture2D(patchMap, vAt.xy * 0.9 + vAt.z * 0.5);
    if (vStuff.a > 0.5) {
      // Rock, wet where the light catches it.
      vec3 c = vStuff.rgb * (0.22 + lit * 0.95) * (0.55 + grain.r * 0.9) + shine * 0.12;
      return vec4(c, 1.0);
    }
    // Ice: deep at the foot, pale at the tip, with white faults inside.
    float faults = smoothstep(0.07, 0.0, abs(grain.g - 0.5)) * 0.5 + smoothstep(0.62, 0.8, grain.r) * 0.5;
    vec3 deep = vStuff.rgb * vec3(0.06, 0.13, 0.2), pale = mix(vStuff.rgb, vec3(0.92, 0.98, 1.0), 0.5);
    vec3 c = mix(deep, mix(vStuff.rgb, pale, vAt.y) * 0.34, smoothstep(-0.1, 1.0, vAt.y)) * (0.3 + lit * 1.0);
    c += vStuff.rgb * vStuff.rgb * (faults * 0.13 + rim * 0.34) + shine * 0.8;
    return vec4(c, mix(0.96, 0.78, vAt.y) * thinned);
  }`;

/** Things that burst up out of the ground, stand a while, and break or sink. */
export class Crystals {
  readonly mesh: InstancedMesh;
  private readonly time: InstancedBufferAttribute;
  private readonly stuff: InstancedBufferAttribute;
  private next = 0;
  private until = -1;

  constructor(private readonly count: number) {
    const shape = crystalShape();
    this.time = new InstancedBufferAttribute(new Float32Array(count * 2).fill(-9), 2).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.stuff = new InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    shape.setAttribute('aTime', this.time);
    shape.setAttribute('aStuff', this.stuff);
    this.mesh = new InstancedMesh(
      shape,
      new ShaderMaterial({
        uniforms: shared(),
        transparent: true,
        side: DoubleSide,
        vertexShader: `
          attribute vec2 aTime;
          attribute vec4 aStuff;
          uniform float now;
          varying vec3 vEye, vAt;
          varying vec4 vStuff;
          varying float vLeft;
          void main() {
            float age = now - aTime.x, left = aTime.y - age;
            if (age < 0.0 || left <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
            // Shoots up a little too far, and settles.
            float g = min(1.0, age / 0.13);
            float up = g < 1.0 ? g * (2.2 - 1.2 * g) : 1.0 + 0.14 * exp(-(age - 0.13) * 14.0) * cos((age - 0.13) * 30.0);
            vLeft = min(1.0, left / 0.35);
            vec3 at = position * vec3(0.5 + 0.5 * g, up * (0.35 + 0.65 * vLeft), 0.5 + 0.5 * g);
            vec4 eye = modelViewMatrix * instanceMatrix * vec4(at, 1.0);
            vEye = eye.xyz;
            vAt = position;
            vStuff = aStuff;
            gl_Position = projectionMatrix * eye;
          }`,
        fragmentShader: `${CRYSTAL_LOOK}
          varying float vLeft;
          void main() {
            // Goes in flakes at the end.
            if (texture2D(patchMap, vAt.xy * 1.7 + vAt.z).b > vLeft * 1.3 + 0.02) discard;
            gl_FragColor = crystal(1.0);
            ${END}
          }`,
      }),
      count,
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
  }

  add(at: Vector3, lean: Quaternion, wide: number, tall: number, colour: Color, stuff: 'ice' | 'rock', life: number, delay: number): void {
    const i = this.next;
    this.mesh.setMatrixAt(i, PLACE.compose(at, lean, SIZE.set(wide, tall, wide)));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.time.setXY(i, now.value + delay, life);
    this.stuff.setXYZW(i, colour.r, colour.g, colour.b, stuff === 'rock' ? 1 : 0);
    this.time.needsUpdate = this.stuff.needsUpdate = true;
    this.next = (this.next + 1) % this.count;
    this.until = Math.max(this.until, now.value + delay + life);
  }

  update(): void {
    this.mesh.visible = now.value < this.until;
  }

  clear(): void {
    this.time.array.fill(-9);
    this.time.needsUpdate = true;
    this.until = -1;
  }
}
const PLACE = new Matrix4();
const SIZE = new Vector3();

/** The same ice for a shard in flight, pointing along x. */
export const shardShape = () => crystalShape().translate(0, -1, 0).rotateZ(-Math.PI / 2).scale(19, 3.1, 3.1);
export const shardMaterial = (colour: string) =>
  new ShaderMaterial({
    uniforms: { ...shared(), colour: { value: new Color(colour) } },
    transparent: true,
    side: DoubleSide,
    vertexShader: `
      uniform vec3 colour;
      varying vec3 vEye, vAt;
      varying vec4 vStuff;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.0);
        vEye = eye.xyz;
        vAt = vec3(position.y * 0.2, position.x / 19.0 + 1.0, position.z * 0.2);
        vStuff = vec4(colour, 0.0);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `${CRYSTAL_LOOK}
      void main() {
        gl_FragColor = crystal(1.0);
        gl_FragColor.rgb *= 1.5;
        ${END}
      }`,
  });

// --- Single surfaces ---

/** A seething ball: fire, lightning or a soul. Bright where it is thick, with a skin that never stands still. */
export const orbMaterial = (skin: string, heart: string, strength = 1) =>
  new ShaderMaterial({
    uniforms: { ...shared(), skin: { value: new Color(skin) }, heart: { value: new Color(heart) }, much: { value: strength } },
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `
      varying vec3 vNormalAt, vAt, vEye;
      void main() {
        vec4 eye = modelViewMatrix * vec4(position, 1.0);
        vNormalAt = normalMatrix * normal;
        vAt = normal;
        vEye = eye.xyz;
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      uniform sampler2D patchMap;
      uniform float now, much;
      uniform vec3 skin, heart;
      varying vec3 vNormalAt, vAt, vEye;
      void main() {
        float facing = abs(dot(normalize(vNormalAt), normalize(-vEye)));
        vec2 drift = vec2(now * 0.21, -now * 0.33);
        float a = texture2D(patchMap, vAt.xy * 0.42 + drift).r, b = texture2D(patchMap, vAt.zy * 0.55 - drift.yx + a * 0.25).g;
        // Thin bright veins over a dark body.
        float veins = pow(1.0 - abs(a + b - 1.0), 14.0);
        float body = smoothstep(0.0, 0.75, facing);
        vec3 c = skin * (0.3 + 0.8 * (1.0 - facing)) * body + heart * (veins * 1.1 + pow(facing, 5.0) * 0.9 * (0.6 + a * 0.6));
        gl_FragColor = vec4(c, 0.45 * body) * much;
        ${END}
      }`,
  });

export const WAKES = { air: 0, fire: 1, power: 2 } as const;

/** The flat band behind something in flight, from its point back along x. Works for many at once as well. */
export const wakeShape = () => new PlaneGeometry(1, 2, 1, 1).rotateX(-Math.PI / 2).translate(-0.5, 0, 0);
export const wakeMaterial = (colour: string, kind: keyof typeof WAKES, strength = 1) =>
  new ShaderMaterial({
    uniforms: { ...shared(), colour: { value: new Color(colour) }, much: { value: strength }, kind: { value: WAKES[kind] } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec2 vAt;
      varying float vSeed;
      void main() {
        vAt = vec2(1.0 - uv.x, uv.y * 2.0 - 1.0);
        #ifdef USE_INSTANCING
          mat4 place = modelMatrix * instanceMatrix;
          vSeed = float(gl_InstanceID) * 0.37;
        #else
          mat4 place = modelMatrix;
          vSeed = 0.3;
        #endif
        gl_Position = projectionMatrix * viewMatrix * place * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D patchMap;
      uniform float now, much, kind;
      uniform vec3 colour;
      varying vec2 vAt;
      varying float vSeed;
      void main() {
        float back = vAt.x, side = abs(vAt.y);
        float n = texture2D(patchMap, vec2(back * 0.45 - now * 1.9, vAt.y * 0.24 + vSeed)).r;
        float m = texture2D(patchMap, vec2(back * 1.1 - now * 2.7, vAt.y * 0.5 + vSeed)).g;
        vec3 c;
        if (kind < 0.5) {
          // Two threads of torn air off the feathers, and a faint one between.
          float line = smoothstep(0.3, 0.0, abs(side - 0.3 - back * 0.3)) * 0.4 + smoothstep(0.4, 0.0, side) * 0.6;
          c = colour * line * smoothstep(0.3, 0.7, n + 0.15) * (1.0 - back) * smoothstep(0.0, 0.12, back) * 0.6;
        } else {
          float room = kind < 1.5 ? (0.95 - back * 0.55) : (0.9 - back * 0.8);
          float body = smoothstep(0.0, 0.55, room - side - (1.0 - n) * (0.35 + back * 0.95) + 0.1) * (1.0 - back);
          float hot = smoothstep(0.35, 1.0, body + (m - 0.5) * 0.7);
          c = mix(colour * vec3(0.75, 0.42, 0.35), mix(colour, vec3(1.0, 0.9, 0.7), 0.4) * 1.8, hot) * body;
          if (kind > 1.5) c = (colour * body * (0.5 + m) + vec3(1.0) * hot * body * 0.35);
        }
        gl_FragColor = vec4(c * much, 1.0);
        ${END}
      }`,
  });

/** Two bands crossed along x from the origin, one unit long, narrow at the start: the body of a jet from any side. */
export function jetShape(): BufferGeometry {
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const STEPS = 12;
  for (const upright of [0, 1]) {
    const first = at.length / 3;
    for (let i = 0; i <= STEPS; i++) {
      for (const side of [-1, 1]) {
        at.push(i / STEPS, upright * side, (1 - upright) * side);
        uv.push(i / STEPS, side * 0.5 + 0.5);
      }
      const n = first + i * 2;
      if (i < STEPS) index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(at, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  return shape;
}

/** Snow and frost driven along at great speed. `reach` is its length on the map, so that the flakes keep their size. */
export const jetMaterial = () =>
  new ShaderMaterial({
    uniforms: { ...shared(), reach: { value: 300 }, much: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `
      uniform float now;
      varying vec2 vAt;
      varying float vUpright;
      void main() {
        vAt = vec2(uv.x, uv.y * 2.0 - 1.0);
        vUpright = step(0.001, abs(position.y));
        // Opens out as it goes, and trembles.
        float open = mix(0.22, 1.0, pow(uv.x, 0.7)) * (1.0 + 0.07 * sin(now * 31.0 - uv.x * 14.0));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y * open, position.z * open, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D patchMap;
      uniform float now, reach, much;
      varying vec2 vAt;
      varying float vUpright;
      void main() {
        float far = vAt.x * reach / 210.0, side = abs(vAt.y);
        float n = texture2D(patchMap, vec2(far * 0.5 - now * 2.3, vAt.y * 0.22 + vUpright * 0.4)).r;
        float m = texture2D(patchMap, vec2(far * 1.4 - now * 4.1, vAt.y * 0.6 + vUpright * 0.7)).g;
        float body = smoothstep(0.0, 0.5, 1.0 - side - (1.0 - n) * 0.75);
        float heart = smoothstep(0.55, 0.0, side + (0.5 - m) * 0.5);
        // Flakes and splinters of ice, drawn out by their speed.
        vec2 cell = vec2(far * 7.0 - now * 21.0, vAt.y * 6.0 + vUpright * 3.0);
        vec2 which = floor(cell), within = fract(cell) - 0.5;
        float luck = fract(sin(dot(which, vec2(12.98, 78.23))) * 43758.5);
        float flake = step(0.72, luck) * smoothstep(0.5, 0.0, length(within * vec2(1.0, 2.6))) * smoothstep(1.0, 0.6, side);
        float ends = smoothstep(0.0, 0.05, vAt.x) * smoothstep(1.0, 0.86, vAt.x + (n - 0.5) * 0.1);
        float a = (body * 0.42 + heart * 0.4) * ends * much;
        vec3 c = mix(vec3(0.3, 0.52, 0.68), vec3(0.86, 0.95, 1.0), clamp(heart * 0.9 + (m - 0.5) * 0.5, 0.0, 1.0));
        gl_FragColor = vec4(c * a + vec3(0.8, 0.95, 1.0) * flake * 0.55 * ends * much, a);
        ${END}
      }`,
  });

/** Part of a ring for a blade to have passed through: how far round in `uv.x`, and out from the middle in `uv.y`. */
export function sweepShape(broad: number): BufferGeometry {
  const parts = 32;
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= parts; i++) {
    const t = i / parts;
    const angle = -1.35 + t * 2.7;
    for (const out of [0, 1]) {
      const r = 1 - broad * (1 - out);
      at.push(Math.cos(angle) * r, 0, -Math.sin(angle) * r);
      uv.push(t, out);
    }
    if (i < parts) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  shape.setIndex(index);
  return shape;
}

/** What an effect that is alone in its kind can change as it goes. */
export type Passing = ShaderMaterial & { uniforms: { t: { value: number } } };

function passing(vertexShader: string, fragmentShader: string, more: Record<string, { value: unknown }>, veils = false): Passing {
  return new ShaderMaterial({
    uniforms: { ...shared(), t: { value: 0 }, ...more },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    ...(veils ? { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } : { blending: AdditiveBlending }),
    vertexShader,
    fragmentShader,
  }) as Passing;
}

const PLAIN = 'varying vec2 vAt;\nvoid main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

/** The air behind a blade: a keen bright edge, and threads torn off it that fade behind. */
export const sweepMaterial = (colour: string, seed: number, strength = 1) =>
  passing(
    PLAIN,
    `
    uniform sampler2D patchMap;
    uniform float t, seed, much;
    uniform vec3 colour;
    varying vec2 vAt;
    void main() {
      float behind = 1.0 - vAt.x, out1 = vAt.y;
      float threads = texture2D(patchMap, vec2(vAt.x * 0.3 - t * 0.12 + seed, out1 * 0.95 + seed * 3.0)).r * 0.6 + texture2D(patchMap, vec2(vAt.x * 0.5 + seed, out1 * 2.3)).g * 0.4;
      float reach = pow(vAt.x, 1.5) * smoothstep(0.0, 0.035, behind);
      float torn = smoothstep(0.42, 0.72, threads + out1 * 0.3 - behind * 0.22 - t * 0.2);
      float edge = smoothstep(0.86, 0.97, out1) * smoothstep(1.0, 0.985, out1);
      vec3 c = colour * torn * out1 * out1 * 0.85 + mix(colour, vec3(1.0), 0.7) * edge * (0.5 + threads) * 1.5;
      gl_FragColor = vec4(c * reach * pow(1.0 - t, 1.5) * much, 1.0);
      ${END}
    }`,
    { colour: { value: new Color(colour) }, seed: { value: seed }, much: { value: strength } },
  );

export const WAVES = { power: 0, frost: 1, dust: 2, fire: 3, water: 4 } as const;
export type WaveKind = keyof typeof WAVES;

/** A wave running out over the ground, on a sheet two units across. Frost stays behind for a while. */
export const waveMaterial = (colour: string, kind: WaveKind, seed: number) =>
  passing(
    'varying vec2 vAt;\nvoid main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    `
    uniform sampler2D patchMap;
    uniform float t, seed, kind;
    uniform vec3 colour;
    varying vec2 vAt;
    void main() {
      float r = length(vAt);
      if (r > 1.0) discard;
      float round1 = atan(vAt.y, vAt.x) / 6.28318;
      vec2 on = vAt * 0.45 + seed;
      vec4 n = textureLod(patchMap, on, 0.0), fine = textureLod(patchMap, on * 2.7, 0.0);
      float rays = textureLod(patchMap, vec2(round1 * 3.0 + seed, r * 0.22 - t * 0.2), 0.0).g;
      float speed = kind > 0.5 && kind < 1.5 ? min(1.0, t * 3.2) : t;
      float front = (0.25 + 0.75 * (1.0 - (1.0 - speed) * (1.0 - speed))) * 0.95;
      float rough = r + (n.r - 0.5) * 0.16 + (fine.g - 0.5) * 0.05;
      float behind = front - rough;
      float line = smoothstep(0.03, 0.0, abs(behind)), veil = smoothstep(0.0, 0.02, behind) * exp(-behind * 5.5);
      float left = 1.0 - speed;
      float rim = smoothstep(1.0, 0.88, r);
      vec4 c;
      if (kind < 0.5) {
        c = vec4(colour * (line * 0.8 + veil * smoothstep(0.35, 0.8, rays) * 0.8) * left, 0.0);
      } else if (kind < 1.5) {
        // Ferns of rime, thinning out from the middle.
        float ferns = smoothstep(0.1, 0.0, abs(n.g - 0.5)) * 0.7 + smoothstep(0.07, 0.0, abs(fine.r - 0.5)) * 0.6;
        float cover = smoothstep(0.0, 0.1, behind) * smoothstep(0.0, 0.35, 1.0 - t) * smoothstep(0.98, 0.45, rough);
        float ice = cover * (0.22 + ferns * 0.6);
        c = vec4(mix(colour, vec3(0.9, 0.97, 1.0), 0.45) * ice * 0.42 + colour * line * left * 0.9, ice * 0.55);
      } else if (kind < 2.5) {
        float a = veil * smoothstep(0.25, 0.7, n.r * 0.6 + rays * 0.5) * left;
        c = vec4(vec3(0.17, 0.14, 0.11) * a + colour * line * fine.r * left * 0.55, a * 0.7);
      } else if (kind < 3.5) {
        float burn = smoothstep(0.42, 0.85, rays * 0.6 + n.r * 0.5) * veil * left;
        c = vec4(colour * (line * 0.7 + burn * 0.55) * left + vec3(0.5, 0.26, 0.06) * burn * burn, burn * 0.45);
      } else {
        // Ring after ring of water, with foam where they break.
        float rings = pow(0.5 + 0.5 * sin((r + (n.r - 0.5) * 0.12) * 38.0 - t * 24.0), 6.0) * smoothstep(0.0, 0.1, behind);
        float foam = (line + rings * 0.5) * smoothstep(0.35, 0.65, fine.g + n.b * 0.3);
        float a = smoothstep(0.0, 0.1, behind) * left * 0.45;
        c = vec4(colour * (a * 0.3 + rings * left * 0.35) + vec3(0.75, 0.9, 0.9) * foam * left * 0.7, a + foam * left * 0.4);
      }
      gl_FragColor = c * rim;
      ${END}
    }`,
    { colour: { value: new Color(colour) }, seed: { value: seed }, kind: { value: WAVES[kind] } },
    true,
  );

/** Light rising in a shaft: rays that run upwards, thin at the edges and gone at the top. */
export const shaftMaterial = (colour: string, seed: number) =>
  passing(
    `
    varying vec2 vAt;
    varying float vFacing;
    void main() {
      vAt = uv;
      vec4 eye = modelViewMatrix * vec4(position, 1.0);
      vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-eye.xyz)));
      gl_Position = projectionMatrix * eye;
    }`,
    `
    uniform sampler2D patchMap;
    uniform float t, seed;
    uniform vec3 colour;
    varying vec2 vAt;
    varying float vFacing;
    void main() {
      float up = vAt.y;
      float rays = texture2D(patchMap, vec2(vAt.x * 2.0 + seed, up * 0.12 - t * 0.35)).r * 0.6 + texture2D(patchMap, vec2(vAt.x * 5.0 + seed, up * 0.3 - t * 0.8)).g * 0.4;
      float a = smoothstep(0.4, 0.78, rays + (1.0 - up) * 0.14) * pow(1.0 - up, 1.4) * smoothstep(0.0, 0.7, vFacing);
      gl_FragColor = vec4(colour * a * 0.85 * (1.0 - t) * min(1.0, t * 9.0), 1.0);
      ${END}
    }`,
    { colour: { value: new Color(colour) }, seed: { value: seed } },
  );

export const POOLS = { whirl: 0, charged: 1, still: 2, embers: 3 } as const;

/** The ground inside a lasting area, on a sheet two units across: a whirlpool, a charged field, a haze, or ground that burns. */
export const poolMaterial = (colour: string, kind: keyof typeof POOLS) =>
  passing(
    'varying vec2 vAt;\nvoid main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    `
    uniform sampler2D patchMap;
    uniform float now, kind, t;
    uniform vec3 colour;
    varying vec2 vAt;
    void main() {
      float r = length(vAt);
      if (r > 1.0) discard;
      float round1 = atan(vAt.y, vAt.x) / 6.28318, rim = smoothstep(1.0, 0.82, r);
      vec4 c;
      if (kind < 0.5) {
        // Arms of water winding in to a dark eye.
        float wind = round1 * 3.0 - log(r + 0.05) * 0.8 - now * 1.1;
        float arms = 0.5 + 0.5 * sin(wind * 6.28318);
        float n = textureLod(patchMap, vec2(round1 * 2.0 - log(r + 0.05) * 0.5 - now * 0.7, r * 0.55), 0.0).r;
        float fine = textureLod(patchMap, vec2(round1 * 5.0 - log(r + 0.05) * 1.3 - now * 1.6, r * 1.4), 0.0).g;
        float foam = smoothstep(0.62, 0.95, arms * 0.32 + n * 0.55 + fine * 0.35) * smoothstep(0.1, 0.4, r);
        float deep = smoothstep(0.55, 0.0, r);
        c = vec4(colour * (0.13 + n * 0.2) * (1.0 - deep * 0.8) + vec3(0.42, 0.6, 0.6) * foam * 0.42, 0.58 * (1.0 - foam * 0.2)) * rim;
      } else if (kind < 1.5) {
        float a = textureLod(patchMap, vAt * 0.6 + vec2(now * 0.05, floor(now * 9.0) * 0.137), 0.0).r;
        float b = textureLod(patchMap, vAt * 1.3 - vec2(floor(now * 13.0) * 0.21, 0.0), 0.0).g;
        float veins = smoothstep(0.045, 0.0, abs(a - 0.5)) * 0.9 + smoothstep(0.03, 0.0, abs(b - 0.5)) * 0.45;
        c = vec4(colour * (veins * 0.55 + 0.035) * rim, 0.0);
      } else if (kind > 2.5) {
        // Cracks that glow and cool, and low flames along the rim.
        float n = textureLod(patchMap, vAt * 0.55, 0.0).r, breath = textureLod(patchMap, vAt * 0.35 + now * vec2(0.05, -0.04), 0.0).g;
        float cracks = smoothstep(0.035, 0.0, abs(n - 0.5)) * smoothstep(0.35, 0.7, breath);
        float lick = textureLod(patchMap, vec2(round1 * 22.0, r * 1.3 - now * 0.45), 0.0).r;
        float flames = smoothstep(0.42, 0.8, lick) * smoothstep(0.76, 0.93, r) * rim * 2.0;
        c = vec4(colour * (cracks * 0.75 + flames * 0.5 + 0.03 * r) + vec3(0.5, 0.25, 0.05) * flames * flames * 0.5, flames * 0.2);
      } else {
        float n = textureLod(patchMap, vAt * 0.4 + now * vec2(0.03, 0.02), 0.0).r;
        c = vec4(colour * smoothstep(0.35, 0.8, n) * 0.09 * rim, 0.0);
      }
      gl_FragColor = c * (1.0 - t);
      ${END}
    }`,
    { colour: { value: new Color(colour) }, kind: { value: POOLS[kind] } },
    true,
  );
