import { ABILITIES, FLOW, type Ability, type AbilityId } from '../data/abilities';
import { HEROES } from '../data/units';
import { TICKS_PER_SECOND, type Hero, type World } from '../rules/world';

/** Something at work on a hero for a while, to be shown as a small picture. */
export interface UnderWay {
  ability: AbilityId;
  secondsLeft: number;
  /** How much of its time is left, from 1 to 0. */
  share: number;
  /** For something that builds up: how far it has. */
  count?: number;
}

/** Everything at work on a hero now: buffs, a shield, what goes along with it, and a run of casts. */
export function underWay(world: Pick<World, 'zones'>, hero: Hero): UnderWay[] {
  const found: UnderWay[] = [];
  const add = (ability: AbilityId, ticks: number, whole: number, count?: number) => {
    const secondsLeft = ticks / TICKS_PER_SECOND;
    if (ticks > 0 && !found.some((f) => f.ability === ability)) found.push({ ability, secondsLeft, share: Math.min(1, secondsLeft / whole), count });
  };
  for (const { ability, rank, ticksLeft } of hero.buffs) add(ability, ticksLeft, (ABILITIES[ability] as Ability).buff!.seconds[rank]!);
  const own = HEROES[hero.type].abilities as AbilityId[];
  if (hero.shield > 0) {
    const id = own.find((ability) => (ABILITIES[ability] as Ability).shield);
    if (id) add(id, hero.shieldFor, (ABILITIES[id] as Ability).shield!.seconds);
  }
  for (const zone of world.zones) {
    const { pulses }: Ability = ABILITIES[zone.ability];
    if (zone.follows && zone.heroId === hero.id && pulses) {
      add(zone.ability, Math.max(0, zone.pulsesLeft - 1) * zone.ticksBetween + zone.nextPulseIn, (pulses.count - 1) * pulses.everySeconds);
    }
  }
  if (hero.flow.casts > 0) {
    const id = own.find((ability) => (ABILITIES[ability] as Ability).passive?.[0]?.flow);
    if (id) add(id, hero.flow.ticksLeft, FLOW.seconds, hero.flow.casts);
  }
  return found;
}
