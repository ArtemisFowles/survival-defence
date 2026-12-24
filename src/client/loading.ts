import { setText } from './panel';

interface Job {
  says: string;
  /** About how long it takes, against the others. */
  share: number;
  run(): void;
}

/** What is seen before anything else, while everything the game needs is made. */
export class LoadingScreen {
  private readonly jobs: Job[] = [];
  private firsts = 0;
  private readonly percent: SVGTextElement;
  private readonly gone: SVGCircleElement;
  private readonly runes: SVGPathElement[];
  private readonly words: HTMLElement;

  constructor(private readonly root: HTMLElement) {
    this.percent = root.querySelector('.percent')!;
    this.gone = root.querySelector('.gone')!;
    this.runes = [...root.querySelectorAll<SVGPathElement>('.rune')];
    this.words = root.querySelector('p')!;
  }

  add(says: string, share: number, run: () => void): void {
    this.jobs.push({ says, share, run });
  }

  /** The same, but before all those that were just added. */
  first(says: string, share: number, run: () => void): void {
    this.jobs.splice(this.firsts++, 0, { says, share, run });
  }

  /** Does everything, stopping after each piece for the screen to be drawn, then goes away. */
  run(ready: () => void): void {
    const all = this.jobs.reduce((sum, { share }) => sum + share, 0);
    let done = 0;
    const next = () => {
      const job = this.jobs.shift();
      if (!job) {
        ready();
        this.root.classList.add('done');
        setTimeout(() => (this.root.hidden = true), 600);
        return;
      }
      setText(this.words, job.says);
      setTimeout(() => {
        try {
          job.run();
        } catch (error) {
          setText(this.words, 'Something went wrong while loading. Reload the page to try again.');
          throw error;
        }
        done += job.share;
        this.show(done / all);
        next();
      }, 24);
    };
    next();
  }

  private show(part: number): void {
    this.percent.textContent = `${Math.floor(part * 100)}%`;
    this.gone.style.strokeDasharray = `${part * 100} 200`;
    this.runes.forEach((rune, i) => rune.classList.toggle('lit', part >= (i + 1) / this.runes.length));
  }
}
