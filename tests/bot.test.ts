import { describe, expect, it } from 'vitest';
import { Bot, HELPS_FOR, shoppingList } from '../src/client/bot';
import { HEROES, type HeroTypeId } from '../src/data/units';
import { distance } from '../src/rules/geometry';
import { stockOf } from '../src/rules/items';
import { step } from '../src/rules/step';
import { createWorld, toTicks, type World } from '../src/rules/world';

/** A player who does nothing, and a bot. */
function game(type: HeroTypeId) {
  const world = createWorld(1, undefined, undefined, ['bulwark', type]);
  return { world, player: world.heroes[0]!, hero: world.heroes[1]!, bot: new Bot(2, 0, type) };
}

function play(world: World, bot: Bot, seconds: number, until: () => boolean = () => false): boolean {
  for (let t = 0; t < toTicks(seconds); t++) {
    step(world, bot.think(world));
    if (until()) return true;
  }
  return false;
}

describe('a bot', () => {
  it.each(Object.keys(HEROES) as HeroTypeId[])('knows what to buy for %s, from every shop', (type) => {
    const list = shoppingList(type);
    expect(list).not.toContain(undefined);
    expect(new Set(list.map(stockOf))).toEqual(new Set(['basic', 'middle', 'grand']));
  });

  it('learns, fights, uses abilities and earns gold by itself', { timeout: 20_000 }, () => {
    const { world, hero, bot } = game('stormcaller');
    let casts = 0;
    for (let t = 0; t < toTicks(150); t++) casts += step(world, bot.think(world)).filter((e) => e.type === 'cast' && e.heroId === 2).length;
    expect(hero.abilities.some((a) => a.rank > 0)).toBe(true);
    expect(casts).toBeGreaterThan(0);
    expect(world.kills).toBeGreaterThan(5);
  });

  it('walks to a shop to buy there, and comes back', () => {
    const { world, hero, bot } = game('berserker');
    world.nextWaveIn = Infinity;
    hero.gold = 5000;
    const start = { x: hero.x, y: hero.y };
    expect(play(world, bot, 60, () => hero.items.some((i) => i && stockOf(i.id) === 'middle'))).toBe(true);
    expect(distance(hero, start)).toBeGreaterThan(500);
    hero.gold = 0;
    expect(play(world, bot, 30, () => distance(hero, start) < 260)).toBe(true);
  });

  it('comes when called, for a while', () => {
    const { world, player, hero, bot } = game('nightblade');
    world.nextWaveIn = Infinity;
    Object.assign(player, { x: world.level.width / 2, y: 700 });
    player.order = { type: 'idle', post: { x: player.x, y: player.y } };
    bot.call(world, player.id);
    expect(play(world, bot, HELPS_FOR / toTicks(1) - 1, () => distance(hero, player) < 250)).toBe(true);
    expect(play(world, bot, 40, () => !bot.isHelping(world) && distance(hero, player) > 800)).toBe(true);
  });

  it('does nothing while its hero is dead, apart from learning', () => {
    const { world, hero, bot } = game('longshot');
    hero.respawnIn = 100;
    for (let t = 0; t < 12; t++) {
      world.tick = t;
      expect(bot.think(world).every((c) => c.type === 'learn')).toBe(true);
    }
  });
});
