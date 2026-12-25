import { ITEMS, type Item, type ItemId } from '../data/items';
import type { Point } from '../data/level';
import { HEROES, monsterType, type HeroTypeId } from '../data/units';
import { abilityIn, canSend, whyNotCast, whyNotLearn } from '../rules/abilities';
import { distance } from '../rules/geometry';
import { whyNotHelp } from '../rules/helper';
import { fullPrice, itemOf, partsOf, priceFor, shopNear, stockOf, whyNotBuy } from '../rules/items';
import { heroStats } from '../rules/stats';
import { padUnder } from '../rules/step';
import { alive } from '../rules/targets';
import { nextWaypoint } from '../rules/terrain';
import { goalOf, toTicks, type Command, type Hero, type Monster, type World } from '../rules/world';
import { autoAim, wouldHit } from './autoaim';

// Plays a hero beside a single player. It only looks at the world and gives commands, as a person would: it has to walk
// to the shops, pay, and stand close enough. The rules do not know that nobody is there.

/** At most this many beside the player. */
export const MOST_BOTS = 2;

/** Ticks between two looks at what is going on. */
const THINKS_EVERY = 6;
/** Ticks between two orders to go somewhere, as each makes the hero choose its target anew. */
const WALKS_EVERY = 30;
/** How far a monster may be for a spell to be thought of. */
const SIGHT = 440;
/** Monsters this near the goal, along their way, are always met first. */
const LAST_STAND = 750;
/** How far from the goal, along the way, each bot goes to meet monsters. */
const GOES_OUT = [1600, 1100];
/** With a monster nearer the goal than this, a bot with time to wait does not go shopping. */
const QUIET = 900;
/** With gold enough for this long, it goes though it is not quiet, and after twice as long whatever is happening. */
const RESTLESS = toTicks(20);
/** Below this share of full health it goes back for a potion, and above the second it returns to the fight. */
const HURT = 0.3;
const MENDED = 0.6;
/** It drinks at most this often, or gold would make it impossible to kill. */
const DRINKS_EVERY = toTicks(6);
/** Taking a teleport has to spare this much walking. */
const WORTH_A_PAD = 250;

/** How long a call for help lasts, and how close is close enough. */
export const HELPS_FOR = toTicks(20);
const BESIDE = 220;
/** How far round the caller it fights. */
const GUARDS = 480;

interface Plan {
  basic: ItemId[];
  grand: ItemId[];
}
const PLANS: Record<'strength' | 'agility' | 'intellect' | 'tank', Plan> = {
  strength: { basic: ['giantHammer', 'stoneHeart', 'thirstingBlade'], grand: ['titanHammer', 'mountainHeart', 'vampireBlade', 'worldSplitter', 'titanHammer', 'crownOfThree'] },
  agility: { basic: ['hawkCloak', 'thirstingBlade', 'splitter'], grand: ['eagleMantle', 'vampireBlade', 'worldSplitter', 'doomKnife', 'mountainHeart', 'eagleMantle'] },
  intellect: { basic: ['deepRobe', 'sageBand', 'kindledOrb'], grand: ['archmageRobe', 'timelessCrown', 'sunheartOrb', 'timelessCrown', 'sunheartOrb', 'mountainHeart'] },
  tank: { basic: ['towerShield', 'thornMail', 'stoneHeart'], grand: ['mailOfSpikes', 'mountainHeart', 'castleShield', 'titanHammer', 'vampireBlade', 'mailOfSpikes'] },
};

/** Everything a hero is to buy, in order: three basic items, the better version of each, and then the grand ones. */
export function shoppingList(type: HeroTypeId): ItemId[] {
  const { basic, grand } = PLANS[type === 'wyrmsworn' ? 'tank' : HEROES[type].primary];
  const better = basic.map((id) => (Object.keys(ITEMS) as ItemId[]).find((other) => stockOf(other) === 'middle' && partsOf(other)[0] === id)!);
  return [...basic, ...better, ...grand.flatMap((id) => [...partsOf(id).filter((part) => stockOf(part) === 'grand'), id])];
}

const isBoss = (m: Monster) => monsterType(m.type).boss;

export class Bot {
  private readonly list: ItemId[];
  private bought = 0;
  private lastDrink = -DRINKS_EVERY;
  private lastWalk = -WALKS_EVERY;
  private retreating = false;
  private shopping = false;
  /** Since when it has had the gold for what it wants next. */
  private richSince = 0;
  /** Whom it was called to, and until which tick. */
  private called: { to: number; until: number } | null = null;

  /** `place` tells several bots apart, from 0. */
  constructor(readonly heroId: number, private readonly place: number, type: HeroTypeId) {
    this.list = shoppingList(type);
  }

  /** To the side of a hero for a while, whatever else it was doing. */
  call(world: World, to: number): void {
    this.called = { to, until: world.tick + HELPS_FOR };
    this.shopping = this.retreating = false;
    this.lastWalk = -WALKS_EVERY;
  }

  isHelping(world: World): boolean {
    return this.called !== null && world.tick < this.called.until;
  }

  /** What it does in the tick to come. */
  think(world: World): Command[] {
    const hero = world.heroes.find((h) => h.id === this.heroId);
    if (!hero || world.status !== 'playing' || (world.tick + this.place * 3) % THINKS_EVERY !== 0) return [];
    const commands: Command[] = [];
    this.learn(hero, commands);
    if (hero.respawnIn > 0) {
      this.retreating = this.shopping = false;
      return commands;
    }
    if (hero.dash || hero.ride) return commands;
    const near = world.monsters.filter((m) => alive(m) && distance(m, hero) < SIGHT).sort((a, b) => distance(a, hero) - distance(b, hero));
    this.useHelper(hero, near, commands);
    this.trade(world, hero, commands);
    this.fight(world, hero, near, commands);
    this.walk(world, hero, near, commands);
    return commands;
  }

  private learn(hero: Hero, commands: Command[]): void {
    // The ultimate, then Q, the passive and E. Berserker lives by spinning.
    const order = hero.type === 'berserker' ? [3, 1, 2, 0] : [3, 0, 2, 1];
    const slot = order.find((s) => !whyNotLearn(hero, s));
    if (slot !== undefined) commands.push({ type: 'learn', heroId: hero.id, slot });
  }

  private useHelper(hero: Hero, near: Monster[], commands: Command[]): void {
    const { health } = heroStats(hero);
    const cast = (slot: number, at: Point) => commands.push({ type: 'helperCast', heroId: hero.id, slot, x: at.x, y: at.y });
    if (hero.health < health * 0.5 && !whyNotHelp(hero, 0)) cast(0, hero);
    else if (near.length >= 6 && hero.health < health * 0.6 && !whyNotHelp(hero, 1)) cast(1, near[0]!);
  }

  /** Buys, sells and drinks, as far as the shop beside it allows. */
  private trade(world: World, hero: Hero, commands: Command[]): void {
    const stats = heroStats(hero);
    const thirsty = !stats.fury && hero.mana < stats.mana * 0.2;
    const hurt = hero.health < stats.health * (this.retreating ? MENDED : HURT);
    const held = (what: 'health' | 'mana') => hero.items.findIndex((i) => i && (itemOf(i.id) as Item).potion?.[what]);
    if ((hurt || thirsty) && world.tick - this.lastDrink >= DRINKS_EVERY) {
      const what = hurt ? 'health' : 'mana';
      const slot = held(what);
      if (slot >= 0) {
        commands.push({ type: 'useItem', heroId: hero.id, slot });
        this.lastDrink = world.tick;
        return;
      }
      const potion = bestPotion(world, hero, what);
      if (potion) {
        commands.push({ type: 'buy', heroId: hero.id, item: potion });
        return; // Drunk at the next look.
      }
    }
    const next = this.wanted(hero);
    if (!next || shopNear(world, hero)?.stock !== stockOf(next)) return;
    const problem = whyNotBuy(world, hero, next);
    if (!problem) {
      commands.push({ type: 'buy', heroId: hero.id, item: next });
      this.bought++;
      this.shopping = false;
      this.richSince = world.tick;
    } else if (problem === 'No free slot') {
      const slot = this.leastWanted(hero);
      if (slot >= 0) commands.push({ type: 'sell', heroId: hero.id, slot });
      else this.bought++; // Nothing to part with, so on to the next.
    }
  }

  /** What it is saving for. After the list come tomes. */
  private wanted(hero: Hero): ItemId | null {
    const next = this.list[this.bought];
    if (next) return next;
    const { primary } = HEROES[hero.type];
    const of = `Of${primary[0]!.toUpperCase()}${primary.slice(1)}`;
    return (hero.gold >= 1600 ? `greatTome${of}` : `tome${of}`) as ItemId;
  }

  /** The slot with the cheapest thing that nothing still to be bought is made from. Grand items are kept. */
  private leastWanted(hero: Hero): number {
    const parts = new Set(this.list.slice(this.bought).flatMap(partsOf));
    const spare = hero.items
      .map((held, slot) => ({ held, slot }))
      .filter(({ held }) => held && stockOf(held.id) !== 'grand')
      .sort((a, b) => Number(parts.has(a.held!.id)) - Number(parts.has(b.held!.id)) || fullPrice(a.held!.id) - fullPrice(b.held!.id));
    return spare[0]?.slot ?? -1;
  }

  /** Uses at most one ability. */
  private fight(world: World, hero: Hero, near: Monster[], commands: Command[]): void {
    const heroId = hero.id;
    const { health } = heroStats(hero);
    const { holding } = hero;
    if (holding) {
      const { ability } = abilityIn(hero, holding.slot)!;
      if (!holding.beam) {
        if (!near.some((m) => distance(m, hero) < (ability.radius ?? 100) + 15)) commands.push({ type: 'letGo', heroId });
      } else {
        const aimed = autoAim(world, hero, holding.slot);
        commands.push('at' in aimed ? { type: 'aim', heroId, ...aimed.at } : { type: 'letGo', heroId });
        return;
      }
    }
    if (hero.order.type === 'cast') return;
    // The strongest first.
    for (let slot = hero.abilities.length - 1; slot >= 0; slot--) {
      // Treants left behind are called to where the fight is now.
      if (near.length > 1 && canSend(world, hero, slot) && !world.guards.some((g) => g.heroId === heroId && distance(g.post, near[0]!) < 250)) {
        commands.push({ type: 'cast', heroId, slot, x: near[0]!.x, y: near[0]!.y });
        return;
      }
      if (holding?.slot === slot || whyNotCast(hero, slot)) continue;
      const found = abilityIn(hero, slot)!;
      const { ability, id } = found;
      const range = ability.castRange ?? ability.radius ?? 250;
      const reach = near.filter((m) => distance(m, hero) < range * 0.9);
      if (ability.shared) {
        // A healing one, for whoever needs it.
        const needy = world.heroes.some((h) => h.respawnIn === 0 && h.health < heroStats(h).health * 0.65 && distance(h, hero) < range);
        const aimed = needy ? autoAim(world, hero, slot) : null;
        if (!aimed || !('at' in aimed)) continue;
        commands.push({ type: 'cast', heroId, slot, ...aimed.at });
        return;
      }
      if (ability.dash === 'blink') {
        if (hero.health > health * HURT || reach.length === 0) continue;
        const goal = goalOf(world.level);
        commands.push({ type: 'cast', heroId, slot, x: goal.x, y: goal.y });
        return;
      }
      if (reach.length === 0) continue;
      const big = reach.some(isBoss);
      if (ability.hold && (hero.mana < 40 || (reach.length < 2 && !big))) continue;
      // Fury is for spinning. Rage is only worth it with plenty in hand, or part way through a spin.
      if (id === 'bloodrage' && (hero.mana < 60 || (reach.length < 3 && !big))) continue;
      if (ability.shield && !ability.damage && !ability.taunt && hero.health > health * 0.7) continue;
      // An ultimate is kept for a crowd or a boss.
      if (slot === 3 && ability.cooldownSeconds > 20 && reach.length < 4 && !big) continue;
      if (ability.single) {
        const target = reach.reduce((a, b) => (Number(isBoss(b)) - Number(isBoss(a)) || b.health - a.health) > 0 ? b : a);
        commands.push({ type: 'cast', heroId, slot, x: target.x, y: target.y, targetId: target.id });
        return;
      }
      const at = ability.castRange === undefined ? hero : mostHit(world, hero, found, reach, near);
      commands.push({ type: 'cast', heroId, slot, x: at.x, y: at.y });
      return;
    }
  }

  private walk(world: World, hero: Hero, near: Monster[], commands: Command[]): void {
    if (hero.order.type === 'cast' || hero.holding?.beam || commands.some((c) => c.type === 'cast')) return;
    const heroId = hero.id;
    const helping = this.isHelping(world) ? world.heroes.find((h) => h.id === this.called!.to) : undefined;
    const soon = world.tick - this.lastWalk < WALKS_EVERY;
    const go = (to: Point, fighting: boolean) => {
      // Straight on over a pad, even between two orders, if that is where it was going.
      const pad = padTowards(world, hero, to);
      if (pad && padUnder(world, hero)?.from === pad) {
        commands.push({ type: 'teleport', heroId });
        this.lastWalk = -WALKS_EVERY;
        return;
      }
      if (soon) return;
      this.lastWalk = world.tick;
      const { x, y } = pad ?? to;
      commands.push({ type: fighting && !pad ? 'attackMove' : 'move', heroId, x, y });
    };

    if (helping) {
      if (distance(hero, helping) > GUARDS) return go(helping, false);
      const [foe] = world.monsters.filter((m) => alive(m) && distance(m, helping) < GUARDS).sort((a, b) => distance(a, helping) - distance(b, helping));
      if (foe) return go(foe, true);
      if (distance(hero, helping) > BESIDE) return go(helping, true);
      return;
    }

    const { health } = heroStats(hero);
    const home = world.level.shops.find((s) => s.stock === 'basic')!;
    const goal = goalOf(world.level);
    // Back for a potion when nearly dead, if there is gold and room for one.
    if (this.retreating) this.retreating = hero.health < health * MENDED && hero.gold >= 40;
    else this.retreating = hero.health < health * HURT && near.length > 0 && hero.gold >= 40 && (hero.items.includes(null) || hero.items.some((i) => i && (itemOf(i.id) as Item).potion?.health));
    if (this.retreating && distance(hero, home) > home.range * 0.8) return go(goal, false);

    const left = world.monsters.filter(alive).map((m) => ({ m, far: toGoal(world, m) })).sort((a, b) => a.far - b.far);
    const nearest = left[0]?.far ?? Infinity;

    const next = this.wanted(hero);
    const affordable = next !== null && hero.gold >= priceFor(hero, next);
    const shop = affordable ? world.level.shops.find((s) => s.stock === stockOf(next)) : undefined;
    if (!shop) {
      this.shopping = false;
      this.richSince = world.tick;
    } else {
      // Off to the shop while it is quiet. With others waves overlap and it seldom is, so patience runs out.
      const waited = world.tick - this.richSince;
      if (waited > RESTLESS * 2) this.shopping = true;
      else if (nearest < LAST_STAND / 2) this.shopping = false;
      else if (nearest > (waited > RESTLESS ? LAST_STAND : QUIET) && (waited > RESTLESS || !near.length)) this.shopping = true;
    }
    if (shop && this.shopping && distance(hero, shop) > shop.range * 0.8) return go(shop, false);

    const boss = left.find(({ m }) => isBoss(m))?.m;
    const target = nearest < (GOES_OUT[this.place] ?? LAST_STAND) ? left[0]!.m : boss;
    if (target) return go(target, true);
    // Waits below the goal, each to its own side.
    const wait = { x: goal.x + (this.place % 2 ? 90 : -90), y: goal.y + 200 };
    if (distance(hero, wait) > 60) go(wait, true);
  }
}

/** The strongest potion of a kind that can be bought here and now. */
function bestPotion(world: World, hero: Hero, what: 'health' | 'mana'): ItemId | null {
  const all = (Object.keys(ITEMS) as ItemId[]).filter((id) => (itemOf(id) as Item).potion?.[what] && !whyNotBuy(world, hero, id));
  return all.sort((a, b) => fullPrice(b) - fullPrice(a))[0] ?? null;
}

/** The monster to aim at for the most of them to be hit. */
function mostHit(world: World, hero: Hero, found: NonNullable<ReturnType<typeof abilityIn>>, reach: Monster[], near: Monster[]): Point {
  // Only those in sight are asked about, to spare time. A chain may hop further, which makes no difference to where it starts.
  const local: World = { ...world, monsters: near };
  let best: Point = reach[0]!;
  let most = -1;
  for (const m of reach) {
    const hit = wouldHit(local, hero, found, m).reduce((sum, h) => sum + (isBoss(h) ? 6 : 1), 0);
    if (hit > most) [best, most] = [m, hit];
  }
  return { x: best.x, y: best.y };
}

/** How far a monster still has to go. */
function toGoal(world: World, m: Monster): number {
  const route = world.level.routes[m.route]!;
  let far = distance(m, route[m.nextPoint] ?? goalOf(world.level));
  for (let i = m.nextPoint; i < route.length - 1; i++) far += distance(route[i]!, route[i + 1]!);
  return far;
}

function walkLength(world: World, from: Point, to: Point): number {
  let at = from;
  let far = 0;
  for (let i = 0; i < 12 && distance(at, to) > 1; i++) {
    const next = nextWaypoint(world.level, at, to, 16);
    far += distance(at, next);
    at = next;
  }
  return far;
}

/** The pad to step on for the quickest way somewhere, if any spares enough walking. */
function padTowards(world: World, hero: Hero, to: Point): Point | null {
  if (distance(hero, to) < WORTH_A_PAD) return null;
  const straight = walkLength(world, hero, to);
  let best: Point | null = null;
  let least = straight - WORTH_A_PAD;
  for (const pair of world.level.teleports) for (const [from, out] of [pair, [pair[1], pair[0]]] as [Point, Point][]) {
    const far = walkLength(world, hero, from) + walkLength(world, out, to);
    if (far < least) [best, least] = [from, far];
  }
  return best;
}
