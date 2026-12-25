import type { HeroTypeId } from '../data/units';

/** What tells the heroes apart in pings, flags and the damage meter. */
export const HERO_COLOURS: Record<HeroTypeId, string> = {
  bulwark: '#6ea8ff',
  longshot: '#6ddc6a',
  berserker: '#ff5a47',
  nightblade: '#a873ff',
  stormcaller: '#4fe0ff',
  wildkeeper: '#b6e34a',
  wyrmsworn: '#ff9a3c',
  tidebreaker: '#28c7a8',
  duskhunter: '#ff5fa2',
  windlancer: '#f5e46b',
  frostweaver: '#d3ecff',
  soulbinder: '#f0b0ff',
};

/** A place someone points out, and who. */
export interface Ping {
  at: { x: number; y: number };
  colour: string;
  name: string;
  /** In thousandths of a second, on the page's own clock. */
  since: number;
}
export const PING_LASTS = 6000;
