import { ABILITIES, type Ability } from '../data/abilities';
import { GUARD, HELPER } from '../data/helper';
import type { Level, Point } from '../data/level';
import { HEROES, MONSTERS, type HeroTypeId, type MonsterTypeId } from '../data/units';
import { distance } from '../rules/geometry';
import type { View } from './minimap';
import { guardStats, heroStats, monsterStats } from '../rules/stats';
import { fits } from '../rules/terrain';
import { routeOfWave } from '../rules/step';
import { goalOf, type Arrow, type GameEvent, type Guard, type Hero, type Monster, type Unit, type World, type Zone } from '../rules/world';

const COLOURS = {
  outside: '#17251f',
  grass: '#3d6b48',
  tuft: '#467852',
  wall: '#5d5a55',
  wallTop: '#8b877d',
  path: '#c2a872',
  text: '#f1efe2',
  goal: '#f0cf3a',
  goalEdge: '#8a6d12',
  spawn: '#35c265',
  spawnIdle: '#5d8261',
  spawnEdge: '#1d5a34',
  arrow: '#fff6d8',
  shield: '#a9dcff',
  frost: '#9fdcf5',
  aim: '#ffe28a',
  steel: '#eef2f2',
  chasing: '#d8432f',
  monsterDark: '#6e211d',
  good: '#74d680',
  bad: '#ff6b57',
  gold: '#ffd766',
  flash: '#ffffff',
};

type EffectKind = 'moveMark' | 'attackMark' | 'death' | 'leak' | 'number' | 'levelUp' | 'cast';
interface Effect extends Point {
  kind: EffectKind;
  age: number;
  life: number;
  text?: string;
  colour?: string;
  radius?: number;
}
const LIFE: Record<EffectKind, number> = {
  moveMark: 0.4,
  attackMark: 0.4,
  death: 0.35,
  leak: 0.6,
  number: 0.6,
  levelUp: 0.9,
  cast: 0.45,
};

const HERO_COLOURS: Record<HeroTypeId, [body: string, edge: string]> = {
  bulwark: ['#3f8fd0', '#1f4f7a'],
  longshot: ['#2f9e8a', '#12524a'],
};
const MONSTER_COLOURS: Record<MonsterTypeId, string> = {
  standard: '#8d4a5e',
  fast: '#c98a2b',
  tough: '#5b4a86',
};

/** A number from 0 to 1 that looks random but is always the same for the same input. */
function scatter(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** The colour of an ability, from what it does. */
function colourOf(ability: Ability): string {
  if (ability.heal) return COLOURS.good;
  if (ability.shield) return COLOURS.shield;
  if (ability.slow) return COLOURS.frost;
  if (ability.stunSeconds) return COLOURS.gold;
  return '#ffab5e';
}

/** What the player is about to cast: how far it reaches and what it would cover. */
export interface AimPreview {
  heroId: number;
  /** Null when it reaches everywhere. */
  range: number | null;
  radius: number;
  at: Point | null;
}

/** The route in use, or during a break the one the next wave will take. */
function nextRoute({ level, waves, wave, toSpawn }: World): number {
  const coming = toSpawn.length > 0 ? wave : Math.min(wave + 1, waves.length);
  return routeOfWave(level, coming);
}

/** How much of the map fits on screen at most. Everyone sees about the same amount. */
const VIEW = { width: 1350, height: 800 };

/** Draws the world. Reads game state, never changes it. */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private scale = 1;
  private offset: Point = { x: 0, y: 0 };
  /** Positions one tick ago, so movement can be drawn smoothly between ticks. */
  private previous = new Map<number, Point>();
  private facing = new Map<number, number>();
  /** Seconds since each unit last swung or was struck. */
  private swung = new Map<number, number>();
  private struck = new Map<number, number>();
  private effects: Effect[] = [];

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  toMap(event: { clientX: number; clientY: number }): Point {
    const box = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - box.left - this.offset.x) / this.scale,
      y: (event.clientY - box.top - this.offset.y) / this.scale,
    };
  }

  /** The nearest monster to a point, being generous about near misses. */
  monsterAt(world: World, p: Point, alpha: number): number | null {
    let best: number | null = null;
    let bestDistance = Infinity;
    for (const m of world.monsters) {
      const d = distance(this.drawnAt(m, alpha), p);
      if (d <= MONSTERS[m.type].radius + 8 && d < bestDistance) {
        best = m.id;
        bestDistance = d;
      }
    }
    return best;
  }

  /** Forgets everything on screen, for a new game. */
  reset(): void {
    this.effects = [];
    for (const map of [this.previous, this.facing, this.swung, this.struck]) map.clear();
  }

  mark(kind: 'moveMark' | 'attackMark', p: Point): void {
    this.addEffect(kind, p);
  }

  /** Call just before each tick. */
  beforeTick(world: World): void {
    this.previous.clear();
    for (const u of [...world.heroes, ...world.guards, ...world.monsters, ...world.arrows]) {
      this.previous.set(u.id, { x: u.x, y: u.y });
    }
  }

  /** Call just after each tick, with what happened in it. */
  afterTick(world: World, events: readonly GameEvent[]): void {
    for (const u of [...world.heroes, ...world.guards, ...world.monsters]) {
      const was = this.previous.get(u.id);
      if (was && distance(was, u) > 1) this.facing.set(u.id, Math.atan2(u.y - was.y, u.x - was.x));
    }
    for (const e of events) {
      switch (e.type) {
        case 'attack': {
          const from = this.previous.get(e.attackerId);
          const to = this.previous.get(e.targetId);
          if (from && to) this.facing.set(e.attackerId, Math.atan2(to.y - from.y, to.x - from.x));
          this.swung.set(e.attackerId, 0);
          break;
        }
        case 'hurt': {
          if (e.damage > 0) this.struck.set(e.targetId, 0);
          const at = this.previous.get(e.targetId);
          if (at && ![...world.heroes, ...world.guards].some((u) => u.id === e.targetId)) {
            this.addEffect('number', { x: at.x, y: at.y - 24 }, { text: String(e.damage) });
          }
          break;
        }
        case 'cast': {
          const ability: Ability = ABILITIES[e.ability];
          this.addEffect('cast', e, { colour: colourOf(ability), radius: ability.radius ?? 60 });
          break;
        }
        case 'helperCast': {
          const { radius = 60, heal, slow } = HELPER.spells[e.slot]!;
          const colour = heal ? COLOURS.good : slow ? COLOURS.frost : '#c9a6ff';
          this.addEffect('cast', e, { colour, radius });
          this.addEffect('cast', world.level.helperSpot, { colour, radius: 60 });
          break;
        }
        case 'guardGone':
          this.addEffect('cast', e, { colour: '#c9a6ff', radius: 40 });
          break;
        case 'monsterKilled':
          this.addEffect('death', e);
          this.forget(e.monsterId);
          break;
        case 'heroDied':
          this.addEffect('death', e);
          break;
        case 'leak':
          this.addEffect('leak', goalOf(world.level));
          this.forget(e.monsterId);
          break;
        case 'levelUp': {
          const hero = world.heroes.find((h) => h.id === e.heroId);
          if (hero) this.addEffect('levelUp', hero, { text: `Level ${e.level}` });
          break;
        }
        case 'teleported':
          for (const at of [e.from, e.to]) this.addEffect('cast', at, { colour: '#c79bff', radius: 70 });
          break;
        case 'heroReturned':
          this.addEffect('moveMark', goalOf(world.level));
          break;
      }
    }
  }

  /**
   * @param alpha how far we are from the last tick to the next, 0 to 1
   * @param dt seconds since the last frame (0 while paused)
   */
  draw(
    world: World,
    alpha: number,
    dt: number,
    hoveredId: number | null,
    aim: AimPreview | null,
  ): void {
    this.pointCamera(world, alpha);
    for (const times of [this.swung, this.struck]) {
      for (const [id, t] of times) times.set(id, t + dt);
    }
    for (const e of this.effects) e.age += dt;
    this.effects = this.effects.filter((e) => e.age < e.life);

    const { ctx } = this;
    this.drawMap(world.level, nextRoute(world));
    for (const z of world.zones) this.drawZone(z, world.tick);
    if (aim) this.drawAim(world, aim, alpha);
    for (const m of world.monsters) this.drawMonster(m, alpha, m.id === hoveredId);
    this.drawHelper(world.level.helperSpot);
    for (const g of world.guards) this.drawGuard(g, alpha);
    for (const h of world.heroes) if (h.respawnIn === 0) this.drawHero(h, alpha);
    for (const a of world.arrows) this.drawArrow(a, alpha);
    for (const m of world.monsters) {
      const stats = monsterStats(m);
      if (m.health < stats.health) {
        this.drawBar(this.drawnAt(m, alpha), stats.radius, m.health / stats.health, COLOURS.bad);
      }
    }
    for (const g of world.guards) {
      const at = this.drawnAt(g, alpha);
      this.drawBar(at, GUARD.radius + 4, g.health / guardStats(g).health, COLOURS.good);
    }
    for (const h of world.heroes) {
      if (h.respawnIn > 0) continue;
      const stats = heroStats(h);
      this.drawBar(this.drawnAt(h, alpha), stats.radius + 6, h.health / stats.health, COLOURS.good);
    }
    for (const e of this.effects) this.drawEffect(e);
    ctx.restore(); // Matches the save in pointCamera.
  }

  private addEffect(
    kind: EffectKind,
    p: Point,
    extra: Pick<Effect, 'text' | 'colour' | 'radius'> = {},
  ): void {
    this.effects.push({ kind, x: p.x, y: p.y, age: 0, life: LIFE[kind], ...extra });
  }

  private forget(id: number): void {
    for (const map of [this.facing, this.swung, this.struck]) map.delete(id);
  }

  private drawnAt(u: Point & { id: number }, alpha: number): Point {
    const was = this.previous.get(u.id);
    // A big jump is a teleport (returning after death), not movement.
    if (!was || distance(was, u) > 60) return u;
    return { x: was.x + (u.x - was.x) * alpha, y: was.y + (u.y - was.y) * alpha };
  }

  /** The part of the map now on screen. */
  view(): View {
    return {
      x: -this.offset.x / this.scale,
      y: -this.offset.y / this.scale,
      width: this.canvas.clientWidth / this.scale,
      height: this.canvas.clientHeight / this.scale,
    };
  }

  /** Sets the zoom, and centres on the hero without showing anything beyond the map. */
  private pointCamera(world: World, alpha: number): void {
    const { canvas, ctx } = this;
    const { level } = world;
    const ratio = window.devicePixelRatio || 1;
    const { clientWidth: w, clientHeight: h } = canvas;
    const pixelW = Math.round(w * ratio);
    const pixelH = Math.round(h * ratio);
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    this.scale = Math.max(w / VIEW.width, h / VIEW.height);
    const hero = world.heroes[0]!;
    const centre = this.drawnAt(hero, alpha);
    const place = (size: number, across: number, at: number) => {
      const spare = size - across * this.scale;
      return spare >= 0 ? spare / 2 : Math.min(0, Math.max(spare, size / 2 - at * this.scale));
    };
    this.offset = { x: place(w, level.width, centre.x), y: place(h, level.height, centre.y) };
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = COLOURS.outside;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(this.offset.x, this.offset.y);
    ctx.scale(this.scale, this.scale);
    ctx.beginPath();
    ctx.rect(0, 0, level.width, level.height);
    ctx.clip();
  }

  private drawMap(level: Level, active: number): void {
    const { ctx } = this;
    ctx.fillStyle = COLOURS.grass;
    ctx.fillRect(0, 0, level.width, level.height);
    this.scatterOver(level, 70, 1, (x, y, n) => {
      ctx.fillStyle = COLOURS.tuft;
      this.circle(x, y, 8 + n * 16);
      ctx.fill();
    });
    ctx.lineWidth = 2.5;
    this.scatterOver(level, 48, 2, (x, y, n) => {
      if (n > 0.93) {
        ctx.fillStyle = n > 0.965 ? '#f2e58a' : '#e9d3ea';
        this.circle(x, y, 3.5);
        ctx.fill();
        return;
      }
      ctx.strokeStyle = n > 0.5 ? '#5a9163' : '#31593c';
      ctx.beginPath();
      for (const lean of [-5, 0, 5]) {
        ctx.moveTo(x + lean * 0.5, y);
        ctx.lineTo(x + lean, y - 7 - n * 5);
      }
      ctx.stroke();
    });
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const [colour, width] of [
      [COLOURS.wall, level.pathWidth + 36],
      [COLOURS.wallTop, level.pathWidth + 24],
      [COLOURS.wall, level.pathWidth + 6],
      [COLOURS.path, level.pathWidth],
    ] as const) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      for (const route of [...level.routes, ...level.yards]) {
        ctx.beginPath();
        for (const p of route) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }
    // Pebbles and worn patches, kept clear of the walls.
    this.scatterOver(level, 42, 3, (x, y, n) => {
      if (!fits(level, { x, y }, 16)) return;
      ctx.fillStyle = n > 0.6 ? '#b0955f' : '#d0b983';
      ctx.beginPath();
      ctx.ellipse(x, y, 3 + n * 6, 2 + n * 3, n * 3, 0, Math.PI * 2);
      ctx.fill();
    });
    for (const pair of level.teleports) for (const pad of pair) this.drawPad(pad, level.padRadius);
    this.drawShop(level.shop);
    // The spawn in use, or about to be, is bright. The others are dim.
    level.routes.forEach((route, i) => {
      const spawn = route[0]!;
      this.circle(spawn.x, spawn.y, 56);
      ctx.fillStyle = i === active ? COLOURS.spawn : COLOURS.spawnIdle;
      ctx.fill();
      ctx.strokeStyle = COLOURS.spawnEdge;
      ctx.lineWidth = 6;
      ctx.stroke();
    });
    const goal = goalOf(level);
    const w = level.goalRadius * 2.6;
    const h = level.goalRadius * 1.6;
    ctx.fillStyle = COLOURS.goal;
    ctx.strokeStyle = COLOURS.goalEdge;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(goal.x - w / 2, goal.y - h / 2, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  /** Calls `draw` at places scattered evenly over the visible map, the same ones every time. */
  private scatterOver(
    level: Level,
    gap: number,
    seed: number,
    draw: (x: number, y: number, n: number) => void,
  ): void {
    const v = this.view();
    const lastX = Math.min(level.width, v.x + v.width) / gap + 1;
    const lastY = Math.min(level.height, v.y + v.height) / gap + 1;
    for (let i = Math.max(0, Math.floor(v.x / gap) - 1); i < lastX; i++) {
      for (let j = Math.max(0, Math.floor(v.y / gap) - 1); j < lastY; j++) {
        const n = i * 131 + j * 17 + seed * 1000;
        draw((i + scatter(n)) * gap, (j + scatter(n + 0.3)) * gap, scatter(n + 0.6));
      }
    }
  }

  private drawPad(pad: Point, radius: number): void {
    const { ctx } = this;
    const turn = performance.now() / 900;
    this.circle(pad.x, pad.y, radius);
    ctx.fillStyle = '#3a2563';
    ctx.fill();
    ctx.strokeStyle = '#a56bf0';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#d9bcff';
    for (let i = 0; i < 3; i++) {
      const start = turn + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, radius * 0.6, start, start + 1.2);
      ctx.stroke();
    }
  }

  private drawShop({ x, y }: Point): void {
    const { ctx } = this;
    ctx.fillStyle = '#0003';
    ctx.fillRect(x - 42, y - 22, 96, 62);
    ctx.fillStyle = '#7a4f2a';
    ctx.fillRect(x - 46, y - 20, 92, 52);
    ctx.fillStyle = '#a8713d';
    ctx.fillRect(x - 46, y + 14, 92, 18);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f3ead2' : '#cf5b32';
      ctx.beginPath();
      ctx.moveTo(x - 40 + i * 13.3, y - 48);
      ctx.lineTo(x - 26.7 + i * 13.3, y - 48);
      ctx.lineTo(x - 36 + i * 18, y - 8);
      ctx.arc(x - 45 + i * 18, y - 8, 9, 0, Math.PI);
      ctx.fill();
    }
    ctx.fillStyle = COLOURS.text;
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Shop', x, y + 28);
  }

  private drawHero(hero: Hero, alpha: number): void {
    const { radius } = heroStats(hero);
    this.withUnit(hero, radius, alpha, -Math.PI / 2, (swing) => {
      this.heroShape(this.ctx, hero.type, radius, swing, this.flashing(hero.id));
      if (hero.shield <= 0) return;
      this.circle(0, 0, radius + 12);
      this.ctx.fillStyle = '#a9dcff33';
      this.ctx.fill();
      this.ctx.strokeStyle = COLOURS.shield;
      this.ctx.lineWidth = 4;
      this.ctx.stroke();
    });
  }

  /** Draws a hero on the choice screen. */
  portrait(canvas: HTMLCanvasElement, type: HeroTypeId): void {
    const size = 2;
    canvas.width = 180 * size;
    canvas.height = 150 * size;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(size, size);
    ctx.translate(76, 80);
    ctx.fillStyle = '#0003';
    ctx.beginPath();
    ctx.ellipse(6, 12, 46, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(2.4, 2.4);
    ctx.rotate(-0.6);
    this.heroShape(ctx, type, HEROES[type].radius, 0, false);
  }

  /** A hero facing right, at the origin. `swing` runs from 1 to 0 after each attack. */
  private heroShape(
    ctx: CanvasRenderingContext2D,
    type: HeroTypeId,
    radius: number,
    swing: number,
    flash: boolean,
  ): void {
    const [fill, edge] = HERO_COLOURS[type];
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLOURS.steel;
    if (type === 'bulwark') {
      // The sword sweeps across the front during a swing.
      ctx.save();
      ctx.rotate(0.9 - swing * 1.5);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(radius - 2, 0);
      ctx.lineTo(radius + 20, 0);
      ctx.stroke();
      ctx.restore();
    } else {
      // A bow across the front. The string snaps forward on a shot.
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(radius - 8, 0, 20, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = COLOURS.steel;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(radius + 1, -18);
      ctx.lineTo(radius - 4 + swing * 8, 0);
      ctx.lineTo(radius + 1, 18);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = flash ? COLOURS.flash : fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = COLOURS.steel;
    ctx.beginPath();
    ctx.arc(3, 0, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A robed figure on a stone, off the path. */
  private drawHelper({ x, y }: Point): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#0003';
    ctx.beginPath();
    ctx.ellipse(5, 9, 50, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    this.circle(0, 0, 46);
    ctx.fillStyle = '#8b877d';
    ctx.fill();
    ctx.strokeStyle = '#5d5a55';
    ctx.lineWidth = 5;
    ctx.stroke();
    this.circle(0, 0, 34);
    ctx.strokeStyle = '#c9a6ff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#6d4bb0';
    ctx.strokeStyle = '#3a2563';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(14, -12, 19, 20);
    ctx.quadraticCurveTo(0, 28, -19, 20);
    ctx.quadraticCurveTo(-14, -12, 0, -26);
    ctx.fill();
    ctx.stroke();
    this.circle(0, -6, 8);
    ctx.fillStyle = '#f3d9b8';
    ctx.fill();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(25, 22);
    ctx.lineTo(25, -22);
    ctx.stroke();
    this.circle(25, -26, 7 + Math.sin(performance.now() / 400));
    ctx.fillStyle = '#e3ccff';
    ctx.fill();
    ctx.restore();
  }

  /** A stone figure with a shield, fading as its time runs out. */
  private drawGuard(guard: Guard, alpha: number): void {
    const { ctx } = this;
    const { radius } = GUARD;
    ctx.globalAlpha = Math.min(1, 0.35 + guard.leavesIn / 90);
    this.withUnit(guard, radius, alpha, 0, () => {
      this.body(radius, this.flashing(guard.id) ? COLOURS.flash : '#a9b4c4', '#4f5a6b');
      ctx.fillStyle = '#6d4bb0';
      this.circle(0, 0, radius * 0.4);
      ctx.fill();
      ctx.strokeStyle = '#dfe6f0';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, radius + 5, -0.9, 0.9);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }

  private drawArrow(arrow: Arrow, alpha: number): void {
    const { ctx } = this;
    const at = this.drawnAt(arrow, alpha);
    const was = this.previous.get(arrow.id) ?? arrow;
    const angle = Math.atan2(arrow.y - was.y, arrow.x - was.x);
    ctx.strokeStyle = COLOURS.arrow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(at.x, at.y);
    ctx.lineTo(at.x - Math.cos(angle) * 22, at.y - Math.sin(angle) * 22);
    ctx.stroke();
  }

  private drawZone(zone: Zone, tick: number): void {
    const { ctx } = this;
    this.circle(zone.x, zone.y, zone.radius);
    ctx.fillStyle = '#ff9a4a38';
    ctx.fill();
    ctx.strokeStyle = '#ffab5e';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = COLOURS.arrow;
    for (let i = 0; i < 26; i++) {
      // Falling arrows, scattered by a formula that changes every few ticks.
      const n = i * 7 + Math.floor((tick + i * 3) / 8) * 131;
      const away = zone.radius * Math.sqrt(scatter(n));
      const angle = scatter(n + 0.5) * Math.PI * 2;
      const x = zone.x + Math.cos(angle) * away;
      const y = zone.y + Math.sin(angle) * away;
      const drop = 1 - ((tick + i * 3) % 8) / 8;
      ctx.beginPath();
      ctx.moveTo(x + drop * 14, y - drop * 46);
      ctx.lineTo(x + drop * 14 + 7, y - drop * 46 - 22);
      ctx.stroke();
    }
  }

  private drawAim(world: World, aim: AimPreview, alpha: number): void {
    const { ctx } = this;
    const hero = world.heroes.find((h) => h.id === aim.heroId);
    if (!hero) return;
    const from = this.drawnAt(hero, alpha);
    ctx.strokeStyle = COLOURS.aim;
    ctx.lineWidth = 3;
    if (aim.range !== null) {
      ctx.setLineDash([14, 12]);
      this.circle(from.x, from.y, aim.range);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!aim.at) return;
    this.circle(aim.at.x, aim.at.y, aim.radius);
    ctx.fillStyle = '#ffe28a40';
    ctx.fill();
    ctx.stroke();
  }

  private drawMonster(m: Monster, alpha: number, hovered: boolean): void {
    const { ctx } = this;
    const { radius } = MONSTERS[m.type];
    this.withUnit(m, radius, alpha, Math.PI / 2, () => {
      if (hovered) {
        this.circle(0, 0, radius + 6);
        ctx.strokeStyle = COLOURS.bad;
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = COLOURS.monsterDark;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(radius * 0.3, side * radius * 0.9);
        ctx.lineTo(radius * 1.4, side * radius * 0.8);
        ctx.lineTo(radius * 0.8, side * radius * 0.3);
        ctx.fill();
      }
      // A bright red outline shows who is after you.
      const edge = m.mood.type === 'chase' ? COLOURS.chasing : COLOURS.monsterDark;
      this.body(radius, this.flashing(m.id) ? COLOURS.flash : MONSTER_COLOURS[m.type], edge);
      ctx.fillStyle = '#ffe9a8';
      for (const side of [-1, 1]) {
        this.circle(radius * 0.45, side * radius * 0.38, 3);
        ctx.fill();
      }
      if (m.slowedFor > 0) {
        this.circle(0, 0, radius + 1);
        ctx.fillStyle = '#9fdcf580';
        ctx.fill();
      }
      if (m.stunnedFor > 0) {
        ctx.fillStyle = COLOURS.gold;
        for (let i = 0; i < 3; i++) {
          const angle = m.stunnedFor * 0.15 + (i * Math.PI * 2) / 3;
          this.circle(Math.cos(angle) * (radius + 5), Math.sin(angle) * (radius + 5), 5);
          ctx.fill();
        }
      }
    });
  }

  /** Places the pen at a unit, facing its way, lunging forward if it has just swung. */
  private withUnit(
    u: Unit,
    radius: number,
    alpha: number,
    defaultFacing: number,
    draw: (swing: number) => void,
  ): void {
    const { ctx } = this;
    const at = this.drawnAt(u, alpha);
    const swing = Math.max(0, 1 - (this.swung.get(u.id) ?? 1) / 0.2);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.fillStyle = '#0003';
    ctx.beginPath();
    ctx.ellipse(3, 6, radius * 1.1, radius * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(this.facing.get(u.id) ?? defaultFacing);
    ctx.translate(swing * 6, 0);
    draw(swing);
    ctx.restore();
  }

  private flashing(id: number): boolean {
    return (this.struck.get(id) ?? 1) < 0.07;
  }

  private body(radius: number, fill: string, edge: string): void {
    const { ctx } = this;
    this.circle(0, 0, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  private drawBar(at: Point, halfWidth: number, fraction: number, colour: string): void {
    const { ctx } = this;
    const x = at.x - halfWidth;
    const y = at.y - halfWidth - 14;
    ctx.fillStyle = '#0b130f';
    ctx.fillRect(x - 1, y - 1, halfWidth * 2 + 2, 7);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, halfWidth * 2 * fraction, 5);
  }

  private drawEffect(e: Effect): void {
    const { ctx } = this;
    const t = e.age / e.life;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 4;
    switch (e.kind) {
      case 'moveMark':
      case 'attackMark':
        ctx.strokeStyle = e.kind === 'moveMark' ? COLOURS.good : COLOURS.bad;
        this.circle(e.x, e.y, 20 * (1 - t) + 3);
        ctx.stroke();
        break;
      case 'death':
        ctx.fillStyle = COLOURS.monsterDark;
        this.circle(e.x, e.y, 14 + 16 * t);
        ctx.fill();
        break;
      case 'leak':
        ctx.strokeStyle = COLOURS.bad;
        ctx.lineWidth = 10;
        this.circle(e.x, e.y, 46 + 34 * t);
        ctx.stroke();
        break;
      case 'cast': {
        const radius = e.radius ?? 60;
        ctx.strokeStyle = ctx.fillStyle = e.colour ?? COLOURS.gold;
        ctx.lineWidth = 8;
        this.circle(e.x, e.y, radius * (0.4 + 0.6 * Math.sqrt(t)));
        ctx.stroke();
        ctx.globalAlpha = (1 - t) * 0.35;
        ctx.fill();
        break;
      }
      case 'levelUp':
        ctx.strokeStyle = COLOURS.gold;
        this.circle(e.x, e.y, 20 + 50 * t);
        ctx.stroke();
        ctx.fillStyle = COLOURS.gold;
        ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(e.text ?? '', e.x, e.y - 44 - 20 * t);
        break;
      case 'number':
        ctx.fillStyle = COLOURS.text;
        ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(e.text ?? '', e.x, e.y - 22 * t);
        break;
    }
    ctx.restore();
  }

  private circle(x: number, y: number, radius: number): void {
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
  }
}
