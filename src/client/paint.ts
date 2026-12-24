import { noise, scatter } from './scene/scatter';

// Paints small pictures for buttons. Shapes are given as outlines on a 48 by 48
// square. Each is raised into a relief, given a material and lit, so that steel
// shines and wood has a grain, then laid over a smoky ground lit from behind.

type Shade = readonly [number, number, number];

interface Material {
  colour: Shade;
  /** The colour of what it reflects, for metals; how strongly it shines, for the rest. */
  metal?: Shade;
  shine: number;
  /** Dents and grain: how deep, how large, and how much longer one way than the other. */
  rough: number;
  size: number;
  long?: number;
  /** Shines by itself. */
  glow?: Shade;
  /** Darker blotches. */
  foul?: number;
  clear?: number;
}

const hex = (code: string): Shade => [1, 3, 5].map((i) => (parseInt(code.slice(i, i + 2), 16) / 255) ** 2.2) as unknown as Shade;

const MATERIALS = {
  steel: { colour: hex('#30353b'), metal: hex('#dfe7ee'), shine: 1, rough: 0.35, size: 5, foul: 0.35 },
  iron: { colour: hex('#1d2024'), metal: hex('#8b929a'), shine: 0.7, rough: 0.8, size: 3.4, foul: 0.6 },
  gold: { colour: hex('#4a2f0c'), metal: hex('#f3c566'), shine: 1, rough: 0.3, size: 4, foul: 0.4 },
  bloodsteel: { colour: hex('#47100d'), metal: hex('#ff8f78'), shine: 0.9, rough: 0.4, size: 4, foul: 0.3 },
  hexsteel: { colour: hex('#2c1546'), metal: hex('#c79cff'), shine: 0.9, rough: 0.4, size: 4, foul: 0.3 },
  ice: { colour: hex('#2f6f93'), metal: hex('#c6f0ff'), shine: 1.3, rough: 0.7, size: 5, glow: hex('#123448') },
  wood: { colour: hex('#6d4a2d'), shine: 0.12, rough: 1.3, size: 2.2, long: 5, foul: 0.4 },
  root: { colour: hex('#6a5238'), shine: 0.15, rough: 1.8, size: 2.6, long: 3, foul: 0.5 },
  leather: { colour: hex('#74492b'), shine: 0.35, rough: 0.8, size: 2.2, foul: 0.4 },
  darkleather: { colour: hex('#3a271a'), shine: 0.35, rough: 0.8, size: 2.2, foul: 0.4 },
  hide: { colour: hex('#8a6239'), shine: 0.12, rough: 2.2, size: 2, long: 3, foul: 0.5 },
  bone: { colour: hex('#c9b991'), shine: 0.3, rough: 0.5, size: 3, foul: 0.4 },
  stone: { colour: hex('#6c6f70'), shine: 0.12, rough: 2, size: 4.5, foul: 0.5 },
  shard: { colour: hex('#3a322b'), shine: 0.15, rough: 1.6, size: 4, foul: 0.4 },
  moss: { colour: hex('#5d7a2c'), shine: 0.1, rough: 3, size: 2, foul: 0.6 },
  leaf: { colour: hex('#4f8a30'), shine: 0.5, rough: 0.7, size: 3, foul: 0.35, glow: hex('#0f2406') },
  greencloth: { colour: hex('#27503c'), shine: 0.1, rough: 1.4, size: 7, long: 3, foul: 0.3 },
  bluecloth: { colour: hex('#3d3787'), shine: 0.12, rough: 1.4, size: 7, long: 3, foul: 0.3 },
  dusk: { colour: hex('#30264a'), shine: 0.1, rough: 1.4, size: 7, long: 3, foul: 0.4 },
  teal: { colour: hex('#2f7f78'), shine: 0.35, rough: 0.8, size: 2.4, foul: 0.4 },
  blood: { colour: hex('#8e0f0c'), shine: 1.5, rough: 0.35, size: 6, glow: hex('#3a0503') },
  mana: { colour: hex('#1746a8'), shine: 1.3, rough: 0.3, size: 5, glow: hex('#06205c') },
  glass: { colour: hex('#7d929c'), shine: 1.7, rough: 0.1, size: 6, clear: 0.1 },
  sapphire: { colour: hex('#1f66c0'), shine: 1.8, rough: 0.5, size: 5, glow: hex('#0a2c66') },
  emerald: { colour: hex('#1c8a4a'), shine: 1.7, rough: 0.4, size: 4, glow: hex('#07331a') },
  ruby: { colour: hex('#a01a1a'), shine: 1.7, rough: 0.4, size: 4, glow: hex('#3d0606') },
  cloud: { colour: hex('#4b5564'), shine: 0.05, rough: 4, size: 6, foul: 0.4 },
  basalt: { colour: hex('#211f1d'), shine: 0.12, rough: 0.9, size: 9, foul: 0.45 },
  oldiron: { colour: hex('#2c2925'), metal: hex('#a39a88'), shine: 0.8, rough: 0.6, size: 4, foul: 0.5 },
  void: { colour: hex('#0b0a10'), shine: 0.05, rough: 0.6, size: 4 },
} satisfies Record<string, Material>;

export type MaterialId = keyof typeof MATERIALS;

/** A raised shape: its outline, and how far in from its edge it goes on rising. `line` draws the outline itself, this wide. */
export interface Shape {
  of: MaterialId;
  path: string;
  deep?: number;
  line?: number;
}

export type Stroke =
  | Shape
  /** Light: a shape or line of it, spreading `soft` beyond its edge. */
  | { light: string; path: string; soft: number; line?: number; power?: number };

export interface Picture {
  /** The light behind everything, and where it comes from. */
  behind: string;
  from?: [x: number, y: number];
  rays?: boolean;
  /** Sparks of the same colour. */
  sparks?: number;
  strokes: Stroke[];
  /** A metal edge, for finer things. */
  rim?: keyof typeof RIMS;
  /** How many small gems are set in the top right corner. */
  gems?: number;
}

/** A sheet to paint on: its size in dots, and dots to one unit of the outlines. */
interface Sheet {
  w: number;
  h: number;
  k: number;
}
/** The colours along the edge, from corner to corner. */
const RIMS = {
  gold: ['#f6d68c', '#8a5f22', '#d9a94e', '#5f3f14', '#c99a44'],
  silver: ['#f4f8fb', '#66747f', '#c3d0d8', '#46525b', '#aebcc6'],
};
const N = 128;
const K = N / 48;
const BUTTON: Sheet = { w: N, h: N, k: K };

function maskOf(path: string, line: number | undefined, { w, h, k }: Sheet): Float32Array {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.scale(k, k);
  pen.lineCap = pen.lineJoin = 'round';
  const shape = new Path2D(path);
  if (line) {
    pen.lineWidth = line;
    pen.stroke(shape);
  } else pen.fill(shape);
  const { data } = pen.getImageData(0, 0, w, h);
  return Float32Array.from({ length: w * h }, (_, i) => data[i * 4 + 3]! / 255);
}

function blur(from: Float32Array, radius: number, { w, h }: Sheet): Float32Array {
  let a = from;
  const r = Math.max(1, Math.round(radius * 0.6));
  for (let pass = 0; pass < 6; pass++) {
    const [step, next, long, lines] = pass % 2 ? [w, 1, h, w] : [1, w, w, h];
    const b = new Float32Array(w * h);
    for (let line = 0; line < lines; line++) {
      const start = line * next;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += a[start + Math.min(long - 1, Math.max(0, i)) * step]!;
      for (let i = 0; i < long; i++) {
        b[start + i * step] = sum / (2 * r + 1);
        sum += a[start + Math.min(long - 1, i + r + 1) * step]! - a[start + Math.max(0, i - r) * step]!;
      }
    }
    a = b;
  }
  return a;
}

/** How far each point inside a mask is from its edge. */
function depthOf(mask: Float32Array, { w, h }: Sheet): Float32Array {
  const d = mask.map((m) => (m > 0.5 ? 1e4 : 0));
  const relax = (i: number, x: number, y: number, dx: number, dy: number, cost: number) => {
    const [px, py] = [x + dx, y + dy];
    const other = px < 0 || py < 0 || px >= w || py >= h ? 1e4 : d[py * w + px]!;
    if (other + cost < d[i]!) d[i] = other + cost;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (d[i]) for (const [dx, dy, c] of [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414]] as const) relax(i, x, y, dx, dy, c);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (d[i]) for (const [dx, dy, c] of [[1, 0, 1], [0, 1, 1], [1, 1, 1.414], [-1, 1, 1.414]] as const) relax(i, x, y, dx, dy, c);
  }
  return d;
}

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rough = (x: number, y: number, n: number) => noise(x, y, n) * 0.6 + noise(x * 2.1, y * 2.1, n + 5) * 0.27 + noise(x * 4.3, y * 4.3, n + 9) * 0.13;

/** What polished metal shows at each slope: bright sky above, a dark horizon, and warm ground. */
const shown = (up: number) => 0.1 + 1.25 * smooth(0.12, 0.62, up) + 0.5 * smooth(-0.15, -0.6, up) - 0.12 * smooth(0.7, 1, up);

interface Setting {
  order: number;
  seed: number;
  /** The light behind it, and where that is, in dots. */
  back: Shade;
  fx: number;
  fy: number;
  /** For something that stands free: how solid each dot is. */
  alpha?: Float32Array;
}

/** Raises one shape out of the picture and lights it. */
function raise(out: Float32Array, stroke: Shape, mask: Float32Array, sheet: Sheet, { order, seed, back, fx, fy, alpha }: Setting): void {
  const { w, h, k } = sheet;
  const m: Material = MATERIALS[stroke.of];
  const { colour, metal, shine, size, long = 1, glow, foul = 0, clear } = m;
  const deep = (stroke.deep ?? (stroke.line ? stroke.line / 2 : 5)) * k;
  const depth = depthOf(mask, sheet);
  let height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const t = Math.min(1, depth[i]! / deep);
    height[i] = Math.sqrt(1 - (1 - t) ** 2) * deep * 0.62;
  }
  height = blur(height, 1.2, sheet) as Float32Array<ArrayBuffer>;
  // Its shadow on what lies below.
  const under = blur(mask, 1.7 * k, sheet);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const shade = under[Math.max(0, y - 4) * w + Math.max(0, x - 2)]!;
    for (let c = 0; c < 3; c++) out[(y * w + x) * 3 + c]! *= 1 - shade * (clear ? 0.4 : 0.8);
    if (alpha) alpha[y * w + x] = Math.max(alpha[y * w + x]!, shade * 0.5);
  }
  const bump = (x: number, y: number) => height[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]! + rough(x / (size * k), y / (size * k * long), order * 3 + seed) * m.rough * k;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const cover = mask[i]!;
    if (cover < 0.01) continue;
    const nx = (bump(x - 1, y) - bump(x + 1, y)) / 2;
    const ny = (bump(x, y - 1) - bump(x, y + 1)) / 2;
    const l = Math.hypot(nx, ny, 1);
    const [ux, uy, uz] = [nx / l, ny / l, 1 / l];
    // One lamp above and to the left, and the light behind catching the edges.
    const lit = Math.max(0, ux * -0.48 + uy * -0.62 + uz * 0.62);
    const half = Math.max(0, ux * -0.27 + uy * -0.35 + uz * 0.9);
    const toLight = Math.hypot(fx - x, fy - y) || 1;
    const rim = Math.max(0, (ux * (fx - x) + uy * (fy - y)) / toLight) * (1 - uz) * 2.4 * Math.exp(-toLight / h * 1.4);
    const mark = rough(x / 13 + 40, y / 13 + seed, order);
    const dull = 1 - foul * smooth(0.45, 0.66, mark);
    const edge = 0.35 + 0.65 * smooth(0, 3.5, depth[i]!);
    for (let c = 0; c < 3; c++) {
      let v = colour[c]! * (0.22 + lit * 1.15) * dull * edge;
      if (metal) v += metal[c]! * shown(-uy * 0.75 - ux * 0.45 + (mark - 0.5) * 0.35) * 0.62 * shine * dull * edge + metal[c]! * half ** 26 * 0.9 * shine;
      else v += (0.75 + colour[c]! * 0.25) * half ** (12 + shine * 26) * shine * 0.62;
      v += back[c]! * rim * 1.5 + (glow ? glow[c]! * (1.2 + uz) : 0);
      const hides = clear ? cover * (clear + (1 - uz) * 0.55 + half ** 40 * 0.8) : cover;
      const at = i * 3 + c;
      out[at] = out[at]! * (1 - Math.min(1, hides)) + v * Math.min(1, hides);
    }
  }
}

/** The film curve the world has, near enough, with the colours drawn a little together. */
function develop(out: Float32Array, { w, h }: Sheet, alpha?: Float32Array): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d')!;
  const image = pen.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const grain = 1 + (scatter(i * 0.77) - 0.5) * 0.07;
    const grey = out[i * 3]! * 0.3 + out[i * 3 + 1]! * 0.59 + out[i * 3 + 2]! * 0.11;
    for (let c = 0; c < 3; c++) {
      const v = Math.max(0, grey + (out[i * 3 + c]! - grey) * 0.74) * [1.13, 1.08, 0.98][c]! * grain;
      image.data[i * 4 + c] = clamp((v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)) ** (1 / 2.2) * 255;
    }
    image.data[i * 4 + 3] = alpha ? alpha[i]! * 255 : 255;
  }
  pen.putImageData(image, 0, 0);
  return canvas;
}

/** Shapes standing free, with nothing behind them. */
export function carve(width: number, height: number, k: number, strokes: Shape[]): HTMLCanvasElement {
  const sheet: Sheet = { w: Math.round(width * k), h: Math.round(height * k), k };
  const out = new Float32Array(sheet.w * sheet.h * 3);
  const alpha = new Float32Array(sheet.w * sheet.h);
  const setting = { seed: 3, back: [0, 0, 0] as const, fx: sheet.w / 2, fy: 0, alpha };
  strokes.forEach((stroke, order) => raise(out, stroke, maskOf(stroke.path, stroke.line, sheet), sheet, { ...setting, order }));
  return develop(out, sheet, alpha);
}

export function paint({ behind, from = [24, 24], rays = false, sparks = 0, strokes, rim: metal, gems = 0 }: Picture): HTMLCanvasElement {
  const out = new Float32Array(N * N * 3);
  const back = hex(behind);
  const [fx, fy] = [from[0] * K, from[1] * K];
  const seed = from[0] * 3 + from[1] + strokes.length * 7 + behind.charCodeAt(1);

  // --- The ground: smoke with a light in it ---
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const away = Math.hypot(x - fx, y - fy) / N;
    const angle = Math.atan2(y - fy, x - fx);
    const smoke = rough(x / 26 + seed, y / 26, 1);
    const ray = rays ? 0.65 + 0.9 * smooth(0.45, 0.75, noise(Math.cos(angle) * 5 + seed, Math.sin(angle) * 5, 2)) : 1;
    const light = (0.62 * Math.exp(-away * away * 13) * ray + 0.16) * (0.35 + smoke * 1.25) * (1 - 0.75 * smooth(0.36, 0.72, Math.hypot(x / N - 0.5, y / N - 0.5)));
    for (let c = 0; c < 3; c++) out[(y * N + x) * 3 + c] = back[c]! * light + 0.004;
  }

  const addLight = (mask: Float32Array, soft: number, colour: Shade, power: number) => {
    const wide = blur(mask, soft * K, BUTTON);
    const near = blur(mask, soft * K * 0.35, BUTTON);
    for (let i = 0; i < N * N; i++) {
      const [a, b, core] = [wide[i]!, near[i]!, mask[i]!];
      for (let c = 0; c < 3; c++) out[i * 3 + c]! += power * (colour[c]! * (a * 0.8 + b * 1.1) + (0.35 + colour[c]! * 0.65) * core * core * 1.5);
    }
  };

  strokes.forEach((stroke, order) => {
    const mask = maskOf(stroke.path, stroke.line, BUTTON);
    if ('light' in stroke) return addLight(mask, stroke.soft, hex(stroke.light), stroke.power ?? 1);
    raise(out, stroke, mask, BUTTON, { order, seed, back, fx, fy });
  });

  for (let n = 0; n < sparks; n++) {
    const angle = scatter(n + seed) * Math.PI * 2;
    const away = (0.1 + scatter(n + seed + 0.4) * 0.5) * N;
    const [x, y, r] = [fx + Math.cos(angle) * away, fy + Math.sin(angle) * away, 0.7 + scatter(n + 0.8) ** 3 * 2];
    for (let py = Math.floor(y - r * 3); py <= y + r * 3; py++) for (let px = Math.floor(x - r * 3); px <= x + r * 3; px++) {
      if (px < 0 || py < 0 || px >= N || py >= N) continue;
      // Drawn out along the way they fly.
      const [dx, dy] = [px - x, py - y];
      const [a, b] = [(dx * Math.cos(angle) + dy * Math.sin(angle)) / 2.2, dy * Math.cos(angle) - dx * Math.sin(angle)];
      const d = Math.exp(-(a * a + b * b) / (r * r));
      for (let c = 0; c < 3; c++) out[(py * N + px) * 3 + c]! += (back[c]! * 1.3 + 0.1) * d * 1.1;
    }
  }

  const canvas = develop(out, BUTTON);
  const pen = canvas.getContext('2d')!;
  if (metal) {
    const rim = pen.createLinearGradient(0, 0, N, N);
    RIMS[metal].forEach((colour, i) => rim.addColorStop(i / 4, colour));
    pen.strokeStyle = '#120b04';
    pen.lineWidth = 13;
    pen.strokeRect(0, 0, N, N);
    pen.strokeStyle = rim;
    pen.lineWidth = 9;
    pen.strokeRect(1, 1, N - 2, N - 2);
  } else {
    pen.strokeStyle = '#000000b0';
    pen.lineWidth = 5;
    pen.strokeRect(0, 0, N, N);
  }
  for (let i = 0; i < gems; i++) {
    const [x, y, r] = [N - 21 - i * 25, 21, 13];
    pen.beginPath();
    for (const [dx, dy] of [[0, -r], [r, 0], [0, r], [-r, 0]] as const) pen.lineTo(x + dx, y + dy);
    pen.closePath();
    pen.fillStyle = metal === 'gold' ? '#ffd55e' : '#e6f3fb';
    pen.strokeStyle = '#0b0906';
    pen.lineWidth = 6;
    pen.stroke();
    pen.fill();
  }
  return canvas;
}

// --- Handing pictures out ---

const done = new Map<string, HTMLCanvasElement>();
let waiting: { id: string; picture: Picture; into: HTMLCanvasElement }[] = [];

function fill(into: HTMLCanvasElement, from: HTMLCanvasElement): void {
  into.getContext('2d')!.drawImage(from, 0, 0);
}

function next(): void {
  const job = waiting.shift();
  if (!job) return;
  const made = done.get(job.id) ?? paint(job.picture);
  done.set(job.id, made);
  // Everyone waiting for the same picture gets it at once.
  for (const { into } of [job, ...waiting.filter((w) => w.id === job.id)]) fill(into, made);
  waiting = waiting.filter((w) => w.id !== job.id);
  if (waiting.length > 0) setTimeout(next, 4);
}

/** A picture for the page. It may appear a moment later, as each takes a while to paint. */
export function painted(id: string, picture: Picture): HTMLCanvasElement {
  const into = document.createElement('canvas');
  into.width = into.height = N;
  into.setAttribute('aria-hidden', 'true');
  const made = done.get(id);
  if (made) fill(into, made);
  else {
    if (waiting.length === 0) setTimeout(next, 0);
    // The latest asked for is the one being looked at.
    waiting.unshift({ id, picture, into });
  }
  return into;
}
