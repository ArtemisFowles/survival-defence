import type { ItemId } from '../data/items';

// Small pictures for items, as SVG shapes on a 40 by 40 tile.
const sword = '<path d="M27 5l5 1 1 5-16 16-5-5z" fill="#e8eef0"/><path d="M9 21l10 10M12 28l-6 6" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/>';
const bottle = (fill: string) =>
  `<path d="M16 5h8v8l7 12a7 7 0 0 1-6 10H15a7 7 0 0 1-6-10l7-12z" fill="#dfeaf0"/><path d="M13 22h14l2 4a5 5 0 0 1-4 7H15a5 5 0 0 1-4-7z" fill="${fill}"/>`;
const boot = (fill: string) => `<path d="M12 6h11v14l11 5v8H12z" fill="${fill}"/><path d="M12 33h22" stroke="#3b2a1a" stroke-width="4"/>`;
const heart = (fill: string) => `<path d="M20 34C4 23 6 8 14 8c4 0 6 4 6 4s2-4 6-4c8 0 10 15-6 26z" fill="${fill}"/>`;
const hourglass =
  '<path d="M10 5h20M10 35h20" stroke="#c9a04a" stroke-width="4" stroke-linecap="round"/><path d="M12 7h16c0 7-6 9-6 13s6 6 6 13H12c0-7 6-9 6-13s-6-6-6-13z" fill="#dfeaf0"/><path d="M15 12h10l-5 7zM14 32c0-4 4-5 6-7 2 2 6 3 6 7z" fill="#e0b84e"/>';
const glove = '<path d="M11 34V16c0-3 4-3 4 0V9c0-3 4-3 4 0V7c0-3 4-3 4 0v3c0-3 4-3 4 0v10l3-3c3-2 5 1 3 3l-6 14z" fill="#d9a066"/>';

type Picture = [ground: string, picture: string];
const PICTURES = {
  healingPotion: ['#4a2326', bottle('#e2413b')],
  manaPotion: ['#1f2f52', bottle('#3f86f0')],
  ironBlade: ['#38444a', sword],
  thickHide: ['#4b3624', '<path d="M8 9l7 3h10l7-3-2 10 2 12-9 2-3 2-3-2-9-2 2-12z" fill="#b27a45"/>'],
  quickGloves: ['#36462f', glove],
  lightBoots: ['#30404a', boot('#a8794a')],
  glassCharm: ['#22395a', '<path d="M20 5v7" stroke="#d8c48a" stroke-width="3"/><path d="M20 11l9 11-9 13-9-13z" fill="#7cc4ff"/><path d="M20 11v24l-9-13z" fill="#b8e0ff"/>'],
  oxBelt: ['#4a2f22', '<rect x="3" y="15" width="34" height="10" rx="2" fill="#a3683a"/><rect x="14" y="11" width="12" height="18" rx="2" fill="#e0b84e"/><rect x="18" y="15" width="4" height="10" fill="#4a2f22"/>'],
  hunterBand: ['#263f33', '<circle cx="20" cy="22" r="11" fill="none" stroke="#5fc08a" stroke-width="5"/><path d="M20 4l6 7-6 6-6-6z" fill="#d6f5c9"/>'],
  giantHammer: ['#50301f', '<path d="M20 14v23" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/><rect x="6" y="5" width="28" height="14" rx="2" fill="#c3cad0"/><rect x="6" y="5" width="6" height="14" fill="#8f979e"/>'],
  hawkCloak: ['#1f4034', '<path d="M20 5c7 0 9 5 10 11l4 19-7-4-7 4-7-4-7 4 4-19C11 10 13 5 20 5z" fill="#3d9b73"/><path d="M20 5v26" stroke="#d6f5c9" stroke-width="2"/><circle cx="20" cy="11" r="3" fill="#e0b84e"/>'],
  threefoldRing: ['#3b3352', '<circle cx="20" cy="24" r="11" fill="none" stroke="#e0b84e" stroke-width="4"/><circle cx="10" cy="14" r="4.5" fill="#e2574b"/><circle cx="20" cy="10" r="4.5" fill="#5fc08a"/><circle cx="30" cy="14" r="4.5" fill="#6aa8f5"/>'],
  warmMoss: ['#33302a', '<circle cx="14" cy="24" r="9" fill="#5fae4b"/><circle cx="26" cy="25" r="8" fill="#4a9440"/><circle cx="20" cy="16" r="8" fill="#83c95f"/>'],
  splitter: ['#5a2f1d', '<path d="M19 6v29" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="M19 8c12-4 16 4 15 12-5-3-10-3-15 0zM19 8C7 4 3 12 4 20c5-3 10-3 15 0z" fill="#eef2f2"/>'],
  thirstingBlade: ['#561b2b', sword.replace('#e8eef0', '#ff6a6a')],
  stoneHeart: ['#3d3f44', heart('#b9bfc6')],
  deepRobe: ['#2a2358', '<path d="M15 6h10l9 28H6z" fill="#7a63e0"/><path d="M20 6v28" stroke="#e6d27a" stroke-width="3"/>'],
  galeStriders: ['#1f4b4a', `${boot('#5fd0c0')}<path d="M3 14h7M2 20h8M4 26h6" stroke="#d9fff8" stroke-width="2.5"/>`],
  hourglass: ['#33302a', hourglass],
  frostEdge: ['#1f4258', sword.replace('#e8eef0', '#9fe4ff')],
  stormRod: ['#22315e', '<path d="M11 35L25 15" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="M29 3l-9 12h6l-3 9 11-13h-7z" fill="#a4e6ff"/>'],
  hexKnife: ['#3a1f52', sword.replace('#e8eef0', '#cf9bff')],
  sageBand: ['#2a2f4a', '<circle cx="20" cy="23" r="11" fill="none" stroke="#8fa8ff" stroke-width="5"/><path d="M15 3h10l-5 6zM15 15h10l-5-6z" fill="#e0b84e"/>'],
} satisfies Partial<Record<ItemId, Picture>>;

/** Things from the grand shop look like their humbler kin, but framed in gold. */
const GRAND: Partial<Record<ItemId, keyof typeof PICTURES>> = {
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
  timelessCrown: 'sageBand',
};

export function itemIcon(id: ItemId): string {
  const like = GRAND[id];
  const [ground, picture] = PICTURES[like ?? (id as keyof typeof PICTURES)];
  const frame = like ? '<rect x="1.500" y="1.500" width="37" height="37" rx="4" fill="none" stroke="#e8c06a" stroke-width="3"/>' : '';
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="5" fill="${ground}"/>${picture}${frame}</svg>`;
}
