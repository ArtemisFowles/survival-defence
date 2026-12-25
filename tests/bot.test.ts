import { describe, expect, it } from 'vitest';
import { Bot, GUARDS, junctionOf, shoppingList } from '../src/client/bot';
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

  it('holds the junction at the top of the map when left alone', () => {
    const { world, hero, bot } = game('berserker');
    world.nextWaveIn = Infinity;
    const top = junctionOf(world.level);
    expect(top).toEqual({ x: world.level.width / 2, y: 460 });
    expect(play(world, bot, 60, () => distance(hero, top) < 170)).toBe(true);
    play(world, bot, 20);
    expect(distance(hero, top)).toBeLessThan(170);
  });

  it('goes to a shop when it has the gold, and back to the junction', () => {
    const { world, hero, bot } = game('berserker');
    world.nextWaveIn = Infinity;
    hero.gold = 5000;
    expect(play(world, bot, 90, () => hero.items.some((i) => i && stockOf(i.id) === 'middle'))).toBe(true);
    hero.gold = 0;
    expect(play(world, bot, 60, () => distance(hero, junctionOf(world.level)) < 170)).toBe(true);
  });

  it('guards the place it is sent to, until it is sent elsewhere', () => {
    const { world, hero, bot } = game('nightblade');
    world.nextWaveIn = Infinity;
    const [left, below] = [{ x: 400, y: 460 }, { x: world.level.width / 2, y: 1300 }];
    bot.guard(world, left);
    expect(play(world, bot, 60, () => distance(hero, left) < 80)).toBe(true);
    // Gold does not tempt it away at once, and a monster far off does not either.
    hero.gold = 5000;
    let furthest = 0;
    play(world, bot, 15, () => ((furthest = Math.max(furthest, distance(hero, left))), false));
    expect(furthest).toBeLessThan(GUARDS);
    hero.gold = 0;
    bot.guard(world, below);
    expect(play(world, bot, 60, () => distance(hero, below) < 80)).toBe(true);
    // Sent to the junction, it is its own master again.
    bot.guard(world, junctionOf(world.level));
    expect(bot.guarding).toBeNull();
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
