import { ClampToEdgeWrapping, Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, RGBAFormat, UnsignedByteType, Vector2, Vector3, Vector4, type Texture } from 'three';
import type { Level, Point } from '../../data/level';
import type { Lamp } from './lamps';

// Lamps and walls never move, so how much light falls where is worked out once, when the
// game loads, and only looked up while it is played.

const CELL = 10;
const MARGIN = 420;
/** How far a lamp carries. */
export const REACH = 175;
/** The height the light is worked out for: about a figure's middle. */
const HEIGHT = 18;
/** Where the moon stands: low, and off to one side, so that every edge catches it. */
export const MOON = [-800, 610, 370] as const;
const WALL_HEIGHT = 44;

export const FLASHES = 2;
/** Shared by every shader that looks light up. */
export const lit = {
  lampField: { value: null as Texture | null },
  lampWay: { value: null as Texture | null },
  /** Corner of the field, and one over its size. */
  fieldAt: { value: new Vector4(0, 0, 1, 1) },
  flashAt: { value: Array.from({ length: FLASHES }, () => new Vector3()) },
  flashColour: { value: Array.from({ length: FLASHES }, () => new Color(0, 0, 0)) },
};

/** For a vertex shader that also has `clock`. Gives the light from every lamp and flash. */
export const LAMPLIGHT = `
  uniform sampler2D lampField, lampWay;
  uniform vec4 fieldAt;
  uniform vec3 flashAt[${FLASHES}], flashColour[${FLASHES}];
  vec3 lampLight(vec3 at, vec3 up) {
    vec2 spot = (at.xz - fieldAt.xy) * fieldAt.zw;
    vec3 way = textureLod(lampWay, spot, 0.0).xyz;
    // Light from all sides at once has no way of its own.
    float facing = max(dot(up, way), 0.0) + (1.0 - length(way)) * 0.4 + 0.08;
    vec3 sum = textureLod(lampField, spot, 0.0).rgb * facing * smoothstep(150.0, 40.0, at.y);
    sum *= 0.9 + 0.1 * sin(clock * 11.0 + (at.x + at.z) * 0.013) * sin(clock * 7.3 + at.x * 0.009);
    for (int i = 0; i < ${FLASHES}; i++) {
      vec3 to = flashAt[i] - at;
      float away = dot(to, to);
      float fade = max(0.0, 1.0 - away / 90000.0);
      sum += flashColour[i] * fade * fade / max(away, 300.0) * (0.3 + 0.7 * max(0.0, dot(up, to) / sqrt(away)));
    }
    return sum;
  }`;

/** Three's own falling off of light with distance. */
const falling = (squared: number) => Math.max(0, 1 - (squared / REACH ** 2) ** 2) ** 2 / Math.max(squared, 0.01);

export class LightField {
  private readonly across: number;
  private readonly down: number;
  private readonly light: Float32Array;
  private readonly way: Float32Array;
  private readonly walls: Uint8Array;
  readonly origin = new Vector2(-MARGIN, -MARGIN);
  readonly extent: Vector2;
  /** 1 where the moon reaches the ground, 0 in the shadow of a wall. */
  readonly moon: DataTexture;

  constructor(level: Level, walled: (p: Point) => boolean, lamps: Lamp[]) {
    this.across = Math.ceil((level.width + MARGIN * 2) / CELL);
    this.down = Math.ceil((level.height + MARGIN * 2) / CELL);
    this.extent = new Vector2(this.across * CELL, this.down * CELL);
    const cells = this.across * this.down;
    this.light = new Float32Array(cells * 4);
    this.way = new Float32Array(cells * 4);
    // Walls need a finer grid, as they are thin.
    this.walls = new Uint8Array(cells * 4);
    for (let j = 0; j < this.down * 2; j++) for (let i = 0; i < this.across * 2; i++) {
      if (walled({ x: (i + 0.5) * (CELL / 2) - MARGIN, y: (j + 0.5) * (CELL / 2) - MARGIN })) this.walls[j * this.across * 2 + i] = 1;
    }
    for (const lamp of lamps) this.shine(lamp);
    for (let i = 0; i < cells * 4; i += 4) {
      const long = Math.hypot(this.way[i]!, this.way[i + 1]!, this.way[i + 2]!);
      const all = this.way[i + 3]!;
      for (let k = 0; k < 3; k++) this.way[i + k] = long > 0 ? this.way[i + k]! / all : 0;
    }
    const half = (from: Float32Array) => {
      const data = Uint16Array.from(from, (v) => DataUtils.toHalfFloat(Math.min(60000, Math.max(-60000, v))));
      const picture = new DataTexture(data, this.across, this.down, RGBAFormat, HalfFloatType);
      picture.minFilter = picture.magFilter = LinearFilter;
      picture.needsUpdate = true;
      return picture;
    };
    lit.lampField.value = half(this.light);
    lit.lampWay.value = half(this.way);
    lit.fieldAt.value.set(this.origin.x, this.origin.y, 1 / this.extent.x, 1 / this.extent.y);
    const shade = new Uint8Array(cells * 4);
    for (let j = 0; j < this.down * 2; j++) for (let i = 0; i < this.across * 2; i++) {
      shade[j * this.across * 2 + i] = 255 * this.moonAt((i + 0.5) * (CELL / 2) - MARGIN, 0, (j + 0.5) * (CELL / 2) - MARGIN);
    }
    this.moon = new DataTexture(shade, this.across * 2, this.down * 2, RedFormat, UnsignedByteType);
    this.moon.minFilter = this.moon.magFilter = LinearFilter;
    this.moon.wrapS = this.moon.wrapT = ClampToEdgeWrapping;
    this.moon.unpackAlignment = 1;
    this.moon.needsUpdate = true;
  }

  private shine({ x, y, height, colour, power }: Lamp): void {
    const { r, g, b } = new Color(colour);
    const [i0, j0] = [Math.floor((x - REACH + MARGIN) / CELL), Math.floor((y - REACH + MARGIN) / CELL)];
    const many = Math.ceil((REACH * 2) / CELL) + 1;
    for (let j = Math.max(0, j0); j < Math.min(this.down, j0 + many); j++) for (let i = Math.max(0, i0); i < Math.min(this.across, i0 + many); i++) {
      const [dx, dy, dz] = [x - ((i + 0.5) * CELL - MARGIN), height - HEIGHT, y - ((j + 0.5) * CELL - MARGIN)];
      const squared = dx * dx + dy * dy + dz * dz;
      const much = falling(squared) * power * 15000;
      if (much <= 0) continue;
      const at = (j * this.across + i) * 4;
      this.light[at]! += r * much;
      this.light[at + 1]! += g * much;
      this.light[at + 2]! += b * much;
      const long = Math.sqrt(squared);
      this.way[at]! += (dx / long) * much;
      this.way[at + 1]! += (dy / long) * much;
      this.way[at + 2]! += (dz / long) * much;
      this.way[at + 3]! += much;
    }
  }

  /** How much of the moon reaches a place, by walking towards it and looking for walls. */
  moonAt(x: number, height: number, z: number): number {
    const flat = Math.hypot(MOON[0], MOON[2]);
    const stride = CELL / 2;
    let seen = 1;
    for (let away = stride; height + (away * MOON[1]) / flat < WALL_HEIGHT; away += stride) {
      const i = Math.floor((x + (MOON[0] / flat) * away + MARGIN) / stride);
      const j = Math.floor((z + (MOON[2] / flat) * away + MARGIN) / stride);
      if (i < 0 || j < 0 || i >= this.across * 2 || j >= this.down * 2) return 1;
      if (this.walls[j * this.across * 2 + i]) seen -= 0.4;
      if (seen <= 0) return 0;
    }
    return seen;
  }

  /** What `lampLight` gives in a shader, for things whose light is painted on for good. */
  lampAt(x: number, y: number, z: number, nx: number, ny: number, nz: number, out: Color): Color {
    const i = Math.min(this.across - 1, Math.max(0, Math.floor((x + MARGIN) / CELL)));
    const j = Math.min(this.down - 1, Math.max(0, Math.floor((z + MARGIN) / CELL)));
    const at = (j * this.across + i) * 4;
    const [wx, wy, wz] = [this.way[at]!, this.way[at + 1]!, this.way[at + 2]!];
    const facing = Math.max(0, nx * wx + ny * wy + nz * wz) + (1 - Math.hypot(wx, wy, wz)) * 0.4 + 0.08;
    const high = Math.min(1, Math.max(0, (150 - y) / 110));
    const much = facing * high * high * (3 - 2 * high) * 0.9;
    return out.setRGB(this.light[at]! * much, this.light[at + 1]! * much, this.light[at + 2]! * much);
  }
}
