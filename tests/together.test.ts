import { describe, expect, it } from 'vitest';
import { LEVEL } from '../src/data/level';
import { extraHealth, TOGETHER, WAVES } from '../src/data/waves';
import { MONSTERS, type HeroTypeId } from '../src/data/units';
import { step } from '../src/rules/step';
import { asin, atan2, cos, sin } from '../src/rules/trig';
import { createWorld, type World } from '../src/rules/world';

const FOUR: HeroTypeId[] = ['bulwark', 'longshot', 'stormcaller', 'bulwark'];
const listed = (wave: number) => Object.values(WAVES[wave - 1]!.monsters).reduce((a, b) => a + b, 0);

function run(world: World, seconds: number) {
  for (let i = 0; i < seconds * 30; i++) step(world);
}

describe('several players', () => {
  it('each has a hero, side by side at the goal, with more lives between them', () => {
    const world = createWorld(1, undefined, undefined, FOUR);
    expect(world.heroes.map((h) => [h.id, h.type])).toEqual(FOUR.map((type, i) => [i + 1, type]));
    expect(new Set(world.heroes.map((h) => h.x)).size).toBe(4);
    expect(world.lives).toBe(LEVEL.lives + 3 * LEVEL.livesPerExtraPlayer);
    expect(world.nextId).toBe(5);
  });

  it.each([1, 2, 3, 4])('waves for %i players bring more monsters, and the next starts no later', (players) => {
    const world = createWorld(1, undefined, undefined, FOUR.slice(0, players));
    run(world, 10.1);
    const [coming] = world.spawning;
    const came = coming!.left.length + world.monsters.length;
    expect(Math.abs(came - listed(1) * TOGETHER.crowd[players - 1]!)).toBeLessThanOrEqual(1);
    expect(world.monsters[0]!.hardiness).toBe(TOGETHER.health[players - 1]);
    expect(world.nextWaveIn / 30).toBeCloseTo((listed(1) - 1) * WAVES[0]!.secondsBetween + 20, 0);
  });

  it.each([1, 4])('a boss comes alone for %i, with health and pay to match', (players) => {
    const world = createWorld(1, undefined, undefined, FOUR.slice(0, players));
    step(world, [{ type: 'testWave', heroId: 1, wave: 10 }]);
    const [boss, ...others] = world.monsters;
    expect([boss!.type, others.length, world.spawning.length]).toEqual(['overlord', 0, 0]);
    expect(boss!.hardiness).toBeCloseTo(extraHealth(10) * TOGETHER.bossHealth[players - 1]!);
    Object.assign(world.heroes[0]!, { x: boss!.x, y: boss!.y + 60, order: { type: 'attack', targetId: boss!.id } });
    boss!.health = 1;
    run(world, 1);
    const pay = (MONSTERS.overlord.gold * WAVES[9]!.reward * TOGETHER.crowd[players - 1]!) / players;
    for (const hero of world.heroes) expect(hero.gold).toBeCloseTo(pay);
  });

  it('waves overlap from both sides, but not for one player', () => {
    for (const players of [1, 2]) {
      const world = createWorld(1, undefined, undefined, FOUR.slice(0, players));
      world.lives = 1e6;
      let most = 0;
      for (let i = 0; i < 30 * 120; i++) {
        step(world);
        most = Math.max(most, world.spawning.length);
      }
      expect(most).toBe(players);
      if (players > 1) expect(new Set(world.spawning.map((s) => s.wave % 2)).size).toBe(world.spawning.length);
    }
  });

  it('a kill pays everyone the same share, whoever made it', () => {
    const world = createWorld(1, undefined, undefined, ['bulwark', 'longshot']);
    run(world, 10.1);
    const monster = world.monsters[0]!;
    world.monsters = [monster];
    world.spawning = [];
    Object.assign(world.heroes[0]!, { x: monster.x, y: monster.y + 30, order: { type: 'attack', targetId: monster.id } });
    monster.health = 1;
    run(world, 1);
    expect(world.heroes.map((h) => h.gold)).toEqual([MONSTERS[monster.type].gold / 2, MONSTERS[monster.type].gold / 2]);
    expect(world.heroes[1]!.experience).toBe(MONSTERS[monster.type].experience / 2);
  });

  it('a player who leaves takes their hero along, but the last hero stays', () => {
    const world = createWorld(1, undefined, undefined, ['bulwark', 'longshot']);
    step(world, [{ type: 'leave', heroId: 1 }]);
    expect(world.heroes.map((h) => h.id)).toEqual([2]);
    step(world, [{ type: 'leave', heroId: 2 }]);
    expect(world.heroes).toHaveLength(1);
  });
});

it('our own sines and angles agree with those of Math', () => {
  for (let i = -400; i <= 400; i++) {
    const a = i * 0.0317;
    expect(Math.abs(sin(a) - Math.sin(a))).toBeLessThan(1e-14);
    expect(Math.abs(cos(a) - Math.cos(a))).toBeLessThan(1e-14);
    for (const x of [-3, -0.4, 0, 0.7, 250]) expect(Math.abs(atan2(a, x) - Math.atan2(a, x))).toBeLessThan(1e-14);
    expect(Math.abs(asin(i / 400) - Math.asin(i / 400))).toBeLessThan(1e-14);
  }
});
