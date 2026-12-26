import { ABILITIES, FLOW, MOST_FRENZY, type Ability, type AbilityId } from '../data/abilities';
import { HEROES } from '../data/units';
import { TICKS_PER_SECOND, type Hero, type Monster, type World } from '../rules/world';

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

/** Something holding a monster back, to be shown over it. */
export interface Trouble {
  name: string;
  text: string;
  /** Whose picture stands for it. Several abilities and items do the same thing, and it is the thing that counts. */
  ability: AbilityId;
  /** Endless for marks that never wear off. */
  secondsLeft: number;
  /** For something that builds up: how far it has. */
  count?: number;
}

const percent = (n: number) => `${Math.round(Math.abs(n) * 100)}%`;

/** Everything at work on a monster now, the gravest first, and last the marks that hero `me` has left on it. */
export function troubles(monster: Monster, me?: number): Trouble[] {
  const { stunnedFor, rootedFor, vulnerableFor, vulnerableTo, hamperedFor, hamperedTo, hamperedPace, slowedFor, slowedTo } = monster;
  const all: [ticks: number, name: string, ability: AbilityId, text: string][] = [
    [stunnedFor, 'Stunned', 'stomp', 'Cannot move or attack.'],
    [rootedFor, 'Held', 'roots', 'Cannot leave its place, but can still attack.'],
    [vulnerableFor, 'Exposed', 'mark', `Takes ${percent(vulnerableTo - 1)} more damage from everything.`],
    hamperedPace > 1
      ? [hamperedFor, 'Challenged', 'challenge', `Does ${percent(1 - hamperedTo)} less damage, but attacks ${percent(hamperedPace - 1)} faster.`]
      : [hamperedFor, 'Weakened', 'chains', `Does ${percent(1 - hamperedTo)} less damage.`],
    [slowedFor, 'Slowed', 'frost', `Moves ${percent(1 - slowedTo)} slower.`],
  ];
  const found: Trouble[] = all.filter(([ticks]) => ticks > 0).map(([ticks, name, ability, text]) => ({ name, ability, text, secondsLeft: ticks / TICKS_PER_SECOND }));
  const count = (me !== undefined && monster.frenzy?.[me]) || 0;
  if (count > 0) found.push({ name: 'Marked', ability: 'frenzy', text: `You attack it faster for each of ${count} mark${count > 1 ? 's' : ''}, of ${MOST_FRENZY} at most. They never wear off.`, secondsLeft: Infinity, count });
  return found;
}
