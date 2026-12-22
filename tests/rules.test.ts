import { describe, expect, it } from 'vitest';
import { LEVEL, type Level } from '../src/data/level';
import { HEROES, MONSTERS } from '../src/data/units';
import { distance } from '../src/rules/geometry';
import { step } from '../src/rules/step';
import {
  createWorld,
  toTicks,
  type Command,
  type GameEvent,
  type Monster,
  type World,
} from '../src/rules/world';

const H = HEROES.melee;
const M = MONSTERS.standard;

/** A level where nothing spawns by itself, so each test sets up its own monsters. */
const QUIET: Level = { ...LEVEL, trickle: { ...LEVEL.trickle, firstAfterSeconds: 99999 } };

function quietWorld(): World {
  return createWorld(1, QUIET);
}

function addMonster(world: World, x: number, y: number, nextPoint = 1): Monster {
  const monster: Monster = {
    id: world.nextId++,
    type: 'standard',
    x,
    y,
    health: M.health,
    cooldown: 0,
    nextPoint,
    mood: { type: 'walk' },
  };
  world.monsters.push(monster);
  return monster;
}

function placeHero(world: World, x: number, y: number) {
  const hero = world.heroes[0]!;
  Object.assign(hero, { x, y, order: { type: 'idle', post: { x, y } } });
  return hero;
}

function run(world: World, seconds: number, commands: Command[] = []): GameEvent[] {
  const events = step(world, commands);
  for (let i = 1; i < toTicks(seconds); i++) events.push(...step(world));
  return events;
}

const move = (x: number, y: number): Command => ({ type: 'move', heroId: 1, x, y });

describe('hero movement', () => {
  it('covers its speed in pixels each second', () => {
    const world = quietWorld();
    const hero = placeHero(world, 100, 600);
    run(world, 1, [move(1000, 600)]);
    expect(hero.x).toBeCloseTo(100 + H.speed);
  });

  it('stops where it was told to', () => {
    const world = quietWorld();
    const hero = placeHero(world, 100, 600);
    run(world, 2, [move(200, 650)]);
    expect(hero).toMatchObject({ x: 200, y: 650, order: { type: 'idle' } });
  });

  it('is kept inside the map, and ignores nonsense', () => {
    const world = quietWorld();
    const hero = placeHero(world, 100, 600);
    run(world, 3, [move(-500, 600)]);
    expect(hero.x).toBe(H.radius);
    run(world, 1, [move(NaN, 600)]);
    expect(hero.x).toBe(H.radius);
  });

  it('stop halts it at once', () => {
    const world = quietWorld();
    const hero = placeHero(world, 100, 600);
    run(world, 1, [move(1000, 600)]);
    const { x } = hero;
    run(world, 1, [{ type: 'stop', heroId: 1 }]);
    expect(hero.x).toBe(x);
  });

  it('does not stop to fight on a plain move', () => {
    const world = quietWorld();
    placeHero(world, 600, 200);
    addMonster(world, 640, 200);
    const events = run(world, 1, [move(900, 200)]);
    expect(events.some((e) => e.type === 'hit' && e.attackerId === 1)).toBe(false);
  });
});

describe('damage', () => {
  it('hits at once, then once per attack interval, and the last blow counts as a kill', () => {
    const world = quietWorld();
    placeHero(world, 600, 200);
    const monster = addMonster(world, 630, 200);
    step(world);
    expect(monster.health).toBe(M.health - H.damage);
    run(world, H.secondsPerAttack - 0.1);
    expect(monster.health).toBe(M.health - H.damage);
    run(world, 0.1);
    expect(monster.health).toBe(M.health - 2 * H.damage);
    run(world, 2 * H.secondsPerAttack);
    expect(world.monsters).toHaveLength(0);
    expect(world).toMatchObject({ kills: 1, leaks: 0 });
  });

  it('monsters hit back at their own pace', () => {
    const world = quietWorld();
    const hero = placeHero(world, 600, 200);
    addMonster(world, 630, 200).health = 9999;
    run(world, M.secondsPerAttack * 2);
    expect(hero.health).toBe(H.health - 2 * M.damage);
  });

  it('cannot be sped up by repeating the attack command', () => {
    const world = quietWorld();
    placeHero(world, 600, 200);
    const monster = addMonster(world, 630, 200);
    for (let i = 0; i < 20; i++) step(world, [{ type: 'attack', heroId: 1, targetId: monster.id }]);
    expect(monster.health).toBe(M.health - H.damage);
  });
});

describe('choosing fights', () => {
  it('an idle hero walks up to a nearby monster but does not wander far', () => {
    const world = quietWorld();
    const hero = placeHero(world, 600, 200);
    const monster = addMonster(world, 600 + H.noticeRange - 5, 200);
    step(world);
    expect(hero.x).toBeGreaterThan(600);
    monster.x = 900;
    const { x } = hero;
    run(world, 1);
    expect(hero.x).toBe(x);
  });

  it('attack-move fights what it meets, then carries on', () => {
    const world = quietWorld();
    const hero = placeHero(world, 100, 650);
    addMonster(world, 300, 650);
    run(world, 10, [{ type: 'attackMove', heroId: 1, x: 500, y: 650 }]);
    expect(world.kills).toBe(1);
    expect(hero.x).toBe(500);
  });

  it('an attack order chases a distant monster and ignores nearer ones', () => {
    const world = quietWorld();
    placeHero(world, 100, 650);
    const near = addMonster(world, 150, 650);
    const far = addMonster(world, 500, 700);
    run(world, 7, [{ type: 'attack', heroId: 1, targetId: far.id }]);
    expect(far.health).toBe(0);
    expect(near.health).toBeGreaterThan(0);
  });
});

describe('monsters', () => {
  it('walk the whole path and leak once at the goal', () => {
    const world = quietWorld();
    placeHero(world, 50, 750);
    const start = LEVEL.path[0]!;
    addMonster(world, start.x, start.y);
    const length = LEVEL.path.slice(1).reduce((sum, p, i) => sum + distance(p, LEVEL.path[i]!), 0);
    run(world, length / M.speed - 0.5);
    expect(world.leaks).toBe(0);
    const events = run(world, 1);
    expect(world).toMatchObject({ leaks: 1, kills: 0, monsters: [] });
    expect(events.filter((e) => e.type === 'leak')).toHaveLength(1);
  });

  it('turn on a hero who comes close', () => {
    const world = quietWorld();
    placeHero(world, 400, 400);
    const monster = addMonster(world, 400, 310, 4);
    step(world, [move(400, 401)]);
    expect(monster.mood.type).toBe('fight');
    expect(monster.y).toBeGreaterThan(310);
  });

  it('return to the path when the hero gets away, and still reach the goal', () => {
    const world = quietWorld();
    placeHero(world, 400, 400);
    const monster = addMonster(world, 400, 310, 4);
    run(world, 5, [move(400, 750)]);
    expect(monster.mood.type).toBe('walk');
    expect(monster.y).toBeCloseTo(310);
    expect(monster.x).toBeGreaterThan(400);
    placeHero(world, 50, 750);
    run(world, 30);
    expect(world.leaks).toBe(1);
  });

  it('cannot be dragged away for ever', () => {
    const world = quietWorld();
    const hero = placeHero(world, 400, 400);
    const monster = addMonster(world, 400, 310, 4);
    let furthest = 0;
    for (let i = 0; i < toTicks(8); i++) {
      // Always just out of reach, always moving away.
      hero.y = Math.min(780, monster.y + 80);
      step(world, [move(400, 780)]);
      furthest = Math.max(furthest, monster.y - 310);
    }
    expect(furthest).toBeLessThan(M.chaseLimit + 5);
    expect(furthest).toBeGreaterThan(M.chaseLimit - 5);
  });

  it('spread out instead of stacking', () => {
    const world = quietWorld();
    placeHero(world, 50, 750);
    const a = addMonster(world, 400, 310, 4);
    const b = addMonster(world, 400, 310, 4);
    run(world, 2);
    expect(distance(a, b)).toBeGreaterThan(M.radius);
  });
});

describe('hero death', () => {
  function killHero(world: World) {
    const hero = placeHero(world, 600, 200);
    hero.health = 1;
    const monster = addMonster(world, 630, 200);
    const events = step(world);
    expect(events).toContainEqual({ type: 'heroDied', heroId: 1, x: 600, y: 200 });
    return { hero, monster };
  }

  it('returns to the goal at full health after the wait', () => {
    const world = quietWorld();
    const { hero } = killHero(world);
    run(world, LEVEL.heroRespawnSeconds - 0.1);
    expect(hero.health).toBe(0);
    run(world, 0.1);
    expect(hero).toMatchObject({ ...LEVEL.path.at(-1), health: H.health, respawnIn: 0 });
  });

  it('ignores commands while dead, and monsters go back to walking', () => {
    const world = quietWorld();
    const { hero, monster } = killHero(world);
    run(world, 2, [move(100, 100)]);
    expect(hero).toMatchObject({ x: 600, y: 200 });
    expect(monster.mood.type).toBe('walk');
  });
});

describe('the trickle', () => {
  it('starts on time and keeps to the gaps in the data', () => {
    const world = createWorld(7);
    placeHero(world, 50, 750);
    const { firstAfterSeconds, minGapSeconds, maxGapSeconds } = LEVEL.trickle;
    const spawnTicks: number[] = [];
    let lastId = world.nextId;
    while (spawnTicks.length < 40) {
      step(world);
      if (world.nextId > lastId) spawnTicks.push(world.tick);
      lastId = world.nextId;
    }
    expect(spawnTicks[0]).toBe(toTicks(firstAfterSeconds));
    const gaps = spawnTicks.slice(1).map((t, i) => t - spawnTicks[i]!);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(toTicks(minGapSeconds));
    expect(Math.max(...gaps)).toBeLessThanOrEqual(toTicks(maxGapSeconds));
    expect(new Set(gaps).size).toBeGreaterThan(5);
  });

  it('plays out identically from the same seed and commands', () => {
    const play = (seed: number) => {
      const world = createWorld(seed);
      run(world, 90, [{ type: 'attackMove', heroId: 1, x: 600, y: 310 }]);
      return world;
    };
    expect(play(5)).toEqual(play(5));
    expect(play(5)).not.toEqual(play(6));
  });
});
