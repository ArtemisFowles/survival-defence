import { make } from './panel';
import type { SoundPlayer } from './sound';

/** A button that silences the game, and a slider for how loud it is. */
export class SoundControl {
  private readonly button: HTMLButtonElement;
  private readonly slider: HTMLInputElement;

  constructor(
    root: HTMLElement,
    private readonly player: SoundPlayer,
  ) {
    this.button = make('button', '', root);
    this.button.addEventListener('click', () => {
      this.button.blur();
      this.toggle();
    });
    this.slider = make('input', '', root);
    this.slider.type = 'range';
    this.slider.min = '0';
    this.slider.max = '100';
    this.slider.setAttribute('aria-label', 'Volume');
    this.slider.addEventListener('input', () => {
      player.set({ volume: Number(this.slider.value) / 100, muted: false });
      this.show();
    });
    // So that the keys go back to the game, with a sound to judge the choice by.
    this.slider.addEventListener('change', () => {
      this.slider.blur();
      player.play('learned');
    });
    this.show();
  }

  toggle(): void {
    this.player.set({ muted: !this.player.muted });
    this.show();
  }

  private show(): void {
    const { muted, volume } = this.player;
    this.button.textContent = muted ? 'Sound off' : 'Sound on';
    this.button.title = 'M';
    this.slider.value = String(Math.round(volume * 100));
    this.slider.classList.toggle('off', muted);
  }
}
