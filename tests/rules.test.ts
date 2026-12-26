import { describe, expect, it } from 'vitest';
import { ABILITIES, type Ability } from '../src/data/abilities';
import { HELPER } from '../src/data/helper';
import { SUMMONS } from '../src/data/summons';
import { ITEMS, RETURN_SECONDS, type Item, type ItemId } from '../src/data/items';
import { LEVEL, type Level } from '../src/data/level';
import { experienceForNextLevel } from '../src/data/levelling';
import { guardStats, heroStats, monsterStats } from '../src/rules/stats';
import { HEROES, MONSTERS, type HeroTypeId, type MonsterTypeId } from '../src/data/units';
import { extraHealth, setOf, WAVE_TIMING, WAVES, type Wave } from '../src/data/waves';
import { cooldownOf, abilityIn, burnAround, canSend, whyNotCast } from '../src/rules/abilities';
import { gainExperience, hurtMonster, provoke } from '../src/rules/combat';
import { distance } from '../src/rules/geometry';
import { nearestFit, fits, lanePoint } from '../src/rules/terrain';
import { activeOnHit, fullPrice, partsOf, priceFor, sellPrice, shopNear, spoilsFor, stockOf, whyNotBuy } from '../src/rules/items';
import { step } from '../src/rules/step';
import {
  createWorld,
  goalOf,
  toTicks,
  type Command,
  type GameEvent,
  type Hero,
  type Monster,
  type World,
} from '../src/rules/world';

const H = heroStats({ type: 'bulwark', level: 1, items: [] });
const H2 = heroStats({ type: 'bulwark', level: 2, items: [] });
const ARCHER = heroStats({ type: 'longshot', level: 1, items: [] });
const M = MONSTERS.standard;
/** What gets through the armour that close fighters have by themselves. */
const GETS_BY = 100 / 120;
const GUARD = SUMMONS.guard;
/** What an ability's numbers come to for a hero at level 1. */
const powered = (hero: typeof H, amount: number) => Math.round(amount * (1 + hero.abilityPower));

/** The health of a whole wave. */
const worth = (w: Wave) =>
  Object.entries(w.monsters).reduce(
    (sum, [type, n]) => sum + n * MONSTERS[type as MonsterTypeId].health * w.strength,
    0,
  );

/** Fixed ground for tests, so redrawing the real map does not break them. */
const GROUND: Level = {
  ...LEVEL,
  pathWidth: 140,
  width: 1200,
  height: 800,
  yards: [],
  teleports: [],
  shops: [{ x: 600, y: 590, range: 200, stock: 'basic' }],
  routes: [
    [
      { x: 600, y: -30 },
      { x: 600, y: 110 },
      { x: 150, y: 110 },
      { x: 150, y: 350 },
      { x: 1050, y: 350 },
      { x: 1050, y: 590 },
      { x: 600, y: 590 },
      { x: 600, y: 710 },
    ],
  ],
};

function quietWorld(): World {
  const world = createWorld(1, GROUND);
  world.nextWaveIn = Infinity; // Nothing appears by itself; tests add their own monsters.
  return world;
}

function addMonster(world: World, x: number, y: number, nextPoint = 4): Monster {
  const monster: Monster = {
    id: world.nextId++,
    type: 'standard',
    wave: 1,
    strength: 1,
    hardiness: 1,
    x,
    y,
    health: M.health,
    cooldown: 0,
    route: 0,
    nextPoint,
    lane: 0,
    detourSide: 1,
    mood: { type: 'walk' },
    stunnedFor: 0,
    slowedFor: 0,
    slowedTo: 1,
    hamperedFor: 0,
    hamperedTo: 1,
    hamperedPace: 1,
    heldUp: 0,
    vulnerableFor: 0,
    vulnerableTo: 1,
    rootedFor: 0,
    pulledBy: null,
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
    expect(events.some((e) => e.type === 'attack' && e.attackerId === 1)).toBe(false);
  });
});

describe('walls and blocking', () => {
  it('the path is ten standard monsters wide', () => {
    expect(LEVEL.pathWidth).toBe(10 * 2 * M.radius);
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
    expect(hero.y).toBeCloseTo(350 + GROUND.pathWidth / 2 - H.radius);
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

  it('a crowd stays inside the walls and seldom overlaps', () => {
    const world = createWorld(3, GROUND, [
      { monsters: { standard: 70 }, secondsBetween: 0.8, strength: 1, reward: 1 },
    ]);
    const hero = world.heroes[0]!;
    hero.health = 99999;
    step(world, [move(600, 350)]);
    let most = 0;
    let seen = 0;
    let overlapping = 0;
    for (let i = 0; i < toTicks(60); i++) {
      step(world);
      if (i % 5) continue;
      const { monsters } = world;
      expect(monsters.every((m) => fits(world.level, m, M.radius))).toBe(true);
      seen += monsters.length;
      // Only one held up by the others for a while pushes through them.
      overlapping += monsters.filter((a) => monsters.some((b) => a !== b && distance(a, b) < M.radius * 2 - 0.5)).length;
      most = Math.max(most, monsters.length);
    }
    expect(most).toBeGreaterThan(20);
    expect(overlapping / seen).toBeLessThan(0.1);
  });
});

describe('damage', () => {
  it('hits at once, then once per attack interval, and the last blow counts as a kill', () => {
    const world = quietWorld();
    placeHero(world, 600, 350);
    const monster = addMonster(world, 640, 350);
    monster.health = 80;
    step(world);
    expect(monster.health).toBe(80 - H.damage);
    run(world, H.secondsPerAttack - 0.1);
    expect(monster.health).toBe(80 - H.damage);
    run(world, 0.1);
    expect(monster.health).toBe(80 - 2 * H.damage);
    run(world, 2 * H.secondsPerAttack);
    expect(world.monsters).toHaveLength(0);
    expect(world).toMatchObject({ kills: 1, leaks: 0 });
  });

  it('monsters hit back at their own pace', () => {
    const world = quietWorld();
    const hero = placeHero(world, 600, 350);
    addMonster(world, 640, 350).health = 9999;
    run(world, M.secondsPerAttack * 2);
    expect(hero.health).toBeCloseTo(H.health - 2 * M.damage * GETS_BY);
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
    far.health = H.damage * 4; // Enough for four blows.
    const events = run(world, 10, [{ type: 'attack', heroId: 1, targetId: far.id }]);
    const hits = events.flatMap((e) => (e.type === 'attack' && e.attackerId === 1 ? [e.targetId] : []));
    expect(hits.slice(0, 4)).toEqual([far.id, far.id, far.id, far.id]);
    expect(hits).toContain(near.id); // Deals with its pursuer afterwards.
  });
});

describe('monsters', () => {
  it('walk the whole path in any lane and leak once at the goal', () => {
    for (const lane of [-56, 0, 56]) {
      const world = quietWorld();
      world.heroes[0]!.respawnIn = 99999; // Out of the way.
      const start = GROUND.routes[0]![0]!;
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
    walled.level = { ...GROUND, pathWidth: 200 }; // Thin walls, so range alone would reach.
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
    monster.mood = { type: 'chase', targetId: 1, lostFor: 0 };
    const hero = placeHero(world, 600, 40);
    return { hero, monster };
  }

  /** Two heroes, and a monster fixed on the first, who can be neither hurt nor caught. */
  function shared() {
    const world = createWorld(1, GROUND, undefined, ['bulwark', 'longshot']);
    world.nextWaveIn = Infinity;
    const [tank, other] = world.heroes as [Hero, Hero];
    for (const hero of world.heroes) Object.assign(hero, { health: 1e6, cooldown: 1e6 });
    const put = (hero: Hero, x: number, y: number) => Object.assign(hero, { x, y, order: { type: 'idle', post: { x, y } } });
    const monster = addMonster(world, 700, 350);
    monster.health = 1e6;
    monster.mood = { type: 'chase', targetId: tank.id, lostFor: 0 };
    const target = () => (monster.mood.type === 'chase' ? monster.mood.targetId : null);
    return { world, tank, other, monster, put, target };
  }

  it('stay on a hero who is in range, however close another comes', () => {
    const { world, tank, other, put, target } = shared();
    put(tank, 820, 350);
    put(other, 700, 390);
    for (let i = 0; i < toTicks(8); i++) {
      step(world);
      expect(target()).toBe(tank.id);
    }
  });

  it('go for the closest hero in range once theirs has been away for 3 seconds', () => {
    const { world, tank, other, monster, put, target } = shared();
    put(tank, 600, 40);
    put(other, 760, 350);
    for (let i = 1; i < toTicks(3); i++) {
      Object.assign(monster, { x: 700, y: 350 });
      step(world);
      expect(target()).toBe(tank.id);
    }
    step(world);
    expect(target()).toBe(other.id);
  });

  it('take someone they can reach once others have kept them from their target for a second and a half', () => {
    for (const type of ['overlord', 'standard'] as const) {
      const { world, tank, other, monster, put, target } = shared();
      Object.assign(monster, { type, x: 700, y: 350, health: 1e6 });
      const { radius, attackRange } = MONSTERS[type];
      // The tank stands in the way, and is well able to take it.
      put(tank, 700 - radius - HEROES[tank.type].radius - attackRange / 2, 350);
      put(other, 560, 350);
      Object.assign(tank, { cooldown: 1e6 });
      monster.mood = { type: 'chase', targetId: other.id, lostFor: 0 };
      const pin = () => Object.assign(monster, { x: 700 + (world.tick % 2), y: 350 });
      for (let i = 0; i < toTicks(1.5); i++) {
        pin();
        step(world);
        expect(target()).toBe(other.id);
      }
      pin();
      const { health } = tank;
      run(world, 0.2);
      expect(target()).toBe(tank.id);
      expect(tank.health).toBeLessThan(health);
    }
  });

  it('keep after their target if nobody else is in reach, or while they are getting on', () => {
    const { world, tank, other, monster, put, target } = shared();
    put(tank, 700, 60);
    put(other, 560, 350);
    Object.assign(monster, { x: 700, y: 350 });
    monster.mood = { type: 'chase', targetId: other.id, lostFor: 0 };
    for (let i = 0; i < toTicks(4); i++) {
      Object.assign(monster, { x: 700, y: 350 });
      step(world);
      expect(target()).toBe(other.id);
    }
  });

  it('turn on whoever hurts them from afar, but only once their hero has been away', () => {
    const { tank, other, monster, target } = shared();
    provoke(monster, other);
    expect(target()).toBe(tank.id);
    monster.mood = { type: 'chase', targetId: tank.id, lostFor: 0, awayFor: toTicks(3) };
    provoke(monster, other);
    expect(target()).toBe(other.id);
  });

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
    expect(hero).toMatchObject({ ...GROUND.routes[0]!.at(-1), health: H.health, respawnIn: 0 });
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

describe('the real map', () => {
  function emptyMap(): World {
    const world = createWorld(1);
    world.nextWaveIn = Infinity;
    return world;
  }
  const ends = LEVEL.routes[0]!;
  const fork = ends[4]!;
  const meeting = ends[7]!;

  it('both routes are equally long, and share a corridor four times as long as it was', () => {
    const [odd, even] = LEVEL.routes.map((route) =>
      route.slice(1).reduce((sum, p, i) => sum + distance(p, route[i]!), 0),
    );
    expect(odd).toBe(even);
    expect(fork.y - ends[2]!.y - LEVEL.pathWidth).toBe(4 * 180);
  });

  it.each(['standard', 'wraith', 'tough'] as const)('%s monsters reach the goal by either route', (type) => {
    LEVEL.routes.forEach((points, route) => {
      for (const lane of [-1, 0, 1]) {
        const world = emptyMap();
        world.heroes[0]!.respawnIn = Infinity;
        const side = lane * (LEVEL.pathWidth / 2 - MONSTERS[type].radius);
        const start = lanePoint(points, 0, side);
        Object.assign(addMonster(world, start.x, start.y, 1), { type, route, lane: side });
        run(world, (6600 / MONSTERS[type].speed) * 1.2);
        expect(world.leaks).toBe(1);
      }
    });
  });

  it('odd waves take the first route and even waves the second', () => {
    const one: Wave = { monsters: { standard: 1 }, secondsBetween: 1, strength: 1, reward: 1 };
    const world = createWorld(1, LEVEL, [one, one, one]);
    const fromTheRight = () => world.monsters.at(-1)!.x > LEVEL.width / 2;
    run(world, 11);
    expect(fromTheRight()).toBe(false);
    run(world, 20);
    expect(fromTheRight()).toBe(true);
    run(world, 20);
    expect(fromTheRight()).toBe(false);
    expect(world.monsters.map((m) => m.route)).toEqual([0, 1, 0]);
  });

  it('the hero goes round the loop by the shorter side', () => {
    for (const side of [-1, 1]) {
      const world = emptyMap();
      const hero = placeHero(world, meeting.x + side * 200, meeting.y);
      let turned = 0;
      step(world, [move(fork.x, fork.y)]);
      for (let i = 0; i < toTicks(25); i++) {
        step(world);
        expect(fits(LEVEL, hero, H.radius)).toBe(true);
        if (Math.abs(hero.x - fork.x) > 900) turned = Math.sign(hero.x - fork.x);
      }
      expect(hero).toMatchObject(fork);
      expect(turned).toBe(side);
    }
  });

  it('the hero can walk from the goal to both spawns', () => {
    for (const route of LEVEL.routes) {
      const world = emptyMap();
      run(world, 45, [move(route[0]!.x, route[0]!.y)]);
      expect(world.heroes[0]).toMatchObject(route[0]!);
    }
  });

  it('a monster lured onto the other route follows that one to the goal', () => {
    const world = emptyMap();
    world.heroes[0]!.respawnIn = Infinity;
    const left = LEVEL.routes[1]![5]!;
    const monster = addMonster(world, left.x + 20, left.y + 300, 5); // Belongs to the right side.
    monster.mood = { type: 'chase', targetId: 1, lostFor: 0 };
    step(world);
    expect(monster).toMatchObject({ mood: { type: 'walk' }, route: 1, nextPoint: 6 });
    run(world, 45);
    expect(world.leaks).toBe(1);
  });
});

describe('a curved, hand-drawn path', () => {
  const CURVED: Level = {
    ...LEVEL,
    yards: [],
    routes: [[
      [840, -30], [840, 110], [120, 110], [120, 350], [1560, 350], [1560, 400], [1560, 620],
      [1387, 685], [1257, 680], [888, 550], [780, 566], [477, 686], [368, 685], [260, 649],
    ].map(([x, y]) => ({ x: x!, y: y! }))],
  };

  it('every monster in a mixed crowd stays inside and gets to the goal', () => {
    const world = createWorld(2, CURVED, [
      { monsters: { standard: 16, wraith: 16, tough: 10 }, secondsBetween: 0.8, strength: 1, reward: 1 },
    ]);
    world.heroes[0]!.respawnIn = Infinity;
    for (let i = 0; i < toTicks(180) && world.status === 'playing'; i++) {
      step(world);
      const radius = (m: Monster) => MONSTERS[m.type].radius;
      expect(world.monsters.every((m) => fits(CURVED, m, radius(m)))).toBe(true);
    }
    expect(world).toMatchObject({ status: 'won', leaks: 42 });
  });

  it('the hero can walk all of it', () => {
    const world = createWorld(1, CURVED);
    world.nextWaveIn = Infinity;
    run(world, 40, [move(840, 60)]);
    expect(world.heroes[0]).toMatchObject({ x: 840, y: 60 });
  });
});

describe('waves', () => {
  const TWO: Wave[] = [
    { monsters: { standard: 2, wraith: 1 }, secondsBetween: 2, strength: 1, reward: 1 },
    { monsters: { tough: 1 }, secondsBetween: 1, strength: 1.5, reward: 1 },
  ];

  it('come on a timer, 20 seconds after the last monster of the one before', () => {
    const world = createWorld(1, GROUND, TWO);
    const spawns: number[] = [];
    const starts: number[] = [];
    let lastId = world.nextId;
    for (let i = 0; i < toTicks(40); i++) {
      if (step(world).some((e) => e.type === 'waveStarted')) starts.push(world.tick / 30);
      if (world.nextId > lastId) spawns.push(world.tick / 30);
      lastId = world.nextId;
    }
    const first = WAVE_TIMING.firstWaveAfterSeconds;
    expect(spawns).toEqual([first, first + 2, first + 4, first + 4 + WAVE_TIMING.breakSeconds]);
    expect(starts).toEqual([spawns[0], spawns[3]]);
    expect(world.wave).toBe(2);
  });

  it('send exactly the monsters listed, at the strength listed', () => {
    const world = createWorld(1, GROUND, TWO);
    run(world, 15);
    expect(world.monsters.map((m) => m.type).sort()).toEqual(['standard', 'standard', 'wraith']);
    run(world, 20);
    expect(world.monsters.find((m) => m.type === 'tough')?.health).toBe(MONSTERS.tough.health * 1.5);
  });

  it('there are fifty, each stronger than the last and each ten a harder set', () => {
    expect(WAVES).toHaveLength(50);
    const [bosses, others] = [WAVES.filter((_, i) => i % 10 === 9), WAVES.filter((_, i) => i % 10 !== 9)];
    for (const list of [bosses, others]) {
      const strengths = list.map((w) => w.strength);
      expect(strengths).toEqual([...new Set(strengths)].sort((a, b) => a - b));
    }
    const sets = [0, 10, 20, 30, 40].map((from) =>
      WAVES.slice(from, from + 10).reduce((sum, w) => sum + worth(w), 0),
    );
    expect(sets).toEqual([...sets].sort((a, b) => a - b));
  });

  it('bring one kind each: nine kinds in turn, then a boss alone, five times over', () => {
    const kinds = WAVES.map((w) => Object.entries(w.monsters));
    for (const kind of kinds) expect(kind).toHaveLength(1);
    const first = kinds.slice(0, 9).map(([kind]) => kind![0]);
    expect(new Set(first).size).toBe(9);
    expect(first.slice(3, 6)).toEqual(['tusker', 'wraith', 'spitter']);
    kinds.forEach(([kind], i) => {
      const [type, count] = kind!;
      if (i % 10 < 9) expect(type).toBe(first[i % 10]);
      else expect([type, count]).toEqual([['overlord', 'frostgiant', 'broodmother', 'reaper', 'dragon'][(i - 9) / 10], 1]);
    });
  });

  it('monsters gain extra health from wave 5 to 15 and keep it', () => {
    expect([1, 4].map(extraHealth)).toEqual([1, 1]);
    const climb = [4, 5, 8, 12, 15].map(extraHealth);
    expect(climb).toEqual([...new Set(climb)].sort((a, b) => a - b));
    expect(extraHealth(50)).toBe(extraHealth(15));
    const world = createWorld(1);
    step(world, [{ type: 'testWave', heroId: 1, wave: 15 }]);
    const [monster] = world.monsters;
    expect(monster!.health).toBe(Math.round(MONSTERS[monster!.type].health * WAVES[14]!.strength * extraHealth(15)));
  });

  it('use every kind of monster', () => {
    const used = new Set(WAVES.flatMap((w) => Object.keys(w.monsters)));
    expect([...used].sort()).toEqual(Object.keys(MONSTERS).sort());
  });

  it('play out identically from the same seed and commands', () => {
    const play = (seed: number) => {
      const world = createWorld(seed);
      run(world, 60, [{ type: 'attackMove', heroId: 1, ...LEVEL.routes[0]![4]! }]);
      return world;
    };
    expect(play(5)).toEqual(play(5));
    expect(play(5)).not.toEqual(play(6));
  });
});

describe('winning and losing', () => {
  const ONE: Wave[] = [{ monsters: { standard: 1 }, secondsBetween: 1, strength: 1, reward: 1 }];

  it('a leak costs one life, and the game is lost at none', () => {
    const world = quietWorld();
    expect(world.lives).toBe(50);
    world.heroes[0]!.respawnIn = Infinity;
    addMonster(world, 600, 650, 7);
    run(world, 2);
    expect(world).toMatchObject({ lives: 49, status: 'playing' });
    world.lives = 1;
    addMonster(world, 600, 650, 7);
    expect(run(world, 2)).toContainEqual({ type: 'gameOver', result: 'lost' });
    expect(world).toMatchObject({ lives: 0, status: 'lost' });
  });

  it('waits no longer for a boss than for any other wave, and less once it is dead', () => {
    const world = createWorld(1);
    world.wave = 9;
    world.nextWaveIn = 1;
    step(world);
    expect(world.wave).toBe(10);
    expect(world.nextWaveIn / 30).toBeCloseTo(50, 0);
    world.monsters = [];
    step(world);
    expect(world.nextWaveIn / 30).toBeCloseTo(WAVE_TIMING.breakSeconds, 0);
  });

  it('a boss leaves something fitting for everyone, or gold for those without room', () => {
    const left = (wave: number) => {
      const seen = new Set<string>();
      for (let seed = 1; seed <= 40; seed++) {
        const world = createWorld(seed, GROUND, undefined, ['bulwark', 'frostweaver', 'longshot']);
        const [close, caster, full] = world.heroes as [Hero, Hero, Hero];
        full.items = full.items.map(() => ({ id: 'oxBelt' as const, count: 1 }));
        const boss = Object.assign(addMonster(world, 640, 350), { type: 'overlord', wave });
        const events: GameEvent[] = [];
        const { gold } = full;
        hurtMonster(world, close, boss, 1e9, events);
        const spoils = events.flatMap((e) => (e.type === 'spoils' ? [e] : []));
        expect(spoils).toHaveLength(3);
        expect(spoils[2]!.gold).toBe(sellPrice(spoils[2]!.item));
        expect(full.gold - gold).toBeGreaterThanOrEqual(spoils[2]!.gold!);
        expect(full.items.every((held) => held!.id === 'oxBelt')).toBe(true);
        expect(spoilsFor(caster, setOf(wave))).toContain(caster.items[0]!.id);
        seen.add(close.items[0]!.id);
      }
      return [...seen].sort();
    };
    const basic = ['ironBlade', 'oxBelt', 'quickGloves', 'ringMail'];
    expect(left(10)).toEqual(basic);
    expect(left(20)).toEqual(basic);
    expect(left(30)).toEqual(['giantHammer', 'reapingAxe', 'stoneHeart', 'thirstingBlade', 'thornMail', 'towerShield']);
    expect(left(40)).toEqual(['barbedMail', 'bloodletter', 'harvestAxe', 'ironHeart', 'warHammer', 'wardenShield']);
    for (const type of Object.keys(HEROES) as HeroTypeId[]) {
      for (const id of spoilsFor({ type }, 2)) expect([stockOf(id), partsOf(id).length > 0]).toEqual(['basic', true]);
      for (const id of spoilsFor({ type }, 3)) expect(stockOf(id)).toBe('middle');
    }
  });

  it('a boss costs many lives, and the last one the game', () => {
    for (const [type, left] of [['overlord', 25], ['dragon', 0]] as const) {
      const world = quietWorld();
      world.heroes[0]!.respawnIn = Infinity;
      addMonster(world, 600, 650, 7).type = type;
      run(world, 2);
      expect(world.lives).toBe(left);
    }
  });

  it('is won once the last wave is out and nothing is left alive', () => {
    const world = createWorld(1, GROUND, ONE);
    run(world, 11);
    expect(world.status).toBe('playing');
    world.monsters = [];
    expect(step(world)).toContainEqual({ type: 'gameOver', result: 'won' });
  });

  it('nothing happens after the end', () => {
    const world = createWorld(1, GROUND, ONE);
    world.status = 'lost';
    expect(run(world, 20)).toEqual([]);
    expect(world.tick).toBe(0);
  });
});

describe('gold and experience', () => {
  function killOne(world: World, type: MonsterTypeId) {
    placeHero(world, 600, 350);
    const monster = addMonster(world, 640, 350);
    Object.assign(monster, { type, health: 1 });
    world.heroes[0]!.cooldown = 0;
    return step(world);
  }

  it('each kill pays what its type is worth', () => {
    const world = quietWorld();
    killOne(world, 'tough');
    killOne(world, 'wraith');
    const { tough, wraith } = MONSTERS;
    expect(world.heroes[0]).toMatchObject({
      gold: tough.gold + wraith.gold,
      experience: tough.experience + wraith.experience,
    });
  });

  it('leaks pay nothing', () => {
    const world = quietWorld();
    world.heroes[0]!.respawnIn = Infinity;
    addMonster(world, 600, 650, 7);
    run(world, 2);
    expect(world.heroes[0]).toMatchObject({ gold: 0, experience: 0 });
  });

  it('a new level heals fully, adds health and damage, and keeps spare experience', () => {
    const world = quietWorld();
    const hero = world.heroes[0]!;
    hero.health = 10;
    hero.experience = experienceForNextLevel(1) - 3;
    expect(killOne(world, 'standard')).toContainEqual({ type: 'levelUp', heroId: 1, level: 2 });
    expect(hero).toMatchObject({
      level: 2,
      health: H2.health,
      experience: M.experience - 3,
    });
    const monster = addMonster(world, 640, 350);
    hero.cooldown = 0;
    step(world);
    expect(monster.health).toBe(M.health - H2.damage);
  });

  it('a hero comes back from death with the health of its level', () => {
    const world = quietWorld();
    const hero = world.heroes[0]!;
    Object.assign(hero, { level: 3, health: 0, respawnIn: 1 });
    step(world);
    expect(hero.health).toBe(heroStats({ type: 'bulwark', level: 3, items: [] }).health);
  });
});

describe('abilities', () => {
  const Q = 0;
  const W = 1;
  const E = 2;
  const R = 3;

  /** A hero in the middle of a long straight, with every ability at rank 1. */
  function ready(type: HeroTypeId = 'bulwark') {
    const world = createWorld(1, GROUND, undefined, type);
    world.nextWaveIn = Infinity;
    const hero = placeHero(world, 600, 350);
    for (const a of hero.abilities) a.rank = 1;
    return { world, hero };
  }
  const cast = (slot: number, x = 0, y = 0): Command => ({ type: 'cast', heroId: 1, slot, x, y });
  const learnIt = (slot: number): Command => ({ type: 'learn', heroId: 1, slot });

  it('are learned with skill points, one of which comes with each level', () => {
    const world = quietWorld();
    const hero = world.heroes[0]!;
    step(world, [learnIt(Q), learnIt(W)]);
    expect(hero.abilities.map((a) => a.rank)).toEqual([1, 0, 0, 0]);
    hero.experience = experienceForNextLevel(1) - 1;
    placeHero(world, 600, 350);
    addMonster(world, 640, 350).health = 1;
    step(world);
    expect(hero).toMatchObject({ level: 2, skillPoints: 1 });
  });

  it('need a high enough level: the ultimate from level 6', () => {
    const world = quietWorld();
    const hero = world.heroes[0]!;
    Object.assign(hero, { skillPoints: 9, level: 5 });
    step(world, [learnIt(R)]);
    expect(hero.abilities[R]!.rank).toBe(0);
    hero.level = 6;
    step(world, [learnIt(R), learnIt(R)]);
    expect(hero.abilities[R]!.rank).toBe(1);
  });

  it('cannot be cast unlearned, without the mana, or before they are ready', () => {
    const { world, hero } = ready();
    const monster = addMonster(world, 680, 350);
    monster.health = 9999;
    monster.stunnedFor = Infinity;
    const hits = (events: GameEvent[]) => events.filter((e) => e.type === 'cast').length;
    hero.abilities[Q]!.rank = 0;
    expect(hits(step(world, [cast(Q)]))).toBe(0);
    hero.abilities[Q]!.rank = 1;
    hero.mana = ABILITIES.sweep.mana - 1;
    expect(hits(step(world, [cast(Q)]))).toBe(0);
    hero.mana = 100;
    expect(hits(step(world, [cast(Q)]))).toBe(1);
    expect(hero.mana).toBeLessThan(100 - ABILITIES.sweep.mana + 1);
    hero.mana = 100;
    expect(hits(step(world, [cast(Q)]))).toBe(0);
    run(world, ABILITIES.sweep.cooldownSeconds);
    expect(hits(step(world, [cast(Q)]))).toBe(1);
  });

  it('Sweep hurts everything close by and nothing further off', () => {
    const { world, hero } = ready();
    hero.cooldown = 99;
    const near = [addMonster(world, 690, 350), addMonster(world, 520, 380)];
    const far = addMonster(world, 760, 350);
    for (const m of near) m.health = 99;
    step(world, [cast(Q)]);
    for (const m of near) expect(m.health).toBe(99 - Math.round(ABILITIES.sweep.damage[0]! * (1 + H.abilityPower) + ABILITIES.sweep.attackShare[0]! * H.damage));
    expect(far.health).toBe(M.health);
  });

  it('Stomp stops monsters moving and attacking until it wears off', () => {
    const { world, hero } = ready();
    const monster = addMonster(world, 640, 350);
    monster.health = 9999;
    step(world, [cast(W)]);
    const { x } = monster;
    const { health } = hero;
    run(world, ABILITIES.stomp.stunSeconds[0]! - 0.1);
    expect(monster.x).toBe(x);
    expect(hero.health).toBe(health);
    run(world, 2);
    expect(hero.health).toBeLessThan(health);
  });

  it('see a hero from every lane when it is in the middle half of a path, but not from the far side when it is at the wall', () => {
    const room = LEVEL.pathWidth / 2;
    for (const { radius, noticeRange, boss } of Object.values(MONSTERS) as { radius: number; noticeRange: number; boss?: object }[]) {
      expect(noticeRange).toBeGreaterThanOrEqual(room / 2 + room - radius);
      if (!boss) expect(noticeRange).toBeLessThan(2 * (room - Math.max(H.radius, radius)) - 5);
    }
  });

  it('stuns hold a boss for half as long', () => {
    const held = (['tough', 'overlord'] as const).map((type) => {
      const { world, hero } = ready();
      const monster = Object.assign(addMonster(world, hero.x + 60, hero.y), { type, health: 9999 });
      step(world, [cast(W)]);
      return monster.stunnedFor;
    });
    expect(held[0]).toBeGreaterThan(0);
    expect(Math.abs(held[1]! - held[0]! / 2)).toBeLessThanOrEqual(1);
  });

  it('Guard takes damage first, then fades', () => {
    const { world, hero } = ready();
    const monster = addMonster(world, 640, 350);
    monster.health = 9999;
    step(world, [cast(E)]);
    expect(hero.health).toBe(H.health);
    const { amount, ofHealth } = ABILITIES.guard.shield;
    expect(hero.shield).toBeCloseTo(Math.round(amount[0]! * (1 + H.abilityPower) + ofHealth[0]! * H.health) - M.damage * GETS_BY);
    run(world, ABILITIES.guard.shield.seconds);
    expect(hero.shield).toBe(0);
    expect(hero.health).toBe(H.health);
    run(world, M.secondsPerAttack);
    expect(hero.health).toBeCloseTo(H.health - M.damage * GETS_BY);
  });

  it('Quake rolls out ahead, and leaves alone what is behind, beside or too far off', () => {
    const { world } = ready();
    const far = ABILITIES.quake.castRange;
    const [near, end] = [addMonster(world, 660, 350), addMonster(world, 600 + far, 380)];
    const spared = [addMonster(world, 480, 350), addMonster(world, 610, 410), addMonster(world, 640 + far, 350)];
    for (const m of [near, end, ...spared]) Object.assign(m, { health: 9999, cooldown: 99 });
    world.heroes[0]!.cooldown = 99;
    world.heroes[0]!.mana = 200;
    step(world, [cast(R, 700, 350)]);
    for (const m of [near, end]) {
      expect(m.health).toBe(9999 - powered(H, ABILITIES.quake.damage[0]!));
      expect(m.stunnedFor).toBeGreaterThan(0);
    }
    for (const m of spared) expect(m.health).toBe(9999);
  });

  it('Flurry spreads out from the hero towards the chosen place', () => {
    const { world, hero } = ready('longshot');
    hero.cooldown = 99;
    const inside = [addMonster(world, 700, 350), addMonster(world, 900, 400)];
    const outside = [addMonster(world, 500, 350), addMonster(world, 640, 410)];
    for (const m of inside) m.health = 99;
    step(world, [cast(Q, 1000, 350)]);
    const { damage, attackShare } = ABILITIES.volley;
    const hurt = Math.round(damage[0]! * (1 + ARCHER.abilityPower) + attackShare[0]! * ARCHER.damage);
    for (const m of inside) expect(m.health).toBe(99 - hurt);
    for (const m of outside) expect(m.health).toBe(M.health);
  });

  it('Long draw reaches 40% further, and adds more the further off the target is, up to 30%', () => {
    const shot = (away: number) => {
      const { world, hero } = ready('longshot');
      Object.assign(hero, { level: 40 });
      hero.abilities[E]!.rank = 4;
      Object.assign(addMonster(world, 600 + away, 350), { health: 9999, stunnedFor: 999 });
      step(world, [{ type: 'attack', heroId: 1, targetId: world.monsters[0]!.id }]);
      return world.arrows[0]!.damage / heroStats(hero).damage;
    };
    const touching = HEROES.longshot.radius + M.radius;
    const reach = HEROES.longshot.attackRange * 1.4;
    expect(shot(touching)).toBeCloseTo(1, 2);
    expect(shot(touching + reach / 2)).toBeCloseTo(1.15, 1);
    expect(shot(touching + reach - 0.01)).toBeCloseTo(1.3, 2);
  });

  it('casting in range does not interrupt a move; out of range, the hero walks closer first', () => {
    const { world, hero } = ready('longshot');
    step(world, [move(900, 350)]);
    step(world, [cast(W, 700, 350)]);
    expect(hero.order.type).toBe('move');
    hero.abilities[W]!.cooldown = 0;
    placeHero(world, 200, 350);
    const events = run(world, 3, [cast(W, 900, 350)]);
    expect(events.filter((e) => e.type === 'cast')).toHaveLength(1);
    expect(900 - hero.x).toBeLessThanOrEqual(ABILITIES.frost.castRange);
    expect(900 - hero.x).toBeGreaterThan(ABILITIES.frost.castRange - 10);
  });

  it('Frost slows walking, then wears off', () => {
    const { world } = ready('longshot');
    const monster = addMonster(world, 900, 350);
    step(world, [cast(W, 900, 350), move(200, 350)]);
    let { x } = monster;
    run(world, 1);
    expect(Math.abs(monster.x - x)).toBeCloseTo(M.speed * ABILITIES.frost.slow.toSpeed[0]!, 0);
    run(world, ABILITIES.frost.slow.seconds[0]!);
    ({ x } = monster);
    run(world, 1);
    expect(Math.abs(monster.x - x)).toBeCloseTo(M.speed, 0);
  });

  it('Arrow storm hits every half second for six seconds', () => {
    const { world } = ready('longshot');
    const monster = addMonster(world, 1000, 350);
    Object.assign(monster, { health: 9999, stunnedFor: Infinity });
    run(world, 5.9, [cast(R, 1000, 350), move(300, 350)]);
    expect(world.zones).toHaveLength(1);
    run(world, 1);
    expect(world.zones).toHaveLength(0);
    expect(monster.health).toBe(9999 - 13 * powered(ARCHER, ABILITIES.storm.damage[0]!));
  });

  it('time away after death grows with level', () => {
    const { world, hero } = ready();
    Object.assign(hero, { level: 6, health: 1, cooldown: 99 });
    addMonster(world, 640, 350);
    step(world);
    expect(hero.respawnIn).toBe(
      toTicks(GROUND.heroRespawnSeconds + 5 * GROUND.heroRespawnSecondsPerLevel),
    );
  });
});

describe('the ranged hero', () => {
  function archer() {
    const world = createWorld(1, GROUND, undefined, 'longshot');
    world.nextWaveIn = Infinity;
    return { world, hero: placeHero(world, 600, 350) };
  }

  it('hits from afar once the arrow lands, which provokes the monster', () => {
    const { world } = archer();
    const monster = addMonster(world, 820, 350);
    step(world);
    expect(world.arrows).toHaveLength(1);
    expect(monster.health).toBe(M.health);
    expect(monster.mood.type).toBe('walk');
    run(world, 0.5);
    expect(monster.health).toBe(M.health - ARCHER.damage);
    expect(monster.mood.type).toBe('chase');
    expect(world.arrows).toHaveLength(0);
  });

  it('cannot shoot through walls', () => {
    const { world, hero } = archer();
    placeHero(world, 700, 540);
    addMonster(world, 700, 400);
    step(world);
    expect(world.arrows).toHaveLength(0);
    expect(hero.health).toBe(ARCHER.health);
  });

  it('arrows vanish if the target dies first', () => {
    const { world } = archer();
    addMonster(world, 820, 350);
    step(world);
    world.monsters[0]!.health = 0;
    run(world, 0.2);
    expect(world.arrows).toHaveLength(0);
    expect(world.kills).toBe(0);
  });
});

describe('steering', () => {
  const steer = (dx: number, dy: number): Command => ({ type: 'steer', heroId: 1, dx, dy });

  it('walks at full speed in any direction until told to stop', () => {
    const world = quietWorld();
    const hero = placeHero(world, 400, 350);
    run(world, 1, [steer(1, 0)]);
    expect(hero.x).toBeCloseTo(400 + H.speed);
    step(world, [steer(0, 0)]);
    expect(hero.order.type).toBe('idle');
    placeHero(world, 400, 320);
    run(world, 0.2, [steer(1, 1)]);
    expect(distance(hero, { x: 400, y: 320 })).toBeCloseTo(H.speed * 0.2);
  });

  it('slides along walls and stays inside', () => {
    const world = quietWorld();
    const hero = placeHero(world, 400, 350);
    run(world, 2, [steer(1, 1)]);
    expect(fits(GROUND, hero, H.radius)).toBe(true);
    expect(hero.y).toBeCloseTo(350 + 52, 0);
    expect(hero.x).toBeGreaterThan(400 + H.speed);
  });

  it('slips round a single monster but not through a full row', () => {
    const world = quietWorld();
    const hero = placeHero(world, 400, 350);
    addMonster(world, 480, 350).stunnedFor = Infinity;
    run(world, 2, [steer(1, 0)]);
    expect(hero.x).toBeGreaterThan(600);
    placeHero(world, 400, 350);
    for (const y of [294, 322, 350, 378, 406]) addMonster(world, 520, y).stunnedFor = Infinity;
    run(world, 2, [steer(1, 0)]);
    expect(hero.x).toBeLessThan(520);
  });

  it('letting go does not cancel an order given with the mouse', () => {
    const world = quietWorld();
    const hero = placeHero(world, 400, 350);
    step(world, [move(700, 350), steer(0, 0)]);
    expect(hero.order.type).toBe('move');
  });
});

describe('the teleport', () => {
  const [below, above] = LEVEL.teleports[0]!;
  const use: Command = { type: 'teleport', heroId: 1 };

  function pads() {
    const world = createWorld(1);
    world.nextWaveIn = Infinity;
    return world;
  }

  it('takes the hero both ways, and only when asked', () => {
    const world = pads();
    const hero = placeHero(world, below.x, below.y);
    run(world, 1);
    expect(hero).toMatchObject(below);
    step(world, [use]);
    expect(hero).toMatchObject(above);
    step(world, [use]);
    expect(hero).toMatchObject(below);
  });

  it('does nothing away from a pad', () => {
    const world = pads();
    const hero = placeHero(world, below.x - LEVEL.padRadius - H.radius - 1, below.y);
    const { x } = hero;
    step(world, [use]);
    expect(hero.x).toBe(x);
  });

  it('joins the return point to the bottom of the shared stretch', () => {
    const goal = LEVEL.routes[0]!.at(-1)!;
    const fork = LEVEL.routes[0]![4]!;
    expect(distance(below, goal)).toBeLessThan(300);
    expect(distance(above, fork)).toBeLessThan(60);
  });
});

describe('the shop', () => {
  const buy = (item: keyof typeof ITEMS): Command => ({ type: 'buy', heroId: 1, item });
  const sell = (slot: number): Command => ({ type: 'sell', heroId: 1, slot });
  const drink = (slot: number): Command => ({ type: 'useItem', heroId: 1, slot });

  function shopper(gold: number) {
    const world = quietWorld();
    const hero = placeHero(world, 650, 590);
    hero.gold = gold;
    return { world, hero };
  }
  const held = (hero: World['heroes'][0]) => hero.items.map((i) => i?.id ?? null);

  it('sells about a dozen items, some made from others', () => {
    expect(Object.keys(ITEMS).length).toBeGreaterThanOrEqual(12);
    expect(fullPrice('splitter')).toBe(450);
  });

  it('takes the price and gives the bonus', () => {
    const { world, hero } = shopper(160);
    step(world, [buy('ironBlade')]);
    expect(hero.gold).toBe(10);
    const monster = addMonster(world, 690, 590, 6);
    monster.health = 200; // Enough to outlast the blow.
    step(world);
    expect(monster.health).toBe(200 - H.damage - ITEMS.ironBlade.stats.damage);
  });

  it('gives close fighters a cleave from an item, only the best one at a time, on top of their own', () => {
    const cleaves = (type: HeroTypeId, ...ids: ItemId[]) => heroStats({ type, level: 1, items: ids.map((id) => ({ id, count: 1 })) }).cleave;
    expect(cleaves('bulwark')).toBe(0);
    expect(cleaves('bulwark', 'reapingAxe', 'reapingAxe')).toBe(ITEMS.reapingAxe.stats.cleave);
    expect(cleaves('bulwark', 'reapingAxe', 'greatScythe')).toBe(ITEMS.greatScythe.stats.cleave);
    expect(cleaves('longshot', 'reapingAxe')).toBe(0);
    const own = heroStats({ type: 'tidebreaker', level: 1, items: [{ id: 'reapingAxe', count: 1 }], abilities: [0, 0, 1, 0].map((rank) => ({ rank, cooldown: 0 })) });
    expect(own.cleave).toBeCloseTo(0.25 + ITEMS.reapingAxe.stats.cleave);
  });

  it('heals from ability damage with a sickle, less from each further monster, and adds to every strike', () => {
    const one = (type: HeroTypeId, ...ids: ItemId[]) => heroStats({ type, level: 1, items: ids.map((id) => ({ id, count: 1 })) });
    expect(one('stormcaller')).toMatchObject({ spellLeech: 0, spellDamage: 0 });
    // Only the best heals, but the damage of several adds up.
    expect(one('stormcaller', 'moonSickle', 'eclipseSickle')).toMatchObject({ spellLeech: ITEMS.eclipseSickle.stats.spellLeech, spellDamage: ITEMS.moonSickle.stats.spellDamage + ITEMS.eclipseSickle.stats.spellDamage });

    const cast = (count: number, item: ItemId | null) => {
      const world = createWorld(1, GROUND, undefined, 'stormcaller');
      world.nextWaveIn = Infinity;
      const hero = placeHero(world, 500, 350);
      hero.items[0] = item && { id: item, count: 1 };
      hero.abilities[0]!.rank = 1;
      Object.assign(hero, { mana: 999, health: 10, cooldown: 999 });
      const row = [80, 110, 140].slice(0, count).map((dx) => Object.assign(addMonster(world, hero.x + dx, hero.y), { health: 9999, stunnedFor: 999 }));
      step(world, [{ type: 'cast', heroId: 1, slot: 0, x: row[0]!.x, y: row[0]!.y }]);
      return { world, hero, row, each: 9999 - row[0]!.health, healed: hero.health - 10 };
    };
    const { spellLeech, spellDamage } = ITEMS.moonSickle.stats;
    const three = cast(3, 'moonSickle');
    expect(three.each).toBe(cast(3, null).each + spellDamage);
    expect(cast(1, 'moonSickle').healed).toBeCloseTo(three.each * spellLeech, 0);
    expect(three.healed).toBeCloseTo(three.each * spellLeech * (1 + 1 / 2 + 1 / 3), 0);
    // An ordinary shot does not heal.
    const { world, hero, row } = three;
    run(world, 3, [{ type: 'attack', heroId: 1, targetId: row[0]!.id }]);
    const healed = hero.health;
    hero.cooldown = 0;
    const before = row[0]!.health;
    run(world, 1, [{ type: 'attack', heroId: 1, targetId: row[0]!.id }]);
    expect(row[0]!.health).toBeLessThan(before);
    expect(hero.health).toBe(healed);
  });

  it('what items add to every strike does nothing for an ability that does no damage', () => {
    const { world, hero } = shopper(0);
    hero.type = 'longshot';
    hero.items[0] = { id: 'moonSickle', count: 1 };
    hero.abilities[1]!.rank = 1;
    hero.mana = 999;
    hero.cooldown = 999;
    const monster = Object.assign(addMonster(world, hero.x + 80, hero.y), { health: 9999 });
    step(world, [{ type: 'cast', heroId: 1, slot: 1, x: monster.x, y: monster.y }]);
    expect(monster.slowedFor).toBeGreaterThan(0);
    expect(monster.health).toBe(9999);
  });

  it('never puts cleave and critical hits on one item, and neither takes the place of an on-hit effect', () => {
    const items = Object.values(ITEMS) as Item[];
    for (const { name, stats, onHit } of items) {
      if (stats?.cleave) expect([name, stats.critChance, onHit]).toEqual([name, undefined, undefined]);
      if (stats?.critChance) expect([name, onHit]).toEqual([name, undefined]);
    }
    // Critical hits are for archers too, and a drinking blade goes on working beside both.
    expect(heroStats({ type: 'longshot', level: 1, items: [{ id: 'tigerFang', count: 1 }] }).critChance).toBeCloseTo(ITEMS.tigerFang.stats.critChance);
    const { hero } = shopper(0);
    hero.items = [{ id: 'tigerFang', count: 1 }, { id: 'reapingAxe', count: 1 }, { id: 'thirstingBlade', count: 1 }, null, null, null];
    expect(activeOnHit(hero)).toBe('thirstingBlade');
  });

  it('sells tomes that add to a hero for good, even with every slot full, and cannot be sold back', () => {
    const { world, hero } = shopper(1920);
    hero.items = hero.items.map(() => ({ id: 'ironBlade', count: 1 }));
    const before = heroStats(hero);
    step(world, [buy('tomeOfStrength'), buy('greatTomeOfStrength')]);
    expect(heroStats(hero).attributes.strength).toBe(before.attributes.strength + 24);
    expect(hero.health).toBe(before.health + 240);
    expect(hero.gold).toBeLessThan(1);
    expect(held(hero)).toEqual(Array(6).fill('ironBlade'));
    step(world, [buy('tomeOfStrength')]);
    expect(hero.tomes.strength).toBe(24);
  });

  it('asks far more for a point from a tome than from an item', () => {
    const each = (id: ItemId, points: number) => fullPrice(id) / points;
    for (const [tome, item, best] of [
      ['Strength', 'oxBelt', 'colossusBelt'],
      ['Agility', 'hunterBand', 'falconBand'],
      ['Intellect', 'glassCharm', 'starCharm'],
    ] as const) {
      const stat = tome.toLowerCase() as 'strength';
      const points = (id: ItemId) => (ITEMS[id] as { stats: Record<string, number> }).stats[stat]!;
      for (const [id, n] of [[`tomeOf${tome}`, 4], [`greatTomeOf${tome}`, 20]] as [ItemId, number][]) {
        expect(each(id, n)).toBeGreaterThan(2 * Math.max(each(item, points(item)), each(best, points(best))));
      }
    }
  });

  it('refuses without the gold, away from the shop, or with full slots', () => {
    const { world, hero } = shopper(100);
    step(world, [buy('ironBlade')]);
    expect(hero.items[0]).toBeNull();
    hero.gold = 5000;
    placeHero(world, 200, 350);
    step(world, [buy('ironBlade')]);
    expect(hero.items[0]).toBeNull();
    placeHero(world, 650, 590);
    step(world, Array<Command>(8).fill(buy('ironBlade')));
    expect(held(hero)).toEqual(Array(6).fill('ironBlade'));
    expect(hero.gold).toBe(5000 - 6 * 150);
  });

  it('combining uses up the parts and only charges for the rest', () => {
    const { world, hero } = shopper(600);
    step(world, [buy('ironBlade'), buy('thickHide')]);
    expect(priceFor(hero, 'splitter')).toBe(300);
    step(world, [buy('splitter')]);
    expect(held(hero).slice(0, 3)).toEqual(['splitter', 'thickHide', null]);
    expect(hero.gold).toBe(600 - 150 - 140 - 300);
  });

  it('combining works with every slot full', () => {
    const { world, hero } = shopper(5000);
    step(world, [...Array<Command>(5).fill(buy('thickHide')), buy('ironBlade'), buy('splitter')]);
    expect(held(hero)[5]).toBe('splitter');
  });

  it('extra health arrives filled, and selling takes it away without killing', () => {
    const { world, hero } = shopper(140);
    hero.health = 50;
    step(world, [buy('thickHide')]);
    expect(hero.health).toBe(50 + ITEMS.thickHide.stats.health);
    hero.health = H.health + ITEMS.thickHide.stats.health;
    run(world, RETURN_SECONDS);
    step(world, [sell(0)]);
    expect(hero).toMatchObject({ health: H.health, gold: 70 });
    expect(hero.items[0]).toBeNull();
  });

  it('what was just bought is given back for all that was paid, parts and all, but not as free healing', () => {
    const { world, hero } = shopper(600);
    hero.health = 50;
    step(world, [buy('ironBlade')]);
    run(world, RETURN_SECONDS);
    step(world, [buy('splitter')]);
    step(world, [sell(0)]);
    expect(held(hero)[0]).toBe('ironBlade');
    expect(hero.gold).toBe(450);
    step(world, [sell(0)]);
    expect(hero.gold).toBe(450 + 75); // That was bought long ago.
    step(world, [buy('thickHide')]);
    step(world, [sell(0)]);
    expect(hero.health).toBe(50);
    step(world, [buy('healingPotion'), buy('healingPotion')]);
    step(world, [sell(0), sell(0), sell(0)]);
    expect(hero).toMatchObject({ gold: 525, health: 50, items: Array(6).fill(null) });
  });

  it('a potion that was drunk cannot be given back', () => {
    const { world, hero } = shopper(200);
    step(world, [buy('healingPotion')]);
    run(world, RETURN_SECONDS);
    step(world, [buy('healingPotion')]);
    hero.health = 50;
    step(world, [drink(0)]);
    step(world, [sell(0)]);
    expect(hero.items[0]).toBeNull();
    expect(hero.gold).toBe(160);
  });

  it('potions share a slot, work anywhere, and are not wasted at full health', () => {
    const { world, hero } = shopper(80);
    step(world, [buy('healingPotion'), buy('healingPotion')]);
    expect(hero.items[0]).toMatchObject({ id: 'healingPotion', count: 2 });
    placeHero(world, 200, 350);
    step(world, [drink(0)]);
    expect(hero.items[0]?.count).toBe(2);
    hero.health = 100;
    step(world, [drink(0)]);
    expect(hero.health).toBe(100 + ITEMS.healingPotion.potion.health);
    expect(hero.items[0]?.count).toBe(1);
  });

  it('health comes back over time, and from attacks, only with the right item', () => {
    const { world, hero } = shopper(1000);
    hero.health = 100;
    run(world, 2);
    expect(hero.health).toBe(100);
    step(world, [buy('warmMoss')]);
    run(world, 2);
    expect(hero.health).toBeCloseTo(100 + 2 * ITEMS.warmMoss.stats.healthPerSecond, 0);
    step(world, [buy('thirstingBlade')]);
    const { health } = hero;
    addMonster(world, 690, 590, 6).stunnedFor = Infinity;
    step(world);
    expect(hero.health - health).toBeCloseTo((H.damage + 12) * 0.15 + 0.05, 1);
  });

  it('nonsense is ignored', () => {
    const { world, hero } = shopper(500);
    step(world, [buy('toString' as never), sell(9), drink(-1)]);
    expect(hero).toMatchObject({ gold: 500, items: Array(6).fill(null) });
  });
});

describe('the helper', () => {
  const [HEAL, CALL, MIRE, HOME] = [0, 1, 2, 3] as const;
  const help = (slot: number, x = 0, y = 0): Command => ({ type: 'helperCast', heroId: 1, slot, x, y });

  function helped() {
    const world = quietWorld();
    const hero = placeHero(world, 300, 350);
    return { world, hero };
  }

  it('stands where nothing can walk', () => {
    expect(fits(LEVEL, LEVEL.helperSpot, 0)).toBe(false);
  });

  it('has its own mana, which refills, and its own cooldowns', () => {
    const { world, hero } = helped();
    hero.health = 10;
    step(world, [help(HEAL)]);
    const { mana, cooldownSeconds } = HELPER.spells[HEAL];
    expect(hero.mana).toBe(H.mana);
    expect(hero.helper.mana).toBeCloseTo(HELPER.mana - mana, 0);
    hero.health = 10;
    step(world, [help(HEAL)]);
    expect(hero.health).toBe(10);
    run(world, cooldownSeconds);
    step(world, [help(HEAL)]);
    expect(hero.health).toBe(100);
    hero.helper.mana = 0;
    run(world, 2);
    expect(hero.helper.mana).toBeCloseTo(2 * HELPER.manaPerSecond);
  });

  it('heals more as the hero levels, and does not waste a heal at full health', () => {
    const { world, hero } = helped();
    step(world, [help(HEAL)]);
    expect(hero.helper.mana).toBe(HELPER.mana);
    Object.assign(hero, { level: 5, health: 10 });
    step(world, [help(HEAL)]);
    expect(hero.health).toBe(10 + 90 + 4 * 20);
  });

  it('slows a group far away without drawing it to the hero', () => {
    const { world } = helped();
    const monster = addMonster(world, 900, 350);
    step(world, [help(MIRE, 900, 350)]);
    const { x } = monster;
    run(world, 1);
    expect(monster.x - x).toBeCloseTo(M.speed * HELPER.spells[MIRE].slow!.toSpeed, 0);
    expect(monster.mood.type).toBe('walk');
  });

  it('brings the hero home', () => {
    const { world, hero } = helped();
    step(world, [help(HOME)]);
    expect(hero).toMatchObject({ x: 600, y: 710, order: { type: 'idle' } });
  });

  it('can still slow and call guards while the hero is dead, but not heal or recall', () => {
    const { world, hero } = helped();
    Object.assign(hero, { health: 0, respawnIn: 300 });
    step(world, [help(HEAL), help(HOME), help(CALL, 800, 350)]);
    expect(hero.helper.cooldowns.map((c) => c > 0)).toEqual([false, true, false, false]);
    expect(world.guards).toHaveLength(1);
  });

  it('a guard draws monsters off the hero, and kills pay the hero', () => {
    const { world, hero } = helped();
    placeHero(world, 700, 350);
    const monster = addMonster(world, 790, 350);
    step(world, [move(700, 351)]);
    expect(monster.mood).toMatchObject({ targetId: hero.id });
    placeHero(world, 200, 350);
    step(world, [help(CALL, 840, 350)]);
    const guard = world.guards[0]!;
    expect(monster.mood).toMatchObject({ targetId: guard.id });
    run(world, 10);
    expect(world.kills).toBe(1);
    expect(hero.gold).toBe(M.gold);
    expect(guard.health).toBeLessThan(GUARD.health);
    expect(guard.health).toBeGreaterThan(0);
  });

  it('a guard placed off the path stands on it, and leaves when its time is up', () => {
    const { world } = helped();
    step(world, [help(CALL, 800, 460)]);
    expect(fits(GROUND, world.guards[0]!, GUARD.radius)).toBe(true);
    run(world, GUARD.lastsSeconds - 0.2);
    expect(world.guards).toHaveLength(1);
    run(world, 0.3);
    expect(world.guards).toHaveLength(0);
  });

  it('a guard takes most of the mana, and keeps up with the monsters whatever the level of its hero', () => {
    const blows = [1, WAVES.length].map((wave) => {
      const { world, hero } = helped();
      Object.assign(world, { wave, waves: WAVES });
      hero.level = 3;
      step(world, [help(CALL, 800, 350)]);
      expect(hero.helper.mana).toBeCloseTo(HELPER.mana - 125, 0);
      const { strength } = WAVES[wave - 1]!;
      const guard = guardStats(world.guards[0]!);
      expect(guard.damage).toBe(Math.round(GUARD.damage * strength));
      return guard.health / monsterStats({ type: 'standard', strength }).damage;
    });
    expect(blows[1]).toBeCloseTo(blows[0]!, 0);
  });

  it('monsters walk on once a guard has fallen', () => {
    const { world } = helped();
    step(world, [help(CALL, 800, 350)]);
    world.guards[0]!.health = 1;
    const monster = addMonster(world, 760, 350);
    run(world, 1);
    expect(world.guards).toHaveLength(0);
    expect(monster.mood.type).toBe('walk');
  });
});

describe('attributes', () => {
  const at = (type: HeroTypeId, level: number, ...ids: ItemId[]) =>
    heroStats({ type, level, items: ids.map((id) => ({ id, count: 1 })) });

  it('start heroes at the numbers they were given', () => {
    expect(H).toMatchObject({ health: 300, damage: 34, mana: 120 });
    expect(H.secondsPerAttack).toBeCloseTo(1.1 / 1.06);
    expect(ARCHER).toMatchObject({ health: 170, damage: 23, mana: 150 });
    expect(ARCHER.manaPerSecond).toBeCloseTo(0.71);
    expect(ARCHER.secondsPerAttack).toBeCloseTo(0.957, 2);
  });

  it('grow with each level, by different amounts for each hero', () => {
    expect(at('bulwark', 3).attributes).toEqual({ strength: 28, agility: 13, intellect: 14 });
    expect(at('longshot', 3).attributes).toEqual({ strength: 16, agility: 24, intellect: 19 });
  });

  it('strength adds health, agility attack speed, intellect mana and its return', () => {
    const strong = at('longshot', 1, 'oxBelt');
    expect(strong).toMatchObject({ health: ARCHER.health + 50, damage: ARCHER.damage, mana: ARCHER.mana });
    const quick = at('bulwark', 1, 'hunterBand');
    expect(quick.secondsPerAttack).toBeCloseTo(1.1 / 1.09);
    expect(quick).toMatchObject({ health: H.health, damage: H.damage });
    const wise = at('bulwark', 1, 'glassCharm');
    expect(wise).toMatchObject({ mana: H.mana + 48, damage: H.damage });
    expect(wise.manaPerSecond).toBeCloseTo(H.manaPerSecond + 0.09);
  });

  it('only the primary attribute adds damage', () => {
    expect(at('bulwark', 1, 'oxBelt').damage).toBe(H.damage + 5);
    expect(at('longshot', 1, 'hunterBand').damage).toBe(ARCHER.damage + 5);
  });

  it('intellect is for casting: little for attacks, more for abilities and mana', () => {
    for (const type of ['stormcaller', 'wildkeeper', 'frostweaver', 'soulbinder'] as const) {
      for (const level of [1, 10, 25]) {
        const wise = at(type, level);
        const attacks = wise.damage / wise.secondsPerAttack;
        const others = (['bulwark', 'longshot', 'berserker', 'nightblade'] as const).map((other) => at(other, level));
        for (const other of others) {
          expect(attacks).toBeLessThan((other.damage / other.secondsPerAttack) * 0.6);
          expect(wise.abilityPower).toBeGreaterThan(other.abilityPower);
          expect(wise.manaPerSecond).toBeGreaterThan(other.manaPerSecond * 1.2);
        }
      }
    }
  });

  it('health and mana are whole numbers at every level', () => {
    for (const type of Object.keys(HEROES) as HeroTypeId[]) {
      for (let level = 1; level <= 20; level++) {
        const { health, mana, damage } = at(type, level);
        for (const n of [health, mana, damage]) expect(Number.isInteger(n)).toBe(true);
      }
    }
  });
});

describe('the newer heroes', () => {
  function ready(type: HeroTypeId) {
    const world = createWorld(1, GROUND, undefined, type);
    world.nextWaveIn = Infinity;
    const hero = placeHero(world, 600, 350);
    for (const a of hero.abilities) a.rank = 1;
    hero.mana = 999;
    hero.cooldown = 999; // No ordinary attacks to confuse things.
    return { world, hero, base: heroStats({ type, level: 1, items: [] }) };
  }
  const cast = (slot: number, x = 0, y = 0): Command => ({ type: 'cast', heroId: 1, slot, x, y });
  const still = (world: World, x: number, y: number, type: MonsterTypeId = 'standard') =>
    Object.assign(addMonster(world, x, y), { type, health: 9999, stunnedFor: 9999 });

  it('every ability of every hero can be cast', () => {
    for (const type of Object.keys(HEROES) as HeroTypeId[]) {
      for (let slot = 0; slot < 4; slot++) {
        const ability: Ability = ABILITIES[HEROES[type].abilities[slot]!];
        if (ability.passive) continue;
        const { world, hero } = ready(type);
        hero.health = 50;
        still(world, 680, 350);
        const events = step(world, [cast(slot, 680, 350)]);
        expect(events.filter((e) => e.type === 'cast')).toHaveLength(1);
        if (ability.cooldownSeconds > 0) expect(hero.abilities[slot]!.cooldown).toBeGreaterThan(0);
        run(world, 1);
        expect(fits(GROUND, hero, H.radius - 3)).toBe(true);
      }
    }
  });

  it('Iron chains drag monsters to the hero, but not a golem, nor through a wall', () => {
    const { world, hero } = ready('berserker');
    const near = still(world, 780, 350);
    const heavy = still(world, 400, 350, 'golem');
    const walled = still(world, 600, 560);
    run(world, 0.5, [cast(0)]);
    const touching = HEROES.berserker.radius + M.radius;
    expect(distance(near, hero)).toBeGreaterThan(touching - 1);
    expect(distance(near, hero)).toBeLessThan(touching + 8);
    expect(heavy.x).toBe(400);
    expect(walled.y).toBe(560);
  });

  it('Crushing leap lands on the chosen place, then hurts and stuns', () => {
    const { world, hero, base } = ready('berserker');
    const monster = Object.assign(addMonster(world, 850, 350), { health: 9999 });
    step(world, [cast(3, 820, 350)]);
    expect(monster.health).toBe(9999);
    run(world, 0.35);
    expect(hero.x).toBeCloseTo(820);
    expect(monster.health).toBe(9999 - powered(base, ABILITIES.leap.damage[0]!));
    expect(monster.stunnedFor).toBeGreaterThan(0);
  });

  it('dashes and lines only need a direction, and go no further than their range', () => {
    const { world, hero } = ready('berserker');
    placeHero(world, 200, 350);
    run(world, 0.5, [cast(3, 1000, 350)]);
    expect(hero.x).toBeCloseTo(200 + ABILITIES.leap.castRange);
  });

  it('Blood rage raises all damage and heals from all of it, for a while', () => {
    const { world, hero, base } = ready('berserker');
    const monster = still(world, 640, 350);
    step(world, [cast(2)]);
    expect(heroStats(hero).secondsPerAttack).toBe(base.secondsPerAttack);
    hero.health = 50;
    hero.cooldown = 30;
    const before = monster.health;
    // An ability gains from it just as an attack does.
    step(world, [cast(0)]);
    const dealt = Math.round(powered(base, ABILITIES.chains.damage[0]!) * 1.3);
    expect(before - monster.health).toBe(dealt);
    expect(hero.health).toBeCloseTo(50 + dealt * 0.15 + base.healthPerSecond / 30, 5);
    run(world, ABILITIES.bloodrage.buff.seconds[0]!);
    expect(heroStats(hero)).toMatchObject({ allDamage: 0, allLeech: 0 });
  });

  it('Blood rage does nothing for the blows of a guard', () => {
    const { world, hero } = ready('berserker');
    const monster = still(world, 900, 350);
    step(world, [{ type: 'helperCast', heroId: 1, slot: HELPER.spells.findIndex((s) => s.guard), x: 865, y: 350 }]);
    hero.health = 50;
    const guard = world.guards[0]!;
    const blow = () => {
      const before = monster.health;
      guard.cooldown = 0;
      step(world, []);
      return before - monster.health;
    };
    run(world, 1);
    const usual = blow();
    expect(usual).toBeGreaterThan(0);
    hero.mana = 100;
    step(world, [cast(2)]);
    expect(blow()).toBe(usual);
  });

  it('Whirlwind sets off the on-hit effect of an item on about a third of its strikes', () => {
    const { world, hero } = ready('berserker');
    hero.items[0] = { id: 'thirstingBlade', count: 1 };
    const monster = still(world, 640, 350);
    step(world, [cast(1)]);
    let strikes = 0;
    let healed = 0;
    for (let i = 0; i < 9000; i++) {
      hero.mana = 100;
      hero.health = 50;
      monster.health = 9999;
      if (step(world, []).some((e) => e.type === 'whirl')) {
        strikes++;
        if (hero.health > 51) healed++;
      }
    }
    expect(strikes).toBeGreaterThan(900);
    expect(healed / strikes).toBeGreaterThan(0.28);
    expect(healed / strikes).toBeLessThan(0.39);
  });

  it('Iron chains halve the damage of monsters for five seconds', () => {
    const { world, hero } = ready('berserker');
    hero.health = 99999;
    const monster = Object.assign(addMonster(world, 636, 350), { health: 9999 });
    step(world, [cast(0)]);
    expect(monster.slowedFor).toBe(0);
    expect(monsterStats(monster)).toMatchObject({ damage: Math.round(M.damage / 2), secondsPerAttack: M.secondsPerAttack });
    const hurt = run(world, 4.9).filter((e) => e.type === 'hurt' && e.targetId === hero.id);
    expect(hurt.length).toBeGreaterThan(0);
    expect(hurt.every((e) => e.type === 'hurt' && e.damage === Math.round(M.damage / 2))).toBe(true);
    run(world, 0.2);
    expect(monsterStats(monster).damage).toBe(M.damage);
  });

  it('fury starts empty, comes from blows, chains and leaps, and never from time, levels or potions', () => {
    const { world, hero } = ready('berserker');
    expect(createWorld(1, GROUND, undefined, 'berserker').heroes[0]!.mana).toBe(0);
    hero.mana = 0;
    hero.items[0] = { id: 'manaPotion', count: 1 };
    run(world, 2, [{ type: 'useItem', heroId: 1, slot: 0 }, { type: 'testLevels', heroId: 1, count: 3 }]);
    expect(hero.mana).toBe(0);
    expect(hero.items[0]).toEqual({ id: 'manaPotion', count: 1 });
    expect(whyNotCast(hero, 3)).toBe('Not enough fury');
    const crowd = [640, 560].map((x) => still(world, x, 350));
    hero.cooldown = 0;
    step(world, [{ type: 'attack', heroId: 1, targetId: crowd[0]!.id }]);
    expect(hero.mana).toBe(HEROES.berserker.fury.perAttack);
    hero.cooldown = 999;
    step(world, [cast(0)]);
    const { fury } = ABILITIES.chains;
    expect(hero.mana).toBe(HEROES.berserker.fury.perAttack + 2 * fury.perMonster);
    const before = hero.mana;
    run(world, 0.5, [cast(3, 600, 350)]);
    expect(hero.mana).toBe(before - ABILITIES.leap.mana + 2 * ABILITIES.leap.fury.perMonster);
    hero.mana = 95;
    hero.abilities[0]!.cooldown = 0;
    step(world, [cast(0)]);
    expect(hero.mana).toBe(100);
  });

  it('Whirlwind goes on while the key is held, faster on foot, and stops when let go', () => {
    const { world, hero, base } = ready('berserker');
    hero.mana = 100;
    const [near, far] = [still(world, 660, 350), still(world, 800, 350)];
    run(world, 1, [cast(1)]);
    const turn = powered(base, ABILITIES.whirlwind.damage[0]!) + base.damage * ABILITIES.whirlwind.attackShare[0]!;
    expect((9999 - near.health) / 4).toBeCloseTo(turn, 0);
    expect(far.health).toBe(9999);
    expect(heroStats(hero).speed).toBeCloseTo(base.speed * 1.2);
    expect(hero.mana).toBeCloseTo(90 - ABILITIES.whirlwind.hold.perSecond, 0);
    step(world, [{ type: 'letGo', heroId: 1 }]);
    const { health } = near;
    run(world, 1);
    expect(near.health).toBe(health);
    expect(heroStats(hero).speed).toBe(base.speed);
  });

  it('Whirlwind can be taken up again at once, but not twice at a time', () => {
    const { world, hero } = ready('berserker');
    hero.mana = 100;
    step(world, [cast(1)]);
    expect(whyNotCast(hero, 1)).toBe('Already at it');
    step(world, [{ type: 'letGo', heroId: 1 }]);
    expect(whyNotCast(hero, 1)).toBeNull();
    step(world, [cast(1)]);
    expect(hero.holding).not.toBeNull();
  });

  it('Whirlwind stops by itself when the fury is gone, and makes no ordinary attacks meanwhile', () => {
    const { world, hero } = ready('berserker');
    Object.assign(hero, { mana: 100, cooldown: 0 });
    still(world, 640, 350);
    const events = run(world, 4, [cast(1)]);
    expect(events.filter((e) => e.type === 'attack')).toHaveLength(0);
    run(world, 0.2);
    expect(hero.holding).toBeNull();
  });

  it('Flicker strike cuts what it passes, harder the harder the hero hits, and ends beyond it', () => {
    const { world, hero, base } = ready('nightblade');
    const monster = still(world, 700, 350);
    run(world, 0.4, [cast(0, 850, 350)]);
    expect(hero.x).toBeCloseTo(850);
    const { damage, attackShare, cooldownSeconds } = ABILITIES.flicker;
    expect(monster.health).toBe(9999 - Math.round(damage[0]! * (1 + base.abilityPower) + attackShare[0]! * base.damage));
    expect(hero.abilities[0]!.cooldown).toBeGreaterThan(toTicks(cooldownSeconds - 1));
  });

  it('Flicker strike is ready again within a second if it kills', () => {
    const { world, hero } = ready('nightblade');
    for (const x of [680, 700, 760]) still(world, x, 350).health = 1;
    const events = step(world, [cast(0, 850, 350)]);
    expect(hero.abilities[0]!.cooldown).toBeLessThanOrEqual(toTicks(1));
    // Said once, however many it kills.
    expect(events.filter((e) => e.type === 'killingBlow')).toEqual([{ type: 'killingBlow', heroId: 1, x: 760, y: 350 }]);
  });

  it('Flicker strike says nothing of a killing blow if all it struck still stand', () => {
    const { world } = ready('nightblade');
    still(world, 700, 350);
    expect(step(world, [cast(0, 850, 350)]).some((e) => e.type === 'killingBlow')).toBe(false);
  });

  it('Evasion makes about its share of attacks miss', () => {
    const { world, hero } = ready('nightblade');
    const [monster] = [Object.assign(addMonster(world, 636, 350), { health: 1e9 })];
    for (const [rank, share] of [[0, 0], [1, 0.15], [4, 0.5], [8, 0.68]] as const) {
      hero.abilities[2]!.rank = rank;
      const events: GameEvent[] = [];
      for (let i = 0; i < 3000; i++) {
        hero.health = 999;
        monster.cooldown = 0;
        events.push(...step(world));
      }
      const struck = events.filter((e) => e.type === 'hurt' && e.targetId === hero.id).length;
      const missed = events.filter((e) => e.type === 'evaded').length;
      expect(struck + missed).toBeGreaterThan(2900);
      expect(Math.abs(missed / (struck + missed) - share)).toBeLessThan(0.03);
    }
  });

  it('Thousand cuts moves with the hero', () => {
    const { world } = ready('nightblade');
    const monster = still(world, 900, 350);
    run(world, 0.2, [cast(3)]);
    expect(monster.health).toBe(9999);
    run(world, 1.5, [{ type: 'steer', heroId: 1, dx: 1, dy: 0 }]);
    expect(monster.health).toBeLessThan(9999);
  });

  it('Forked lightning jumps between monsters, hitting each once, and costs nothing if it finds none', () => {
    const { world, hero, base } = ready('stormcaller');
    expect(step(world, [cast(0, 800, 350)])).toContainEqual({ type: 'noTarget', heroId: 1 });
    expect(hero.mana).toBeGreaterThan(base.mana - 1);
    expect(hero.abilities[0]!.cooldown).toBe(0);
    const row = [700, 800, 900, 1000, 1050].map((x) => still(world, x, 350));
    step(world, [cast(0, 700, 350)]);
    const hurt = powered(base, ABILITIES.fork.damage[0]!);
    expect(row.map((m) => 9999 - m.health)).toEqual([hurt, hurt, hurt, hurt, 0]);
  });

  it('Blink moves at once, even past a wall, and gives a shield', () => {
    const { world, hero, base } = ready('stormcaller');
    step(world, [cast(2, 640, 590)]);
    expect(hero.y).toBeGreaterThan(520);
    expect(fits(GROUND, hero, HEROES.stormcaller.radius)).toBe(true);
    expect(hero.shield).toBe(powered(base, ABILITIES.blink.shield.amount[0]!));
  });

  it('Ball lightning shoots for twenty seconds at what comes near, and nobody turns on the hero for it', () => {
    const { world, hero, base } = ready('stormcaller');
    placeHero(world, 300, 350);
    const walker = Object.assign(addMonster(world, 520, 350), { health: 9999 });
    const away = still(world, 1000, 350);
    step(world, [cast(3, 690, 350)]);
    const more = run(world, 2.5);
    expect(walker.health).toBeLessThan(9999);
    expect(walker.mood.type).toBe('walk');
    expect(more.some((e) => e.type === 'zap')).toBe(true);
    expect(away.health).toBe(9999);
    expect((9999 - walker.health) % powered(base, ABILITIES.ball.damage[0]!)).toBe(0);
    run(world, 16.5);
    expect(world.zones).toHaveLength(1);
    run(world, 1.2);
    expect(world.zones).toHaveLength(0);
    expect(hero.deaths).toBe(0);
  });

  it('Ball lightning shoots one monster until it is dead, then the next, and wastes no bolts', () => {
    const { world, base } = ready('stormcaller');
    const [near, far] = [still(world, 740, 350), still(world, 780, 400)];
    const bolt = powered(base, ABILITIES.ball.damage[0]!);
    near!.health = bolt * 2;
    step(world, [cast(3, 700, 350)]);
    const shots = run(world, 3).filter((e) => e.type === 'zap').length;
    run(world, 0.2);
    expect(near!.health).toBe(0);
    // Each bolt landed, apart from those still on their way.
    const landed = 2 + (9999 - far!.health) / bolt;
    expect(Math.abs(shots - landed)).toBeLessThanOrEqual(1);
  });

  it('Ball lightning shoots faster the more monsters are near', () => {
    const { everySeconds, crowd } = ABILITIES.ball.ball;
    expect([everySeconds[0], everySeconds[1], everySeconds[2], crowd]).toEqual([0.3, 0.25, 0.2, 10]);
    for (const [count, every] of [[1, 0.3], [10, 0.3], [11, 0.25], [20, 0.25], [21, 0.2], [31, 0.15], [41, 0.1], [60, 0.1]] as const) {
      const { world } = ready('stormcaller');
      for (let i = 0; i < count; i++) still(world, 640 + (i % 10) * 12, 320 + Math.floor(i / 10) * 12);
      step(world, [cast(3, 700, 350)]);
      const shots = run(world, 6).filter((e) => e.type === 'zap').length;
      expect(Math.abs(shots - 6 / every)).toBeLessThanOrEqual(1);
    }
  });

  it('Tangling roots lie in a strip for ten seconds, hurting and slowing by half', () => {
    const { world } = ready('wildkeeper');
    const caught = Object.assign(addMonster(world, 800, 350), { health: 9999 });
    const beside = still(world, 800, 600);
    const behind = still(world, 500, 350);
    step(world, [cast(0, 900, 350)]);
    const { x } = caught;
    run(world, 1);
    expect(Math.abs(caught.x - x)).toBeCloseTo(M.speed / 2, 0);
    expect(caught.health).toBeLessThan(9999);
    for (const m of [beside, behind]) expect(m.health).toBe(9999);
    run(world, 8.4);
    expect(world.zones).toHaveLength(1);
    run(world, 0.7);
    expect(world.zones).toHaveLength(0);
  });

  it('Regrowth gives back half of full health in all at first, and 120% at its best', () => {
    const { seconds, stats } = ABILITIES.regrowth.buff;
    const inAll = stats.map(({ healthShare }, rank) => Math.round(100 * healthShare * seconds[rank]!));
    expect(inAll).toEqual([50, 60, 70, 80, 90, 100, 110, 120]);
  });

  it('Regrowth heals everyone on the hero\'s side in the area, treants too, and nobody outside it', () => {
    const { world, hero, base } = ready('wildkeeper');
    hero.abilities[2]!.rank = 2;
    step(world, [cast(2, 700, 350)]);
    const [one, other] = world.guards;
    Object.assign(other!, { x: 900, post: { x: 900, y: 350 } });
    for (const unit of [hero, one!, other!]) unit.health = 20;
    run(world, 2, [cast(1, 640, 350)]);
    const share = ABILITIES.regrowth.buff.stats[0]!.healthShare;
    expect(hero.health).toBeCloseTo(20 + share * 2 * base.health, -1);
    expect(one!.health).toBeCloseTo(20 + share * 2 * guardStats(one!).health, -1);
    expect(other!.health).toBe(20);
    one!.leavesIn = 9999;
    run(world, 10);
    expect(one!.health).toBeLessThanOrEqual(guardStats(one!).health);
    expect(one!.mending).toBeNull();
  });

  it('treants come in the number their rank says, and fight', () => {
    const { world, hero } = ready('wildkeeper');
    hero.abilities[2]!.rank = 3;
    const monster = still(world, 760, 350);
    step(world, [cast(2, 760, 350)]);
    expect(world.guards.map((g) => g.kind)).toEqual(['treant', 'treant', 'treant']);
    run(world, 3);
    expect(monster.health).toBeLessThan(9999);
  });

  it('treants turn monsters on themselves, even those that were after their hero, and again before long', () => {
    const { world, hero } = ready('wildkeeper');
    hero.abilities[2]!.rank = 1;
    const monster = still(world, 760, 350);
    monster.mood = { type: 'chase', targetId: hero.id, lostFor: 0 };
    step(world, [cast(2, 700, 350)]);
    run(world, 0.1);
    const treant = world.guards[0]!;
    expect(monster.mood).toMatchObject({ targetId: treant.id });
    monster.mood = { type: 'chase', targetId: hero.id, lostFor: 0 };
    run(world, SUMMONS.treant.taunt.everySeconds);
    expect(monster.mood).toMatchObject({ targetId: treant.id });
  });

  it('treants can be sent elsewhere while the ability is not ready, for nothing, and only as long as they stand', () => {
    const { world, hero } = ready('wildkeeper');
    hero.abilities[2]!.rank = 8;
    step(world, [cast(2, 700, 350)]);
    expect(world.guards).toHaveLength(6);
    const { mana } = hero;
    step(world, [cast(2, 1000, 350)]); // Further than it could be cast.
    expect(world.guards).toHaveLength(6);
    expect(hero.mana).toBeGreaterThanOrEqual(mana);
    expect(hero.order.type).not.toBe('cast');
    run(world, 5);
    for (const g of world.guards) expect(Math.abs(g.x - 1000)).toBeLessThan(60);
    world.guards = [];
    expect(canSend(world, hero, 2)).toBe(false);
  });

  it('treants go after a spider that shoots at them from beyond their place, and come back', () => {
    const { world, hero } = ready('wildkeeper');
    hero.abilities[2]!.rank = 1;
    step(world, [cast(2, 700, 350)]);
    const treant = world.guards[0]!;
    treant.leavesIn = 9999;
    // Out of its notice, so somebody has to be told to shoot.
    const spider = Object.assign(addMonster(world, 700 + SUMMONS.treant.noticeRange + 30, 350), { type: 'spitter' as const, rootedFor: 9999, strength: 0.01 });
    world.spits.push({ id: world.nextId++, monsterId: spider.id, targetId: treant.id, x: 710, y: 350, damage: 1, speed: 300 });
    run(world, 3);
    expect(treant.x).toBeGreaterThan(740);
    run(world, 14);
    expect(world.monsters).toHaveLength(0);
    expect(treant.x).toBeCloseTo(treant.post.x, -1);
  });

  it('treants gain a share of what their hero has, items and all, so that damage, health and speed serve better than intellect', () => {
    const treant = (...ids: ItemId[]) => {
      const { world, hero } = ready('wildkeeper');
      hero.abilities[2]!.rank = 1;
      hero.items = [...ids.map((id) => ({ id, count: 1 })), ...Array(6 - ids.length).fill(null)];
      step(world, [cast(2, 760, 350)]);
      return guardStats(world.guards[0]!);
    };
    const bare = treant();
    expect(treant('warforgedBlade').damage).toBe(bare.damage + Math.round(ITEMS.warforgedBlade.stats.damage * 0.3));
    expect(treant('titanHide').health - bare.health).toBeCloseTo(ITEMS.titanHide.stats.health / 2, -1);
    expect(treant('tempestGloves').secondsPerAttack).toBeLessThan(bare.secondsPerAttack * 0.8);
    const each = (s: { damage: number; secondsPerAttack: number }) => s.damage / s.secondsPerAttack;
    expect(each(treant('twinCleaver'))).toBeGreaterThan(1.2 * each(treant('blazingOrb')));
  });

  it('Grasping roots hold at once and keep crushing', () => {
    const { world, base } = ready('wildkeeper');
    const monster = Object.assign(addMonster(world, 900, 350), { health: 9999 });
    step(world, [cast(3, 900, 350)]);
    const { x } = monster;
    run(world, 2.3);
    expect(monster.x).toBe(x);
    run(world, 3);
    expect(monster.health).toBe(9999 - 8 * powered(base, ABILITIES.roots.damage[0]!));
  });

  it('death ends buffs and dashes', () => {
    const { world, hero } = ready('nightblade');
    hero.abilities[2]!.rank = 0; // So that nothing misses.
    addMonster(world, 640, 350).health = 9999;
    step(world, [cast(3)]);
    Object.assign(hero, { health: 1, dash: null });
    run(world, 2);
    expect(hero.deaths).toBe(1);
    expect(hero).toMatchObject({ buffs: [], dash: null });
    expect(world.zones).toHaveLength(0);
  });
});

describe('the six heroes with passives', () => {
  function ready(type: HeroTypeId, passiveRank = 0) {
    const world = createWorld(1, GROUND, undefined, type);
    world.nextWaveIn = Infinity;
    const hero = placeHero(world, 600, 350);
    for (const a of hero.abilities) a.rank = 1;
    hero.abilities[2]!.rank = passiveRank;
    hero.mana = 999;
    hero.cooldown = 999;
    return { world, hero, base: heroStats({ type, level: 1, items: [] }) };
  }
  const cast = (slot: number, x = 0, y = 0): Command => ({ type: 'cast', heroId: 1, slot, x, y });
  const attack = (monster: Monster): Command => ({ type: 'attack', heroId: 1, targetId: monster.id });
  const still = (world: World, x: number, y: number, type: MonsterTypeId = 'standard') =>
    Object.assign(addMonster(world, x, y), { type, health: 9999, stunnedFor: 9999 });
  const NEW = ['wyrmsworn', 'tidebreaker', 'duskhunter', 'windlancer', 'frostweaver', 'soulbinder'] as const;

  it('each has damage on Q, a passive on F and an ultimate on R', () => {
    for (const type of NEW) {
      const [q, , f, r] = HEROES[type].abilities.map((id): Ability => ABILITIES[id]);
      expect(q!.damage).toHaveLength(8);
      expect(f!.passive).toHaveLength(8);
      expect(r!.levelNeeded[0]).toBe(6);
    }
  });

  it('every ability has as many numbers as it has ranks', () => {
    for (const ability of Object.values(ABILITIES) as Ability[]) {
      const { damage, passive, stunSeconds, rootSeconds, buff, weaken, slow, shield, chain, attackShare, summon } = ability;
      const lists = [damage, passive, stunSeconds, rootSeconds, buff?.stats, buff?.seconds, weaken?.more, slow?.seconds, shield?.amount, shield?.ofHealth, chain?.targets, attackShare, summon?.count, summon?.older, ability.beam?.seconds, slow?.toSpeed, ability.hamper?.toDamage].filter((l) => typeof l !== 'number');
      for (const list of lists) if (list) expect(list, ability.name).toHaveLength(ability.levelNeeded.length);
      for (const id of ability.form?.abilities ?? []) expect(ABILITIES).toHaveProperty(id);
    }
  });

  it('every rank makes something about an ability better, and nothing worse', () => {
    for (const ability of Object.values(ABILITIES) as Ability[]) {
      const { damage, passive = [], stunSeconds, rootSeconds, buff, weaken, slow, shield, chain, attackShare, summon, beam, hamper } = ability;
      const bonuses = [passive, buff?.stats ?? []].flatMap((stats) => Object.keys(stats[0] ?? {}).concat(Object.keys(stats.at(-1) ?? {})).map((k) => stats.map((s) => (s as Record<string, number>)[k] ?? 0)));
      const falling = [slow?.toSpeed, hamper?.toDamage].flatMap((l) => (Array.isArray(l) ? [l.map((n) => -n)] : []));
      const lists = [damage, stunSeconds, rootSeconds, buff?.seconds, weaken?.more, slow?.seconds, shield?.amount, shield?.ofHealth, chain?.targets, attackShare, summon?.count, summon?.older, beam?.seconds, ...bonuses, ...falling].filter((l) => l !== undefined);
      for (let rank = 1; rank < ability.levelNeeded.length; rank++) {
        expect(lists.some((l) => l[rank]! > l[rank - 1]!), `${ability.name} ${rank + 1}`).toBe(true);
        expect(lists.every((l) => l[rank]! >= l[rank - 1]!), `${ability.name} ${rank + 1}`).toBe(true);
      }
    }
  });

  it('there is something to spend the point of each of the first 28 levels on, however the others were spent', () => {
    for (const { abilities } of Object.values(HEROES)) {
      const needed = abilities.flatMap((id) => ABILITIES[id].levelNeeded);
      expect(needed).toHaveLength(28);
      for (let level = 1; level <= 28; level++) expect(needed.filter((n) => n <= level).length).toBeGreaterThanOrEqual(level);
    }
  });

  it('a passive is learned like the rest, but never cast', () => {
    const { world, hero } = ready('tidebreaker');
    expect(step(world, [cast(2)]).filter((e) => e.type === 'cast')).toEqual([]);
    expect(whyNotCast(hero, 2)).toBe('Not learned yet');
    step(world, [{ type: 'learn', heroId: 1, slot: 2 }]);
    expect(hero.abilities[2]!.rank).toBe(1);
    expect(whyNotCast(hero, 2)).toBe('Always at work');
    expect(step(world, [cast(2)]).filter((e) => e.type === 'cast')).toEqual([]);
    expect(hero.abilities[2]!.cooldown).toBe(0);
  });

  it('Wide swing also hits monsters beside the target, for part of the damage', () => {
    const { world, hero, base } = ready('tidebreaker', 2);
    const [target, beside, away] = [still(world, 640, 350), still(world, 660, 390), still(world, 840, 350)];
    hero.cooldown = 0;
    step(world, [attack(target)]);
    expect(target.health).toBe(9999 - base.damage);
    expect(beside.health).toBe(9999 - Math.round(base.damage * 0.4));
    expect(away.health).toBe(9999);
  });

  it('leech heals from every monster an attack reaches, but other effects only touch the target', () => {
    const { world, hero, base } = ready('tidebreaker', 2);
    hero.items[0] = { id: 'thirstingBlade', count: 1 };
    const [target, beside] = [still(world, 640, 350), still(world, 660, 390)];
    const { damage, healthPerSecond } = heroStats(hero);
    Object.assign(hero, { health: 50, cooldown: 0 });
    step(world, [attack(target)]);
    expect(hero.health).toBeCloseTo(50 + (damage + Math.round(damage * 0.4)) * 0.15 + healthPerSecond / 30, 5);
    hero.items[0] = { id: 'frostEdge', count: 1 };
    hero.cooldown = 0;
    step(world, [attack(target)]);
    expect([target.slowedFor > 0, beside.slowedFor > 0]).toEqual([true, false]);
    hero.items[0] = { id: 'thirstingBlade', count: 1 };
    hero.health = 50;
    hero.mana = 200;
    step(world, [cast(0, 640, 350)]);
    expect(hero.health).toBeLessThan(51);
    expect(base.lifeSteal).toBe(0);
  });

  it('Undertow holds monsters in place, but they still fight', () => {
    const { world, hero } = ready('tidebreaker');
    const far = Object.assign(addMonster(world, 800, 350), { health: 9999 });
    const near = Object.assign(addMonster(world, 636, 350), { health: 9999 });
    step(world, [cast(1, 720, 350)]);
    const { x } = far;
    run(world, 1.5);
    expect(far.x).toBe(x);
    expect(near.health).toBeLessThan(9999);
    expect(hero.health).toBeLessThan(heroStats(hero).health);
    run(world, 1.5);
    expect(far.x).not.toBe(x);
  });

  it('Maelstrom keeps dragging monsters in', () => {
    const { world, hero } = ready('tidebreaker');
    const monster = still(world, 820, 350);
    const golem = still(world, 420, 350, 'golem');
    run(world, 2, [cast(3)]);
    expect(distance(monster, hero)).toBeLessThan(60);
    expect(golem.x).toBe(420);
    expect(golem.health).toBeLessThan(9999);
  });

  it('Burning scales take the edge off blows and burn everything close by, but not through a wall', () => {
    const { world, hero, base } = ready('wyrmsworn', 4);
    const far = still(world, 800, 350);
    const close = still(world, 690, 350);
    run(world, 1);
    expect(close.health).toBe(9999 - 2 * powered(base, 18 / 2));
    expect(far.health).toBe(9999);
    const monster = Object.assign(addMonster(world, 636, 350), { health: 9999, strength: 10 });
    while (hero.health === base.health) step(world);
    expect(hero.health).toBeCloseTo(base.health - M.damage * 10 * 0.77 * GETS_BY);
    expect(monster.health).toBeGreaterThan(9900);
    placeHero(world, 600, 590);
    const beyond = still(world, 600, 470);
    run(world, 1);
    expect(beyond.health).toBe(9999);
  });

  it('Challenge turns monsters on the hero, even from a guard', () => {
    const { world, hero, base } = ready('wyrmsworn');
    const monster = addMonster(world, 760, 350);
    monster.mood = { type: 'chase', targetId: 77, lostFor: 0 };
    step(world, [cast(1)]);
    expect(monster.mood).toMatchObject({ type: 'chase', targetId: hero.id });
    const { amount, ofHealth } = ABILITIES.challenge.shield;
    expect(hero.shield).toBe(Math.round(amount[0]! * (1 + base.abilityPower) + ofHealth[0]! * base.health));
    expect(monsterStats(monster).damage).toBe(Math.round(M.damage / 2));
    expect(monsterStats(monster).secondsPerAttack).toBeCloseTo(M.secondsPerAttack / 1.5);
  });

  it('the dragon attacks from afar, with fire that bursts and still lands if the form ends first', () => {
    const { world, hero } = ready('wyrmsworn');
    const [target, beside] = [still(world, 770, 350), still(world, 800, 350)];
    step(world, [cast(3)]);
    hero.cooldown = 0;
    for (let i = 0; i < 90 && world.arrows.length === 0; i++) step(world, [{ type: 'attack', heroId: 1, targetId: target.id }]);
    expect(world.arrows).toHaveLength(1);
    expect(distance(hero, target)).toBeGreaterThan(130);
    hero.buffs = hero.buffs.filter((b) => b.ability !== 'dragon');
    hero.order = { type: 'move', to: { x: hero.x, y: hero.y } };
    for (let i = 0; i < 30 && world.arrows.length > 0; i++) step(world);
    expect(world.arrows).toEqual([]);
    expect(target.health).toBeLessThan(9999);
    expect(beside.health).toBe(9999); // The burst is the dragon's, who is gone.
  });

  it('burning reaches twice as far in Dragon form', () => {
    const { world, hero } = ready('wyrmsworn', 1);
    const far = still(world, hero.x + 230, hero.y);
    const burnt = () => {
      far.health = 9999;
      for (let i = 0; i < 20; i++) burnAround(world, hero, []), world.tick++;
      return 9999 - far.health;
    };
    expect(burnt()).toBe(0);
    hero.buffs.push({ ability: 'dragon', rank: 1, ticksLeft: 999 });
    expect(burnt()).toBeGreaterThan(0);
  });

  it('a level gained in Dragon form is spent once it is over', () => {
    const { world, hero } = ready('wyrmsworn');
    hero.abilities[0]!.rank = 1;
    hero.skillPoints = 1;
    hero.level = 12;
    step(world, [cast(3)]);
    step(world, [{ type: 'learn', heroId: 1, slot: 0 }]);
    expect([hero.abilities[0]!.rank, hero.skillPoints]).toEqual([1, 1]);
    hero.buffs = [];
    step(world, [{ type: 'learn', heroId: 1, slot: 0 }]);
    expect([hero.abilities[0]!.rank, hero.skillPoints]).toEqual([2, 0]);
  });

  it('Dragon form lends its own Q and E for a while, ready at once', () => {
    const { world, hero, base } = ready('wyrmsworn');
    step(world, [cast(0, 700, 350)]);
    expect(hero.abilities[0]!.cooldown).toBeGreaterThan(0);
    step(world, [cast(3)]);
    expect(abilityIn(hero, 0)).toMatchObject({ id: 'breath', rank: 1 });
    expect(abilityIn(hero, 1)!.id).toBe('wings');
    expect(abilityIn(hero, 2)!.id).toBe('scales');
    expect(heroStats(hero).damage).toBe(base.damage + 25);
    expect(heroStats(hero).attackRange).toBeGreaterThan(base.attackRange);
    hero.mana = 100;
    const monster = still(world, 900, 350);
    step(world, [cast(0, 900, 350)]);
    expect(monster.health).toBe(9999 - powered(base, ABILITIES.breath.damage[0]!));
    run(world, ABILITIES.dragon.buff.seconds[0]!);
    expect(abilityIn(hero, 0)!.id).toBe('cinder');
    expect(heroStats(hero).damage).toBe(base.damage);
  });

  it('what the dragon does costs nothing, and it is a dragon for at most half the time', () => {
    const { world, hero } = ready('wyrmsworn', 4);
    step(world, [cast(3)]);
    hero.mana = 0;
    expect(whyNotCast(hero, 0)).toBeNull();
    expect(whyNotCast(hero, 1)).toBeNull();
    const { dragon, sweep } = ABILITIES;
    expect(dragon.buff.seconds).toEqual([18, 20, 30, 40]);
    for (const rank of [0, 1, 2, 3]) for (const less of [0, 0.25, 0.5]) expect(cooldownOf(dragon, rank, less)).toBeGreaterThanOrEqual(2 * dragon.buff.seconds[rank]!);
    expect(cooldownOf(sweep, 0, 0.5)).toBe(sweep.cooldownSeconds / 2);
  });

  it('Blood moon lets her shoot while she walks, and only then', () => {
    const { world, hero } = ready('duskhunter');
    hero.cooldown = 0;
    const monster = still(world, 700, 350);
    const walk = () => run(world, 0.8, [{ type: 'steer', heroId: 1, dx: -1, dy: 0 }]);
    walk();
    expect(monster.health).toBe(9999);
    placeHero(world, 600, 350);
    const { x } = hero;
    step(world, [cast(3)]);
    walk();
    expect(monster.health).toBeLessThan(9999);
    // As far as she would have come without shooting.
    expect(x - hero.x).toBeCloseTo(heroStats(hero).speed * 0.8, -1);
  });

  it('counts the damage each hero does, but not beyond what was left', () => {
    const { world, hero } = ready('duskhunter');
    const monster = still(world, 700, 350);
    monster.health = 5;
    step(world, [cast(0, 700, 350)]);
    expect(monster.health).toBe(0);
    expect(hero.dealt).toBe(5);
  });

  it('the dragon can use its abilities even if Q and E were never learned', () => {
    const { world, hero } = ready('wyrmsworn');
    hero.abilities[0]!.rank = 0;
    step(world, [cast(3)]);
    expect(whyNotCast(hero, 0)).toBeNull();
  });

  it('Heartseeker strikes one monster only', () => {
    const { world, base } = ready('duskhunter');
    const [one, other] = [still(world, 800, 350), still(world, 830, 350)];
    step(world, [cast(0, 800, 350)]);
    expect(one.health).toBe(9999 - powered(base, ABILITIES.heartseeker.damage[0]!));
    expect(other.health).toBe(9999);
  });

  it('Heartseeker goes to the monster picked, however crowded, and follows it into range', () => {
    const { world, hero, base } = ready('duskhunter');
    const crowd = [800, 806, 812].map((x) => still(world, x, 350));
    // Pointed at the last, though the first is nearer the place that was clicked.
    step(world, [{ type: 'cast', heroId: 1, slot: 0, x: 800, y: 350, targetId: crowd[2]!.id }]);
    const hurt = powered(base, ABILITIES.heartseeker.damage[0]!);
    expect(crowd.map((m) => 9999 - m.health)).toEqual([0, 0, hurt]);
    hero.abilities[0]!.cooldown = 0;
    placeHero(world, 200, 350);
    step(world, [{ type: 'cast', heroId: 1, slot: 0, x: 0, y: 0, targetId: crowd[1]!.id }]);
    expect(hero.order).toMatchObject({ type: 'cast', targetId: crowd[1]!.id });
    run(world, 2);
    expect(9999 - crowd[1]!.health).toBeGreaterThanOrEqual(hurt);
    expect(step(world, [{ type: 'cast', heroId: 1, slot: 0, x: 0, y: 0, targetId: 12345 }])).toContainEqual({ type: 'noTarget', heroId: 1 });
  });

  it("Hunter's mark makes monsters take more damage from everything", () => {
    const { world, base } = ready('duskhunter');
    const monster = still(world, 800, 350);
    step(world, [cast(1, 800, 350)]);
    step(world, [cast(0, 800, 350)]);
    expect(monster.health).toBe(9999 - Math.round(powered(base, ABILITIES.heartseeker.damage[0]!) * 1.15));
  });

  it('Split shot sends weaker arrows at others in reach', () => {
    const { world, hero, base } = ready('duskhunter', 2);
    const [target, a, b, c] = [still(world, 700, 350), still(world, 720, 390), still(world, 730, 310), still(world, 770, 350)];
    hero.cooldown = 0;
    step(world, [attack(target)]);
    expect(world.arrows).toHaveLength(3);
    hero.cooldown = 999;
    run(world, 0.6);
    const share = Math.round(base.damage * 0.6);
    expect([target, a, b, c].map((m) => 9999 - m.health)).toEqual([base.damage, share, share, 0]);
  });

  it('Frenzy marks each monster up to a limit, for good, and each is attacked as fast as its own marks allow', () => {
    const { world, hero, base } = ready('windlancer', 1);
    const [one, other] = [still(world, 650, 350), still(world, 550, 350)];
    const speed = (s: { secondsPerAttack: number }) => HEROES.windlancer.secondsPerAttack / s.secondsPerAttack;
    hero.cooldown = 0;
    run(world, 20, [attack(one)]);
    expect(one.frenzy).toEqual({ [hero.id]: 10 });
    expect(speed(heroStats(hero))).toBeCloseTo(speed(base) + 0.4);
    // Another starts from nothing, and is not struck at the speed of the first.
    hero.cooldown = 0;
    step(world, [attack(other)]);
    expect(other.frenzy).toEqual({ [hero.id]: 1 });
    expect(hero.cooldown).toBe(toTicks(base.secondsPerAttack));
    // Long after, the first still has all of its marks.
    run(world, 60, [{ type: 'stop', heroId: hero.id } as Command, { type: 'move', heroId: hero.id, x: 600, y: 350 }]);
    hero.cooldown = 0;
    step(world, [attack(one)]);
    expect(one.frenzy).toEqual({ [hero.id]: 10 });
    expect(hero.cooldown).toBeLessThan(toTicks(base.secondsPerAttack));
  });

  it('only a hero with Frenzy leaves marks', () => {
    const { world, hero } = ready('berserker', 1);
    const one = still(world, 650, 350);
    hero.cooldown = 0;
    run(world, 5, [attack(one)]);
    expect(one.health).toBeLessThan(9999);
    expect(one.frenzy).toBeUndefined();
  });

  it('Storm ride goes to each monster in turn, then round again, until it has struck 7 times', () => {
    const { world, hero, base } = ready('windlancer');
    const row = [700, 850, 1000].map((x) => still(world, x, 350));
    const when: number[] = [];
    const whom: number[] = [];
    step(world, [cast(3, 700, 350)]);
    for (let tick = 1; tick <= 60; tick++) {
      for (const e of step(world)) if (e.type === 'chain') when.push(tick), whom.push(e.points[0]!.x);
    }
    const blows = row.map((m) => (9999 - m.health) / powered(base, ABILITIES.stormride.damage[0]!));
    expect(blows.reduce((a, b) => a + b)).toBe(ABILITIES.stormride.chain.targets[0]);
    expect(whom.slice(0, 3)).toEqual([700, 850, 1000]);
    whom.slice(1).forEach((x, i) => expect(x).not.toBe(whom[i]));
    // One at a time, so that each blow can be seen.
    when.slice(1).forEach((tick, i) => expect(tick - when[i]!).toBe(6));
    expect(hero.ride).toBeNull();
    expect(fits(GROUND, hero, HEROES.windlancer.radius)).toBe(true);
  });

  it('Storm ride gives a single monster every one of its blows', () => {
    for (const rank of [1, 2, 3, 4]) {
      const { world, hero, base } = ready('windlancer');
      hero.abilities[3]!.rank = rank;
      const monster = still(world, 700, 350);
      monster.health = 99999;
      step(world, [cast(3, 700, 350)]);
      const sides: number[] = [];
      for (let i = 0; i < 120 && hero.ride; i++) if (step(world).some((e) => e.type === 'chain')) sides.push(Math.sign(hero.x - monster.x));
      expect(hero.ride).toBeNull();
      // Behind it each time, seen from where the hero was before.
      sides.forEach((side, i) => expect(side).toBe(i % 2 ? -1 : 1));
      const { damage, chain } = ABILITIES.stormride;
      expect(99999 - monster.health).toBe(chain.targets[rank - 1]! * powered(base, damage[rank - 1]!));
      expect(distance(hero, monster)).toBeLessThan(60);
    }
  });

  /** One to be struck, and others: right behind, behind at the edge of the wedge, beside, too far to the side, beyond its reach, and behind the hero. */
  const lined = (world: World) => [[640, 350], [700, 350], [780, 400], [640, 385], [700, 420], [870, 350], [560, 350]].map(([x, y]) => still(world, x!, y!));

  it('Tailwind sends attacks on through the target, to those behind it and nobody beside', () => {
    const { world, hero, base } = ready('windlancer');
    const all = lined(world);
    step(world, [cast(1)]);
    hero.cooldown = 0;
    const events = step(world, [attack(all[0]!)]);
    const more = Math.round(base.damage * ABILITIES.tailwind.buff.stats[0]!.pierce);
    expect(all.map((m) => 9999 - m.health)).toEqual([base.damage, more, more, 0, 0, 0, 0]);
    expect(events).toContainEqual(expect.objectContaining({ type: 'pierce', to: { x: 840, y: 350 }, struck: [{ x: 700, y: 350 }, { x: 780, y: 400 }] }));
  });

  it('Storm ride goes right behind a monster and strikes back through it, with the wind of Tailwind if that is up', () => {
    for (const tailwind of [false, true]) {
      const { world, hero, base } = ready('windlancer');
      const all = lined(world);
      if (tailwind) step(world, [cast(1)]);
      let first = false;
      step(world, [cast(3, 640, 350)]);
      for (let i = 0; i < 10 && !first; i++) first = step(world).some((e) => e.type === 'chain');
      const blow = powered(base, ABILITIES.stormride.damage[0]!);
      const more = tailwind ? Math.round(blow * ABILITIES.tailwind.buff.stats[0]!.pierce) : 0;
      expect(all.map((m) => 9999 - m.health)).toEqual([blow, 0, 0, 0, 0, 0, more]);
      expect(hero.y).toBeCloseTo(350);
      expect(hero.x).toBeCloseTo(640 + HEROES.windlancer.radius + MONSTERS.standard.radius + 10);
    }
  });

  it('Storm ride cannot be hurt or interrupted, and goes on to somebody else when one dies first', () => {
    const { world, hero } = ready('windlancer');
    const row = [700, 850, 1000].map((x) => still(world, x, 350));
    const biter = Object.assign(addMonster(world, 625, 350), { health: 99999, mood: { type: 'chase', targetId: 1, lostFor: 0 } });
    const { health } = hero;
    step(world, [cast(3, 700, 350)]);
    row[1]!.health = 0;
    for (let i = 0; i < 60 && hero.ride; i++) {
      expect(whyNotCast(hero, 0)).toBe('Still moving');
      step(world);
      expect(hero.health).toBeGreaterThanOrEqual(health);
    }
    expect(hero.ride).toBeNull();
    expect(row[0]!.health).toBeLessThan(9999);
    expect(biter.health).toBeLessThan(99999);
  });

  describe("Winter's breath", () => {
    const aimAt = (x: number, y: number): Command => ({ type: 'aim', heroId: 1, x, y });
    const each = (base: ReturnType<typeof heroStats>) => powered(base, ABILITIES.winterbreath.damage[0]!);

    it('goes to one monster many times a second, the first of those right in it', () => {
      const { world, hero, base } = ready('frostweaver');
      const [front, behind] = [still(world, 750, 350), still(world, 850, 350)];
      run(world, 1, [cast(3, 900, 350)]);
      expect(9999 - front.health).toBe(10 * each(base));
      expect(behind.health).toBe(9999);
      expect({ x: hero.x, y: hero.y }).toEqual({ x: 600, y: 350 });
    });

    it('takes the one closest to it, and moves on as it is turned', () => {
      const { world, base } = ready('frostweaver');
      const [near, far] = [still(world, 700, 390), still(world, 850, 350)];
      run(world, 0.5, [cast(3, 900, 350)]);
      expect(near.health).toBe(9999); // Within its reach to the side, but not in the middle of it.
      const before = far.health;
      expect(before).toBe(9999 - 5 * each(base));
      run(world, 0.5, [aimAt(700, 390)]);
      expect(near.health).toBeLessThan(9999);
      expect(before - far.health).toBeLessThan(2 * each(base));
    });

    it('stands still until its time is up, or until told to move', () => {
      const { world, hero } = ready('frostweaver');
      still(world, 750, 350);
      step(world, [cast(3, 900, 350)]);
      step(world, [{ type: 'steer', heroId: 1, dx: 0, dy: 0 }]);
      run(world, 2);
      expect(hero.holding).not.toBeNull();
      expect(hero.x).toBe(600);
      run(world, 0.5, [{ type: 'steer', heroId: 1, dx: 0, dy: 1 }]);
      expect(hero.holding).toBeNull();
      expect(hero.y).toBeGreaterThan(360);

      hero.abilities[3]!.cooldown = 0;
      step(world, [cast(3, 900, 350)]);
      run(world, ABILITIES.winterbreath.beam.seconds[0]! + 0.1);
      expect(hero.holding).toBeNull();
    });

    it('is ended by another ability, but not by one that is not ready', () => {
      const { world, hero } = ready('frostweaver');
      hero.abilities[1]!.cooldown = 99;
      step(world, [cast(3, 900, 350)]);
      step(world, [cast(1)]);
      expect(hero.holding).not.toBeNull();
      step(world, [cast(0, 900, 350)]);
      expect(hero.holding).toBeNull();
    });
  });

  it('whatever drags monsters together leaves them side by side, never in each other', () => {
    for (const [type, slot, seconds] of [['soulbinder', 1, 0.5], ['tidebreaker', 3, 3], ['berserker', 0, 0.5], ['stormcaller', 3, 3]] as const) {
      const { world, hero } = ready(type);
      if (type === 'berserker') hero.mana = 100;
      const group = Array.from({ length: 12 }, (_, i) => still(world, 660 + (i % 4) * 48, 290 + Math.floor(i / 4) * 48));
      const spread = () => group.reduce((sum, m) => sum + distance(m, { x: 730, y: 340 }), 0);
      const before = spread();
      run(world, seconds, [cast(slot, 730, 340)]);
      if (slot === 1) expect(spread(), type).toBeLessThan(before);
      for (const [i, a] of group.entries()) for (const b of group.slice(i + 1)) {
        expect(distance(a, b), `${type} ${slot}`).toBeGreaterThanOrEqual(MONSTERS[a.type].radius + MONSTERS[b.type].radius - 1e-6);
      }
    }
  });

  it('Gathering cold makes each ability stronger than the last, until the casting stops', () => {
    const { world, hero, base } = ready('frostweaver', 1);
    const monster = still(world, 750, 350);
    step(world, [cast(0, 750, 350)]);
    const first = 9999 - monster.health;
    expect(first).toBe(powered(base, ABILITIES.icelance.damage[0]!));
    expect(heroStats(hero).abilityPower).toBeCloseTo(base.abilityPower + 0.05);
    step(world, [cast(1)]);
    expect(hero.flow.casts).toBe(2);
    run(world, 7.1);
    expect(heroStats(hero).abilityPower).toBeCloseTo(base.abilityPower);
  });

  it('Grave pull gathers monsters in the middle, away from the hero', () => {
    const { world, hero } = ready('soulbinder');
    const group = [still(world, 780, 350), still(world, 980, 350)];
    run(world, 0.5, [cast(1, 880, 350)]);
    for (const m of group) expect(distance(m, { x: 880, y: 350 })).toBeLessThan(30);
    expect(distance(group[0]!, hero)).toBeGreaterThan(200);
  });

  it('Soul feast heals from abilities and gives mana for kills', () => {
    const { world, hero, base } = ready('soulbinder', 1);
    Object.assign(hero, { health: 50, mana: 100 });
    still(world, 800, 350);
    addMonster(world, 800, 390).health = 1;
    step(world, [cast(0, 800, 370)]);
    const damage = powered(base, ABILITIES.soulburst.damage[0]!);
    expect(hero.health).toBeCloseTo(50 + damage * 2 * 0.04, 1);
    expect(hero.mana).toBeCloseTo(100 - ABILITIES.soulburst.mana + ABILITIES.feast.passive[0]!.manaPerKill, 0);
  });

  it('Unbound makes abilities stronger and ready sooner', () => {
    const { world, hero, base } = ready('soulbinder');
    step(world, [cast(3)]);
    expect(heroStats(hero).abilityPower).toBeCloseTo(base.abilityPower + 0.3);
    step(world, [cast(0, 700, 350)]);
    expect(hero.abilities[0]!.cooldown).toBeCloseTo(ABILITIES.soulburst.cooldownSeconds * (1 - ABILITIES.unbound.buff.stats[0]!.cooldownReduction) * 30, -1);
  });

  it('death ends a form and a streak of casts', () => {
    const { world, hero } = ready('wyrmsworn');
    step(world, [cast(3)]);
    Object.assign(addMonster(world, 636, 350), { health: 9999, strength: 100 });
    run(world, 2);
    expect(hero.deaths).toBe(1);
    expect(abilityIn(hero, 0)!.id).toBe('cinder');
  });
});

describe('the newer monsters', () => {
  const add = (world: World, type: MonsterTypeId, x: number, y: number) =>
    Object.assign(addMonster(world, x, y), { type, health: MONSTERS[type].health });

  it('a spitter attacks from afar, and its spit takes time to land', () => {
    const world = quietWorld();
    const hero = placeHero(world, 600, 350);
    hero.cooldown = 999;
    add(world, 'spitter', 750, 350);
    run(world, 0.2);
    expect(world.spits).toHaveLength(1);
    expect(hero.health).toBe(H.health);
    run(world, 0.6);
    expect(hero.health).toBeCloseTo(H.health - Math.round(MONSTERS.spitter.damage) * GETS_BY);
    expect(world.spits).toHaveLength(0);
  });

  it('a tusker charges in for a heavy first blow, then fights as usual', () => {
    const world = quietWorld();
    const hero = placeHero(world, 600, 350);
    hero.cooldown = 999;
    const tusker = add(world, 'tusker', 780, 350);
    step(world);
    run(world, 0.5);
    expect(780 - tusker.x).toBeGreaterThan(MONSTERS.tusker.speed);
    run(world, 0.7);
    expect(hero.health).toBeCloseTo(H.health - MONSTERS.tusker.damage * MONSTERS.tusker.charge.damage * GETS_BY);
    run(world, MONSTERS.tusker.secondsPerAttack);
    expect(hero.health).toBeCloseTo(H.health - MONSTERS.tusker.damage * (MONSTERS.tusker.charge.damage + 1) * GETS_BY);
  });

  it('a tusker that catches nobody tires, and rests for 10 seconds before it charges again', () => {
    const world = quietWorld();
    const hero = placeHero(world, 600, 350);
    Object.assign(hero, { cooldown: 9999, health: 1e6 });
    const tusker = add(world, 'tusker', 780, 350);
    const { speed, charge } = MONSTERS.tusker;
    const fast = () => monsterStats(tusker).speed === speed * charge.speed;
    /** Runs on with the tusker held at a distance, and tells for how many ticks it was fast. */
    const kept = (seconds: number) => {
      let ticks = 0;
      for (let i = 0; i < toTicks(seconds); i++) {
        Object.assign(tusker, { x: 780, y: 350 });
        step(world);
        if (fast()) ticks++;
      }
      return ticks;
    };
    expect(kept(charge.seconds + charge.restSeconds - 0.5) / 30).toBeCloseTo(charge.seconds, 0);
    expect(fast()).toBe(false);
    kept(1);
    expect(fast()).toBe(true);
  });

  it('even a golem fits round every bend to the goal', () => {
    const world = createWorld(1);
    world.nextWaveIn = Infinity;
    placeHero(world, 1380, 840).respawnIn = 99999;
    const golem = add(world, 'golem', 110, 100);
    golem.nextPoint = 1;
    for (let i = 0; i < 300 * 30 && world.leaks === 0; i++) step(world);
    expect(world.leaks).toBe(1);
  });
});

describe('the grand shop', () => {
  const [small, grand] = [LEVEL.shops.find((s) => s.stock === 'basic')!, LEVEL.shops.find((s) => s.stock === 'grand')!];
  const ids = Object.keys(ITEMS) as ItemId[];

  it('is a quarter of the map left of the corridor, and can be walked to', () => {
    const corridor = LEVEL.routes[0]![2]!.x;
    expect(corridor - grand.x).toBe(LEVEL.width / 4);
    const world = createWorld(1);
    world.nextWaveIn = Infinity;
    const hero = placeHero(world, corridor, 500);
    run(world, 12, [{ type: 'move', heroId: 1, x: grand.x, y: grand.y }]);
    expect(distance(hero, grand)).toBeLessThan(1);
  });

  it('leaves the other within reach from all round the goal, and from the corridor by the teleport', () => {
    const world = createWorld(1);
    const { x, y } = goalOf(LEVEL);
    const [[below, above]] = LEVEL.teleports as [[{ x: number; y: number }, { x: number; y: number }]];
    const end = LEVEL.yards[0]![0]!;
    for (const at of [{ x, y }, below, above, { x: above.x, y: above.y + 120 }, end, { x: end.x - 120, y: end.y }, { x: end.x, y: end.y + 120 }]) {
      const hero = placeHero(world, at.x, at.y);
      expect(shopNear(world, hero)).toBe(LEVEL.shops[0]);
    }
  });

  it('sells only its own goods, and so does the other', () => {
    const world = createWorld(1);
    const hero = placeHero(world, grand.x, grand.y);
    hero.gold = 1e6;
    expect(whyNotBuy(world, hero, 'titanHammer')).toBeNull();
    expect(whyNotBuy(world, hero, 'giantHammer')).toBe('Go to the shop');
    placeHero(world, small.x, small.y);
    expect(whyNotBuy(world, hero, 'titanHammer')).toBe('Go to the grand shop');
    expect(whyNotBuy(world, hero, 'giantHammer')).toBeNull();
  });

  it('makes combined items from plain ones in the first shop, better in the middle one, and from those and one of its own in the grand one', () => {
    const from = { basic: ['basic'], middle: ['basic'], grand: ['middle', 'grand'] };
    for (const id of ids) {
      const stocks = partsOf(id).map(stockOf);
      if (stocks.length > 0) expect([id, stockOf(id) === 'basic' ? [...new Set(stocks)] : stocks]).toEqual([id, from[stockOf(id)]]);
    }
    // Every combined item can go all the way.
    const combined = (stock: string) => ids.filter((id) => stockOf(id) === stock && partsOf(id).length > 0).length;
    expect(combined('middle')).toBe(combined('basic'));
    expect(combined('grand')).toBe(combined('basic'));
  });

  it('making a grand item loses nothing its parts gave, but for cooldowns', () => {
    for (const id of ids.filter((one) => stockOf(one) === 'grand' && partsOf(one).length > 0)) {
      const stats = (i: ItemId) => (ITEMS[i] as { stats: Record<string, number> }).stats;
      const before: Record<string, number> = {};
      for (const part of partsOf(id)) for (const [stat, n] of Object.entries(stats(part))) before[stat] = (before[stat] ?? 0) + n;
      for (const [stat, n] of Object.entries(before)) if (stat !== 'cooldownReduction') expect([id, stat, (stats(id)[stat] ?? 0) >= n - 1e-9]).toEqual([id, stat, true]);
    }
  });

  it.each([
    ['healingPotion', 'strongHealingPotion', 'greatHealingPotion'],
    ['manaPotion', 'strongManaPotion', 'greatManaPotion'],
  ] as const)('dearer potions give more for the gold: %s', (...three) => {
    const [small, strong, great] = three.map((id) => {
      const { potion, gold } = ITEMS[id] as Item;
      return ((potion!.health ?? 0) + (potion!.mana ?? 0)) / gold;
    });
    expect(strong!).toBeGreaterThan(small!);
    expect(great!).toBeGreaterThan(strong!);
  });

  it('a middle item goes into a grand one in the same slot, for the rest of the price', () => {
    const world = createWorld(1);
    const hero = placeHero(world, grand.x, grand.y);
    hero.items = [{ id: 'colossusBelt', count: 1 }, { id: 'warHammer', count: 1 }, ...Array.from({ length: 4 }, () => ({ id: 'ironBlade' as const, count: 1 }))];
    hero.gold = ITEMS.titanHammer.gold;
    step(world, [{ type: 'buy', heroId: 1, item: 'titanHammer' }]);
    expect(hero.gold).toBe(0);
    expect(hero.items.map((i) => i?.id ?? null)).toEqual(['titanHammer', null, ...Array(4).fill('ironBlade')]);
  });

  it('the middle shop can be walked to, and makes an item better without a further slot', () => {
    const fine = LEVEL.shops.find((s) => s.stock === 'middle')!;
    const world = createWorld(1);
    world.nextWaveIn = Infinity;
    const hero = placeHero(world, LEVEL.routes[0]![2]!.x, 500);
    run(world, 12, [{ type: 'move', heroId: 1, x: fine.x, y: fine.y }]);
    expect(distance(hero, fine)).toBeLessThan(1);
    hero.items = Array.from({ length: 6 }, () => ({ id: 'giantHammer' as const, count: 1 }));
    hero.gold = 1000;
    expect(whyNotBuy(world, hero, 'kestrelCloak')).not.toBeNull();
    step(world, [{ type: 'buy', heroId: 1, item: 'warHammer' }]);
    expect(hero.items.map((i) => i!.id)).toEqual(['warHammer', ...Array(5).fill('giantHammer')]);
    expect(hero.gold).toBe(0);
  });

  it('the middle shop lies between the others in price and strength', () => {
    const grander = { warHammer: 'titanHammer', kestrelCloak: 'eagleMantle', runedRobe: 'archmageRobe', twinCleaver: 'worldSplitter', bloodletter: 'vampireBlade', blazingOrb: 'sunheartOrb', ironHeart: 'mountainHeart', wardenShield: 'castleShield', barbedMail: 'mailOfSpikes', seerBand: 'timelessCrown', crimsonSickle: 'eclipseSickle', harvestAxe: 'greatScythe', sabreFang: 'direFang', squallStriders: 'cycloneStriders', triuneRing: 'crownOfThree', rimeEdge: 'winterEdge', tempestRod: 'thunderRod', baneKnife: 'doomKnife' } as const;
    expect(ids.filter((id) => stockOf(id) === 'middle' && partsOf(id).length > 0).sort()).toEqual(Object.keys(grander).sort());
    for (const [id, better] of Object.entries(grander) as [ItemId, ItemId][]) {
      const [plain, fine, best] = [partsOf(id)[0]!, id, better].map((i) => ({ price: fullPrice(i), stats: (ITEMS[i] as { stats: Record<string, number> }).stats }));
      expect(fine!.price).toBeGreaterThan(plain!.price);
      expect(fine!.price).toBeLessThan(best!.price);
      for (const [stat, n] of Object.entries(fine!.stats)) {
        expect([id, stat, n > plain!.stats[stat]!]).toEqual([id, stat, true]);
        expect([id, stat, n < best!.stats[stat]!]).toEqual([id, stat, true]);
      }
    }
  });

  it('casters do best with a mixture of what makes spells stronger and what makes them come sooner', () => {
    const casting = (orbs: number) => {
      const items = Array.from({ length: 6 }, (_, i) => ({ id: i < orbs ? ('sunheartOrb' as const) : ('timelessCrown' as const), count: 1 }));
      const { abilityPower, cooldownReduction } = heroStats({ type: 'stormcaller', level: 28, items });
      return (1 + abilityPower) / (1 - cooldownReduction);
    };
    const best = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => casting(b) - casting(a))[0]!;
    expect(best).toBeGreaterThanOrEqual(2);
    expect(best).toBeLessThanOrEqual(4);
    expect(casting(best)).toBeGreaterThan(1.15 * Math.max(casting(0), casting(6)));
  });

  it('charges twelve times as much for the grander kind of an item', () => {
    const pairs: [ItemId, ItemId][] = [
      ['ironBlade', 'warforgedBlade'], ['thickHide', 'titanHide'], ['lightBoots', 'skywardBoots'], ['hourglass', 'greatHourglass'],
      ['splitter', 'worldSplitter'], ['thirstingBlade', 'vampireBlade'], ['deepRobe', 'archmageRobe'],
      ['threefoldRing', 'crownOfThree'], ['frostEdge', 'winterEdge'], ['stormRod', 'thunderRod'], ['hexKnife', 'doomKnife'], ['sageBand', 'timelessCrown'], ['kindledOrb', 'sunheartOrb'], ['moonSickle', 'eclipseSickle'],
      ['ringMail', 'dragonMail'], ['moonDew', 'moonWell'], ['towerShield', 'castleShield'], ['thornMail', 'mailOfSpikes'], ['reapingAxe', 'greatScythe'], ['tigerFang', 'direFang'],
    ];
    for (const [plain, grander] of pairs) expect([grander, fullPrice(grander)]).toEqual([grander, 12 * fullPrice(plain)]);
  });
});

describe('crowds', () => {
  it('a monster that just clips a corner slides past it', () => {
    const world = createWorld(1, LEVEL);
    world.nextWaveIn = Infinity;
    Object.assign(world.heroes[0]!, { respawnIn: Infinity });
    const { x, y } = LEVEL.routes[1]![2]!;
    const corner = { x: x - LEVEL.pathWidth / 2, y: y + LEVEL.pathWidth / 2 };
    const monster = Object.assign(addMonster(world, corner.x + 13.536, corner.y - 15.462, 3), { route: 1, lane: 30 });
    run(world, 3);
    expect(monster.y).toBeGreaterThan(corner.y + 60);
  });

  it('nothing pushes through a fight that fills the path', () => {
    const world = quietWorld();
    const hero = placeHero(world, 700, 350);
    hero.cooldown = 1e6;
    const still = (x: number, y: number) => Object.assign(addMonster(world, x, y), { stunnedFor: 1e6 });
    for (const y of [294, 322, 350, 378, 406]) still(640, y).mood = { type: 'chase', targetId: 1, lostFor: 0 };
    const walkers = [0, 1, 2, 3, 4, 5].map((i) => Object.assign(addMonster(world, 480 + 30 * (i % 3), 330 + 40 * (i % 2)), { nextPoint: 4 }));
    const { x } = walkers[0]!;
    run(world, 12);
    expect(walkers.every((m) => Math.abs(m.x - x) > 0 && m.x < 640)).toBe(true);
  });

  it('two waves meeting head on get past each other, and all of them reach the goal', () => {
    {
      const world = createWorld(1, LEVEL);
      world.nextWaveIn = Infinity;
      Object.assign(world.heroes[0]!, { respawnIn: Infinity });
      world.lives = 9999;
      const crowd = 60;
      for (let i = 0; i < crowd; i++) {
        const route = i % 2;
        const type = (['standard', 'wraith', 'tough', 'hound'] as const)[(i >> 1) % 4]!;
        const middle = LEVEL.routes[0]![2]!;
        const x = middle.x + (route ? 1 : -1) * (90 + 14 * (i >> 1));
        Object.assign(addMonster(world, x, middle.y - 30 + ((i >> 1) % 3) * 30), { type, route, nextPoint: 2, lane: ((i * 37) % 80) - 40 });
      }
      run(world, 150);
      expect(world.leaks).toBe(crowd);
    }
  });
});

describe('a hero surrounded', () => {
  it.each(['golem', 'tough', 'tusker'] as const)('is struck by most of a ring of eight, however big they are: %s', (type) => {
    const world = createWorld(1, LEVEL);
    world.nextWaveIn = Infinity;
    const [from, to] = [LEVEL.routes[0]![2]!, LEVEL.routes[0]![3]!];
    const hero = placeHero(world, (from.x + to.x) / 2, (from.y + to.y) / 2 + 40);
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const at = nearestFit(LEVEL, { x: hero.x + 100 * Math.cos(angle), y: hero.y + 100 * Math.sin(angle) }, MONSTERS[type].radius);
      Object.assign(addMonster(world, at.x, at.y), { type, health: 1e9 });
    }
    const struck = new Set<number>();
    for (let i = 0; i < 30 * 30; i++) {
      Object.assign(hero, { health: 1e6, cooldown: 1e6 });
      for (const e of step(world)) if (e.type === 'attack' && e.targetId === hero.id) struck.add(e.attackerId);
    }
    expect(struck.size).toBeGreaterThanOrEqual(5);
  });
});

describe('armour and thorns', () => {
  it('armour softens attacks, and thorns strike back at whoever lands one', () => {
    for (const type of ['standard', 'spitter'] as const) {
      const world = quietWorld();
      const hero = placeHero(world, 600, 350);
      hero.items[0] = { id: 'mailOfSpikes', count: 1 };
      const { armour, thorns, thornsShare, abilityPower, health } = heroStats(hero);
      expect(armour).toBe(20 + ITEMS.mailOfSpikes.stats.armour); // 20 of it his own, as he fights close up.
      expect(ARCHER.armour).toBe(0);
      Object.assign(hero, { health, cooldown: 1e6 });
      const monster = Object.assign(addMonster(world, 640, 350), { type, strength: 10, health: 9999 });
      const hurt: number[] = [];
      while (hurt.length === 0) for (const e of step(world)) if (e.type === 'hurt' && e.targetId === hero.id) hurt.push(e.damage);
      expect(hurt).toEqual([Math.round((MONSTERS[type].damage * 10 * 100) / (100 + armour))]);
      // A share of the whole blow, not of what armour let through.
      expect(monster.health).toBe(9999 - Math.round(thorns * (1 + abilityPower) + thornsShare * MONSTERS[type].damage * 10));
    }
  });
});

describe('on-hit effects and cooldowns', () => {
  /** A hero about to strike a monster that cannot die, carrying some items. */
  function striking(...items: ItemId[]) {
    const world = quietWorld();
    const hero = placeHero(world, 600, 350);
    items.forEach((id, i) => (hero.items[i] = { id, count: 1 }));
    const target = Object.assign(addMonster(world, 640, 350), { health: 1e6, stunnedFor: 1e6 });
    const damage = heroStats(hero).damage;
    return { world, hero, target, damage };
  }
  const attack = (id: number): Command[] => [{ type: 'attack', heroId: 1, targetId: id }];
  /** Strikes until something is true, up to a hundred blows. */
  function strikeUntil(world: World, hero: Hero, target: Monster, done: (events: GameEvent[]) => boolean): boolean {
    for (let i = 0; i < 100; i++) {
      hero.cooldown = 0;
      if (done(step(world, attack(target.id)))) return true;
    }
    return false;
  }

  it('leech heals for a share of the damage, and two do not add up', () => {
    for (const items of [['thirstingBlade'], ['thirstingBlade', 'thirstingBlade']] as ItemId[][]) {
      const { world, hero, target, damage } = striking(...items);
      hero.health = 50;
      step(world, attack(target.id));
      const regained = heroStats(hero).healthPerSecond / 30;
      expect(hero.health).toBeCloseTo(50 + damage * 0.15 + regained, 5);
    }
  });

  it('only one effect works: the first carried, until the player picks another', () => {
    const { world, hero, target } = striking('frostEdge', 'thirstingBlade');
    hero.health = 50;
    expect(activeOnHit(hero)).toBe('frostEdge');
    step(world, attack(target.id));
    expect(target).toMatchObject({ slowedTo: ITEMS.frostEdge.onHit.slow.toSpeed });
    expect(hero.health).toBeLessThan(51);
    target.slowedFor = 0;
    hero.cooldown = 0;
    step(world, [{ type: 'useItem', heroId: 1, slot: 1 }]);
    expect(activeOnHit(hero)).toBe('thirstingBlade');
    expect(hero.items[1]).not.toBeNull();
    expect(target.slowedFor).toBe(0);
    expect(hero.health).toBeGreaterThan(52);
    hero.items[1] = null;
    expect(activeOnHit(hero)).toBe('frostEdge');
  });

  it('a weak slow does not replace a strong one', () => {
    const { world, target } = striking('frostEdge');
    Object.assign(target, { slowedFor: 60, slowedTo: 0.4 });
    step(world, attack(target.id));
    expect(target.slowedTo).toBe(0.4);
  });

  it('lightning sometimes jumps to others, but never back to the one struck', () => {
    const { world, hero, target } = striking('stormRod');
    const others = [700, 760, 820, 880].map((x) => Object.assign(addMonster(world, x, 350), { health: 1e6, stunnedFor: 1e6 }));
    let struck: GameEvent[] = [];
    expect(strikeUntil(world, hero, target, (events) => ((struck = events), events.some((e) => e.type === 'chain')))).toBe(true);
    const hits = struck.filter((e) => e.type === 'hurt');
    expect(hits.filter((e) => e.targetId === target.id)).toHaveLength(1);
    expect(hits.filter((e) => e.targetId !== target.id)).toHaveLength(3);
    expect(others[3]!.health).toBe(1e6);
    // A bolt causes no on-hit effects itself, so it cannot set off another.
    expect(struck.filter((e) => e.type === 'chain')).toHaveLength(1);
  });

  it('a vulnerable monster takes more from attacks and from spells, for a while', () => {
    const { world, hero, target, damage } = striking('hexKnife');
    expect(strikeUntil(world, hero, target, () => target.vulnerableFor > 0)).toBe(true);
    const before = target.health;
    hero.cooldown = 0;
    step(world, attack(target.id));
    expect(before - target.health).toBe(Math.round(damage * (1 + ITEMS.hexKnife.onHit.vulnerable.more)));
    hero.cooldown = 1e6;
    Object.assign(hero, { mana: 999 });
    hero.abilities[1]!.rank = 1;
    target.vulnerableFor = 60;
    const healthy = target.health;
    step(world, [{ type: 'cast', heroId: 1, slot: 1, x: 600, y: 350 }]);
    const spell = Math.round(ABILITIES.stomp.damage[0]! * (1 + heroStats(hero).abilityPower));
    expect(healthy - target.health).toBe(Math.round(spell * (1 + ITEMS.hexKnife.onHit.vulnerable.more)));
    run(world, 3);
    expect(target.vulnerableFor).toBe(0);
  });

  it('arrows carry the effect too', () => {
    const world = createWorld(1, GROUND, undefined, 'longshot');
    world.nextWaveIn = Infinity;
    const hero = placeHero(world, 600, 350);
    hero.items[0] = { id: 'frostEdge', count: 1 };
    const target = Object.assign(addMonster(world, 750, 350), { health: 1e6, stunnedFor: 1e6 });
    run(world, 1.5, attack(target.id));
    expect(target.slowedTo).toBe(ITEMS.frostEdge.onHit.slow.toSpeed);
  });

  it('cooldown reduction adds up to a limit', () => {
    const { world, hero } = striking('sageBand', 'hourglass');
    // Together less than the 17% they would add up to.
    expect(heroStats(hero).cooldownReduction).toBeCloseTo(0.157);
    Object.assign(hero, { mana: 999 });
    hero.abilities[1]!.rank = 1;
    step(world, [{ type: 'cast', heroId: 1, slot: 1, x: 600, y: 350 }]);
    // One tick has already gone by.
    expect(hero.abilities[1]!.cooldown).toBe(toTicks(ABILITIES.stomp.cooldownSeconds * (1 - heroStats(hero).cooldownReduction)) - 1);
    for (let i = 0; i < 6; i++) hero.items[i] = { id: 'timelessCrown', count: 1 };
    expect(heroStats(hero).cooldownReduction).toBeGreaterThan(0.48);
    expect(heroStats(hero).cooldownReduction).toBeLessThanOrEqual(0.5);
  });

  it('attacks never come faster than six a second, however much a hero carries', () => {
    const rate = (level: number, ...ids: ItemId[]) => 1 / heroStats({ type: 'nightblade', level, items: ids.map((id) => ({ id, count: 1 })) }).secondsPerAttack;
    expect(rate(1, 'quickGloves') / rate(1)).toBeGreaterThan(1.05);
    const some = rate(22, 'kestrelCloak');
    const more = rate(22, 'kestrelCloak', 'twinCleaver');
    const most = rate(50, 'cycloneStriders', 'cycloneStriders', 'cycloneStriders', 'eagleMantle', 'eagleMantle', 'eagleMantle');
    expect(more).toBeGreaterThan(some);
    expect(most).toBeGreaterThan(more);
    expect(most).toBeLessThan(6);
  });

  it('one source of cooldown reduction counts in full', () => {
    const { hero } = striking('timelessCrown');
    expect(heroStats(hero).cooldownReduction).toBeCloseTo(ITEMS.timelessCrown.stats.cooldownReduction);
  });

  it('a critical hit does double damage, and only a hero with the chance gets one', () => {
    const { world, hero, target } = striking('keenLens');
    expect(heroStats(hero).critChance).toBeCloseTo(ITEMS.keenLens.stats.critChance);
    for (let i = 0; i < 6; i++) hero.items[i] = { id: 'allSeeingLens', count: 1 }; // More than 100%, so always.
    expect(heroStats(hero).critChance).toBe(1);
    hero.cooldown = 0;
    const before = target.health;
    const events = step(world);
    expect(events.some((e) => e.type === 'critical')).toBe(true);
    expect(before - target.health).toBe(heroStats(hero).damage * 2);
    hero.items.fill(null);
    expect(run(world, 5).some((e) => e.type === 'critical')).toBe(false);
  });
});

describe('a new level', () => {
  it('fills health, but gives back only half of full mana', () => {
    const world = quietWorld();
    const hero = world.heroes[0]!;
    Object.assign(hero, { health: 1, mana: 0 });
    gainExperience(hero, experienceForNextLevel(1), []);
    const { health, mana } = heroStats(hero);
    expect(hero.health).toBe(health);
    expect(hero.mana).toBeCloseTo(mana / 2);
    gainExperience(hero, experienceForNextLevel(2), []);
    gainExperience(hero, experienceForNextLevel(3), []);
    expect(hero.mana).toBe(heroStats(hero).mana);
  });
});

describe('the dev menu', () => {
  it('gives gold and levels, even to a dead hero, and ignores nonsense', () => {
    const world = quietWorld();
    const hero = world.heroes[0]!;
    hero.respawnIn = 100;
    step(world, [{ type: 'testGold', heroId: 1, amount: 5000 }, { type: 'testLevels', heroId: 1, count: 20 }]);
    expect(hero).toMatchObject({ gold: 5000, level: 21, skillPoints: 21, experience: 0 });
    step(world, [{ type: 'testGold', heroId: 1, amount: NaN }, { type: 'testLevels', heroId: 1, count: -3 }]);
    expect(hero).toMatchObject({ gold: 5000, level: 21 });
  });

  it('starts any wave at once on an empty field, and the game still ends properly', () => {
    const world = createWorld(1);
    addMonster(world, 1200, 700);
    step(world, [{ type: 'testWave', heroId: 1, wave: 50 }]);
    expect(world.wave).toBe(50);
    expect(world.monsters).toHaveLength(1);
    expect(world.monsters[0]!.strength).toBe(WAVES[49]!.strength);
    step(world, [{ type: 'testWave', heroId: 1, wave: 0 }]);
    expect(world.wave).toBe(50);
    world.spawning = [];
    world.monsters = [];
    step(world);
    expect(world.status).toBe('won');
  });
});
