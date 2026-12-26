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
  /** Two fingers draw the map along with them. */
  pan(from: Mouse, to: Mouse): void;
  /** A button is held to be read about, or null once it is let go. */
  read(about: Element | null): void;
  /** Fingers have taken over, or a mouse has. */
  changed(on: boolean): void;
}

/** Buttons that must work while another finger is on the map, for which browsers send no clicks. */
const AT_ONCE = '#abilities button, #helper button, #items button, #touch button, #corner button:not(#touch-chat), #teleport, #camera, #touch-ping button, #team button, #meter .head';
/** Held this long, in thousandths of a second, or moved this many pixels, a finger leads the hero. */
const HELD = 220;
const MOVED = 14;
/** Between two orders to follow. */
const EVERY = 130;
/** Pixels of pinching for one notch of zoom. */
const PINCH = 40;
/** A finger on the map means nothing for this long, in case a second one is about to join it. */
const JOINED = 90;
/** Two fingers must go this many pixels together to move the map, or apart to zoom, so that one does not set off the other. */
const TOGETHER = 16;
const APART = 26;
/** A button with something to say about itself is read, not pressed, once held this long. */
const TO_READ = 350;

/** `?touch` in the address tries it out on a computer. */
const FORCED = new URLSearchParams(location.search).has('touch');
const COARSE = matchMedia('(pointer: coarse)');
/** Whether this device is mainly worked with fingers. */
export const byFinger = () => FORCED || COARSE.matches;

export class Touch {
  on = false;
  private readonly fingers = new Map<number, Mouse>();
  private lead: { id: number; from: Mouse; since: number; last: number; following: boolean; acted: boolean; onThing: boolean } | null = null;
  /** What two fingers have done since the second came down. */
  private pair: { middle: Mouse; apart: number; panning: boolean; zooming: boolean } | null = null;
  /** The finger on a button that waits to see whether it is pressed or read. */
  private held: { id: number; button: HTMLButtonElement; about: Element; since: number; reading: boolean } | null = null;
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
    window.addEventListener('pointerup', (e) => this.up(e.pointerId, true));
    window.addEventListener('pointercancel', (e) => this.up(e.pointerId, false));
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
    return (this.lead?.acted ? this.fingers.get(this.lead.id) : null) ?? null;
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
    this.lead = this.pair = null;
    this.release(false);
  }

  private pressButton(e: PointerEvent): void {
    const button = this.on ? (e.target as Element).closest?.<HTMLButtonElement>(AT_ONCE) : null;
    if (!button) return;
    e.preventDefault();
    // Only the main button of a box with a description waits. The small ones on it act at once.
    const own = button.querySelector(':scope > .tip');
    const about = own ?? (button === button.parentElement!.querySelector(':scope > button') && button.parentElement!.querySelector(':scope > .tip'));
    if (!about || about.childElementCount === 0) return button.click();
    this.release(true);
    button.classList.add('pressed');
    this.held = { id: e.pointerId, button, about, since: performance.now(), reading: false };
  }

  /** Lets go of a button, which presses it unless it was being read about. */
  private release(press: boolean): void {
    const { held } = this;
    if (!held) return;
    this.held = null;
    held.button.classList.remove('pressed');
    if (held.reading) this.hooks.read(null);
    else if (press) held.button.click();
  }

  private down(e: PointerEvent): void {
    const at = { clientX: e.clientX, clientY: e.clientY };
    this.fingers.set(e.pointerId, at);
    if (this.fingers.size > 1) {
      this.lead = null; // Two fingers are for looking about.
      this.pair = this.fingers.size === 2 ? { ...this.span(), panning: false, zooming: false } : null;
      return;
    }
    const now = performance.now();
    this.lead = { id: e.pointerId, from: at, since: now, last: now, following: false, acted: false, onThing: false };
  }

  /** The middle between two fingers, and how far apart they are. */
  private span(): { middle: Mouse; apart: number } {
    const [a, b] = [...this.fingers.values()] as [Mouse, Mouse];
    return {
      middle: { clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 },
      apart: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    };
  }

  /** What a single finger that came down on the map does there. */
  private act(): void {
    const { lead } = this;
    if (!lead || lead.acted) return;
    lead.acted = true;
    lead.onThing = this.hooks.press(lead.from);
  }

  private move(e: PointerEvent): void {
    const was = this.fingers.get(e.pointerId);
    if (!was) return;
    this.fingers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    const { pair } = this;
    if (!pair) return;
    const { middle, apart } = this.span();
    // Until it is clear what is meant, both are measured from where the fingers came down.
    if (!pair.panning && Math.hypot(middle.clientX - pair.middle.clientX, middle.clientY - pair.middle.clientY) > TOGETHER) {
      pair.panning = true;
      pair.middle = middle;
    }
    if (!pair.zooming && Math.abs(apart - pair.apart) > APART) {
      pair.zooming = true;
      pair.apart = apart;
    }
    if (pair.panning) {
      this.hooks.pan(pair.middle, middle);
      pair.middle = middle;
    }
    if (pair.zooming) {
      this.hooks.zoom((pair.apart - apart) / PINCH);
      pair.apart = apart;
    }
  }

  private up(id: number, lifted: boolean): void {
    if (this.held?.id === id) this.release(lifted);
    if (!this.fingers.has(id)) return;
    if (this.lead?.id === id) {
      if (lifted) this.act(); // A tap too short to have been dealt with.
      this.lead = null;
    }
    this.fingers.delete(id);
    this.pair = null;
  }

  /** Call once a frame. The map moves under a finger that is still, so the hero is sent on again and again. */
  update(now: number): void {
    const { lead, held } = this;
    if (held && !held.reading && now - held.since > TO_READ) {
      held.reading = true;
      this.hooks.read(held.about);
    }
    const at = lead && this.fingers.get(lead.id);
    if (!lead || !at || now - lead.since < JOINED) return;
    this.act();
    const moved = Math.hypot(at.clientX - lead.from.clientX, at.clientY - lead.from.clientY) > MOVED;
    // On a monster or a shop, only drawing the finger away means going somewhere.
    if (moved || (!lead.onThing && now - lead.since > HELD)) lead.following = true;
    if (!lead.following || now - lead.last < EVERY) return;
    lead.last = now;
    this.hooks.follow(at);
  }
}
