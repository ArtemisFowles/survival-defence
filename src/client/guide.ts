import type { Point } from '../data/level';
import { HEROES, type HeroTypeId } from '../data/units';
import { step } from '../rules/step';
import { TICKS_PER_SECOND, type GameEvent, type World } from '../rules/world';
import { Bot } from './bot';
import { hold, nameOf, SCENES, stage, type Mark, type Scene } from './guidescenes';
import { make, setText } from './panel';
import type { Renderer } from './render';

export interface GuideHooks {
  /** A scene begins, in a world of its own. */
  stage(world: World): void;
  happened(events: GameEvent[]): void;
  openPanel(name: string): void;
  openShop(open: boolean): void;
  touching(): boolean;
  closed(): void;
}

/** The scene is seen this far right of the middle, clear of the card, in map units. */
const ASIDE = 95;
/** After its last monster a scene goes on this long, in seconds. */
const LINGERS = 1.2;
const TYPES = Object.keys(HEROES) as HeroTypeId[];

/** Shows a new player round, with the game itself for pictures. It covers the screen, so that nothing under it can be pressed. */
export class Guide {
  open = false;
  private at = 0;
  private hero: HeroTypeId = 'bulwark';
  private world!: World;
  private bot!: Bot;
  private round = 0;
  private tick = 0;
  private last = 0;
  private unspent = 0;
  private overFor = 0;
  private shopOpen = false;
  private camera: Point | null = null;
  private readonly ring: HTMLElement;
  private readonly card: HTMLElement;
  private readonly title: HTMLElement;
  private readonly text: HTMLElement;
  private readonly heroes: HTMLElement;
  private readonly heroName: HTMLElement;
  private readonly count: HTMLElement;
  private readonly back: HTMLButtonElement;
  private readonly next: HTMLButtonElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly renderer: Renderer,
    private readonly hooks: GuideHooks,
  ) {
    this.ring = make('div', 'ring', root);
    this.card = make('div', 'card', root);
    const head = make('div', 'head', this.card);
    this.title = make('h2', '', head);
    const close = make('button', 'plain', head, 'Close');
    this.text = make('div', 'text', this.card);
    this.text.setAttribute('role', 'status');
    this.heroes = make('div', 'who', this.card);
    const before = make('button', 'plain', this.heroes, '‹');
    before.setAttribute('aria-label', 'The hero before');
    this.heroName = make('b', '', this.heroes);
    const after = make('button', 'plain', this.heroes, '›');
    after.setAttribute('aria-label', 'The next hero');
    const foot = make('div', 'foot', this.card);
    this.back = make('button', 'plain', foot, 'Back');
    this.count = make('span', '', foot);
    this.next = make('button', 'play', foot, 'Next');
    close.addEventListener('click', () => this.close());
    this.back.addEventListener('click', () => this.go(this.at - 1));
    this.next.addEventListener('click', () => this.go(this.at + 1));
    before.addEventListener('click', () => this.look(-1));
    after.addEventListener('click', () => this.look(1));
    // Keys are for the guide alone. Those that press a button still do.
    window.addEventListener(
      'keydown',
      (e) => {
        if (!this.open) return;
        e.stopPropagation();
        if (e.key === 'Escape') this.close();
        else if (e.key === 'ArrowRight' && this.at < SCENES.length - 1) this.go(this.at + 1);
        else if (e.key === 'ArrowLeft') this.go(Math.max(0, this.at - 1));
      },
      { capture: true },
    );
  }

  /** `hero` is the one seen throughout, until another is picked. */
  show(hero: HeroTypeId): void {
    this.hero = hero;
    this.open = true;
    this.root.hidden = false;
    document.body.classList.add('guiding');
    this.last = performance.now();
    this.go(0);
  }

  /** Without a word to anyone, as another screen is about to open. */
  leave(): void {
    if (this.open) this.close();
  }

  private close(): void {
    this.open = false;
    this.root.hidden = true;
    document.body.classList.remove('guiding');
    this.renderer.snapToHero();
    this.renderer.posts = [];
    this.renderer.showUsual();
    this.hooks.closed();
  }

  get marks(): readonly Mark[] {
    return this.scene.marks ?? [];
  }

  /** How far it is into the tick to come, from 0 to 1. */
  get alpha(): number {
    return Math.min(1, this.unspent * TICKS_PER_SECOND);
  }

  private get scene(): Scene {
    return SCENES[this.at]!;
  }

  private look(by: number): void {
    this.hero = TYPES[(TYPES.indexOf(this.hero) + by + TYPES.length) % TYPES.length]!;
    this.round = 0;
    this.write();
    this.begin();
  }

  private go(to: number): void {
    if (to >= SCENES.length) return this.close();
    this.at = to;
    this.round = 0;
    this.camera = null;
    this.write();
    this.begin();
    this.next.focus();
  }

  private write(): void {
    const { scene } = this;
    setText(this.title, scene.title);
    this.text.replaceChildren();
    for (const line of scene.text(this.hooks.touching(), nameOf(this.hero))) make('p', '', this.text, line);
    this.heroes.hidden = !scene.anyHero;
    setText(this.heroName, nameOf(this.hero));
    setText(this.count, `${this.at + 1} of ${SCENES.length}`);
    this.back.disabled = this.at === 0;
    setText(this.next, this.at === SCENES.length - 1 ? 'Done' : 'Next');
    this.card.classList.toggle('right', scene.panel !== undefined);
    this.hooks.openPanel(scene.panel ?? '');
  }

  private begin(): void {
    this.world = stage(this.scene, this.hero, this.round);
    this.bot = new Bot(1, 0, this.hero);
    this.tick = this.unspent = this.overFor = 0;
    this.shop(false);
    this.hooks.stage(this.world);
    this.point(0);
  }

  private shop(open: boolean): void {
    if (open === this.shopOpen) return;
    this.shopOpen = open;
    this.hooks.openShop(open);
  }

  /** Plays on. Call once a frame. Returns the seconds gone by. */
  advance(now: number): number {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.unspent += dt;
    while (this.unspent >= 1 / TICKS_PER_SECOND) {
      this.unspent -= 1 / TICKS_PER_SECOND;
      this.play();
    }
    this.point(dt);
    this.circle();
    return dt;
  }

  private play(): void {
    const { scene } = this;
    const seconds = ++this.tick / TICKS_PER_SECOND;
    if (scene.done?.(this.world)) this.overFor += 1 / TICKS_PER_SECOND;
    if (seconds > scene.lasts || this.overFor > LINGERS) {
      this.round++;
      return this.begin();
    }
    const { world } = this;
    this.renderer.beforeTick(world);
    const events = step(world, scene.act?.(world, world.heroes[0]!, this.tick, this.bot) ?? []);
    hold(world);
    this.renderer.afterTick(world, events);
    this.hooks.happened(events);
    if (scene.shopFrom !== undefined && !this.hooks.touching()) this.shop(seconds > scene.shopFrom);
  }

  /** Points the camera, which goes after a hero smoothly, as one that blinks would shake the picture. */
  private point(dt: number): void {
    const { scene, world, renderer } = this;
    const hero = world.heroes[0]!;
    const to = scene.view?.(this.tick / TICKS_PER_SECOND / scene.lasts) ?? { x: hero.x, y: hero.y };
    const aim = (this.hooks.touching() && scene.viewByTouch) || { x: to.x - ASIDE * renderer.usualWidth, y: to.y };
    const near = 1 - Math.exp(-dt * 5);
    const { camera } = this;
    this.camera = camera && !scene.view ? { x: camera.x + (aim.x - camera.x) * near, y: camera.y + (aim.y - camera.y) * near } : aim;
    renderer.showPlace(this.camera, renderer.usualWidth * (scene.wide ? 1.3 : 1));
  }

  /** Puts the ring round what the card is about. */
  private circle(): void {
    const touching = this.hooks.touching();
    const about = this.shopOpen ? '#shop' : this.scene.ring?.(touching);
    const boxes = about ? [...document.querySelectorAll(about)].map((el) => el.getBoundingClientRect()).filter((box) => box.width > 0) : [];
    this.ring.hidden = boxes.length === 0;
    if (boxes.length === 0) return;
    const [left, top] = [Math.min(...boxes.map((b) => b.left)), Math.min(...boxes.map((b) => b.top))];
    const [right, bottom] = [Math.max(...boxes.map((b) => b.right)), Math.max(...boxes.map((b) => b.bottom))];
    const room = 5;
    const [x, y] = [Math.max(3, left - room), Math.max(3, top - room)];
    Object.assign(this.ring.style, {
      left: `${x}px`,
      top: `${y}px`,
      width: `${Math.min(innerWidth - 3, right + room) - x}px`,
      height: `${Math.min(innerHeight - 3, bottom + room) - y}px`,
    });
  }
}
