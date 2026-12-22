import type { Point } from '../data/level';
import type { Command } from '../rules/world';

export interface InputHooks {
  heroId: number;
  /** Turns a mouse position into a map position. */
  toMap(event: MouseEvent): Point;
  /** The monster under a map position, as currently drawn. */
  monsterAt(p: Point): number | null;
  send(command: Command): void;
  togglePause(): void;
}

export interface InputState {
  /** A has been pressed and the next left-click sets the attack-move target. */
  aiming: boolean;
  /** Mouse position on the map, for hover highlights. */
  pointer: Point | null;
}

/** Turns mouse and keyboard into commands. Knows nothing about the rules beyond that. */
export function listenForInput(canvas: HTMLCanvasElement, hooks: InputHooks): InputState {
  const { heroId } = hooks;
  const state: InputState = { aiming: false, pointer: null };

  function setAiming(on: boolean): void {
    state.aiming = on;
    canvas.style.cursor = on ? 'crosshair' : 'default';
  }

  window.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointermove', (e) => (state.pointer = hooks.toMap(e)));
  canvas.addEventListener('pointerleave', () => (state.pointer = null));

  canvas.addEventListener('pointerdown', (e) => {
    window.focus(); // Needed for the keys to work when the game is inside a frame.
    const p = hooks.toMap(e);
    const targetId = hooks.monsterAt(p);
    // Ctrl-click is a right-click on a Mac.
    const right = e.button === 2 || (e.button === 0 && e.ctrlKey);
    if (right) {
      setAiming(false);
      if (targetId !== null) hooks.send({ type: 'attack', heroId, targetId });
      else hooks.send({ type: 'move', heroId, ...p });
    } else if (e.button === 0 && state.aiming) {
      setAiming(false);
      if (targetId !== null) hooks.send({ type: 'attack', heroId, targetId });
      else hooks.send({ type: 'attackMove', heroId, ...p });
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key.toLowerCase()) {
      case 'a':
        setAiming(true);
        break;
      case 's':
        setAiming(false);
        hooks.send({ type: 'stop', heroId });
        break;
      case 'p':
        hooks.togglePause();
        break;
      case 'escape':
        setAiming(false);
        break;
    }
  });

  return state;
}
