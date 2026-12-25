import { MONSTERS, monsterType } from '../data/units';
import type { Level, Point } from '../data/level';
import { goalOf, type World } from '../rules/world';
import type { Ping } from './herocolours';

/** The whole map in the corner: red dots for monsters, blue for your hero, green for the others. */
export class Minimap {
  private readonly ctx: CanvasRenderingContext2D;
  private ground: { level: Level; image: HTMLCanvasElement } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** Where on the map a click landed. */
  toMap(event: MouseEvent, level: Level): Point {
    const box = this.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left - this.canvas.clientLeft) / this.canvas.clientWidth) * level.width,
      y: ((event.clientY - box.top - this.canvas.clientTop) / this.canvas.clientHeight) * level.height,
    };
  }

  /** `view` is the outline of the ground now on screen, and `posts` the places bots were sent to guard. `pings` are the places just pointed out. */
  draw(world: World, view: readonly Point[], me: number, posts: readonly { at: Point; colour: string }[], pings: readonly Ping[]): void {
    const { canvas, ctx } = this;
    const ratio = window.devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * ratio);
    const h = Math.round((canvas.clientWidth * ratio * world.level.height) / world.level.width);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      this.ground = null;
    }
    const scale = w / world.level.width;
    // The ground never changes, so it is drawn once and kept.
    if (this.ground?.level !== world.level) {
      this.ground = { level: world.level, image: drawGround(world.level, w, h, scale) };
    }
    ctx.drawImage(this.ground.image, 0, 0);

    const dot = (p: Point, colour: string, size: number) => {
      ctx.beginPath();
      ctx.arc(p.x * scale, p.y * scale, size * ratio, 0, Math.PI * 2);
      ctx.fillStyle = colour;
      ctx.fill();
    };
    for (const m of world.monsters) dot(m, monsterType(m.type).boss ? '#ffb02e' : '#ff3b2f', MONSTERS[m.type].radius / 6);
    for (const g of world.guards) dot(g, '#bfe3ff', 3.5);
    for (const hero of world.heroes) {
      if (hero.respawnIn > 0) continue;
      dot(hero, '#ffffff', 5.5);
      dot(hero, hero.id === me ? '#1f7bff' : '#2fae55', 4);
    }
    const ring = (p: Point, colour: string, size: number, thick: number) => {
      ctx.beginPath();
      ctx.arc(p.x * scale, p.y * scale, size * ratio, 0, Math.PI * 2);
      ctx.strokeStyle = colour;
      ctx.lineWidth = thick * ratio;
      ctx.stroke();
    };
    for (const { at, colour } of posts) ring(at, colour, 8, 2);
    for (const { at, colour, since } of pings) {
      dot(at, colour, 3.5);
      const t = ((performance.now() - since) / 900) % 1;
      ring(at, '#000', 5 + 15 * t, 5 * (1 - t) + 1);
      ring(at, colour, 5 + 15 * t, 3 * (1 - t) + 0.5);
    }
    ctx.strokeStyle = '#fffc';
    ctx.lineWidth = 1.5 * ratio;
    ctx.beginPath();
    for (const p of view) ctx.lineTo(p.x * scale, p.y * scale);
    ctx.closePath();
    ctx.stroke();
  }
}

function drawGround(level: Level, w: number, h: number, scale: number): HTMLCanvasElement {
  const image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  const ctx = image.getContext('2d')!;
  ctx.fillStyle = '#11181a';
  ctx.fillRect(0, 0, w, h);
  ctx.scale(scale, scale);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = '#6e675b';
  ctx.lineWidth = level.pathWidth;
  for (const line of [...level.routes, ...level.yards]) {
    ctx.beginPath();
    for (const p of line) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  const spot = (p: Point, colour: string, size: number) => {
    ctx.fillStyle = colour;
    ctx.fillRect(p.x - size, p.y - size * 0.7, size * 2, size * 1.4);
  };
  for (const [spawn] of level.routes) spot(spawn!, '#35c265', 55);
  for (const pair of level.teleports) for (const pad of pair) spot(pad, '#a56bf0', 36);
  for (const shop of level.shops) for (const stall of shop.stalls ?? []) spot(stall, '#e0813c', 40);
  for (const shop of level.shops) if (!shop.stalls) spot(shop, shop.stock === 'grand' ? '#c35bff' : '#5aa9e0', 45);
  spot(goalOf(level), '#f0cf3a', 58);
  return image;
}
