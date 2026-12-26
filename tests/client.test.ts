import { describe, expect, it } from 'vitest';
import { ABILITIES, type Ability, type AbilityId } from '../src/data/abilities';
import { HEROES, type HeroTypeId } from '../src/data/units';
import { initials } from '../src/client/initials';
import { ALL_SOUNDS, layersOf, raindrops } from '../src/client/sound';
import { troubles, underWay } from '../src/client/underway';
import { step } from '../src/rules/step';
import { createWorld } from '../src/rules/world';

/** A hero with every ability learned and nothing to stop it casting. */
function ready(type: HeroTypeId) {
  const world = createWorld(1, undefined, undefined, type);
  world.nextWaveIn = Infinity;
  const hero = world.heroes[0]!;
  hero.level = 12;
  hero.abilities.forEach((a) => (a.rank = 1));
  hero.mana = 100;
  const cast = (slot: number) => step(world, [{ type: 'cast', heroId: 1, slot, x: hero.x, y: hero.y }]);
  return { world, hero, cast };
}

describe('the other players on a phone', () => {
  it('go by two letters, that tell two bots apart', () => {
    expect(['Bot 1', 'Bot 2', 'Anna', 'mary jane watson', 'J', ' '].map(initials)).toEqual(['B1', 'B2', 'AN', 'MW', 'J', '']);
  });
});

describe('what is at work on a hero', () => {
  it('is nothing to begin with, and Blood rage once cast, until it runs out', () => {
    const { world, hero, cast } = ready('berserker');
    expect(underWay(world, hero)).toEqual([]);
    cast(2);
    const [rage] = underWay(world, hero);
    expect(rage).toMatchObject({ ability: 'bloodrage' });
    expect(rage!.secondsLeft).toBeCloseTo(7, 0);
    for (let i = 0; i < 30 * 5; i++) step(world);
    expect(underWay(world, hero)[0]!.secondsLeft).toBeCloseTo(2, 0);
    for (let i = 0; i < 30 * 3; i++) step(world);
    expect(underWay(world, hero)).toEqual([]);
  });

  // Every ability that gives a buff or a shield, or goes along with its hero.
  const lasting = (Object.keys(HEROES) as HeroTypeId[]).flatMap((type) =>
    HEROES[type].abilities.flatMap((id, slot) => {
      const { buff, shield, pulses }: Ability = ABILITIES[id as AbilityId];
      return buff || shield || pulses?.follows ? [[id, type, slot] as const] : [];
    }),
  );
  it.each(lasting)('shows %s, from %s', (id, type, slot) => {
    const { world, hero, cast } = ready(type);
    hero.mana = 1000;
    cast(slot);
    const shown = underWay(world, hero);
    expect(shown.filter((u) => u.ability === id)).toHaveLength(1);
    expect(shown[0]!.share).toBeGreaterThan(0.9);
  });

  it('counts a run of casts', () => {
    const { world, hero, cast } = ready('frostweaver');
    hero.mana = 1000;
    cast(0);
    cast(1);
    expect(underWay(world, hero)).toMatchObject([{ ability: 'gathering', count: 2 }]);
  });
});

describe('what is at work on a monster', () => {
  it('tells that Challenge makes it hit half as hard but half as often again, for seven seconds', () => {
    const { world, hero, cast } = ready('wyrmsworn');
    world.nextWaveIn = 1;
    step(world);
    const monster = world.monsters[0]!;
    expect(troubles(monster)).toEqual([]);
    Object.assign(monster, { x: hero.x + 60, y: hero.y });
    cast(1);
    const [challenged] = troubles(monster);
    expect(challenged).toMatchObject({ name: 'Challenged', text: 'Does 50% less damage, but attacks 50% faster.' });
    expect(challenged!.secondsLeft).toBeCloseTo(7, 0);
    Object.assign(monster, { slowedFor: 30, slowedTo: 0.6 });
    expect(troubles(monster).map((t) => t.text)).toContain('Moves 40% slower.');
    // Marks are shown only to whoever left them.
    monster.frenzy = { 1: 3 };
    expect(troubles(monster, 1).at(-1)).toMatchObject({ name: 'Marked', count: 3 });
    expect(troubles(monster, 2).some((t) => t.name === 'Marked')).toBe(false);
  });
});

describe('sounds', () => {
  it('there is one for every ability that is cast', () => {
    for (const id of Object.keys(ABILITIES) as AbilityId[]) {
      expect([id, layersOf(id).length > 0]).toEqual([id, !(ABILITIES[id] as Ability).passive]);
    }
  });

  it('rain is a few short drops, never noise', () => {
    for (let i = 0; i < 50; i++) {
      const drops = raindrops();
      expect(drops.length).toBeLessThan(8);
      expect(drops.every((d) => d.wave !== 'noise' && d.lasts < 0.1 && d.loud < 0.06)).toBe(true);
    }
  });

  it('are made of numbers a browser accepts', () => {
    expect(new Set(ALL_SOUNDS).size).toBe(ALL_SOUNDS.length);
    for (const { from, to = from, lasts, loud, after = 0 } of ALL_SOUNDS.flatMap(layersOf)) {
      expect(Math.min(from, to, lasts, loud)).toBeGreaterThan(0);
      expect(loud).toBeLessThanOrEqual(1);
      expect(after + lasts).toBeLessThan(5);
    }
  });
});
