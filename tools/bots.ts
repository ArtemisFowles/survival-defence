import { Bot } from '../src/client/bot';
import { HEROES, type HeroTypeId } from '../src/data/units';
import { step } from '../src/rules/step';
import { createWorld, TICKS_PER_SECOND } from '../src/rules/world';
// Whole games played by bots alone. bots.ts <heroes, by number> <seed> <last wave>. IDLE=1 leaves the first hero standing at the goal,
// as a player who does nothing.
const [heroes = '2', seed = '1', last = '30'] = process.argv.slice(2);
const types = heroes.split(',').map((n) => Object.keys(HEROES)[+n] as HeroTypeId);
const world = createWorld(+seed, undefined, undefined, types);
const all = world.heroes.map((h, i) => new Bot(h.id, process.env.IDLE ? Math.max(0, i - 1) : i % 2, h.type));
const bots = process.env.IDLE ? all.slice(1) : all;
const began = Date.now();
const LIMIT = 1000 * +(process.env.SECONDS_EACH ?? 56);
let thinking = 0;
let slowest = 0;
while (world.status === 'playing' && world.wave <= +last && Date.now() - began < LIMIT) {
  const from = performance.now();
  const commands = bots.flatMap((b) => b.think(world));
  const took = performance.now() - from;
  thinking += took;
  slowest = Math.max(slowest, took);
  step(world, commands);
}
console.log(heroes.padEnd(9), 's' + seed, world.status === 'playing' ? (Date.now() - began < LIMIT ? 'STOP' : 'time') : world.status, 'wave', world.wave, 'lives', world.lives, 'minutes', Math.round(world.tick / TICKS_PER_SECOND / 60),
  'think ms', (thinking / world.tick).toFixed(3), 'worst', slowest.toFixed(1),
  world.heroes.map((h) => `${h.type.slice(0, 6)} L${h.level} d${h.deaths} g${Math.round(h.gold)} ${h.items.map((i) => i?.id.slice(0, 7) ?? '-').join(',')}`).join(' | '));
