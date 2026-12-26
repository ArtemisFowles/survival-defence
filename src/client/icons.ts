import type { ItemId } from '../data/items';
import { stockOf } from '../rules/items';
import { dagger } from './abilityicons';
import { painted, type MaterialId, type Picture, type Stroke } from './paint';

// What is in the picture of each item, on a 48 by 48 square, back to front.

const bottle = (liquid: 'blood' | 'mana'): Stroke[] => [
  { of: liquid, path: 'M20 21l-8 12c-3 6 0 11 6 11h12c6 0 9-5 6-11l-8-12Z', deep: 9 },
  { of: 'glass', path: 'M19 8h10v9l9 14c4 8 0 15-8 15H18c-8 0-12-7-8-15l9-14Z', deep: 6 },
  { of: 'iron', path: 'M18 10.500h12', line: 2.6 },
  { of: 'wood', path: 'M20 3h8v6h-8Z', deep: 2 },
  { light: '#ffffff', path: 'M14.500 34c0-3 2-6 4-9', soft: 1, line: 1.1, power: 0.5 },
];
const sword = (steel: 'steel' | 'bloodsteel' | 'ice'): Stroke[] => dagger(7, 41, 43, 4, 7.4, steel);
const boot = (of: MaterialId): Stroke[] => [
  { of, path: 'M13 5h16l-1 18c3 6 13 6 15 13v5H11c-1-13 3-22 2-36Z', deep: 6 },
  { of: 'darkleather', path: 'M10.500 42h33', line: 3.4 },
  { of: 'darkleather', path: 'M13 9h16M14 24l14 0', line: 2.6 },
  { of: 'gold', path: 'M21 24l0.01 0', line: 4 },
];
const ring = (of: MaterialId): Stroke => ({ of, path: 'M24 15a14 14 0 1 1-0.100 0Z', line: 4.6 });
const gem = (of: MaterialId, x: number, y: number, r: number): Stroke[] => [
  { of: 'gold', path: `M${x} ${y}l0.01 0`, line: r * 2 + 2.6 },
  { of, path: `M${x} ${y - r}l${r * 0.87} ${r * 0.5}v${r}l${-r * 0.87} ${r * 0.5}l${-r * 0.87} ${-r * 0.5}v${-r}Z`, deep: r * 0.7 },
];

const book = (cover: MaterialId, stone: MaterialId): Stroke[] => [
  { of: 'bone', path: 'M14 9h26v32H14Z', deep: 3 },
  { of: cover, path: 'M9 5h27c2 0 3 1 3 3v28H13c-3 0-5 2-5 4V9c0-2 0-4 1-4Z', deep: 5 },
  { of: cover, path: 'M8 40c0-3 2-4 5-4h26v3', line: 2.4 },
  { of: 'gold', path: 'M14 6v29M19 10h15v21H19Z', line: 1.6 },
  ...gem(stone, 26.5, 20.5, 5),
];

const PICTURES = {
  tomeOfStrength: { behind: '#a03024', strokes: book('darkleather', 'ruby') },
  tomeOfAgility: { behind: '#3c8a4a', strokes: book('hide', 'emerald') },
  tomeOfIntellect: { behind: '#3c62b8', strokes: book('bluecloth', 'sapphire') },
  healingPotion: { behind: '#a03024', strokes: bottle('blood') },
  manaPotion: { behind: '#2c56a8', strokes: bottle('mana') },
  ironBlade: { behind: '#76848e', from: [32, 16], strokes: sword('steel') },
  thickHide: { behind: '#8a6438', strokes: [
    { of: 'hide', path: 'M9 6l9 5h12l9-5-1 13 4 12-3 9-9-2-6 7-6-7-9 2-3-9 4-12Z', deep: 6 },
    { of: 'darkleather', path: 'M24 13v23M17 18l-3 13M31 18l3 13', line: 1 },
  ] },
  quickGloves: { behind: '#6d8048', strokes: [
    { of: 'leather', path: 'M15 45L12 27c-1-4 3-5 5-1V10c0-4 5-4 5 0V7c0-4 5-4 5 0v3c0-4 5-3 5 0v5c0-4 5-3 5 0v16l-3 14Z', deep: 4 },
    { of: 'darkleather', path: 'M14 38l21 0', line: 3 },
    { of: 'iron', path: 'M19.500 22l0.01 0M25 21l0.01 0M30 22l0.01 0M34.500 24l0.01 0', line: 4 },
  ] },
  lightBoots: { behind: '#8c7250', strokes: boot('leather') },
  glassCharm: { behind: '#3b78c4', from: [24, 28], sparks: 8, strokes: [
    { of: 'gold', path: 'M8 2c2 10 8 12 16 13 8-1 14-3 16-13', line: 1.6 },
    { of: 'gold', path: 'M24 14v4', line: 5 },
    { of: 'sapphire', path: 'M24 17l10 10-10 18-10-18Z', deep: 7 },
    { light: '#cfe8ff', path: 'M14 27h20M24 17l-4 10 4 18', soft: 1.2, line: 0.4, power: 0.7 },
  ] },
  oxBelt: { behind: '#8a5a34', strokes: [
    { of: 'leather', path: 'M0 18C16 14 32 14 48 18v13c-16-4-32-4-48 0Z', deep: 3 },
    { of: 'gold', path: 'M15 11h18v24H15Z', line: 3.6 },
    { of: 'iron', path: 'M16 23h15', line: 2.4 },
    { of: 'gold', path: 'M6 23l0.01 0M42 23l0.01 0', line: 3.4 },
  ] },
  hunterBand: { behind: '#4f8a5a', from: [24, 14], strokes: [ring('gold'), ...gem('emerald', 24, 13, 6.5)] },
  giantHammer: { behind: '#a0623a', strokes: [
    { of: 'wood', path: 'M33 45L20 16', line: 4 },
    { of: 'iron', path: 'M4 17L30 4l7 14-26 13Z', deep: 5 },
    { of: 'gold', path: 'M10.500 13.500l7 14M24 7l7 14', line: 2 },
  ] },
  hawkCloak: { behind: '#3f8a68', strokes: [
    { of: 'greencloth', path: 'M24 4c9 0 11 6 13 14l6 27-8-4-6 5-5-5-5 5-6-5-8 4 6-27C13 10 15 4 24 4Z', deep: 8 },
    { of: 'greencloth', path: 'M24 12c-2 12-1 20 0 28M17 16c-2 9-4 16-6 22M31 16c2 9 4 16 6 22', line: 2 },
    ...gem('emerald', 24, 12, 3.6),
  ] },
  threefoldRing: { behind: '#8a6cb0', from: [24, 14], strokes: [ring('gold'), ...gem('ruby', 13, 17, 4.4), ...gem('sapphire', 35, 17, 4.4), ...gem('emerald', 24, 11, 5)] },
  warmMoss: { behind: '#a88a34', from: [24, 26], sparks: 8, strokes: [
    { of: 'stone', path: 'M5 42c0-8 7-12 19-12s19 4 19 12Z', deep: 6 },
    { of: 'moss', path: 'M8 34C3 27 10 20 15 22c1-9 14-12 18-3 8-1 11 9 6 15-5 5-9 1-14 4-6 3-13 1-17-4Z', deep: 7 },
    { light: '#ffd870', path: 'M18 28l0.01 0M27 24l0.01 0M33 31l0.01 0', soft: 2, line: 1.4 },
  ] },
  moonDew: { behind: '#3f62b8', from: [24, 22], sparks: 8, strokes: [
    { of: 'gold', path: 'M10 30c0 9 6 13 14 13s14-4 14-13Z', deep: 6 },
    { of: 'sapphire', path: 'M24 5c7 10 11 15 11 21a11 11 0 0 1-22 0c0-6 4-11 11-21Z', deep: 7 },
    { light: '#cfe8ff', path: 'M19 24c0-3 1-5 3-8', soft: 2, line: 1.8 },
  ] },
  keenLens: { behind: '#b8862c', from: [21, 20], sparks: 8, strokes: [
    { of: 'wood', path: 'M31 31L43 44', line: 5 },
    { of: 'glass', path: 'M21 7a14 14 0 1 0 0.01 0Z', deep: 6 },
    { of: 'gold', path: 'M21 7a14 14 0 1 0 0.01 0Z', line: 3.4 },
    { light: '#ffd870', path: 'M21 13v16M13 21h16', soft: 2, line: 1.2 },
  ] },
  splitter: { behind: '#a85a30', strokes: [
    { of: 'wood', path: 'M24 4v42', line: 4 },
    { of: 'steel', path: 'M25 10C36 2 46 8 44 27c-6-5-12-6-19-5Z', deep: 4.4 },
    { of: 'steel', path: 'M23 10C12 2 2 8 4 27c6-5 12-6 19-5Z', deep: 4.4 },
    { of: 'gold', path: 'M24 11v11', line: 6 },
  ] },
  thirstingBlade: { behind: '#a81c24', from: [30, 18], sparks: 8, strokes: sword('bloodsteel') },
  stoneHeart: { behind: '#7c7466', strokes: [
    { of: 'stone', path: 'M24 44C5 30 5 18 11 12c5-5 12-3 13 4 1-7 8-9 13-4 6 6 6 18-13 32Z', deep: 9 },
    { light: '#ff9a48', path: 'M26 16l-4 7 5 4-5 6 3 6M22 23l-7 1', soft: 1.8, line: 0.9 },
  ] },
  deepRobe: { behind: '#5a4cb8', strokes: [
    { of: 'bluecloth', path: 'M17 4h14l3 8 10 14-5 5-5-5 5 20H9l5-20-5 5-5-5 10-14Z', deep: 7 },
    { of: 'gold', path: 'M24 7v37M18 5l6 6 6-6', line: 1.8 },
    { of: 'gold', path: 'M15 26h18', line: 2.6 },
  ] },
  galeStriders: { behind: '#3f9c94', from: [14, 24], strokes: [{ light: '#a8f0e8', path: 'M1 14h11M0 23h9M1 32h9', soft: 2, line: 1 }, ...boot('teal')] },
  hourglass: { behind: '#9a7a40', from: [24, 26], strokes: [
    { of: 'gold', path: 'M18 12c0 7 4 8 6 12 2-4 6-5 6-12Z', deep: 3 },
    { of: 'gold', path: 'M15 38c0-6 6-6 9-10 3 4 9 4 9 10Z', deep: 3 },
    { of: 'glass', path: 'M13 7h22c0 10-8 12-8 17s8 7 8 17H13c0-10 8-12 8-17s-8-7-8-17Z', deep: 6 },
    { of: 'wood', path: 'M9 6h30M9 42h30', line: 4.4 },
    { of: 'gold', path: 'M10.500 7v34M37.500 7v34', line: 1.8 },
  ] },
  frostEdge: { behind: '#4a9cc4', from: [32, 16], sparks: 12, strokes: sword('ice') },
  stormRod: { behind: '#3c70c8', from: [34, 14], sparks: 14, strokes: [
    { of: 'wood', path: 'M8 43L31 17', line: 3.6 },
    { of: 'gold', path: 'M29 19c-4-6 0-14 8-15M29 19c6 4 14 0 15-8', line: 2.4 },
    { of: 'sapphire', path: 'M36 12l0.01 0', line: 8 },
    { light: '#a8dcff', path: 'M36 12l-9-3-2-6M36 12l3 10 6 2M36 12l8-8M36 12l-7 11-7 1', soft: 2.4, line: 0.9 },
  ] },
  hexKnife: { behind: '#8a48c0', from: [30, 18], sparks: 10, strokes: [
    { of: 'hexsteel', path: 'M16 33C16 20 26 8 44 4 42 11 36 13 37 18 32 19 32 24 32 27 27 27 25 31 22 38Z', deep: 4 },
    { of: 'gold', path: 'M12 29l13 13', line: 3 },
    { of: 'darkleather', path: 'M17 37l-9 8', line: 4.4 },
  ] },
  ringMail: { behind: '#7c8894', strokes: [
    { of: 'iron', path: 'M15 5c3 6 15 6 18 0l12 7-4 11-6-3v24H13V20l-6 3-4-11Z', deep: 6 },
    { of: 'steel', path: 'M15 22h18M15 27h18M15 32h18M15 37h18M15 17h18', line: 1.7 },
    { of: 'darkleather', path: 'M13 40h22', line: 3 },
  ] },
  towerShield: { behind: '#8a7a54', strokes: [
    { of: 'steel', path: 'M8 5c10-3 22-3 32 0v24c0 8-7 13-16 17C15 42 8 37 8 29Z', deep: 7 },
    { of: 'hide', path: 'M12 9c8-2 16-2 24 0v20c0 6-5 10-12 13-7-3-12-7-12-13Z', deep: 4 },
    { of: 'iron', path: 'M24 7v35M10 21h28', line: 3 },
    { of: 'gold', path: 'M24 21l0.01 0', line: 9 },
  ] },
  thornMail: { behind: '#9a4a34', from: [24, 20], sparks: 6, strokes: [
    { of: 'iron', path: 'M15 9c3 5 15 5 18 0l10 6-3 10-5-2v21H13V23l-5 2-3-10Z', deep: 6 },
    { of: 'bone', path: 'M11 13L5 2l11 7ZM37 13l6-11-11 7ZM8 22l-7 3 8 3ZM40 22l7 3-8 3ZM18 21l6-8 6 8ZM17 31l7-7 7 7ZM17 41l7-7 7 7Z', deep: 2 },
  ] },
  reapingAxe: { behind: '#8a4a30', from: [30, 14], strokes: [
    { of: 'wood', path: 'M9 45L33 6', line: 4 },
    { of: 'steel', path: 'M27 14C34 4 44 8 46 24c-6-5-15-6-24 0Z', deep: 5 },
    { of: 'gold', path: 'M24 13l9 6', line: 3 },
    ...gem('ruby', 32, 14, 3),
  ] },
  tigerFang: { behind: '#c08a24', from: [30, 18], sparks: 8, strokes: [
    { of: 'darkleather', path: 'M3 6c8 9 18 11 27 7 6-3 11-6 15-10', line: 2 },
    { of: 'bone', path: 'M15 12c6 3 14 3 19-1 3 12-2 25-17 35 5-12 4-22-2-34Z', deep: 6 },
    { of: 'gold', path: 'M14 13c6 4 15 4 21-1', line: 5 },
    ...gem('emerald', 25, 15, 3.4),
  ] },
  kindledOrb: { behind: '#c4602c', from: [24, 20], rays: true, sparks: 14, strokes: [
    { of: 'gold', path: 'M12 44h24M18 40c-8-4-11-11-9-18M30 40c8-4 11-11 9-18', line: 3 },
    { of: 'ruby', path: 'M24 7a13 13 0 1 0 0.01 0Z', deep: 9 },
    { light: '#ffc860', path: 'M24 29c-6-3-5-8-1-11 0 3 2 3 2 0 4 3 5 8-1 11Z', soft: 3, power: 0.9 },
  ] },
  sageBand: { behind: '#5a74d0', from: [24, 14], sparks: 6, strokes: [ring('steel'), ...gem('sapphire', 24, 13, 6.5)] },
  moonSickle: { behind: '#9c2850', from: [28, 18], rays: true, sparks: 10, strokes: [
    { of: 'darkleather', path: 'M7 44l12-13', line: 5 },
    { of: 'gold', path: 'M14 30l9 8', line: 3 },
    { of: 'bloodsteel', path: 'M18 32C4 14 20 0 42 6 30 7 22 14 25 23c1 4 1 7-1 11Z', deep: 5 },
    ...gem('sapphire', 34, 25, 5),
  ] },

} satisfies Partial<Record<ItemId, Picture>>;

/** Things from the middle shop look like the plain ones they are made from, in cold light, rimmed with silver and marked with two gems. */
const MIDDLE: Partial<Record<ItemId, keyof typeof PICTURES>> = {
  strongHealingPotion: 'healingPotion',
  strongManaPotion: 'manaPotion',
  warHammer: 'giantHammer',
  kestrelCloak: 'hawkCloak',
  runedRobe: 'deepRobe',
  twinCleaver: 'splitter',
  bloodletter: 'thirstingBlade',
  ironHeart: 'stoneHeart',
  wardenShield: 'towerShield',
  barbedMail: 'thornMail',
  blazingOrb: 'kindledOrb',
  seerBand: 'sageBand',
  crimsonSickle: 'moonSickle',
  harvestAxe: 'reapingAxe',
  sabreFang: 'tigerFang',
  squallStriders: 'galeStriders',
  triuneRing: 'threefoldRing',
  rimeEdge: 'frostEdge',
  tempestRod: 'stormRod',
  baneKnife: 'hexKnife',
};

/** Those from the grand shop are in violet light, rimmed with gold and marked with three. Great tomes only have the gold. */
const GRAND: Partial<Record<ItemId, keyof typeof PICTURES>> = {
  greatTomeOfStrength: 'tomeOfStrength',
  greatTomeOfAgility: 'tomeOfAgility',
  greatTomeOfIntellect: 'tomeOfIntellect',
  greatHealingPotion: 'healingPotion',
  greatManaPotion: 'manaPotion',
  warforgedBlade: 'ironBlade',
  titanHide: 'thickHide',
  tempestGloves: 'quickGloves',
  skywardBoots: 'lightBoots',
  colossusBelt: 'oxBelt',
  falconBand: 'hunterBand',
  starCharm: 'glassCharm',
  worldMoss: 'warmMoss',
  greatHourglass: 'hourglass',
  moonWell: 'moonDew',
  allSeeingLens: 'keenLens',
  worldSplitter: 'splitter',
  vampireBlade: 'thirstingBlade',
  mountainHeart: 'stoneHeart',
  archmageRobe: 'deepRobe',
  cycloneStriders: 'galeStriders',
  titanHammer: 'giantHammer',
  eagleMantle: 'hawkCloak',
  crownOfThree: 'threefoldRing',
  winterEdge: 'frostEdge',
  thunderRod: 'stormRod',
  doomKnife: 'hexKnife',
  sunheartOrb: 'kindledOrb',
  timelessCrown: 'sageBand',
  eclipseSickle: 'moonSickle',
  greatScythe: 'reapingAxe',
  direFang: 'tigerFang',
  dragonMail: 'ringMail',
  castleShield: 'towerShield',
  mailOfSpikes: 'thornMail',
};

export function itemIcon(id: ItemId): HTMLCanvasElement {
  const picture: Picture = PICTURES[MIDDLE[id] ?? GRAND[id] ?? (id as keyof typeof PICTURES)];
  if (MIDDLE[id]) return painted(id, { ...picture, behind: '#4f93bd', sparks: 8, rim: 'silver', gems: 2 });
  if (!GRAND[id]) return painted(id, picture);
  const great = { ...picture, rays: true, sparks: 14, rim: 'gold' as const };
  return painted(id, stockOf(id) === 'grand' ? { ...great, behind: '#8d4fd6', gems: 3 } : great);
}
