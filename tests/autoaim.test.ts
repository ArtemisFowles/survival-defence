import { describe, expect, it } from 'vitest';
import { autoAim, autoHelp, wouldHit } from '../src/client/autoaim';
import { HEROES, type HeroTypeId, type MonsterTypeId } from '../src/data/units';
import { abilityIn } from '../src/rules/abilities';
import { distance } from '../src/rules/geometry';
import { monsterStats } from '../src/rules/stats';
import { step } from '../src/rules/step';
import { createWorld, type Hero, type World } from '../src/rules/world';

/** A hero in the middle of the long corridor, with everything learned, and monsters that far from it. */
function scene(type: HeroTypeId, monsters: [dx: number, dy: number, type?: MonsterTypeId][]) {
  const world = createWorld(1, undefined, undefined, type);
  step(world, [{ type: 'testWave', heroId: 1, wave: 2 }]);
  const pattern = world.monsters[0]!;
  world.spawning = [];
  world.nextWaveIn = Infinity;
  const hero = world.heroes[0]!;
  const at = { x: world.level.width / 2, y: 960 };
  Object.assign(hero, { ...at, level: 12, mana: 9999, order: { type: 'idle', post: at } });
  for (const a of hero.abilities) a.rank = 1;
  world.monsters = monsters.map(([dx, dy, kind = 'standard']) => {
    const monster = { ...structuredClone(pattern), id: world.nextId++, type: kind, x: at.x + dx, y: at.y + dy };
    return { ...monster, health: monsterStats(monster).health };
  });
  return { world, hero };
}

function aim(world: World, hero: Hero, slot: number) {
  const aimed = autoAim(world, hero, slot);
  if ('problem' in aimed) throw new Error(aimed.problem);
  return aimed;
}
const slotOf = (type: HeroTypeId, id: string) => HEROES[type].abilities.indexOf(id as never);

const CROWD: [number, number][] = [[-90, 200], [-60, 240], [-30, 200], [0, 230], [60, -120]];

describe('abilities that aim themselves', () => {
  it.each([
    ['longshot', 'frost'],
    ['longshot', 'volley'],
    ['bulwark', 'quake'],
    ['frostweaver', 'icelance'],
    ['frostweaver', 'glacier'],
    ['stormcaller', 'fork'],
    ['soulbinder', 'soulburst'],
  ] as const)('%s sends %s where no other place would hit more', (type, id) => {
    const { world, hero } = scene(type, CROWD);
    const slot = slotOf(type, id);
    const found = abilityIn(hero, slot)!;
    const { at } = aim(world, hero, slot);
    const hit = wouldHit(world, hero, found, at).length;
    const pointedAt = world.monsters.filter((m) => distance(m, hero) <= found.ability.castRange!).map((m) => wouldHit(world, hero, found, m).length);
    expect(hit).toBeGreaterThanOrEqual(Math.max(...pointedAt));
    expect(hit).toBeGreaterThanOrEqual(3);
  });

  it('every aimed ability of every hero goes off at once, without walking there first', () => {
    for (const type of Object.keys(HEROES) as HeroTypeId[]) {
      HEROES[type].abilities.forEach((id, slot) => {
        const { world, hero } = scene(type, CROWD);
        const { ability } = abilityIn(hero, slot)!;
        if (ability.passive) return;
        const { at, targetId } = aim(world, hero, slot);
        step(world, [{ type: 'cast', heroId: 1, slot, ...at, ...(targetId !== undefined && { targetId }) }]);
        expect(hero.order.type, id).not.toBe('cast');
        expect(hero.abilities[slot]!.cooldown > 0 || hero.holding !== null || ability.cooldownSeconds === 0, id).toBe(true);
      });
    }
  });

  it('a boss counts for more than a few others, and is the one an ability for a single monster goes to', () => {
    const near: [number, number, MonsterTypeId?][] = [[-90, 250], [-60, 250], [-30, 250], [60, -300, 'overlord']];
    const frost = scene('longshot', near);
    const boss = frost.world.monsters[3]!;
    expect(distance(aim(frost.world, frost.hero, slotOf('longshot', 'frost')).at, boss)).toBeLessThan(125 + 38);
    const { world, hero } = scene('duskhunter', near);
    expect(aim(world, hero, slotOf('duskhunter', 'heartseeker')).targetId).toBe(world.monsters[3]!.id);
  });

  it('leaps go the way the hero is heading, and only into the crowd when it stands still', () => {
    const { world, hero } = scene('berserker', CROWD);
    const slot = slotOf('berserker', 'leap');
    expect(aim(world, hero, slot).at.y).toBeGreaterThan(hero.y + 80);
    const away = { x: hero.x, y: hero.y - 300 };
    hero.order = { type: 'move', to: away };
    expect(aim(world, hero, slot).at).toEqual(away);
  });

  it('a blink leads away from what is near, unless the hero is heading somewhere', () => {
    const { world, hero } = scene('stormcaller', [[0, 100], [20, 120]]);
    const slot = slotOf('stormcaller', 'blink');
    expect(aim(world, hero, slot).at.y).toBeLessThan(hero.y - 300);
    hero.order = { type: 'move', to: { x: hero.x, y: hero.y + 250 } };
    expect(aim(world, hero, slot).at.y).toBe(hero.y + 250);
  });

  it('nothing is wasted when nobody is in range', () => {
    const { world, hero } = scene('longshot', [[0, 900]]);
    expect(autoAim(world, hero, slotOf('longshot', 'frost'))).toEqual({ problem: 'No monsters in range' });
  });

  it('healing always reaches the hero who casts it', () => {
    const { world, hero } = scene('wildkeeper', CROWD);
    hero.health = 1;
    const slot = slotOf('wildkeeper', 'regrowth');
    expect(distance(aim(world, hero, slot).at, hero)).toBeLessThanOrEqual(130);
  });

  it('the helper looks near the hero first, and anywhere if nothing is there', () => {
    const { world, hero } = scene('bulwark', [[0, 200], [0, 800], [20, 800], [40, 800]]);
    const near = autoHelp(world, hero, 2);
    expect(near).toEqual({ at: { x: hero.x, y: hero.y + 200 } });
    world.monsters.shift();
    const far = autoHelp(world, hero, 2);
    expect('at' in far && far.at.y).toBe(hero.y + 800);
  });

  it('is quick enough not to be felt, in the largest crowds', () => {
    const crowd = Array.from({ length: 180 }, (_, i): [number, number] => [(i % 14) * 18 - 120, Math.floor(i / 14) * 30 - 200]);
    const { world, hero } = scene('frostweaver', crowd);
    const start = performance.now();
    for (const slot of [0, 3]) aim(world, hero, slot);
    expect(performance.now() - start).toBeLessThan(250);
  });
});
