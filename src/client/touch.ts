// Playing with fingers, on a device whose main pointer is one. A mouse switches back to the usual controls.

interface Mouse {
  clientX: number;
  clientY: number;
}

export interface TouchHooks {
  /** A finger came down on the map. Returns true if it was on something other than ground. */
  press(at: Mouse): boolean;
  /** The finger is held or drawn along: the hero should follow it. */
  follow(at: Mouse): void;
  /** As with the wheel: above 0 to see more. */
  zoom(notches: number): void;
  /** Fingers have taken over, or a mouse has. */
  changed(on: boolean): void;
}

/** Buttons that must work while another finger is on the map, for which browsers send no clicks. */
const AT_ONCE = '#abilities button, #helper button, #items button, #touch button, #corner button, #teleport';
/** Held this long, in thousandths of a second, or moved this many pixels, a finger leads the hero. */
const HELD = 220;
const MOVED = 14;
/** Between two orders to follow. */
const EVERY = 130;
/** Pixels of pinching for one notch of zoom. */
const PINCH = 40;

/** `?touch` in the address tries it out on a computer. */
const FORCED = new URLSearchParams(location.search).has('touch');
const COARSE = matchMedia('(pointer: coarse)');
/** Whether this device is mainly worked with fingers. */
export const byFinger = () => FORCED || COARSE.matches;

export class Touch {
  on = false;
  /** The ability whose button is held down. */
  slot: number | null = null;
  private readonly fingers = new Map<number, Mouse>();
  private lead: { id: number; from: Mouse; since: number; last: number; following: boolean; onThing: boolean } | null = null;
  private button: number | null = null;
  private readonly upright = matchMedia('(orientation: portrait)');

  constructor(
    canvas: HTMLElement,
    private readonly hooks: TouchHooks,
  ) {
    const options = { capture: true };
    window.addEventListener('pointerdown', (e) => this.notice(e.pointerType), options);
    COARSE.addEventListener('change', () => this.set(byFinger()));
    canvas.addEventListener('pointerdown', (e) => this.on && this.down(e));
    window.addEventListener('pointermove', (e) => this.move(e));
    for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, (e) => this.up(e.pointerId));
    window.addEventListener('blur', () => this.letGo());
    document.addEventListener('pointerdown', (e) => this.pressButton(e), options);
    document.addEventListener(
      'click',
      (e) => {
        // It was dealt with when the finger came down.
        if (!this.on || !e.isTrusted || !(e.target as Element).closest?.(AT_ONCE)) return;
        e.preventDefault();
        e.stopPropagation();
      },
      options,
    );
    // Keeps the page from scrolling, zooming or picking out text under a finger that is playing.
    document.addEventListener(
      'touchstart',
      (e) => {
        if (this.on && (e.target === canvas || (e.target as Element).closest?.(AT_ONCE))) e.preventDefault();
      },
      { passive: false },
    );
    document.addEventListener('gesturestart', (e) => this.on && e.preventDefault());
  }

  /** Call once everything that wants to know is ready. */
  start(): void {
    this.set(byFinger());
  }

  /** Held upright, when only a request to turn the phone is shown. */
  get turned(): boolean {
    return this.on && this.upright.matches;
  }

  /** Where a finger is on the map, if only one is. */
  get at(): Mouse | null {
    return (this.lead && this.fingers.get(this.lead.id)) ?? null;
  }

  private notice(type: string): void {
    if (FORCED) return;
    if (type === 'mouse') this.set(false);
    else if (type === 'touch' && COARSE.matches) this.set(true);
  }

  private set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    this.letGo();
    this.hooks.changed(on);
  }

  private letGo(): void {
    this.fingers.clear();
    this.lead = null;
    this.slot = this.button = null;
  }

  private pressButton(e: PointerEvent): void {
    const button = this.on ? (e.target as Element).closest?.<HTMLButtonElement>(AT_ONCE) : null;
    if (!button) return;
    e.preventDefault();
    const abilities = document.getElementById('abilities')!;
    if (button.classList.contains('cast') && abilities.contains(button)) {
      this.slot = [...abilities.children].indexOf(button.parentElement!);
      this.button = e.pointerId;
    }
    button.click();
  }

  private down(e: PointerEvent): void {
    const at = { clientX: e.clientX, clientY: e.clientY };
    this.fingers.set(e.pointerId, at);
    if (this.fingers.size > 1) {
      this.lead = null; // Two fingers zoom.
      return;
    }
    const now = performance.now();
    this.lead = { id: e.pointerId, from: at, since: now, last: now, following: false, onThing: this.hooks.press(at) };
  }

  private move(e: PointerEvent): void {
    const was = this.fingers.get(e.pointerId);
    if (!was) return;
    const at = { clientX: e.clientX, clientY: e.clientY };
    this.fingers.set(e.pointerId, at);
    if (this.fingers.size === 2) {
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)![1];
      const apart = (p: Mouse) => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
      this.hooks.zoom((apart(was) - apart(at)) / PINCH);
    }
  }

  private up(id: number): void {
    this.fingers.delete(id);
    if (this.lead?.id === id) this.lead = null;
    if (this.button === id) this.slot = this.button = null;
  }

  /** Call once a frame. The map moves under a finger that is still, so the hero is sent on again and again. */
  update(now: number): void {
    const { lead } = this;
    const at = lead && this.fingers.get(lead.id);
    if (!lead || !at) return;
    const moved = Math.hypot(at.clientX - lead.from.clientX, at.clientY - lead.from.clientY) > MOVED;
    // On a monster or a shop, only drawing the finger away means going somewhere.
    if (moved || (!lead.onThing && now - lead.since > HELD)) lead.following = true;
    if (!lead.following || now - lead.last < EVERY) return;
    lead.last = now;
    this.hooks.follow(at);
  }
}
