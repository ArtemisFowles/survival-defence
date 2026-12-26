import type { AbilityId } from '../data/abilities';
import { ITEMS } from '../data/items';
import type { HeroTypeId } from '../data/units';
import type { Point } from '../data/level';
import type { GameEvent, World } from '../rules/world';
import { formOf } from '../rules/stats';

// Every sound is made here from tones and filtered noise. There are no sound files.
// A sound is a few layers played together, so new ones need only data.

export interface Layer {
  /** Noise passes through a filter that moves from one pitch to the other. A tone slides between them. */
  wave: 'sine' | 'triangle' | 'sawtooth' | 'square' | 'noise';
  from: number;
  to?: number;
  /** Seconds it takes to die away. */
  lasts: number;
  loud: number;
  /** Seconds before it starts, and seconds it takes to reach full loudness. */
  after?: number;
  rise?: number;
  /** For noise: how narrow a band is let through. Without it, everything below the pitch is. */
  narrow?: number;
  /** For tones: softens everything above this pitch. */
  soft?: number;
}
type Sound = Layer[];

const hiss = (from: number, to: number, lasts: number, loud: number, more: Partial<Layer> = {}): Layer => ({ wave: 'noise', from, to, lasts, loud, narrow: 1.2, ...more });
const rumble = (from: number, to: number, lasts: number, loud: number, more: Partial<Layer> = {}): Layer => ({ wave: 'noise', from, to, lasts, loud, ...more });
const thud = (from: number, lasts: number, loud: number, after = 0): Layer => ({ wave: 'sine', from, to: from * 0.35, lasts, loud, after });
const ring = (pitch: number, lasts: number, loud: number, after = 0): Layer => ({ wave: 'sine', from: pitch, lasts, loud, after });
const clang = (pitch: number, lasts: number, loud: number, after = 0): Layer[] =>
  // Struck metal rings at pitches that do not agree.
  [1, 1.51, 2.27, 3.13].map((times, i) => ({ wave: 'triangle' as const, from: pitch * times, lasts: lasts / (1 + i * 0.5), loud: loud / (1 + i), after }));
const horn = (pitch: number, lasts: number, loud: number, after = 0): Layer[] =>
  [1, 1.006, 1.5].map((times, i) => ({ wave: 'sawtooth' as const, from: pitch * times * 0.97, to: pitch * times, lasts, loud: loud / (1 + i * 0.6), after, rise: 0.12, soft: 700 }));
/** A crackle: short bursts close together. */
const crackle = (pitch: number, bursts: number, loud: number, after = 0): Layer[] =>
  Array.from({ length: bursts }, (_, i) => hiss(pitch * (1 + ((i * 7) % 5) * 0.22), pitch * 0.5, 0.05, loud * (1 - (i / bursts) * 0.6), { after: after + i * 0.034, narrow: 2.5 }));

/** Something heavy or sharp through the air. Low and narrow, or it is only a hiss. */
const whoosh = (loud: number, lasts = 0.24): Layer => hiss(260, 1050, lasts, loud, { rise: lasts * 0.4, narrow: 2 });
/** A string let go, or wood that is struck: a tone that drops at once and dies away. */
const twang = (pitch: number, lasts: number, loud: number, after = 0): Layer[] => [
  { wave: 'triangle', from: pitch * 1.25, to: pitch, lasts, loud, after },
  { wave: 'sine', from: pitch * 2.02, to: pitch * 1.96, lasts: lasts * 0.6, loud: loud * 0.4, after },
];
const SLAM: Sound = [thud(120, 0.5, 0.9), rumble(700, 90, 0.55, 0.6), hiss(2400, 500, 0.12, 0.2)];
const FREEZE: Sound = [ring(2100, 0.5, 0.12), ring(3170, 0.4, 0.09, 0.04), ring(2660, 0.6, 0.08, 0.09), hiss(5200, 2400, 0.35, 0.22)];
const FIRE: Sound = [rumble(300, 1500, 0.6, 0.6, { rise: 0.12 }), hiss(900, 350, 0.7, 0.3, { rise: 0.1 }), thud(90, 0.4, 0.5)];
const ROOTS: Sound = [rumble(260, 120, 0.7, 0.6, { rise: 0.08 }), ...crackle(620, 7, 0.26)];
const BOWS = [0, 0.05, 0.1, 0.15].map((after) => hiss(2600, 900, 0.1, 0.3, { after }));
const POWER: Sound = [{ wave: 'sawtooth', from: 70, to: 160, lasts: 0.8, loud: 0.35, rise: 0.25, soft: 600 }, rumble(200, 900, 0.7, 0.3, { rise: 0.2 })];

/** One for every ability that is cast. Passives make none. */
const ABILITY_SOUNDS: Record<AbilityId, Sound> = {
  sweep: [whoosh(0.6, 0.3), ...clang(420, 0.2, 0.1, 0.06)],
  stomp: SLAM,
  guard: [...clang(330, 0.7, 0.22), { wave: 'sine', from: 180, to: 360, lasts: 0.5, loud: 0.25, rise: 0.08 }],
  quake: [thud(90, 0.9, 1), thud(75, 0.7, 0.7, 0.16), rumble(500, 60, 1.2, 0.8)],
  volley: BOWS,
  frost: FREEZE,
  farshot: [],
  storm: [...BOWS, hiss(3200, 1200, 0.8, 0.3, { after: 0.2, rise: 0.3 })],
  chains: [...clang(760, 0.16, 0.14), ...clang(640, 0.16, 0.14, 0.07), ...clang(840, 0.2, 0.14, 0.14), whoosh(0.3, 0.3)],
  whirlwind: [whoosh(0.4, 0.3)],
  bloodrage: [{ wave: 'sawtooth', from: 130, to: 75, lasts: 0.8, loud: 0.5, rise: 0.08, soft: 800 }, rumble(900, 250, 0.7, 0.35, { rise: 0.06 }), thud(70, 0.3, 0.7), thud(70, 0.3, 0.6, 0.24)],
  leap: [whoosh(0.5, 0.35)],
  flicker: [hiss(1200, 5200, 0.16, 0.5, { rise: 0.04 }), ...clang(1150, 0.16, 0.07, 0.08)],
  knives: [0, 0.03, 0.06, 0.09].map((after) => hiss(4200, 1800, 0.09, 0.3, { after })),
  evasion: [],
  cuts: [whoosh(0.4, 0.3), ...clang(1300, 0.18, 0.08, 0.1), ...clang(1500, 0.18, 0.08, 0.2)],
  fork: [...crackle(2600, 6, 0.4), thud(140, 0.2, 0.4)],
  field: [...crackle(1900, 9, 0.24), { wave: 'sawtooth', from: 100, to: 90, lasts: 0.6, loud: 0.16, soft: 900 }],
  blink: [{ wave: 'sine', from: 300, to: 1500, lasts: 0.2, loud: 0.3, rise: 0.05 }, hiss(900, 4000, 0.22, 0.3, { rise: 0.08 })],
  ball: [...POWER, ...crackle(2200, 10, 0.3, 0.2)],
  tangle: ROOTS,
  regrowth: [ring(523, 0.8, 0.16), ring(659, 0.8, 0.14, 0.09), ring(784, 1, 0.14, 0.18), hiss(1800, 3200, 0.6, 0.06, { rise: 0.2 })],
  treants: [...ROOTS, thud(100, 0.4, 0.6, 0.25)],
  roots: [...ROOTS, thud(80, 0.8, 0.9), rumble(400, 70, 1, 0.5)],
  cinder: [whoosh(0.4, 0.3), ...FIRE],
  challenge: [...horn(147, 0.7, 0.3), thud(110, 0.3, 0.5)],
  scales: [],
  dragon: [{ wave: 'sawtooth', from: 95, to: 48, lasts: 1.4, loud: 0.6, rise: 0.15, soft: 650 }, rumble(1000, 160, 1.4, 0.6, { rise: 0.12 })],
  breath: [rumble(500, 1700, 0.9, 0.7, { rise: 0.15 }), hiss(1100, 400, 0.9, 0.3, { rise: 0.12 })],
  wings: [rumble(500, 160, 0.3, 0.7, { rise: 0.08 }), rumble(500, 160, 0.3, 0.5, { after: 0.2, rise: 0.08 })],
  anchor: [...SLAM, ...clang(210, 0.8, 0.22)],
  undertow: [hiss(350, 1100, 0.6, 0.5, { rise: 0.2 }), hiss(1500, 300, 0.7, 0.3, { after: 0.2 })],
  swing: [],
  maelstrom: [hiss(300, 1300, 1.3, 0.6, { rise: 0.4 }), rumble(300, 90, 1.4, 0.5, { rise: 0.3 })],
  heartseeker: [hiss(3400, 700, 0.24, 0.5), { wave: 'triangle', from: 260, to: 90, lasts: 0.2, loud: 0.5 }, thud(130, 0.25, 0.4, 0.05)],
  mark: [{ wave: 'sine', from: 880, to: 440, lasts: 0.5, loud: 0.2 }, { wave: 'sine', from: 932, to: 466, lasts: 0.5, loud: 0.14 }],
  split: [],
  bloodmoon: [...POWER, ring(220, 1, 0.2), ring(233, 1, 0.16)],
  skewer: [hiss(700, 3600, 0.2, 0.55, { rise: 0.05 }), ...clang(880, 0.2, 0.07, 0.08)],
  tailwind: [hiss(500, 1700, 0.7, 0.45, { rise: 0.25 })],
  frenzy: [],
  stormride: [hiss(500, 3000, 0.6, 0.5, { rise: 0.15 }), ...crackle(2100, 8, 0.26, 0.05)],
  icelance: [hiss(4200, 1300, 0.26, 0.42), ring(1860, 0.3, 0.12)],
  deepfreeze: [...FREEZE, thud(150, 0.35, 0.5)],
  gathering: [],
  winterbreath: [...FREEZE, hiss(600, 2600, 0.7, 0.5, { rise: 0.2 })],
  soulburst: [{ wave: 'sine', from: 520, to: 110, lasts: 0.4, loud: 0.45 }, hiss(1500, 300, 0.35, 0.35)],
  gravity: [{ wave: 'sine', from: 90, to: 260, lasts: 0.55, loud: 0.5, rise: 0.3 }, hiss(300, 1400, 0.5, 0.3, { rise: 0.35 })],
  feast: [],
  unbound: [...POWER, ring(392, 1.2, 0.14, 0.1), ring(466, 1.2, 0.12, 0.2), ring(587, 1.3, 0.12, 0.3)],
};

/** Ticks between two breaths of a jet. */
const JET_EVERY = 10;

const SOUNDS = {
  // Fighting.
  // Each weapon through the air, or a shot let go.
  sword: [whoosh(0.34, 0.15), ring(2350, 0.12, 0.025, 0.05)],
  axe: [hiss(150, 560, 0.24, 0.42, { rise: 0.1, narrow: 1.8 }), thud(95, 0.14, 0.2, 0.06)],
  haul: [hiss(110, 420, 0.28, 0.45, { rise: 0.12, narrow: 1.8 }), ...clang(240, 0.14, 0.05, 0.05)],
  dagger: [hiss(700, 2100, 0.07, 0.26, { rise: 0.025, narrow: 2.2 }), ring(3100, 0.07, 0.02, 0.02)],
  spear: [hiss(380, 1500, 0.11, 0.32, { rise: 0.05, narrow: 2.2 }), ...twang(185, 0.07, 0.08)],
  bow: [...twang(196, 0.13, 0.3), hiss(1100, 480, 0.09, 0.14, { after: 0.015, narrow: 2 })],
  greatbow: [...twang(131, 0.17, 0.34), thud(100, 0.1, 0.22), hiss(900, 380, 0.11, 0.14, { after: 0.015, narrow: 2 })],
  spark: [...crackle(1500, 3, 0.15), { wave: 'square', from: 520, to: 170, lasts: 0.09, loud: 0.07, soft: 1500 }],
  thorn: [...twang(247, 0.09, 0.2), hiss(650, 320, 0.08, 0.16, { narrow: 2 })],
  shard: [ring(1568, 0.16, 0.1), ring(2349, 0.12, 0.06, 0.02), { wave: 'sine', from: 880, to: 520, lasts: 0.1, loud: 0.15 }],
  wisp: [{ wave: 'sine', from: 420, to: 210, lasts: 0.2, loud: 0.2, rise: 0.03 }, { wave: 'sine', from: 446, to: 220, lasts: 0.2, loud: 0.12, rise: 0.03 }],
  ember: [rumble(420, 1100, 0.2, 0.34, { rise: 0.05 }), thud(120, 0.12, 0.25)],
  // And what each does when it lands.
  hit: [thud(170, 0.11, 0.36), hiss(900, 380, 0.06, 0.16, { narrow: 1.5 })],
  cut: [thud(190, 0.09, 0.32), hiss(1500, 600, 0.05, 0.2, { narrow: 1.8 }), ...clang(1250, 0.07, 0.03)],
  crush: [thud(115, 0.19, 0.5), hiss(700, 280, 0.09, 0.2, { narrow: 1.5 }), rumble(620, 150, 0.12, 0.36), ...twang(150, 0.05, 0.14)],
  stuck: [...twang(290, 0.05, 0.2), thud(210, 0.07, 0.3)],
  burst: [{ wave: 'sine', from: 540, to: 170, lasts: 0.13, loud: 0.2 }, thud(150, 0.1, 0.24), rumble(900, 300, 0.07, 0.12)],
  critical: [...clang(980, 0.24, 0.14), thud(150, 0.2, 0.6), hiss(3000, 900, 0.1, 0.3)],
  kill: [thud(120, 0.2, 0.4), rumble(600, 150, 0.2, 0.3)],
  heroHurt: [thud(105, 0.18, 0.55), rumble(480, 160, 0.12, 0.3)],
  evaded: [hiss(1500, 3600, 0.14, 0.16, { rise: 0.05 })],
  zap: crackle(2800, 3, 0.26),
  pierce: [hiss(900, 3800, 0.16, 0.5, { rise: 0.04 }), ...clang(940, 0.18, 0.09, 0.05), thud(190, 0.1, 0.35, 0.05)],
  // Over and over, each running into the next.
  jet: [hiss(1900, 1500, 0.62, 0.26, { rise: 0.22 }), rumble(520, 460, 0.62, 0.3, { rise: 0.22 })],
  cleave: [whoosh(0.2, 0.2)],
  landed: SLAM,
  // The course of the game.
  wave: [...horn(98, 1.5, 0.42), ...horn(147, 1.6, 0.4, 0.55)],
  leak: [...clang(196, 1.4, 0.4), thud(80, 0.6, 0.7)],
  levelUp: [ring(523, 0.5, 0.2), ring(659, 0.5, 0.2, 0.09), ring(784, 0.6, 0.2, 0.18), ring(1047, 1, 0.22, 0.27)],
  heroDied: [{ wave: 'sawtooth', from: 160, to: 45, lasts: 1.6, loud: 0.45, soft: 600 }, thud(70, 0.9, 0.9), rumble(400, 60, 1.4, 0.4)],
  heroReturned: [ring(392, 0.7, 0.18), ring(587, 0.9, 0.2, 0.14), hiss(1200, 3000, 0.6, 0.08, { rise: 0.3 })],
  won: [...horn(196, 0.8, 0.4), ...horn(247, 0.8, 0.4, 0.4), ...horn(294, 2, 0.5, 0.8)],
  lost: [...horn(147, 1, 0.45), ...horn(110, 1.2, 0.45, 0.7), ...horn(73, 2.4, 0.6, 1.4)],
  // Help, shopping and travel.
  helper: [ring(659, 0.6, 0.18), ring(988, 0.7, 0.13, 0.1)],
  guardGone: [...clang(300, 0.3, 0.12), rumble(500, 200, 0.25, 0.2)],
  teleport: [{ wave: 'sine', from: 240, to: 1100, lasts: 0.4, loud: 0.26, rise: 0.12 }, hiss(700, 3600, 0.45, 0.22, { rise: 0.2 })],
  coins: [ring(2093, 0.16, 0.13), ring(2637, 0.2, 0.13, 0.05), ring(2349, 0.24, 0.1, 0.11)],
  drink: [0, 0.1, 0.2].map((after): Layer => ({ wave: 'sine', from: 260, to: 520, lasts: 0.08, loud: 0.3, after })),
  learned: [ring(784, 0.25, 0.16), ring(1175, 0.4, 0.15, 0.07)],
  chat: [ring(988, 0.12, 0.09), ring(1319, 0.18, 0.08, 0.07)],
  /** Bots are sent somewhere. */
  ping: [ring(880, 0.35, 0.16), ring(1175, 0.45, 0.12, 0.1)],
  refused: [{ wave: 'triangle', from: 150, to: 110, lasts: 0.12, loud: 0.3 }],
} satisfies Record<string, Sound>;

export type SoundId = keyof typeof SOUNDS | AbilityId;

export function layersOf(id: SoundId): Sound {
  return id in SOUNDS ? SOUNDS[id as keyof typeof SOUNDS] : ABILITY_SOUNDS[id as AbilityId];
}

export const ALL_SOUNDS = [...Object.keys(SOUNDS), ...Object.keys(ABILITY_SOUNDS)] as SoundId[];

/** The least time between two of the same, in seconds, so that a crowd does not turn into a roar. */
const APART: Partial<Record<SoundId, number>> = { hit: 0.06, cut: 0.06, crush: 0.08, stuck: 0.06, burst: 0.07, kill: 0.07, heroHurt: 0.12, cleave: 0.1, zap: 0.15, spark: 0.14, critical: 0.08, leak: 0.5, evaded: 0.15, coins: 0.08, refused: 0.15 };
const USUAL_APART = 0.05;
/** Sounds under way at once. Past this, only those that matter are started. */
const MOST_AT_ONCE = 22;
const ALWAYS = new Set<SoundId>(['wave', 'leak', 'levelUp', 'heroDied', 'heroReturned', 'won', 'lost']);
/** Further off than this, on the map, nothing is heard. */
const EARSHOT = 1100;
const KEPT = 'survival-defence-sound';

let whiteNoise: { rate: number; buffer: AudioBuffer } | null = null;

function noiseFor(audio: BaseAudioContext): AudioBuffer {
  if (whiteNoise?.rate === audio.sampleRate) return whiteNoise.buffer;
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const data = buffer.getChannelData(0);
  // Only heard, never part of the rules, so this need not follow the seed.
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  whiteNoise = { rate: audio.sampleRate, buffer };
  return buffer;
}

/** A narrow filter takes most of the strength out of noise, more so at low pitches. This gives it back; low, broad sounds need less. */
function made(from: number, to: number, wave: Layer['wave'], narrow?: number): number {
  if (wave !== 'noise' || !narrow) return LOW;
  return Math.min(5, Math.max(1.2, Math.sqrt((9000 * narrow) / Math.sqrt(from * to))));
}
const LOW = 0.6;

/** Plays layers into `out`. `shift` moves every pitch a little, so that repeats differ. Returns how long it takes. */
export function playLayers(audio: BaseAudioContext, out: AudioNode, layers: Sound, when: number, shift = 1): number {
  let ends = 0;
  for (const { wave, from, to = from, lasts, loud, after = 0, rise = 0.004, narrow, soft } of layers) {
    const start = when + after;
    const stop = start + rise + lasts;
    const level = audio.createGain();
    level.gain.setValueAtTime(0.0001, start);
    const peak = loud * made(from, to, wave, narrow);
    level.gain.linearRampToValueAtTime(peak, start + rise);
    level.gain.exponentialRampToValueAtTime(peak * 0.03, stop - 0.01);
    level.gain.linearRampToValueAtTime(0, stop);
    level.connect(out);
    const slide = (pitch: AudioParam) => {
      pitch.setValueAtTime(from * shift, start);
      if (to !== from) pitch.exponentialRampToValueAtTime(to * shift, stop);
    };
    let source: AudioScheduledSourceNode;
    if (wave === 'noise') {
      const noise = audio.createBufferSource();
      noise.buffer = noiseFor(audio);
      noise.loop = true;
      const filter = audio.createBiquadFilter();
      filter.type = narrow ? 'bandpass' : 'lowpass';
      filter.Q.value = narrow ?? 0.7;
      slide(filter.frequency);
      noise.connect(filter).connect(level);
      noise.start(start, Math.random() * 1.5);
      source = noise;
    } else {
      const tone = audio.createOscillator();
      tone.type = wave;
      slide(tone.frequency);
      if (soft) {
        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = soft;
        tone.connect(filter).connect(level);
      } else tone.connect(level);
      tone.start(start);
      source = tone;
    }
    source.stop(stop + 0.02);
    ends = Math.max(ends, after + rise + lasts);
  }
  return ends;
}

/** Turns what happens in the game into sound. Silent until the player first clicks or presses a key, as browsers insist. */
export class SoundPlayer {
  private audio: AudioContext | null = null;
  private out: GainNode | null = null;
  /** When the next raindrops fall. */
  private dropsAt = 0;
  private readonly last = new Map<SoundId, number>();
  /** When each sound under way will end. */
  private ends: number[] = [];
  /** Monsters a hero has struck or shot at, and what it will sound like when that lands. */
  private readonly meant = new Map<number, { sound: SoundId; until: number }>();
  volume = 0.6;
  muted = false;

  constructor() {
    try {
      const kept = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as { volume?: unknown; muted?: unknown } | null;
      if (typeof kept?.volume === 'number') this.volume = Math.min(1, Math.max(0, kept.volume));
      this.muted = kept?.muted === true;
    } catch {
      // Nothing kept, or not allowed to keep anything.
    }
    const wake = () => this.wake();
    window.addEventListener('pointerdown', wake, true);
    window.addEventListener('keydown', wake, true);
    // Phones only allow it once the finger is lifted.
    window.addEventListener('pointerup', wake, true);
    window.addEventListener('touchend', wake, true);
  }

  set({ volume = this.volume, muted = this.muted }: { volume?: number; muted?: boolean }): void {
    this.volume = volume;
    this.muted = muted;
    this.level();
    try {
      localStorage.setItem(KEPT, JSON.stringify({ volume, muted }));
    } catch {
      // The choice then lasts only until the page is closed.
    }
  }

  /** Now and then a few drops of rain, while it rains. To be called often. */
  setWeather(raining: boolean): void {
    const { audio, out } = this;
    if (!raining || !audio || !out || this.muted || audio.state !== 'running' || audio.currentTime < this.dropsAt) return;
    this.dropsAt = audio.currentTime + between(PATTER.least, PATTER.most);
    playLayers(audio, out, raindrops(), audio.currentTime);
  }

  play(id: SoundId, { pan = 0, near = 1 }: { pan?: number; near?: number } = {}): void {
    const { audio, out } = this;
    if (!audio || !out || this.muted || this.volume === 0 || audio.state !== 'running' || near <= 0) return;
    const layers = layersOf(id);
    if (layers.length === 0) return;
    const now = audio.currentTime;
    if (now - (this.last.get(id) ?? -1) < (APART[id] ?? USUAL_APART)) return;
    this.ends = this.ends.filter((end) => end > now);
    if (this.ends.length >= MOST_AT_ONCE && !ALWAYS.has(id)) return;
    this.last.set(id, now);
    const level = audio.createGain();
    // No two blows are quite alike.
    level.gain.value = ALWAYS.has(id) ? near : near * between(0.8, 1);
    const side = audio.createStereoPanner();
    side.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    level.connect(side).connect(out);
    const shift = ALWAYS.has(id) ? 1 : between(0.92, 1.08);
    this.ends.push(now + playLayers(audio, level, layers, now, shift));
  }

  /** Everything that happened in one tick, heard from where the hero stands. */
  hear(world: World, events: readonly GameEvent[], heroId: number): void {
    if (!this.audio) return;
    const blowing = world.tick % JET_EVERY === 0 ? world.heroes.filter((h) => h.holding?.beam) : [];
    if (world.tick % 300 === 0) for (const [id, { until }] of this.meant) if (until < world.tick) this.meant.delete(id);
    if (events.length === 0 && blowing.length === 0) return;
    const ear = world.heroes.find((h) => h.id === heroId)!;
    const at = (id: SoundId, p: Point = ear) => {
      const away = Math.hypot(p.x - ear.x, p.y - ear.y);
      this.play(id, { pan: (p.x - ear.x) / 700, near: Math.max(0, 1 - away / EARSHOT) ** 1.5 });
    };
    for (const hero of blowing) at('jet', hero);
    const unit = (id: number): Point | undefined => [...world.heroes, ...world.guards, ...world.monsters].find((u) => u.id === id);
    for (const e of events) {
      switch (e.type) {
        case 'attack': {
          const hero = world.heroes.find((h) => h.id === e.attackerId);
          if (!hero) break;
          const weapon = formOf(hero.buffs) ? DRAGON : WEAPONS[hero.type];
          at(weapon.swing, hero);
          this.meant.set(e.targetId, { sound: weapon.lands, until: world.tick + LANDS_WITHIN });
          break;
        }
        case 'hurt': {
          // One that died of it is gone by now, and is heard dying instead.
          const struck = unit(e.targetId);
          const meant = this.meant.get(e.targetId);
          this.meant.delete(e.targetId);
          if (e.damage > 0 && struck) at(e.targetId === heroId ? 'heroHurt' : meant && meant.until >= world.tick ? meant.sound : 'hit', struck);
          break;
        }
        case 'critical':
          at('critical', e);
          break;
        case 'evaded':
          at('evaded');
          break;
        case 'cast':
          at(e.ability, e.from);
          break;
        case 'whirl':
          at(e.ability);
          break;
        case 'chain':
          // Without an ability it is an item's lightning. An ability has been heard already.
          if (!e.ability) at('zap', e.points[0]);
          else if (e.ability === 'stormride') at('pierce', e.points[0]);
          break;
        case 'zap':
          at('spark', e);
          break;
        case 'cleave':
          at('cleave', e);
          break;
        case 'pierce':
          if (e.struck.length > 0) at('cleave', e);
          break;
        case 'landed':
          at('landed', e);
          break;
        case 'monsterKilled':
          at('kill', e);
          break;
        case 'leak':
          this.play('leak');
          break;
        case 'waveStarted':
          this.play('wave');
          break;
        case 'levelUp':
          this.play('levelUp');
          break;
        case 'heroDied':
          this.play('heroDied');
          break;
        case 'heroReturned':
          this.play('heroReturned');
          break;
        case 'helperCast':
          this.play('helper');
          break;
        case 'guardGone':
          at('guardGone', e);
          break;
        case 'teleported':
          this.play('teleport');
          break;
        case 'gameOver':
          this.play(e.result);
          break;
      }
    }
  }

  private wake(): void {
    if (!this.audio) {
      if (typeof AudioContext === 'undefined') return;
      this.audio = new AudioContext();
      this.out = this.audio.createGain();
      // Keeps a great many sounds at once from distorting.
      const limit = this.audio.createDynamicsCompressor();
      limit.threshold.value = -14;
      limit.ratio.value = 8;
      this.out.connect(limit).connect(this.audio.destination);
      this.level();
    }
    if (this.audio.state === 'suspended') void this.audio.resume();
  }

  private level(): void {
    // Squared, as that is closer to how loudness is heard.
    if (this.audio && this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : this.volume ** 2 * 1.6, this.audio.currentTime, 0.03);
  }
}

interface Weapon {
  swing: SoundId;
  lands: SoundId;
}
/** What each hero's ordinary attack sounds like. */
const WEAPONS: Record<HeroTypeId, Weapon> = {
  bulwark: { swing: 'sword', lands: 'cut' },
  longshot: { swing: 'bow', lands: 'stuck' },
  berserker: { swing: 'axe', lands: 'crush' },
  nightblade: { swing: 'dagger', lands: 'cut' },
  stormcaller: { swing: 'spark', lands: 'burst' },
  wildkeeper: { swing: 'thorn', lands: 'stuck' },
  wyrmsworn: { swing: 'sword', lands: 'cut' },
  tidebreaker: { swing: 'haul', lands: 'crush' },
  duskhunter: { swing: 'greatbow', lands: 'stuck' },
  windlancer: { swing: 'spear', lands: 'cut' },
  frostweaver: { swing: 'shard', lands: 'burst' },
  soulbinder: { swing: 'wisp', lands: 'burst' },
};
const DRAGON: Weapon = { swing: 'ember', lands: 'burst' };
/** Ticks a shot may take to land and still be known by its sound. */
const LANDS_WITHIN = 45;

/** Seconds between two flurries of raindrops, and how many drops there are in each. */
const PATTER = { least: 5, most: 12, drops: [3, 7] } as const;
const between = (least: number, most: number) => least + Math.random() * (most - least);

/** A few drops of rain, each on its own, with silence between them. Never a steady noise: the owner found that a hiss. */
export function raindrops(): Sound {
  let after = 0;
  return Array.from({ length: Math.round(between(...PATTER.drops)) }, (): Layer => {
    after += between(0.06, 0.38);
    const pitch = between(700, 1700);
    return { wave: 'sine', from: pitch, to: pitch * 0.6, lasts: between(0.03, 0.06), loud: between(0.02, 0.055), after };
  });
}

/** Hears what the player bought, sold, drank or learned, by comparing what the hero has. */
export class PurseWatcher {
  private was = '';
  private held = 0;
  private drinks = 0;
  private ranks = 0;
  private read = 0;

  check(world: World, heroId: number, player: SoundPlayer): void {
    const hero = world.heroes.find((h) => h.id === heroId)!;
    const now = hero.items.map((i) => (i ? `${i.id}${i.count}` : '')).join();
    const held = hero.items.reduce((sum, i) => sum + (i?.count ?? 0), 0);
    const drinks = hero.items.reduce((sum, i) => sum + (i && 'potion' in ITEMS[i.id] ? i.count : 0), 0);
    const ranks = hero.abilities.reduce((sum, a) => sum + a.rank, 0);
    const read = hero.tomes.strength + hero.tomes.agility + hero.tomes.intellect;
    if (ranks > this.ranks) player.play('learned');
    if (read > this.read) player.play('coins');
    if (now !== this.was) player.play(drinks === this.drinks - 1 && held === this.held - 1 && !this.trading ? 'drink' : 'coins');
    Object.assign(this, { was: now, held, drinks, ranks, read });
  }

  /** Whether the shop is open, when a potion that goes was sold rather than drunk. */
  trading = false;

  /** A new game starts with empty hands, which is not a sale. */
  reset(): void {
    Object.assign(this, { was: ',,,,,', held: 0, drinks: 0, ranks: 0, read: 0 });
  }
}
