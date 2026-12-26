/** On a phone, what opens at a tap fades again after this long, in thousandths of a second. */
const LASTS = 6000;

/** Something that opens for a while and then goes by itself, by a class that the style sheet fades. */
export class Glimpse {
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly root: HTMLElement) {}

  get open(): boolean {
    return this.timer !== undefined;
  }

  /** Opens it, or keeps it open for longer. */
  show(): void {
    clearTimeout(this.timer);
    this.root.classList.add('glimpsed');
    this.timer = setTimeout(() => this.close(), LASTS);
  }

  close(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.root.classList.remove('glimpsed');
  }
}
