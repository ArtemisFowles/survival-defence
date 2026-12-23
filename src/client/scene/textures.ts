import {
  CanvasTexture,
  DataTexture,
  LinearMipmapLinearFilter,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';
import { scatter } from './scatter';

// Every texture is worked out here when the game starts, so there are no image files.
// All the surfaces repeat without a seam.

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Cloudy noise from 0 to 1. `across` and `down` are how many blobs fit in one repeat. */
function clouds(size: number, across: number, down: number, octaves: number, seed: number): Float32Array {
  const out = new Float32Array(size * size);
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const [w, h] = [across << o, down << o];
    const strength = 0.5 ** o;
    total += strength;
    const grid = Float32Array.from({ length: w * h }, (_, i) => scatter(i * 1.37 + seed * 91.7 + o * 13.1));
    const columns = Array.from({ length: size }, (_, x) => {
      const u = (x / size) * w;
      const f = u % 1;
      return { a: Math.floor(u) % w, b: (Math.floor(u) + 1) % w, t: f * f * (3 - 2 * f) };
    });
    for (let y = 0; y < size; y++) {
      const v = (y / size) * h;
      const f = v % 1;
      const t = f * f * (3 - 2 * f);
      const top = (Math.floor(v) % h) * w;
      const bottom = ((Math.floor(v) + 1) % h) * w;
      for (let x = 0; x < size; x++) {
        const c = columns[x]!;
        const upper = mix(grid[top + c.a]!, grid[top + c.b]!, c.t);
        const lower = mix(grid[bottom + c.a]!, grid[bottom + c.b]!, c.t);
        out[y * size + x]! += mix(upper, lower, t) * strength;
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i]! /= total;
  return out;
}

function asTexture(data: Uint8Array<ArrayBuffer>, size: number, isColour: boolean): Texture {
  const texture = new DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 16;
  if (isColour) texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** A surface: its colour with height in the alpha, and its slope with roughness in the alpha. */
export interface Surface {
  colour: Texture;
  relief: Texture;
}

interface Speck {
  colour: [number, number, number];
  height: number;
  roughness: number;
}

function surface(size: number, bumps: number, at: (x: number, y: number, i: number) => Speck): Surface {
  const colour = new Uint8Array(size * size * 4);
  const relief = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const speck = at(x, y, i);
      heights[i] = speck.height;
      for (let c = 0; c < 3; c++) colour[i * 4 + c] = clamp(speck.colour[c]!) * 255;
      colour[i * 4 + 3] = clamp(speck.height) * 255;
      relief[i * 4 + 3] = clamp(speck.roughness) * 255;
    }
  }
  const height = (x: number, y: number) => heights[((y + size) % size) * size + ((x + size) % size)]!;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (height(x - 1, y) - height(x + 1, y)) * bumps;
      const dy = (height(x, y - 1) - height(x, y + 1)) * bumps;
      const long = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      relief[i] = (dx / long / 2 + 0.5) * 255;
      relief[i + 1] = (dy / long / 2 + 0.5) * 255;
      relief[i + 2] = (1 / long / 2 + 0.5) * 255;
    }
  }
  return { colour: asTexture(colour, size, true), relief: asTexture(relief, size, false) };
}

/** Pebbles packed together: the height of the nearest from 0 to 1, and a number of its own. */
function pebbles(size: number, across: number, seed: number): { height: Float32Array; own: Float32Array } {
  const height = new Float32Array(size * size);
  const own = new Float32Array(size * size);
  const deep = size / across;
  const at = (cx: number, cy: number, k: number) => scatter((((cy + across) % across) * across + ((cx + across) % across)) * 3.7 + seed + k);
  for (let cy = 0; cy < across; cy++) for (let cx = 0; cx < across; cx++) {
    const r = deep * (0.28 + at(cx, cy, 0.7) * 0.42);
    const [x, y] = [(cx + 0.15 + at(cx, cy, 0.1) * 0.7) * deep, (cy + 0.15 + at(cx, cy, 0.4) * 0.7) * deep];
    const [squash, turn] = [0.65 + at(cx, cy, 0.9) * 0.35, at(cx, cy, 0.2) * 3];
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (let py = Math.floor(y - r); py <= y + r; py++) for (let px = Math.floor(x - r); px <= x + r; px++) {
      const [dx, dy] = [px - x, py - y];
      const d = Math.hypot(dx * cos + dy * sin, (dy * cos - dx * sin) / squash) / r;
      if (d >= 1) continue;
      const i = ((py + size) % size) * size + ((px + size) % size);
      const h = Math.sqrt(1 - d * d) * (0.5 + (r / deep) * 0.7);
      if (h > height[i]!) {
        height[i] = h;
        own[i] = at(cx, cy, 0.55);
      }
    }
  }
  return { height, own };
}

/** Old paving: uneven courses of worn stones, each settled at its own angle, some cracked, some gone. */
export function paving(): Surface {
  const size = 1024;
  const courses = 24;
  const deep = size / courses;
  const warpX = clouds(size, 20, 20, 2, 1);
  const warpY = clouds(size, 20, 20, 2, 2);
  const chips = clouds(size, 90, 90, 3, 6);
  const grain = clouds(size, 200, 200, 3, 3);
  const stain = clouds(size, 9, 9, 4, 4);
  const crack = clouds(size, 15, 15, 4, 5);
  const gravel = pebbles(size, 150, 7);
  // Where the joints fall in each course.
  const joints = Array.from({ length: courses }, (_, row) => {
    const widths = Array.from({ length: 16 + (row % 3) }, (_, i) => 0.55 + scatter(row * 31 + i) * 0.95);
    const total = widths.reduce((a, b) => a + b, 0);
    let x = 0;
    return widths.map((w) => {
      const from = x;
      x += (w / total) * size;
      return from;
    });
  });
  const shift = joints.map((_, row) => scatter(row + 0.5) * size);
  const speck: Speck = { colour: [0, 0, 0], height: 0, roughness: 0 };
  return surface(size, 10, (x, y, i) => {
    const v = (y + (warpY[i]! - 0.5) * 15 + size) % size;
    const row = Math.floor(v / deep) % courses;
    const starts = joints[row]!;
    const u = (x + (warpX[i]! - 0.5) * 15 - shift[row]! + size * 2) % size;
    let stone = starts.length - 1;
    while (stone > 0 && starts[stone]! > u) stone--;
    const from = starts[stone]!;
    const to = stone + 1 < starts.length ? starts[stone + 1]! : size;
    const down = v % deep;
    const dx = Math.min(u - from, to - u);
    const dy = Math.min(down, deep - down);
    // Rounded corners: two near edges together count as nearer. And edges are chipped.
    const edge = Math.min(dx, dy, 15 - Math.hypot(15 - Math.min(dx, 15), 15 - Math.min(dy, 15))) - Math.max(0, chips[i]! - 0.42) * 19;
    const own = scatter(row * 17.3 + stone * 5.1);
    const [a, b, c] = [scatter(own * 311), scatter(own * 523), scatter(own * 907)];
    const gone = own < 0.055 ? 0.15 : own < 0.14 ? 0.72 : 1;
    const split = own > 0.62 ? step(0.014, 0, Math.abs(crack[i]! - 0.5)) : 0;
    const top = step(1.6, 6, edge) * gone * (1 - split * 0.75);
    const worn = step(5, 21, edge);
    const tilt = ((u - from) / (to - from) - 0.5) * (a - 0.5) + (down / deep - 0.5) * (b - 0.5);
    const pit = step(0.62, 0.72, chips[i]!) * 0.13;
    const pebble = gravel.height[i]! * (gravel.own[i]! > 0.45 ? 1 : 0.35);
    speck.height = mix(0.1 + pebble * 0.2, 0.52 + c * 0.2 + worn * 0.07 + tilt * 0.42 - pit + (grain[i]! - 0.5) * 0.17, top);
    const g = grain[i]! - 0.5;
    const tone = 0.13 + c * 0.115 + g * 0.17 + (stain[i]! - 0.5) * 0.17 + worn * 0.02 - pit * 0.4;
    const warm = (scatter(own * 77) - 0.5) * 0.035;
    const dirt = 0.05 + pebble * (0.04 + gravel.own[i]! * 0.09) + g * 0.05;
    const mossy = step(0.56, 0.72, stain[i]!) * (1 - top * 0.72) * 0.75;
    const k = speck.colour;
    k[0] = mix(mix(dirt * 1.16, tone * 0.985 + warm, top), 0.085 + g * 0.08, mossy);
    k[1] = mix(mix(dirt * 0.98, tone, top), 0.1 + g * 0.09, mossy);
    k[2] = mix(mix(dirt * 0.78, tone * 1.045 - warm, top), 0.045 + g * 0.04, mossy);
    speck.roughness = mix(0.82, 0.42 - c * 0.1 + pit, top) + g * 0.45 + mossy * 0.3;
    return speck;
  });
}

/** Forest floor: dark earth, moss, stones and fallen needles. */
export function soil(): Surface {
  const size = 1024;
  const lumps = clouds(size, 9, 9, 5, 11);
  const moss = clouds(size, 6, 6, 5, 12);
  const grain = clouds(size, 128, 128, 3, 13);
  const needles = clouds(size, 160, 30, 2, 14);
  const cross = clouds(size, 30, 160, 2, 15);
  const gravel = pebbles(size, 62, 9);
  return surface(size, 7, (_, __, i) => {
    const green = step(0.46, 0.62, moss[i]!);
    const litter = Math.max(step(0.64, 0.8, needles[i]!), step(0.66, 0.8, cross[i]!)) * (1 - green * 0.7);
    const stony = gravel.own[i]! > 0.72 ? step(0.1, 0.4, gravel.height[i]!) * (1 - green * 0.8) : 0;
    const tone = 0.52 + lumps[i]! * 0.6 + (grain[i]! - 0.5) * 0.9;
    return {
      colour: [
        mix((mix(0.185, 0.145, green) + litter * 0.1) * tone, 0.24 * tone, stony),
        mix((mix(0.15, 0.172, green) + litter * 0.06) * tone, 0.24 * tone, stony),
        mix((mix(0.115, 0.075, green) + litter * 0.02) * tone, 0.235 * tone, stony),
      ],
      height: lumps[i]! * 0.55 + grain[i]! * 0.25 + green * 0.12 + litter * 0.1 + gravel.height[i]! * stony * 0.35,
      roughness: mix(0.7, 0.95, green) - stony * 0.2,
    };
  });
}

/** Rough stone in pale grey, to be tinted by whatever it covers. */
export function rock(): Surface {
  const size = 1024;
  const lumps = clouds(size, 6, 6, 5, 21);
  const grain = clouds(size, 90, 90, 3, 22);
  const crack = clouds(size, 7, 7, 5, 23);
  const pocks = clouds(size, 42, 42, 3, 24);
  // Tool marks, running aslant.
  const chisel = clouds(size, 70, 9, 2, 25);
  return surface(size, 11, (_, __, i) => {
    const split = step(0.014, 0, Math.abs(crack[i]! - 0.5)) * 0.6;
    const pit = step(0.6, 0.7, pocks[i]!);
    const tone = 0.42 + lumps[i]! * 0.55 + (grain[i]! - 0.5) * 0.55 - split * 0.45 - pit * 0.16;
    return {
      colour: [tone, tone, tone],
      height: lumps[i]! * 0.62 + grain[i]! * 0.2 + chisel[i]! * 0.13 - split * 0.4 - pit * 0.16,
      roughness: 0.42 + grain[i]! * 0.45 + pit * 0.2,
    };
  });
}

/** Weathered timber with the grain running along v. */
export function timber(): Surface {
  const size = 256;
  const lines = clouds(size, 24, 2, 3, 31);
  const blotch = clouds(size, 4, 4, 3, 32);
  return surface(size, 5, (_, __, i) => {
    const tone = 0.42 + lines[i]! * 0.6 + (blotch[i]! - 0.5) * 0.3;
    return { colour: [tone, tone * 0.97, tone * 0.93], height: lines[i]!, roughness: 0.55 + blotch[i]! * 0.35 };
  });
}

/** Four different layers of cloud in one, for breaking up anything large. */
export function patches(): Texture {
  const size = 256;
  const layers = [41, 42, 43, 44].map((seed) => clouds(size, 5, 5, 5, seed));
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) layers.forEach((l, c) => (data[i * 4 + c] = l[i]! * 255));
  return asTexture(data, size, false);
}

/** The dark that gathers under something standing: black in the middle, gone at the rim. */
export function contact(): Texture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const away = Math.hypot((i % size) - 63.5, Math.floor(i / size) - 63.5) / 63.5;
    data[i * 4 + 3] = clamp(1 - away) ** 1.3 * (1 - 0.35 * clamp(1 - away)) * 330;
  }
  return asTexture(data, size, false);
}

/** A flat map worked out point by point, for data spread over the whole level. */
export function field(w: number, h: number, at: (u: number, v: number) => [number, number]): Texture {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g] = at((x + 0.5) / w, (y + 0.5) / h);
      const i = (y * w + x) * 4;
      data[i] = clamp(r) * 255;
      data[i + 1] = clamp(g) * 255;
      data[i + 3] = 255;
    }
  }
  const texture = new DataTexture(data, w, h);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// --- Pictures drawn with a pen, most with see-through parts ---

function drawn(size: number, draw: (pen: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A spruce branch growing up the picture: many thin, drooping sprays of needles. */
export const bough = () =>
  drawn(512, (pen) => {
    pen.lineCap = 'round';
    const line = (x: number, y: number, angle: number, long: number, width: number, colour: string) => {
      pen.strokeStyle = colour;
      pen.lineWidth = width;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.sin(angle) * long, y - Math.cos(angle) * long);
      pen.stroke();
    };
    const greens = ['#39493c', '#46594a', '#2c3a30', '#566a55', '#404f3f', '#5f6a4c'];
    const spray = (x: number, y: number, angle: number, long: number, n: number) => {
      line(x, y, angle, long, 2.2, '#2f2720');
      for (let d = 0; d < long; d += 2.2) {
        const [px, py] = [x + Math.sin(angle) * d, y - Math.cos(angle) * d];
        const short = 1 - (d / long) * 0.45;
        for (const side of [-1, 1]) {
          const k = scatter(n + d * 3.1 + side);
          line(px, py, angle + side * (0.4 + k * 0.45), (9 + k * 9) * short, 1.7, greens[Math.floor(k * 97) % greens.length]!);
        }
      }
    };
    for (let i = 0; i < 17; i++) {
      const y = 500 - i * 27;
      const long = 215 * (1 - i / 18.5) ** 0.75 * (0.72 + scatter(i + 7) * 0.4);
      for (const side of [-1, 1]) {
        const angle = side * (0.95 + scatter(i * 3 + side) * 0.35);
        const from = y - (side > 0 ? 11 : 0);
        spray(256, from, angle, long, i * 10 + side);
        // Side shoots, which leave gaps for the sky.
        for (const t of [0.35, 0.6, 0.8]) {
          if (scatter(i * 7 + t * 50 + side) < 0.25) continue;
          spray(256 + Math.sin(angle) * long * t, from - Math.cos(angle) * long * t, angle - side * 0.55, long * 0.3 * (1.2 - t), i + t * 90);
        }
      }
    }
    spray(256, 508, 0, 470, 999);
  });

export const fern = () =>
  drawn(128, (pen) => {
    pen.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const y = 124 - i * 4;
      const long = 40 * Math.sin((Math.PI * (i + 3)) / 36) ** 0.8;
      for (const side of [-1, 1]) {
        pen.strokeStyle = ['#6d8450', '#566e42', '#7f945a'][i % 3]!;
        pen.lineWidth = 2.6;
        pen.beginPath();
        pen.moveTo(64, y);
        pen.quadraticCurveTo(64 + side * long * 0.6, y - 8, 64 + side * long, y - 2);
        pen.stroke();
      }
    }
  });

export const grass = () =>
  drawn(128, (pen) => {
    pen.lineCap = 'round';
    for (let i = 0; i < 38; i++) {
      const [a, b, c] = [scatter(i), scatter(i + 60), scatter(i + 120)];
      pen.strokeStyle = ['#83975f', '#6b7f50', '#a3ac6c', '#5c6d49'][i % 4]!;
      pen.lineWidth = 3 + a * 2;
      pen.beginPath();
      pen.moveTo(20 + a * 88, 128);
      pen.quadraticCurveTo(20 + a * 88 + (b - 0.5) * 20, 80, 20 + a * 88 + (b - 0.5) * 70, 20 + c * 60);
      pen.stroke();
    }
  });

/** A bright ring with a soft glow either side, filling the picture to its edges. */
export const halo = () =>
  drawn(256, (pen) => {
    const fade = pen.createRadialGradient(128, 128, 70, 128, 128, 128);
    fade.addColorStop(0, '#ffffff00');
    fade.addColorStop(0.5, '#ffffff06');
    fade.addColorStop(0.7, '#ffffff24');
    fade.addColorStop(0.772, '#ffffffd0');
    fade.addColorStop(0.783, '#ffffff');
    fade.addColorStop(0.794, '#ffffffd0');
    fade.addColorStop(0.83, '#ffffff38');
    fade.addColorStop(1, '#ffffff00');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 256, 256);
  });

/** A magic circle: rings, a star with `points` corners, and a band of signs. */
export const runes = (points: number) =>
  drawn(512, (pen) => {
    pen.translate(256, 256);
    pen.strokeStyle = '#fff';
    pen.shadowColor = '#fff';
    pen.shadowBlur = 12;
    pen.lineCap = 'round';
    const ring = (r: number, width: number) => {
      pen.lineWidth = width;
      pen.beginPath();
      pen.arc(0, 0, r, 0, Math.PI * 2);
      pen.stroke();
    };
    ring(238, 6);
    ring(188, 3);
    ring(84, 4);
    ring(70, 2);
    pen.lineWidth = 3;
    const skip = points % 2 ? 2 : points / 2 - 1;
    for (let i = 0; i < points; i++) {
      const [a, b] = [i, i + skip].map((k) => (k * Math.PI * 2) / points);
      pen.beginPath();
      pen.moveTo(Math.sin(a!) * 188, -Math.cos(a!) * 188);
      pen.lineTo(Math.sin(b!) * 188, -Math.cos(b!) * 188);
      pen.stroke();
    }
    pen.lineWidth = 4;
    for (let i = 0; i < 24; i++) {
      pen.save();
      pen.rotate((i * Math.PI) / 12);
      pen.translate(0, -213);
      pen.beginPath();
      // A stem and two strokes at made-up angles.
      pen.moveTo(0, -12);
      pen.lineTo(0, 12);
      for (const k of [0, 1]) {
        const y = -10 + scatter(i * 3 + k) * 16;
        pen.moveTo(0, y);
        pen.lineTo((scatter(i + k * 9) > 0.5 ? 1 : -1) * 9, y + (scatter(i * 7 + k) - 0.5) * 18);
      }
      pen.stroke();
      pen.restore();
    }
  });

export const blood = () =>
  drawn(256, (pen) => {
    pen.fillStyle = '#fff';
    const drop = (x: number, y: number, rx: number, ry: number, turn: number) => {
      pen.beginPath();
      pen.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
      pen.fill();
    };
    for (let i = 0; i < 16; i++) drop(108 + scatter(i) * 40, 108 + scatter(i + 30) * 40, 8 + scatter(i + 60) * 15, 7 + scatter(i + 90) * 11, i);
    for (let i = 0; i < 34; i++) {
      const angle = scatter(i + 200) * Math.PI * 2;
      const away = 34 + scatter(i + 240) * 82;
      const r = 1.6 + scatter(i + 280) * 5;
      drop(128 + Math.cos(angle) * away, 128 + Math.sin(angle) * away, r * 2.2, r, angle);
    }
  });

/** Cracks spreading from the middle, over scorched ground. */
export const crater = () =>
  drawn(256, (pen) => {
    const fade = pen.createRadialGradient(128, 128, 0, 128, 128, 120);
    fade.addColorStop(0, '#ffffff90');
    fade.addColorStop(0.6, '#ffffff40');
    fade.addColorStop(1, '#ffffff00');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 256, 256);
    pen.strokeStyle = '#fff';
    for (let i = 0; i < 13; i++) {
      let angle = (i * Math.PI * 2) / 13 + scatter(i) * 0.3;
      let [x, y] = [128, 128];
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineWidth = 2 + scatter(i + 9) * 3;
      for (let k = 0; k < 6; k++) {
        angle += (scatter(i * 9 + k) - 0.5) * 0.9;
        const long = 8 + scatter(i * 5 + k) * 15;
        x += Math.cos(angle) * long;
        y += Math.sin(angle) * long;
        pen.lineTo(x, y);
      }
      pen.stroke();
    }
  });
