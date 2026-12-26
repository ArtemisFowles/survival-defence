import { describe, expect, it } from 'vitest';
import { ITEMS } from '../src/data/items';
import { HEROES, type HeroTypeId } from '../src/data/units';
import { Bot } from '../src/client/bot';
import { hold, SCENES, stage } from '../src/client/guidescenes';
import { step } from '../src/rules/step';
import { TICKS_PER_SECOND, type GameEvent, type World } from '../src/rules/world';

const TYPES = Object.keys(HEROES) as HeroTypeId[];

/** Plays a scene of the guide once, as the guide does. */
function play(title: string, type: HeroTypeId): { world: World; events: GameEvent[]; began: World } {
  const scene = SCENES.find((s) => s.title === title)!;
  const world = stage(scene, type);
  const began = structuredClone(world);
  const bot = new Bot(1, 0, type);
  const events: GameEvent[] = [];
  for (let tick = 1; tick <= scene.lasts * TICKS_PER_SECOND && !scene.done?.(world); tick++) {
    events.push(...step(world, scene.act?.(world, world.heroes[0]!, tick, bot) ?? []));
    hold(world);
  }
  return { world, events, began };
}
const count = (events: GameEvent[], type: GameEvent['type']) => events.filter((e) => e.type === type).length;

describe('the guide for new players', () => {
  it('plays every scene with every hero, without one of them dying or a wave of its own coming', () => {
    for (const { title } of SCENES)
      for (const type of TYPES) {
        const { events } = play(title, type);
        expect([title, type, count(events, 'heroDied'), count(events, 'waveStarted'), count(events, 'gameOver')]).toEqual([title, type, 0, 0, 0]);
      }
  }, 20_000);

  it('shows lives being lost at the goal, and nowhere else', () => {
    for (const { title } of SCENES) expect(count(play(title, 'bulwark').events, 'leak') > 0).toBe(title === 'Hold the goal');
  });

  it('shows what each card is about, whoever is seen', () => {
    for (const type of TYPES) {
      const fight = play('Move and fight', type);
      expect(count(fight.events, 'monsterKilled'), type).toBeGreaterThan(0);
      const learning = play('Abilities and levels', type);
      expect(learning.world.heroes[0]!.abilities.map((a) => a.rank), type).toEqual([1, 1, 1, 1]);
      expect(count(learning.events, 'cast'), type).toBeGreaterThan(1);
      const { items } = play('Buy items', type).world.heroes[0]!;
      expect(items.filter((i) => i && ITEMS[i.id]).length, type).toBe(3);
      expect(count(play('Teleport pads', type).events, 'teleported'), type).toBe(2);
      expect(play('Your helper', type).events.flatMap((e) => (e.type === 'helperCast' ? e.slot : [])), type).toEqual([0, 1, 2, 3]);
      const last = play('Watch a hero fight', type);
      expect(count(last.events, 'monsterKilled'), type).toBeGreaterThan(4);
    }
  }, 20_000);
});
