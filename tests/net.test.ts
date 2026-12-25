import { describe, expect, it } from 'vitest';
import type { HeroTypeId } from '../src/data/units';
import { cleanCommand, LONGEST_CHAT, type FromGuest, type FromHost, type Player } from '../src/net/messages';
import { packed, sumOf, unpacked } from '../src/net/same';
import { GIVE_UP_AFTER, GuestSession, HostSession, type Hooks, type Link } from '../src/net/session';
import { step } from '../src/rules/step';
import { createWorld, type Command, type World } from '../src/rules/world';

/** What one side has been told. */
class Screen implements Hooks {
  players: Player[] = [];
  me = -1;
  world: World | null = null;
  names = new Map<number, string>();
  why = '';
  replacements = 0;
  lobbyChanged = (players: Player[], me: number) => Object.assign(this, { players, me });
  started = (world: World, me: number, names: Map<number, string>) => Object.assign(this, { world, me, names });
  beforeTick = () => {};
  afterTick = () => {};
  replaced = (world: World) => {
    this.world = world;
    this.replacements++;
  };
  paceChanged = () => {};
  said: string[] = [];
  chatted = (from: string, text: string, mine: boolean) => this.said.push(`${mine ? '*' : ''}${from}: ${text}`);
  pings: unknown[] = [];
  pinged = (heroId: number, { x, y }: { x: number; y: number }) => this.pings.push([heroId, x, y]);
  over = (why: string) => (this.why = why);
}

/** Two ends of a line on which messages take a few frames, and arrive as text in order. */
class Network {
  private going: { at: number; deliver: () => void }[] = [];
  frame = 0;
  line(): { host: Link<FromHost, FromGuest>; guest: Link<FromGuest, FromHost> } {
    const end = () => ({ send: (_: unknown) => {}, onMessage: (_: never) => {}, onClose: () => {}, close: () => {} });
    const [host, guest] = [end(), end()];
    const carry = (to: { onMessage: (m: never) => void }) => (message: unknown) => {
      const text = JSON.stringify(message);
      const at = Math.max(this.frame + 1 + ((text.length * 7) % 5), this.going.at(-1)?.at ?? 0);
      this.going.push({ at, deliver: () => to.onMessage(JSON.parse(text) as never) });
    };
    host.send = carry(guest);
    guest.send = carry(host);
    host.close = () => this.going.push({ at: this.frame + 8, deliver: () => guest.onClose() });
    guest.close = () => this.going.push({ at: this.frame + 8, deliver: () => host.onClose() });
    return { host, guest } as never;
  }
  pass(): void {
    this.frame++;
    const due = this.going.filter((g) => g.at <= this.frame);
    this.going = this.going.filter((g) => g.at > this.frame);
    for (const { deliver } of due) deliver();
  }
}

function table(names: string[], version = '1') {
  const network = new Network();
  const clock = () => network.frame * 33;
  const hostScreen = new Screen();
  const host = new HostSession(hostScreen, '1', names[0]!, clock);
  const guests = names.slice(1).map((name) => {
    const { host: near, guest: far } = network.line();
    const screen = new Screen();
    host.welcome(near);
    return { screen, session: new GuestSession(screen, far, version, name, clock), far };
  });
  const pass = (frames: number, each: (i: number) => void = () => {}) => {
    for (let i = 0; i < frames; i++) {
      each(i);
      host.tick();
      host.flush();
      for (const { session } of guests) {
        session.tick();
        if (session.waiting > 4) session.tick();
        session.flush();
      }
      network.pass();
    }
  };
  const begin = (heroes: HeroTypeId[]) => {
    pass(10);
    host.pick(heroes[0]!);
    host.setReady();
    guests.forEach(({ session }, i) => {
      session.pick(heroes[i + 1]!);
      session.setReady();
    });
    pass(10);
    host.start(7);
    pass(10);
  };
  return { host, hostScreen, guests, pass, begin, network };
}

describe('the lobby', () => {
  it('shows everyone the same players, and starts only when all have picked', () => {
    const { host, hostScreen, guests, pass } = table(['Ann', 'Bo', '']);
    pass(10);
    expect(hostScreen.players.map((p) => p.name)).toEqual(['Ann', 'Bo', 'Player 3']);
    expect(guests.map((g) => g.screen.me)).toEqual([1, 2]);
    expect(guests[1]!.screen.players).toEqual(hostScreen.players);
    expect(host.whyNotStart).toContain('Bo');
    host.start(1);
    expect(host.world).toBeNull();
  });

  it('passes on what anyone says to everyone, before a game and during it', () => {
    const { host, hostScreen, guests, pass, begin } = table(['Ann', 'Bo', 'Cy']);
    pass(10);
    host.say('hello');
    guests[0]!.session.say('  who\nheals? ');
    guests[0]!.session.say('   ');
    pass(15);
    expect(hostScreen.said).toEqual(['*Ann: hello', 'Bo: who heals?']);
    expect(guests[0]!.screen.said).toEqual(['Ann: hello', '*Bo: who heals?']);
    expect(guests[1]!.screen.said).toEqual(['Ann: hello', 'Bo: who heals?']);
    begin(['bulwark', 'longshot', 'stormcaller']);
    guests[1]!.session.say('x'.repeat(5000));
    pass(15);
    expect(hostScreen.said.at(-1)).toBe(`Cy: ${'x'.repeat(LONGEST_CHAT)}`);
  });

  it('shows everyone a place that is pointed out, and who did it', () => {
    const { host, hostScreen, guests, pass, begin } = table(['Ann', 'Bo', 'Cy']);
    pass(10);
    host.ping({ x: 1, y: 1 }); // No map yet.
    begin(['bulwark', 'longshot', 'stormcaller']);
    host.ping({ x: 5, y: 6 });
    pass(10);
    guests[1]!.session.ping({ x: 7, y: 8 });
    guests[0]!.session.ping({ x: NaN, y: 8 });
    pass(10);
    for (const screen of [hostScreen, ...guests.map((g) => g.screen)]) expect(screen.pings).toEqual([[1, 5, 6], [3, 7, 8]]);
  });

  it('does not let one guest fill the screen', () => {
    const { hostScreen, guests, pass } = table(['Ann', 'Bo']);
    pass(10);
    for (let i = 0; i < 100; i++) guests[0]!.session.say(`${i}`);
    pass(15);
    expect(hostScreen.said.length).toBeLessThan(10);
    pass(300);
    guests[0]!.session.say('again');
    pass(15);
    expect(hostScreen.said.at(-1)).toBe('Bo: again');
  });

  it('takes four at most, and nobody with another version or once the game is on', () => {
    const five = table(['a', 'b', 'c', 'd', 'e']);
    five.pass(20);
    expect(five.hostScreen.players).toHaveLength(4);
    expect(five.guests[3]!.screen.why).toContain('full');
    const old = table(['a', 'b'], '0');
    old.pass(20);
    expect(old.guests[0]!.screen.why).toContain('version');
    const late = table(['a', 'b']);
    late.begin(['bulwark', 'longshot']);
    const { host: near, guest: far } = late.network.line();
    const screen = new Screen();
    late.host.welcome(near);
    new GuestSession(screen, far, '1', 'c', () => 0);
    late.pass(20);
    expect(screen.why).toContain('already started');
  });
});

describe('a game together', () => {
  // Plays three whole games side by side, which takes longer than the usual limit on the machine that releases.
  it('is the same on every side, whatever everyone does', { timeout: 20_000 }, () => {
    const { host, guests, pass, begin, network } = table(['Ann', 'Bo', 'Cy']);
    begin(['berserker', 'longshot', 'stormcaller']);
    expect(guests[0]!.screen.names.get(1)).toBe('Ann');
    expect(guests.map((g) => g.screen.me)).toEqual([2, 3]);
    pass(30 * 90, (i) => {
      const { x, y } = host.world!.heroes[0]!;
      if (i === 1) host.command({ type: 'testLevels', heroId: 1, count: 8 });
      if (i % 40 === 5) host.command({ type: 'attackMove', heroId: 1, x, y: y - 300 });
      guests.forEach(({ session }, g) => {
        for (const slot of [0, 1, 2, 3]) if (i === 20 + slot) session.command({ type: 'learn', heroId: 99, slot });
        if (i % 50 === g * 9) session.command({ type: 'attackMove', heroId: 99, x: x + 200 * g, y: y - 500 });
        if (i % 35 === 3) session.command({ type: 'cast', heroId: 99, slot: (i / 35) & 3, x, y: y - 350 });
      });
    });
    expect(new Set(host.world!.heroes.map((h) => h.level)).size).toBe(1);
    expect(host.world!.heroes[1]!.abilities[0]!.rank).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) network.pass(); // Lets the last ticks arrive.
    for (const { session, screen } of guests) {
      expect(screen.replacements).toBe(0);
      while (session.tick());
      expect(packed(session.world!)).toEqual(packed(host.world!));
    }
  });

  it('that goes astray on one side is put right', () => {
    const { guests, pass, begin } = table(['Ann', 'Bo']);
    begin(['bulwark', 'longshot']);
    pass(30);
    const { screen, session } = guests[0]!;
    session.world!.heroes[0]!.x += 3;
    pass(200);
    expect(screen.replacements).toBe(1);
    expect(screen.world).toBe(session.world);
    pass(300);
    expect(screen.replacements).toBe(1);
  });

  it('goes on without a guest who leaves, and ends for the others without the host', () => {
    const { host, guests, pass, begin } = table(['Ann', 'Bo', 'Cy']);
    begin(['bulwark', 'longshot', 'frostweaver']);
    guests[0]!.session.close();
    pass(30);
    expect(host.players.map((p) => p.name)).toEqual(['Ann', 'Cy']);
    expect(host.world!.heroes.map((h) => h.id)).toEqual([1, 3]);
    expect(guests[1]!.session.world!.heroes.map((h) => h.id)).toEqual([1, 3]);
    host.close();
    pass(20);
    expect(guests[1]!.screen.why).toContain('lost');
  });

  it('gives up on someone who falls silent, but not on a pause', () => {
    const { host, guests, pass, begin, network } = table(['Ann', 'Bo']);
    begin(['bulwark', 'longshot']);
    const frames = Math.ceil(GIVE_UP_AFTER / 33) + 100;
    for (let i = 0; i < frames; i++) {
      host.flush();
      guests[0]!.session.flush();
      network.pass();
    }
    expect(host.players).toHaveLength(2);
    guests[0]!.far.send = () => {};
    pass(frames);
    expect(host.players).toHaveLength(1);
    expect(host.world!.heroes).toHaveLength(1);
  });

  it('can be followed by another', () => {
    const { host, guests, pass, begin } = table(['Ann', 'Bo']);
    begin(['bulwark', 'longshot']);
    pass(100);
    host.backToLobby();
    pass(10);
    expect(guests[0]!.session.world).toBeNull();
    host.start(9);
    pass(100);
    expect(guests[0]!.screen.replacements).toBe(0);
    expect(guests[0]!.session.world!.tick).toBeGreaterThan(50);
  });
});

describe('what a guest sends', () => {
  it('is only ever for its own hero', () => {
    expect(cleanCommand({ type: 'move', heroId: 1, x: 5, y: 6 }, 3)).toEqual({ type: 'move', heroId: 3, x: 5, y: 6 });
    expect(cleanCommand({ type: 'aim', heroId: 1, x: 5, y: 6 }, 3)).toEqual({ type: 'aim', heroId: 3, x: 5, y: 6 });
  });

  it('is dropped when it makes no sense or is not for guests', () => {
    const bad = [null, 7, 'move', {}, { type: 'testGold', amount: 9 }, { type: 'testWave', wave: 50 }, { type: 'leave' }, { type: 'move', x: 'a', y: 1 },
      { type: 'cast', slot: 9, x: 1, y: 1 }, { type: 'buy', item: 'toString' }, { type: 'sell', slot: -1 }, { type: 'learn', slot: 'length' }, { type: 'steer', dx: null, dy: 0 }];
    for (const raw of bad) expect(cleanCommand(raw, 2)).toBeNull();
  });
});

it('a game that has been packed and sent carries on exactly as the original', () => {
  const world = createWorld(3, undefined, undefined, ['wildkeeper', 'wyrmsworn']);
  const commands = (i: number): Command[] => (i === 0 ? [{ type: 'testLevels', heroId: 1, count: 9 }, { type: 'learn', heroId: 1, slot: 2 }] : i % 300 === 9 ? [{ type: 'cast', heroId: 1, slot: 2, x: world.heroes[0]!.x, y: world.heroes[0]!.y - 200 }] : []);
  for (let i = 0; i < 30 * 70; i++) step(world, commands(i));
  const copy = unpacked(JSON.parse(JSON.stringify(packed(world))));
  for (let i = 1; i < 900; i++) {
    step(world, commands(i));
    step(copy, commands(i));
  }
  expect(sumOf(copy)).toBe(sumOf(world));
});
