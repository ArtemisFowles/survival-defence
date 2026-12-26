import { describe, expect, it } from 'vitest';
import { Pace } from '../src/client/pace';

/** Plays for some seconds on a computer that needs `cost(step)` thousandths of a second a frame. */
function play(pace: Pace, seconds: number, cost: (step: number) => number): void {
  for (let t = 0; t < seconds * 1000; ) {
    const took = Math.max(16.7, cost(pace.step));
    pace.frame(took);
    t += took;
  }
}

describe('keeping the picture smooth', () => {
  it('finds a step that is quick enough within a few seconds, however slow the computer', () => {
    for (const slowness of [0.5, 1, 2, 4]) {
      const cost = (step: number) => 40 * slowness * 0.65 ** step;
      const pace = new Pace(8, 2);
      play(pace, 12, cost);
      expect(1000 / Math.max(16.7, cost(pace.step))).toBeGreaterThan(38);
    }
  });

  it('stops at the simplest step', () => {
    const pace = new Pace(8, 2);
    play(pace, 30, () => 400);
    expect(pace.step).toBe(7);
  });

  it('works up to the finest picture on a quick computer', () => {
    const pace = new Pace(8, 5);
    play(pace, 90, () => 8);
    expect(pace.step).toBe(0);
  });

  it('does not keep swinging between two steps', () => {
    const pace = new Pace(8, 3);
    let changes = 0;
    for (let t = 0; t < 300000; ) {
      const took = pace.step < 3 ? 60 : 16.7;
      if (pace.frame(took)) changes++;
      t += took;
    }
    expect(changes).toBeLessThan(8);
  });

  it('takes no notice of a hitch, or of the window being hidden', () => {
    const pace = new Pace(8, 3);
    for (let i = 0; i < 600; i++) pace.frame(i % 40 === 0 ? 180 : i === 300 ? 60000 : 24);
    expect(pace.step).toBe(3);
  });

  it('does not make the picture worse when that is no help, as on a phone that holds pages to 30 frames', () => {
    const pace = new Pace(8, 2);
    play(pace, 60, () => 33.3);
    expect(pace.step).toBe(2);
  });

  it('takes no notice of slow frames while the game is paused, nor of the first ones after', () => {
    const pace = new Pace(8, 3);
    play(pace, 5, () => 24);
    for (let i = 0; i < 300; i++) pace.rest();
    expect(pace.frame(1000)).toBe(false);
    play(pace, 5, () => 24);
    expect(pace.step).toBe(3);
  });

  it('leaves a step chosen by hand alone', () => {
    const pace = new Pace(8, 1, false);
    play(pace, 10, () => 200);
    expect(pace.step).toBe(1);
    expect(Math.round(pace.rate)).toBe(5);
  });
});
