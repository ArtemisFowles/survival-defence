import { AdditiveBlending, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, PointLight, ShaderMaterial } from 'three';
import type { Point } from '../../data/level';
import { distance } from '../../rules/geometry';
import { FLASHES, lit, REACH } from './field';
import { clock } from './materials';
import { scatter } from './scatter';

/** Something that shines all the time. */
export interface Lamp extends Point {
  height: number;
  colour: string;
  power: number;
  /** Flickers like a fire. */
  fire?: boolean;
}

interface Flash extends Lamp {
  age: number;
  life: number;
}

const FLASH_REACH = 300;

/**
 * There are far more lamps than a graphics card can light at once, so a few real
 * lights move to whichever lamps are nearest, fading in and out as they change.
 */
export class Lamps {
  readonly group = new Group();
  private readonly lights: PointLight[] = [];
  private readonly flashLights: PointLight[] = [];
  private flashes: Flash[] = [];
  private lamps: Lamp[] = [];
  private count: number;
  private flames: InstancedMesh | null = null;
  private readonly colour = new Color();

  constructor(count: number) {
    this.count = count;
    for (let i = 0; i < count + FLASHES; i++) {
      const light = new PointLight('#ffffff', 0, i < count ? REACH : FLASH_REACH, 2);
      (i < count ? this.lights : this.flashLights).push(light);
      this.group.add(light);
    }
  }

  set(lamps: Lamp[]): void {
    this.lamps = lamps;
    if (this.flames) this.group.remove(this.flames);
    this.flames = makeFlames(lamps.filter((l) => l.fire));
    this.group.add(this.flames);
  }

  /** A burst of light from a blow or a spell. */
  flash(at: Point, height: number, colour: string, power = 1, life = 0.35): void {
    this.flashes.push({ ...at, height, colour, power, age: 0, life });
    if (this.flashes.length > FLASHES) this.flashes.shift();
  }

  /** How many lamps light things up at once. The rest only glow. */
  limit(count: number): void {
    this.count = Math.min(count, this.lights.length);
    this.lights.forEach((light, i) => (light.visible = i < this.count));
    // With none at work, everything looks its light up instead (field.ts).
    for (const light of this.flashLights) light.visible = count > 0;
  }

  update(centre: Point, seconds: number, dt: number): void {
    if (this.count > 0) this.shineNearest(centre, seconds);
    this.shineFlashes(dt);
  }

  private shineNearest(centre: Point, seconds: number): void {
    const near = this.lamps.map((lamp, i) => ({ lamp, i, away: distance(lamp, centre) })).sort((a, b) => a.away - b.away);
    // The one that just misses out sets how far the others have faded.
    const edge = near[this.count]?.away ?? Infinity;
    this.lights.forEach((light, k) => {
      const found = near[k];
      if (!found) return void (light.intensity = 0);
      const { lamp, i, away } = found;
      const fade = Math.min(1, Math.max(0, (edge - away) / 120));
      const flicker = lamp.fire ? 0.86 + Math.sin(seconds * 11 + i * 5) * 0.07 + Math.sin(seconds * 23.7 + i * 2) * 0.07 : 1;
      this.shine(light, lamp, lamp.power * fade * flicker);
    });
  }

  private shineFlashes(dt: number): void {
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.life);
    this.flashLights.forEach((light, k) => {
      const flash = this.flashes[k];
      if (flash) this.shine(light, flash, flash.power * (1 - flash.age / flash.life) ** 2);
      else light.intensity = 0;
      lit.flashAt.value[k]!.copy(light.position);
      lit.flashColour.value[k]!.copy(light.color).multiplyScalar(light.intensity);
    });
  }

  private shine(light: PointLight, lamp: Lamp, power: number): void {
    // A real light so near its own wall and puddle would burn them white, so a fire's hangs higher and shines less.
    const fire = lamp.fire && this.count > 0;
    light.position.set(lamp.x, lamp.height + (fire ? 26 : 0), lamp.y);
    light.color.copy(this.colour.set(lamp.colour));
    light.intensity = power * (fire ? 7500 : 15000);
  }
}

/** Upright tongues of flame that always face the camera, with sparks rising from each. */
function makeFlames(fires: Lamp[]): InstancedMesh {
  const SPARKS = 7;
  const kinds: number[] = [];
  const place = new Matrix4();
  const mesh = new InstancedMesh(new PlaneGeometry(1, 1), flameMaterial, fires.length * (1 + SPARKS));
  let i = 0;
  for (const { x, y, height } of fires) {
    for (let k = 0; k <= SPARKS; k++) {
      mesh.setMatrixAt(i, place.makeTranslation(x, height, y));
      kinds.push(k === 0 ? 0 : 1 + scatter(i * 3.3));
      i++;
    }
  }
  mesh.geometry.setAttribute('kind', new InstancedBufferAttribute(new Float32Array(kinds), 1).setUsage(DynamicDrawUsage));
  mesh.frustumCulled = false;
  return mesh;
}

const flameMaterial = new ShaderMaterial({
  uniforms: { clock },
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  vertexShader: `
    attribute float kind;
    uniform float clock;
    varying vec2 vAt;
    varying float vKind, vSeed;
    void main() {
      vec4 base = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      vAt = uv;
      vKind = kind;
      vSeed = fract(base.x * 0.013 + base.z * 0.037);
      vec4 eye;
      if (kind < 0.5) {
        eye = modelViewMatrix * vec4(base.xyz + vec3(0.0, 7.0, 0.0), 1.0);
        // Seen in a puddle, up is down.
        eye.xy += position.xy * vec2(17.0, 30.0 * sign(viewMatrix[1][1]));
      } else {
        float t = fract(clock * (0.35 + fract(kind * 7.0) * 0.4) + kind * 5.0);
        vSeed = t;
        float turn = kind * 40.0 + clock;
        vec3 up = vec3(sin(turn) * (4.0 + t * 16.0) - t * 14.0, 4.0 + t * 60.0, cos(turn) * (4.0 + t * 10.0));
        eye = modelViewMatrix * vec4(base.xyz + up, 1.0);
        eye.xy += position.xy * 2.6 * (1.0 - t * 0.6);
      }
      gl_Position = projectionMatrix * eye;
    }`,
  fragmentShader: `
    uniform float clock;
    varying vec2 vAt;
    varying float vKind, vSeed;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      if (vKind > 0.5) {
        float d = length(vAt - 0.5) * 2.0;
        gl_FragColor = vec4(vec3(6.0, 2.2, 0.5) * max(0.0, 1.0 - d) * (1.0 - vSeed), 1.0);
        return;
      }
      vec2 p = vAt;
      float s = vSeed * 60.0;
      p.x += (noise(vec2(p.x * 3.0 + s, p.y * 3.0 - clock * 3.4)) - 0.5) * 0.55 * p.y;
      float licks = noise(vec2(p.x * 6.0 + s, p.y * 3.4 - clock * 4.4));
      float width = 0.42 * pow(1.0 - p.y, 0.62) * smoothstep(0.0, 0.14, p.y);
      float body = smoothstep(width, width * 0.2, abs(p.x - 0.5) + licks * 0.16 * p.y);
      float hot = smoothstep(0.35, 1.0, body * (1.15 - p.y));
      vec3 colour = mix(vec3(1.4, 0.3, 0.035), vec3(2.2, 1.1, 0.26), hot);
      gl_FragColor = vec4(colour * body * smoothstep(1.0, 0.45, p.y), 1.0);
    }`,
});
