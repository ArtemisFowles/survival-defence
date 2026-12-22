import { describe, expect, it } from 'vitest';
import { LEVEL, type Level } from '../src/data/level';
import { HEROES, MONSTERS } from '../src/data/units';
import { distance } from '../src/rules/geometry';
import { fits } from '../src/rules/terrain';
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

function addMonster(world: World, x: number, y: number, nextPoint = 4): Monster {
  const monster: Monster = {
    id: world.nextId++,
    type: 'standard',
    x,
    y,
    health: M.health,
    cooldown: 0,
    nextPoint,
    lane: 0,
    detourSide: 1,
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
    const hero = placeHero(world, 200, 350);
    run(world, 1, [move(1000, 350)]);
    expect(hero.x).toBeCloseTo(200 + H.speed);
  });

  it('stops where it was told to', () => {
    const world = quietWorld();
    const hero = placeHero(world, 200, 350);
    run(world, 2, [move(300, 380)]);
    expect(hero).toMatchObject({ x: 300, y: 380, order: { type: 'idle' } });
  });

  it('ignores nonsense', () => {
    const world = quietWorld();
    const hero = placeHero(world, 200, 350);
    run(world, 1, [move(NaN, 350)]);
    expect(hero.x).toBe(200);
  });

  it('stop halts it at once', () => {
    const world = quietWorld();
    const hero = placeHero(world, 200, 350);
    run(world, 1, [move(1000, 350)]);
    const { x } = hero;
    run(world, 1, [{ type: 'stop', heroId: 1 }]);
    expect(hero.x).toBe(x);
  });

  it('does not stop to fight on a plain move', () => {
    const world = quietWorld();
    placeHero(world, 600, 350);
    addMonster(world, 560, 350);
    const events = run(world, 1, [move(900, 350)]);
    expect(events.some((e) => e.type === 'hit' && e.attackerId === 1)).toBe(false);
  });
});

describe('walls and blocking', () => {
  it('the path is five standard monsters wide', () => {
    expect(LEVEL.pathWidth).toBe(5 * 2 * M.radius);
  });

  it('the hero follows every bend to reach the far end, never touching a wall', () => {
    const world = quietWorld();
    const hero = world.heroes[0]!;
    step(world, [move(600, 40)]);
    for (let i = 0; i < toTicks(16); i++) {
      step(world);
      expect(fits(world.level, hero, H.radius)).toBe(true);
    }
    expect(hero).toMatchObject({ x: 600, y: 40 });
  });

  it('a click beyond a wall sends the hero to the nearest place it can stand', () => {
    const world = quietWorld();
    const hero = placeHero(world, 400, 350);
    run(world, 2, [move(400, 460)]);
    expect(hero.x).toBeCloseTo(400);
    expect(hero.y).toBeCloseTo(350 + LEVEL.pathWidth / 2 - H.radius);
  });

  it('the hero goes round a monster in the way, not through it', () => {
    const world = quietWorld();
    const hero = placeHero(world, 400, 350);
    const monster = addMonster(world, 500, 350);
    step(world, [move(700, 350)]);
    let ticks = 1;
    let closest = Infinity;
    while (hero.order.type === 'move' && ticks < 300) {
      step(world);
      ticks++;
      closest = Math.min(closest, distance(hero, monster));
    }
    expect(hero.x).toBe(700);
    expect(closest).toBeGreaterThanOrEqual(H.radius + M.radius - 0.01);
    expect(ticks).toBeLessThan(toTicks(2)); // 1.7 seconds with nothing in the way.
  });

  it('a full row of monsters blocks the path', () => {
    const world = quietWorld();
    const hero = placeHero(world, 400, 350);
    for (const y of [294, 322, 350, 378, 406]) addMonster(world, 520, y);
    run(world, 3, [move(900, 350)]);
    expect(hero.x).toBeLessThan(520);
  });

  it('a crowd stays inside the walls and never overlaps', () => {
    const world = createWorld(3);
    world.level = { ...LEVEL, trickle: { ...LEVEL.trickle, minGapSeconds: 0.6, maxGapSeconds: 1 } };
    const hero = world.heroes[0]!;
    hero.health = 99999;
    step(world, [move(600, 350)]);
    let most = 0;
    for (let i = 0; i < toTicks(60); i++) {
      step(world);
      if (i % 5) continue;
      const { monsters } = world;
      expect(monsters.every((m) => fits(world.level, m, M.radius))).toBe(true);
      let closest = Infinity;
      for (const a of monsters) {
        for (const b of monsters) if (a !== b) closest = Math.min(closest, distance(a, b));
      }
      expect(closest).toBeGreaterThan(M.radius * 2 - 0.5);
      most = Math.max(most, monsters.length);
    }
    expect(most).toBeGreaterThan(20);
  });
});

describe('damage', () => {
  it('hits at once, then once per attack interval, and the last blow counts as a kill', () => {
    const world = quietWorld();
    placeHero(world, 600, 350);
    const monster = addMonster(world, 640, 350);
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
    const hero = placeHero(world, 600, 350);
    addMonster(world, 640, 350).health = 9999;
    run(world, M.secondsPerAttack * 2);
    expect(hero.health).toBe(H.health - 2 * M.damage);
  });

  it('cannot be sped up by repeating the attack command', () => {
    const world = quietWorld();
    placeHero(world, 600, 350);
    const monster = addMonster(world, 640, 350);
    for (let i = 0; i < 20; i++) step(world, [{ type: 'attack', heroId: 1, targetId: monster.id }]);
    expect(monster.health).toBe(M.health - H.damage);
  });
});

describe('choosing fights', () => {
  it('an idle hero walks up to a nearby monster but does not wander far', () => {
    const world = quietWorld();
    const hero = placeHero(world, 600, 350);
    const monster = addMonster(world, 600 + H.noticeRange - 5, 350);
    step(world);
    expect(hero.x).toBeGreaterThan(600);
    monster.x = 1000;
    const { x } = hero;
    run(world, 1);
    expect(hero.x).toBe(x);
  });

  it('attack-move fights what it meets, then carries on', () => {
    const world = quietWorld();
    const hero = placeHero(world, 200, 350);
    addMonster(world, 400, 350);
    run(world, 10, [{ type: 'attackMove', heroId: 1, x: 700, y: 350 }]);
    expect(world.kills).toBe(1);
    expect(hero.x).toBe(700);
  });

  it('an attack order chases a distant monster and ignores nearer ones', () => {
    const world = quietWorld();
    placeHero(world, 200, 350);
    const near = addMonster(world, 250, 390);
    const far = addMonster(world, 600, 350);
    const events = run(world, 10, [{ type: 'attack', heroId: 1, targetId: far.id }]);
    const hits = events.flatMap((e) => (e.type === 'hit' && e.attackerId === 1 ? [e.targetId] : []));
    expect(hits.slice(0, 4)).toEqual([far.id, far.id, far.id, far.id]);
    expect(hits).toContain(near.id); // Deals with its pursuer afterwards.
  });
});

describe('monsters', () => {
  it('walk the whole path in any lane and leak once at the goal', () => {
    for (const lane of [-56, 0, 56]) {
      const world = quietWorld();
      world.heroes[0]!.respawnIn = 99999; // Out of the way.
      const start = LEVEL.path[0]!;
      addMonster(world, start.x - lane, start.y, 1).lane = lane;
      const events = run(world, 45);
      expect(world).toMatchObject({ leaks: 1, kills: 0, monsters: [] });
      expect(events.filter((e) => e.type === 'leak')).toHaveLength(1);
    }
  });

  it('fix on a hero who comes within range, but not through a wall', () => {
    const world = quietWorld();
    placeHero(world, 600, 350);
    const outside = addMonster(world, 600 - M.noticeRange - 10, 350);
    outside.nextPoint = 3; // Walking away.
    const inside = addMonster(world, 600, 350 + 50);
    step(world, [move(600, 351)]);
    expect(outside.mood.type).toBe('walk');
    expect(inside.mood.type).toBe('chase');

    const walled = quietWorld();
    walled.level = { ...QUIET, pathWidth: 200 }; // Thin walls, so range alone would reach.
    placeHero(walled, 400, 270);
    const behind = addMonster(walled, 400, 190, 2);
    step(walled, [{ type: 'stop', heroId: 1 }]);
    expect(behind.mood.type).toBe('walk');
  });

  it('keep chasing round bends long after the hero leaves their range', () => {
    const world = quietWorld();
    placeHero(world, 950, 350);
    const monster = addMonster(world, 880, 350);
    run(world, 15, [move(650, 590)]);
    expect(monster.mood.type).toBe('chase');
    expect(monster.y).toBeGreaterThan(500);
  });

  /** A hero that has just slipped out of range, too far off to be caught. */
  function lostHero(world: World) {
    const monster = addMonster(world, 700, 350);
    monster.mood = { type: 'chase', heroId: 1, lostFor: 0 };
    const hero = placeHero(world, 600, 40);
    return { hero, monster };
  }

  it('give up after 30 seconds out of range and carry on from where they are', () => {
    const world = quietWorld();
    const { monster } = lostHero(world);
    for (let i = 1; i < toTicks(M.giveUpSeconds); i++) {
      if (monster.x < 300) monster.x = 700; // Never lets it catch up.
      step(world);
      expect(monster.mood.type).toBe('chase');
    }
    const at = { x: monster.x, y: monster.y };
    step(world);
    expect(monster.mood.type).toBe('walk');
    expect(distance(monster, at)).toBeLessThan(M.speed / 30 + 0.01);
    run(world, 1);
    expect(monster.x).toBeGreaterThan(at.x); // Heading for the goal again.
  });

  it('start the 30 seconds afresh if the hero comes back into range', () => {
    const world = quietWorld();
    const { hero, monster } = lostHero(world);
    run(world, 2);
    expect(monster.mood).toMatchObject({ lostFor: 60 });
    placeHero(world, monster.x + 90, monster.y);
    step(world);
    expect(monster.mood).toMatchObject({ lostFor: 0 });
    expect(hero.respawnIn).toBe(0);
  });
});

describe('hero death', () => {
  function killHero(world: World) {
    const hero = placeHero(world, 600, 350);
    hero.health = 1;
    const monster = addMonster(world, 640, 350);
    const events = step(world);
    expect(events).toContainEqual({ type: 'heroDied', heroId: 1, x: 600, y: 350 });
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
    const { x } = monster;
    run(world, 2, [move(200, 350)]);
    expect(hero).toMatchObject({ x: 600, y: 350 });
    expect(monster.mood.type).toBe('walk');
    expect(monster.x).toBeGreaterThan(x); // Straight on from where it was.
  });
});

describe('the trickle', () => {
  it('starts on time and keeps to the gaps in the data', () => {
    const world = createWorld(7);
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
      run(world, 90, [{ type: 'attackMove', heroId: 1, x: 600, y: 350 }]);
      return world;
    };
    expect(play(5)).toEqual(play(5));
    expect(play(5)).not.toEqual(play(6));
  });
});
