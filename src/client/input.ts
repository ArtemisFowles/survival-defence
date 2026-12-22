import type { Point } from '../data/level';
import type { Command } from '../rules/world';

export const ABILITY_KEYS = ['Q', 'W', 'E', 'R'];

export interface InputHooks {
  heroId: number;
  /** Turns a mouse position into a map position. */
  toMap(event: MouseEvent): Point;
  /** The monster under a map position, as currently drawn. */
  monsterAt(p: Point): number | null;
  send(command: Command): void;
  /** Deals with an ability key. Returns true if a place must now be chosen for it. */
  useAbility(slot: number): boolean;
  togglePause(): void;
}

/** What the next left-click is for: an attack-move, or the ability in a slot. */
export type Aim = 'attack' | number | null;

export interface Input {
  aim: Aim;
  /** Mouse position on the map, for highlights and aiming. */
  pointer: Point | null;
  pressAbility(slot: number): void;
  cancelAim(): void;
}

/** Turns mouse and keyboard into commands. Knows nothing about the rules beyond that. */
export function listenForInput(canvas: HTMLCanvasElement, hooks: InputHooks): Input {
  const { heroId } = hooks;

  function setAim(aim: Aim): void {
    input.aim = aim;
    canvas.style.cursor = aim === null ? 'default' : 'crosshair';
  }

  const input: Input = {
    aim: null,
    pointer: null,
    pressAbility(slot) {
      // The same key again cancels.
      if (input.aim === slot) setAim(null);
      else setAim(hooks.useAbility(slot) ? slot : null);
    },
    cancelAim: () => setAim(null),
  };

  window.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointermove', (e) => (input.pointer = hooks.toMap(e)));
  canvas.addEventListener('pointerleave', () => (input.pointer = null));

  canvas.addEventListener('pointerdown', (e) => {
    window.focus(); // Needed for the keys to work when the game is inside a frame.
    const p = hooks.toMap(e);
    const targetId = hooks.monsterAt(p);
    // Ctrl-click is a right-click on a Mac.
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey);
    const { aim } = input;
    if (right) {
      setAim(null);
      if (targetId !== null) hooks.send({ type: 'attack', heroId, targetId });
      else hooks.send({ type: 'move', heroId, ...p });
    } else if (e.button === 0 && aim !== null) {
      setAim(null);
      if (aim !== 'attack') hooks.send({ type: 'cast', heroId, slot: aim, ...p });
      else if (targetId !== null) hooks.send({ type: 'attack', heroId, targetId });
      else hooks.send({ type: 'attackMove', heroId, ...p });
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const slot = ABILITY_KEYS.indexOf(e.key.toUpperCase());
    if (slot >= 0) {
      if (e.shiftKey) hooks.send({ type: 'learn', heroId, slot });
      else input.pressAbility(slot);
      return;
    }
    switch (e.key.toLowerCase()) {
      case 'a':
        setAim('attack');
        break;
      case 's':
        setAim(null);
        hooks.send({ type: 'stop', heroId });
        break;
      case 'p':
        hooks.togglePause();
        break;
      case 'escape':
        setAim(null);
        break;
    }
  });

  return input;
}
