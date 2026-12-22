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
  texture.anisotropy = 8;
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

/** Old paving: uneven courses of worn stones, some of them sunk or cracked. */
export function paving(): Surface {
  const size = 1024;
  const warpX = clouds(size, 8, 8, 3, 1);
  const warpY = clouds(size, 8, 8, 3, 2);
  const grain = clouds(size, 32, 32, 4, 3);
  const stain = clouds(size, 4, 4, 4, 4);
  const crack = clouds(size, 7, 7, 4, 5);
  const courses = 12;
  const deep = size / courses;
  // Where the joints fall in each course.
  const joints = Array.from({ length: courses }, (_, row) => {
    const widths = Array.from({ length: 9 + (row % 2) }, (_, i) => 0.6 + scatter(row * 31 + i) * 0.9);
    const total = widths.reduce((a, b) => a + b, 0);
    let x = scatter(row + 0.5) * size * 0.2;
    return widths.map((w) => {
      const from = x;
      x += (w / total) * size;
      return from;
    });
  });
  return surface(size, 5, (x, y, i) => {
    const v = (y + (warpY[i]! - 0.5) * 17 + size) % size;
    const row = Math.floor(v / deep) % courses;
    const starts = joints[row]!;
    const u = (x + (warpX[i]! - 0.5) * 17 - starts[0]! + size * 2) % size;
    let stone = starts.length - 1;
    while (stone > 0 && starts[stone]! - starts[0]! > u) stone--;
    const from = starts[stone]! - starts[0]!;
    const to = stone + 1 < starts.length ? starts[stone + 1]! - starts[0]! : size;
    const dx = Math.min(u - from, to - u);
    const dy = Math.min(v % deep, deep - (v % deep));
    // Rounded corners: two near edges together count as nearer.
    const edge = Math.min(dx, dy, Math.hypot(Math.min(dx, 18), Math.min(dy, 18)) - 6);
    const own = scatter(row * 17.3 + stone * 5.1);
    const sunk = own < 0.06 ? 0.72 : 1;
    const split = own > 0.6 ? step(0.018, 0, Math.abs(crack[i]! - 0.5)) : 0;
    const top = step(0, 9, edge) * sunk * (1 - split * 0.6);
    const height = top * (0.62 + own * 0.2) + grain[i]! * 0.2;
    const tone = mix(0.1, 0.21 + own * 0.13, top) + (grain[i]! - 0.5) * 0.2 + (stain[i]! - 0.5) * 0.12;
    const warm = 0.008 + (scatter(own * 77) - 0.5) * 0.035;
    const mossy = step(0.55, 0.75, stain[i]! + (1 - top) * 0.16) * 0.5;
    return {
      colour: [tone + warm - mossy * 0.07, tone + 0.008 + mossy * 0.01, tone - 0.004 - warm - mossy * 0.09],
      height,
      roughness: mix(0.85, 0.34, top) + (grain[i]! - 0.5) * 0.3,
    };
  });
}

/** Forest floor: dark earth, moss and fallen needles. */
export function soil(): Surface {
  const size = 512;
  const lumps = clouds(size, 6, 6, 5, 11);
  const moss = clouds(size, 4, 4, 5, 12);
  const grain = clouds(size, 64, 64, 3, 13);
  const needles = clouds(size, 90, 14, 2, 14);
  return surface(size, 4, (_, __, i) => {
    const green = step(0.44, 0.62, moss[i]!);
    const litter = step(0.62, 0.8, needles[i]!) * (1 - green);
    const tone = 0.62 + lumps[i]! * 0.5 + (grain[i]! - 0.5) * 0.7;
    return {
      colour: [
        (mix(0.2, 0.17, green) + litter * 0.09) * tone,
        (mix(0.165, 0.215, green) + litter * 0.05) * tone,
        (mix(0.135, 0.12, green) + litter * 0.02) * tone,
      ],
      height: lumps[i]! * 0.6 + grain[i]! * 0.3 + green * 0.15,
      roughness: mix(0.72, 0.95, green),
    };
  });
}

/** Rough stone in pale grey, to be tinted by whatever it covers. */
export function rock(): Surface {
  const size = 512;
  const lumps = clouds(size, 5, 5, 5, 21);
  const grain = clouds(size, 40, 40, 3, 22);
  const crack = clouds(size, 5, 5, 4, 23);
  return surface(size, 6, (_, __, i) => {
    const split = step(0.02, 0, Math.abs(crack[i]! - 0.5)) * 0.5;
    const tone = 0.5 + lumps[i]! * 0.45 + (grain[i]! - 0.5) * 0.4 - split * 0.4;
    return { colour: [tone, tone, tone], height: lumps[i]! * 0.7 + grain[i]! * 0.25 - split * 0.4, roughness: 0.5 + grain[i]! * 0.4 };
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

/** A pine branch growing up the picture, hung with needles. */
export const bough = () =>
  drawn(256, (pen) => {
    pen.lineCap = 'round';
    const line = (x: number, y: number, angle: number, long: number, width: number, colour: string) => {
      pen.strokeStyle = colour;
      pen.lineWidth = width;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.sin(angle) * long, y - Math.cos(angle) * long);
      pen.stroke();
    };
    const greens = ['#4d6b54', '#5f8063', '#3f5747', '#74946c', '#587860'];
    const twig = (x: number, y: number, angle: number, long: number, n: number) => {
      line(x, y, angle, long, 2.4, '#3b3128');
      for (let d = 0; d < long; d += 3.4) {
        const [px, py] = [x + Math.sin(angle) * d, y - Math.cos(angle) * d];
        for (const side of [-1, 1]) {
          const k = scatter(n + d * 3.1 + side);
          line(px, py, angle + side * (0.55 + k * 0.5), 5 + k * 8, 1.7, greens[Math.floor(k * 97) % greens.length]!);
        }
      }
    };
    for (let i = 0; i < 9; i++) {
      const y = 246 - i * 25;
      const long = 104 * (1 - i / 10.2) ** 0.7;
      twig(128, y, -0.95 - scatter(i) * 0.2, long, i * 10);
      twig(128, y - 8, 0.95 + scatter(i + 40) * 0.2, long, i * 10 + 5);
    }
    twig(128, 254, 0, 236, 999);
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

/** A soft round spot, white in the middle. */
export const spot = () =>
  drawn(128, (pen) => {
    const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(0.35, '#ffffffa8');
    fade.addColorStop(0.7, '#ffffff30');
    fade.addColorStop(1, '#ffffff00');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 128, 128);
  });

/** A bright ring with a soft glow either side, filling the picture to its edges. */
export const halo = () =>
  drawn(256, (pen) => {
    const fade = pen.createRadialGradient(128, 128, 70, 128, 128, 128);
    fade.addColorStop(0, '#ffffff00');
    fade.addColorStop(0.5, '#ffffff2a');
    fade.addColorStop(0.7, '#ffffff40');
    fade.addColorStop(0.765, '#ffffff');
    fade.addColorStop(0.8, '#ffffff');
    fade.addColorStop(0.83, '#ffffff40');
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
