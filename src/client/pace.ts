/** Slower than this, in thousandths of a second a frame, and the picture gets simpler. A little inside 20 frames a second, to leave room. */
export const TOO_SLOW = 42;
/** Quicker than this and there is room for a finer picture. */
const ROOM = 21;
/** Seconds of room needed before trying it. */
const PATIENCE = 8;
/** Frames to let pass after a change, which is itself slow. */
const SETTLING = 4;

/** Chooses how finely to draw, from how long frames take. Step 0 is the finest. */
export class Pace {
  /** Frames a second over the last second or so. */
  rate = 0;
  private times: number[] = [];
  private total = 0;
  private settling = SETTLING;
  private calm = 0;
  private patience = PATIENCE;
  private climbed = false;

  constructor(
    readonly steps: number,
    public step: number,
    public automatic = true,
  ) {}

  /** Call once a frame with how long it took. Says whether the step has changed. */
  frame(took: number): boolean {
    // A gap this long means the window was hidden.
    if (took > 3000) return this.begin();
    if (this.settling > 0) {
      this.settling--;
      return false;
    }
    this.times.push(took);
    this.total += took;
    if (this.total < 1000 || this.times.length < 4) return false;
    this.rate = (this.times.length * 1000) / this.total;
    // Most frames must be quick enough, but a hitch or two counts for nothing.
    const most = this.times.sort((a, b) => a - b)[Math.floor(this.times.length * 0.8)]!;
    this.times = [];
    this.total = 0;
    if (!this.automatic) return false;
    if (most > TOO_SLOW) {
      if (this.climbed) this.patience *= 4; // It was tried and did not last, so wait longer before the next try.
      this.climbed = false;
      return this.go(this.step + (most > 200 ? 4 : most > 100 ? 3 : most > 60 ? 2 : 1));
    }
    this.calm = most < ROOM ? this.calm + 1 : 0;
    if (this.calm < this.patience || this.step === 0) return false;
    this.climbed = true;
    return this.go(this.step - 1);
  }

  go(step: number): boolean {
    const to = Math.min(this.steps - 1, Math.max(0, step));
    this.begin();
    this.calm = 0;
    if (to === this.step) return false;
    this.step = to;
    return true;
  }

  private begin(): false {
    this.times = [];
    this.total = 0;
    this.settling = SETTLING;
    return false;
  }
}
