import type { AbilityId } from '../data/abilities';

// Small pictures for the ability buttons, drawn on a 48 by 48 square.

type Tone = 'fire' | 'steel' | 'frost' | 'storm' | 'life' | 'blood' | 'dusk' | 'gold';

const TONES: Record<Tone, [bright: string, deep: string]> = {
  fire: ['#ffb45e', '#6b2408'],
  steel: ['#e3ebf2', '#38424d'],
  frost: ['#b8ecff', '#1c4a63'],
  storm: ['#a4e6ff', '#1d3170'],
  life: ['#c4f58a', '#24501f'],
  blood: ['#ff8a76', '#6a1212'],
  dusk: ['#d3b6ff', '#33205c'],
  gold: ['#ffe08a', '#6b4a10'],
};

/** Lines are drawn in the bright colour; anything with class f is filled. */
const PICTURES: Record<AbilityId | 'soothe' | 'callGuard' | 'mire' | 'recall', [Tone, string]> = {
  sweep: ['steel', '<path d="M9 34A17 17 0 1 1 38 32"/><path class="f" d="M38 38l-7-6 11-3z"/><path d="M17 33L33 15M15 27l8 8"/>'],
  stomp: ['gold', '<path class="f" d="M18 8h11v15l9 5v6H18z"/><path d="M8 40h32M12 34l-5-4M40 38l3-5M24 40v4"/>'],
  guard: ['gold', '<path class="f" d="M24 6l15 5v12c0 9-6 15-15 19C15 38 9 32 9 23V11z"/><path class="d" d="M24 12v24M15 20h18"/>'],
  quake: ['fire', '<path d="M6 30h36"/><path d="M24 30l-4 5 7 4-3 6M14 30l-3 6 3 6M35 30l2 7-4 5"/><path class="f" d="M24 4l5 13h-3v9h-4v-9h-3z"/>'],
  blast: ['fire', '<path d="M7 41L28 20"/><path class="f" d="M32 5l3 8 8 1-6 6 3 9-9-4-8 4 2-9-6-6 8-1z"/>'],
  frost: ['frost', '<path d="M24 6v36M8.400 15l31.200 18M39.600 15L8.400 33"/><path d="M19 9l5 5 5-5M19 39l5-5 5 5M9 21l6.500-2L14 12M39 27l-6.500 2L34 36M39 21l-6.500-2L34 12M9 27l6.500 2L14 36"/>'],
  mend: ['life', '<path class="f" d="M19 8h10v11h11v10H29v11H19V29H8V19h11z"/>'],
  storm: ['fire', '<path d="M12 6v24M24 10v26M36 5v24"/><path class="f" d="M7 28h10l-5 10zM19 34h10l-5 10zM31 27h10l-5 10z"/>'],
  chains: ['steel', '<rect x="4" y="19" width="16" height="10" rx="5"/><rect x="28" y="19" width="16" height="10" rx="5"/><path d="M15 24h18"/><path d="M24 6v8M24 34v8"/>'],
  leap: ['gold', '<path d="M7 35C10 11 30 6 37 25"/><path class="f" d="M30 22l14-2-5 15z"/><path d="M8 42h32"/>'],
  bloodrage: ['blood', '<path class="f" d="M24 5c8 11 13 17 13 24a13 13 0 0 1-26 0c0-7 5-13 13-24z"/><path class="d" d="M18 27l5 5 8-10"/>'],
  sunder: ['fire', '<path class="f" d="M8 8c10-4 18 1 20 10l-9 9C10 25 5 18 8 8z"/><path d="M20 20l12 12"/><path d="M27 43l3-7 6 2 2-8 6 1"/>'],
  flicker: ['dusk', '<path d="M5 34h16M8 27h10M5 20h13"/><path class="f" d="M20 31L42 8l-7 27-6-6z"/>'],
  knives: ['dusk', '<path class="f" d="M24 4l4 15h-8zM44 24l-15 4v-8zM4 24l15-4v8zM24 44l-4-15h8z"/><path d="M11 11l6 6M37 11l-6 6M11 37l6-6M37 37l-6-6"/>'],
  vanish: ['dusk', '<path class="f" d="M24 5c10 0 14 8 14 17v20l-7-5-7 5-7-5-7 5V22C10 13 14 5 24 5z" opacity=".55"/><path class="d" d="M18 21h1M29 21h1"/><path d="M4 44L44 6"/>'],
  cuts: ['blood', '<path d="M24 24c-2-9 4-17 14-17M24 24c9-2 17 4 17 14M24 24c2 9-4 17-14 17M24 24c-9 2-17-4-17-14"/><circle class="f" cx="24" cy="24" r="4"/>'],
  fork: ['storm', '<path class="f" d="M27 3L10 26h11l-5 19 20-25H25z"/><path d="M36 28l7 4-5 3 6 7"/>'],
  field: ['storm', '<ellipse cx="24" cy="32" rx="19" ry="9"/><path d="M14 31l4-10 3 6 5-15 3 12 5-5-1 11"/>'],
  blink: ['storm', '<path class="f" d="M30 6l3 11 11 3-11 4-3 11-4-11-11-4 11-3z"/><path d="M5 40l9-7M5 30l5-3M14 43l4-4"/>'],
  tempest: ['storm', '<path class="f" d="M12 21a8 8 0 0 1 2-15 11 11 0 0 1 20 1 7 7 0 0 1 2 14z"/><path d="M17 26l-5 9h6l-3 9M31 26l-5 9h6l-3 9"/>'],
  thorns: ['life', '<path d="M5 40C16 38 34 28 43 9"/><path class="f" d="M13 36l-1-13 8 9zM23 30l-3-14 10 8zM32 21l-5-12 11 4zM20 35l12 4-4-9z"/>'],
  regrowth: ['life', '<path class="f" d="M24 26C10 26 7 16 8 8c11 0 17 6 16 18zM24 32c0-10 6-15 17-15 0 10-6 16-17 15z"/><path d="M24 44V24"/>'],
  treants: ['life', '<circle class="f" cx="24" cy="15" r="11"/><path d="M24 24v13M24 30l-9-6M24 32l9-7M24 37l-8 6M24 37l8 6"/>'],
  roots: ['life', '<path d="M10 43c0-12 8-12 7-22-1-6-6-6-6-1M24 43c-2-14 4-18 3-29-1-6-7-5-6 0M37 43c1-10-5-12-3-20 2-6 7-4 6 1"/><path d="M5 43h38"/>'],
  soothe: ['life', '<path class="f" d="M24 42C6 29 6 19 10 13c4-5 11-4 14 2 3-6 10-7 14-2 4 6 4 16-14 29z"/>'],
  callGuard: ['steel', '<path class="f" d="M12 20a12 13 0 0 1 24 0v8l-5 3v9H17v-9l-5-3z"/><path class="d" d="M16 23h16M24 23v10"/>'],
  mire: ['frost', '<path d="M5 31c5-5 9 5 14 0s9 5 14 0 7 1 10 0M5 39c5-5 9 5 14 0s9 5 14 0 7 1 10 0"/><path class="f" d="M24 26L15 12h5V5h8v7h5z"/>'],
  recall: ['dusk', '<path d="M38 15A16 16 0 1 0 40 29"/><path class="f" d="M42 6v14H28z"/><circle class="f" cx="24" cy="24" r="5"/>'],
};

let made = 0;

export function abilityIcon(id: keyof typeof PICTURES): string {
  const [tone, picture] = PICTURES[id];
  const [bright, deep] = TONES[tone];
  const glow = `glow${made++}`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true" style="--bright:${bright};--deep:${deep}"><defs><radialGradient id="${glow}" cx=".5" cy=".45" r=".7"><stop stop-color="${deep}"/><stop offset="1" stop-color="#07080a"/></radialGradient></defs><rect width="48" height="48" fill="url(#${glow})"/><g transform="translate(4.800 4.800) scale(.8)">${picture}</g></svg>`;
}
