import { experienceForNextLevel } from '../data/levelling';
import { gainExperience } from './combat';
import type { GameEvent, Hero, World } from './world';

// Shortcuts for trying out the later game. Only the test menu sends these.

const whole = (n: number, most: number) => (Number.isFinite(n) ? Math.min(most, Math.max(0, Math.floor(n))) : 0);

export function addGold(hero: Hero, amount: number): void {
  hero.gold += whole(amount, 1e7);
}

export function addLevels(hero: Hero, count: number, events: GameEvent[]): void {
  for (let i = whole(count, 100); i > 0; i--) {
    gainExperience(hero, experienceForNextLevel(hero.level) - hero.experience, events);
  }
}

/** Clears the field and starts a wave at once. */
export function goToWave(world: World, wave: number): void {
  const n = whole(wave, world.waves.length);
  if (n < 1) return;
  world.wave = n - 1;
  world.toSpawn = [];
  world.nextSpawnIn = 1;
  world.monsters = [];
  world.spits = [];
}
