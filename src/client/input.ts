import type { Point } from '../data/level';
import type { Command } from '../rules/world';

/** For the four abilities, in order. R is the ultimate. */
export const ABILITY_KEYS = ['Q', 'E', 'F', 'R'];
/** Improves the ultimate. Not Shift+R like the others, as that can reload the page. */
export const ULTIMATE_KEY = 'T';
const STEER_KEYS: Record<string, [dx: number, dy: number]> = {
  w: [0, -1],
  a: [-1, 0],
  s: [0, 1],
  d: [1, 0],
};

/** The camera's, which is let go of the hero by them. */
const LOOK_KEYS: Record<string, [dx: number, dy: number]> = {
  arrowup: [0, -1],
  arrowleft: [-1, 0],
  arrowdown: [0, 1],
  arrowright: [1, 0],
};

export interface InputHooks {
  heroId: number;
  /** Fingers are in charge, and dealt with elsewhere. */
  touching(): boolean;
  /** The ability button a finger is holding down. */
  /** Turns a mouse position into a map position. */
  toMap(mouse: { clientX: number; clientY: number }): Point;
  /** The monster under the mouse, as currently drawn. */
  monsterAt(mouse: { clientX: number; clientY: number }): number | null;
  send(command: Command): void;
  /** Deals with an ability. Returns true if a place must now be chosen for it. */
  useAbility(who: Caster, slot: number): boolean;
  /**
   * For an ability aimed at one monster: which it would go to from here, or null if none is close.
   * Undefined for any other.
   */
  monsterFor(slot: number, hovered: number | null, at: Point): number | null | undefined;
  /** Nothing to aim at where the player clicked. */
  missed(): void;
  /** Whose abilities the keys are for at the moment. */
  activeCaster(): Caster;
  switchCaster(): void;
  /** A left-click on the map that was not aiming anything. */
  click(mouse: { clientX: number; clientY: number }): void;
  /** The wheel was turned: above 0 to see more, below to see less. One notch is 1. */
  zoom(notches: number): void;
  togglePause(): void;
  toggleStats(): void;
  /** Ties the camera to the hero, or lets it go. */
  toggleCamera(): void;
  /** Shift+R was pressed, which would improve any other ability. */
  wrongKey(): void;
  /** Chooses which bots to send somewhere: all, then each in turn, then none. */
  nextPing(): void;
  /** Sends bots to guard a place. */
  ping(bots: readonly number[], at: Point): void;
  toggleSound(): void;
  toggleShop(): void;
  closeShop(): void;
}

export type Caster = 'hero' | 'helper';

/** What the next left-click is for: an attack-move, somebody's ability, or where these bots are to stand guard. */
export type Aim = 'attack' | { who: Caster; slot: number } | { ping: readonly number[] } | null;

/** Turns mouse and keyboard into commands. Knows nothing about the rules beyond that. */
export class Input {
  aim: Aim = null;
  private mouse: { clientX: number; clientY: number } | null = null;
  private last: { clientX: number; clientY: number } | null = null;
  private readonly held = new Set<string>();
  /** Counts the movement keys pressed so far. */
  steps = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly hooks: InputHooks,
  ) {
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointermove', (e) => (this.mouse = hooks.touching() ? null : { clientX: e.clientX, clientY: e.clientY }));
    window.addEventListener('pointermove', (e) => (this.last = { clientX: e.clientX, clientY: e.clientY }));
    canvas.addEventListener('pointerleave', () => (this.mouse = null));
    canvas.addEventListener('pointerdown', (e) => !hooks.touching() && this.onMouse(e));
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        // Some browsers count in lines, and touch pads send many small steps.
        const turned = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
        if (!e.ctrlKey) hooks.zoom(Math.min(1, Math.max(-1, turned / 100)));
      },
      { passive: false },
    );
    // R reloads the page with some keys, so it is caught before anything else on the page can take it. Typing a capital R is fine.
    window.addEventListener(
      'keydown',
      (e) => {
        if (!e.shiftKey || (e.key.toLowerCase() !== 'r' && e.code !== 'KeyR')) return;
        const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
        if (plain && e.target instanceof HTMLInputElement) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (plain && !e.repeat) hooks.wrongKey();
      },
      { capture: true },
    );
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => this.held.delete(e.key.toLowerCase()));
    // Key releases are not reported while another window is in front.
    window.addEventListener('blur', () => this.held.clear());
  }

  /** Where the mouse is on the page, if it is over the game. */
  get spot(): { clientX: number; clientY: number } | null {
    return this.mouse;
  }

  /** The monster under the mouse. */
  get hovered(): number | null {
    return this.mouse && this.hooks.monsterAt(this.mouse);
  }

  /** Which part of the map the mouse points to, even with a panel in between. For a beam, which must not stop turning there. */
  get pointingTo(): Point | null {
    return this.last && this.hooks.toMap(this.last);
  }

  /** Mouse position on the map. Worked out afresh, as the map moves under the mouse. */
  get pointer(): Point | null {
    return this.mouse && this.hooks.toMap(this.mouse);
  }

  /** The direction the movement keys point in. 0, 0 when none are held. */
  get steering(): { dx: number; dy: number } {
    return this.direction(STEER_KEYS);
  }

  /** The same for the arrow keys, which move the camera. */
  get looking(): { dx: number; dy: number } {
    return this.direction(LOOK_KEYS);
  }

  private direction(keys: Record<string, [dx: number, dy: number]>): { dx: number; dy: number } {
    let dx = 0;
    let dy = 0;
    for (const key of this.held) {
      dx += keys[key]?.[0] ?? 0;
      dy += keys[key]?.[1] ?? 0;
    }
    return { dx, dy };
  }

  /** Whether the key or touch button of an ability is down at the moment. */
  isHeld(slot: number): boolean {
    return this.held.has(ABILITY_KEYS[slot]!.toLowerCase());
  }

  /** The slot being aimed for one of the two, if any. */
  aimedSlot(who: Caster): number | null {
    return this.aim !== null && this.aim !== 'attack' && 'who' in this.aim && this.aim.who === who ? this.aim.slot : null;
  }

  /** The bots waiting to be told where to stand. */
  get pinging(): readonly number[] | null {
    return this.aim !== null && this.aim !== 'attack' && 'ping' in this.aim ? this.aim.ping : null;
  }

  aimPing(bots: readonly number[] | null): void {
    this.setAim(bots && { ping: bots });
  }

  pressAbility(who: Caster, slot: number): void {
    // The same key again cancels.
    if (this.aimedSlot(who) === slot) this.setAim(null);
    else this.setAim(this.hooks.useAbility(who, slot) ? { who, slot } : null);
  }

  /** Uses up the aim on a place. Also called for clicks on the minimap. */
  aimAt(p: Point): void {
    const { aim } = this;
    const { heroId, send } = this.hooks;
    if (aim === null) return;
    this.setAim(null);
    if (aim === 'attack') send({ type: 'attackMove', heroId, ...p });
    else if ('ping' in aim) this.hooks.ping(aim.ping, p);
    else if (aim.who === 'hero') send({ type: 'cast', heroId, slot: aim.slot, ...p });
    else send({ type: 'helperCast', heroId, slot: aim.slot, ...p });
  }

  cancelAim(): void {
    this.setAim(null);
  }

  private setAim(aim: Aim): void {
    this.aim = aim;
    this.canvas.style.cursor = aim === null ? 'default' : 'crosshair';
  }

  private onMouse(e: PointerEvent): void {
    window.focus(); // Needed for the keys to work when the game is inside a frame.
    const { hooks, aim } = this;
    const { heroId } = hooks;
    const p = hooks.toMap(e);
    const targetId = hooks.monsterAt(e);
    // Ctrl-click is a right-click on a Mac.
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey);
    if (right) {
      this.setAim(null);
      if (targetId !== null) hooks.send({ type: 'attack', heroId, targetId });
      else hooks.send({ type: 'move', heroId, ...p });
    } else if (e.button === 0 && aim === null) {
      hooks.click(e);
    } else if (e.button === 0) {
      if (aim === 'attack' && targetId !== null) {
        this.setAim(null);
        hooks.send({ type: 'attack', heroId, targetId });
      } else {
        const slot = this.aimedSlot('hero');
        const chosen = slot === null ? undefined : hooks.monsterFor(slot, targetId, p);
        if (slot === null || chosen === undefined) this.aimAt(p);
        else if (chosen === null) hooks.missed();
        else {
          this.setAim(null);
          hooks.send({ type: 'cast', heroId, slot, ...p, targetId: chosen });
        }
      }
    }
  }

  private onKey(e: KeyboardEvent): void {
    const { hooks } = this;
    const { heroId } = hooks;
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // These would press a button, scroll the page or move between buttons.
    if (key === ' ' || key === 'tab' || key in LOOK_KEYS) e.preventDefault();
    if (e.repeat) return;
    if (key in STEER_KEYS || key in LOOK_KEYS) {
      if (key in STEER_KEYS) this.steps++;
      this.held.add(key);
      return;
    }
    const slot = ABILITY_KEYS.indexOf(key.toUpperCase());
    if (slot >= 0) {
      if (e.shiftKey) hooks.send({ type: 'learn', heroId, slot });
      else {
        this.held.add(key);
        this.pressAbility(hooks.activeCaster(), slot);
      }
      return;
    }
    if (/^[1-6]$/.test(key)) {
      hooks.send({ type: 'useItem', heroId, slot: Number(key) - 1 });
      return;
    }
    switch (key) {
      case ULTIMATE_KEY.toLowerCase():
        hooks.send({ type: 'learn', heroId, slot: ABILITY_KEYS.indexOf('R') });
        break;
      case 'tab':
        this.setAim(null);
        hooks.switchCaster();
        break;
      case 'x':
        this.setAim('attack');
        break;
      case ' ':
        hooks.send({ type: 'teleport', heroId });
        break;
      case 'b':
        hooks.toggleShop();
        break;
      case 'p':
        hooks.togglePause();
        break;
      case 'g':
        hooks.nextPing();
        break;
      case 'v':
        hooks.toggleCamera();
        break;
      case 'c':
        hooks.toggleStats();
        break;
      case 'm':
        hooks.toggleSound();
        break;
      case 'escape':
        this.setAim(null);
        hooks.closeShop();
        break;
    }
  }
}
