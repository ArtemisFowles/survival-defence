import type { HeroTypeId } from '../data/units';
import { MOST_PLAYERS } from '../data/waves';
import { step } from '../rules/step';
import { createWorld, type Command, type GameEvent, type World } from '../rules/world';
import { cleanChat, cleanCommand, cleanName, cleanPlace, isHero, type FromGuest, type FromHost, type Player } from './messages';
import { packed, sumOf, unpacked } from './same';

// A game with several players, from the host's side and from a guest's. Neither knows how messages travel,
// so both can be tested without a network.

/** A line to one other browser. */
export interface Link<Out, In> {
  send(message: Out): void;
  onMessage: (message: In) => void;
  onClose: () => void;
  close(): void;
}

/** What the page shows and plays, whichever side it is on. */
export interface Hooks {
  lobbyChanged(players: Player[], me: number): void;
  /** Everyone has picked and the game begins. */
  started(world: World, me: number, names: Map<number, string>): void;
  beforeTick(world: World): void;
  afterTick(world: World, events: GameEvent[]): void;
  /** The game was put right from the host's. */
  replaced(world: World): void;
  paceChanged(paused: boolean, speed: number): void;
  /** Someone said something, perhaps the player here. */
  chatted(from: string, text: string, mine: boolean): void;
  /** Someone pointed out a place, perhaps the player here. */
  pinged(heroId: number, at: { x: number; y: number }): void;
  /** Nothing more will come: for a guest, why. */
  over(why: string): void;
}

/** Ticks between two checks that everyone's game is the same. */
export const CHECK_EVERY = 60;
/** Without a word for so long, in milliseconds, the other side is taken to have gone. */
export const GIVE_UP_AFTER = 20_000;
/** Something is sent at least this often. */
const SAY_SOMETHING_AFTER = 2000;
/** A guest can send no more than this in one message. */
const MOST_COMMANDS = 60;
/** Nor say or point out more than so many things in so many milliseconds. */
const MOST_CHAT = 6;
const CHAT_WITHIN = 6000;

interface Guest {
  link: Link<FromHost, FromGuest>;
  player: Player;
  /** Whether it has said hello properly. */
  joined: boolean;
  heroId: number;
  heard: number;
  /** When it last said things. */
  said: number[];
}

export class HostSession {
  readonly isHost = true;
  world: World | null = null;
  private readonly guests: Guest[] = [];
  private readonly mine: Player;
  private pending: Command[] = [];
  private outbox: Command[][] = [];
  private outboxFrom = 0;
  private game = 0;
  private sums = new Map<number, number>();
  private spoke = 0;
  paused = false;
  speed = 1;

  constructor(
    private readonly hooks: Hooks,
    private readonly version: string,
    name: string,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.mine = { name: cleanName(name, 'Player 1'), hero: null, ready: false };
  }

  get players(): Player[] {
    return [this.mine, ...this.guests.filter((g) => g.joined).map((g) => g.player)];
  }

  /** Someone has got through to us. They still have to say hello. */
  welcome(link: Link<FromHost, FromGuest>): void {
    const guest: Guest = { link, player: { name: '', hero: null, ready: false }, joined: false, heroId: 0, heard: this.now(), said: [] };
    this.guests.push(guest);
    link.onMessage = (message) => this.hear(guest, message);
    link.onClose = () => this.drop(guest);
  }

  pick(hero: HeroTypeId): void {
    this.mine.hero = hero;
    this.tellLobby();
  }

  setReady(): void {
    this.mine.ready = true;
    this.tellLobby();
  }

  /** Why the game cannot start yet, or null if it can. */
  get whyNotStart(): string | null {
    const { players } = this;
    if (players.length < 2) return 'Waiting for someone to join';
    const choosing = players.filter((p) => !p.hero);
    if (choosing.length > 0) return `${choosing.map((p) => p.name).join(' and ')} still to pick a hero`;
    const making = players.filter((p) => !p.ready);
    return making.length > 0 ? `Getting ready: ${making.map((p) => p.name).join(' and ')}` : null;
  }

  start(seed: number): void {
    if (this.whyNotStart) return;
    this.game++;
    const joined = this.guests.filter((g) => g.joined);
    const players = this.players.map(({ name, hero }) => ({ name, hero: hero! }));
    joined.forEach((guest, i) => {
      guest.heroId = i + 2;
      this.tell(guest, { t: 'start', game: this.game, seed, you: guest.heroId, players });
    });
    this.pending = [];
    this.outbox = [];
    this.sums.clear();
    this.paused = false;
    this.world = createWorld(seed, undefined, undefined, players.map((p) => p.hero));
    this.hooks.started(this.world, 1, new Map(players.map((p, i) => [i + 1, p.name])));
    this.setPace({});
  }

  /** Says something to everyone, at any time. */
  say(text: string): void {
    this.passOn(this.mine.name, text, null);
  }

  /** Points out a place to everyone. */
  ping(at: { x: number; y: number }): void {
    this.pointOut(1, at);
  }

  private pointOut(heroId: number, raw: { x?: unknown; y?: unknown }): void {
    const at = cleanPlace(raw);
    if (!at || !this.world) return;
    this.hooks.pinged(heroId, at);
    this.tellAll({ t: 'ping', heroId, ...at });
  }

  /** Whether a guest has been quiet enough to be passed on. */
  private maySay(guest: Guest): boolean {
    const now = this.now();
    guest.said = guest.said.filter((at) => now - at < CHAT_WITHIN);
    if (guest.said.length >= MOST_CHAT) return false;
    guest.said.push(now);
    return true;
  }

  private passOn(from: string, raw: unknown, by: Guest | null): void {
    const text = cleanChat(raw);
    if (!text) return;
    this.hooks.chatted(from, text, by === null);
    for (const guest of this.guests) if (guest.joined) this.tell(guest, { t: 'chat', from, text, yours: guest === by });
  }

  /** Everyone goes back to choosing heroes. */
  backToLobby(): void {
    this.world = null;
    for (const guest of this.guests) guest.heroId = 0;
    this.tellLobby();
  }

  command(command: Command): void {
    // Gold and levels from the dev menu are for everyone, or testing together would mean asking for them in turn.
    if (command.type === 'testGold' || command.type === 'testLevels') for (const { id } of this.world?.heroes ?? []) this.pending.push({ ...command, heroId: id });
    else this.pending.push({ ...command, heroId: 1 });
  }

  setPace({ paused = this.paused, speed = this.speed }: { paused?: boolean; speed?: number }): void {
    this.paused = paused;
    this.speed = speed;
    this.tellAll({ t: 'pace', paused, speed });
    this.hooks.paceChanged(paused, speed);
  }

  /** Plays one tick here, and keeps its commands to pass on. */
  tick(): void {
    const { world } = this;
    if (!world || world.status !== 'playing') return;
    const commands = this.pending;
    this.pending = [];
    if (this.outbox.length === 0) this.outboxFrom = world.tick + 1;
    this.outbox.push(commands);
    this.hooks.beforeTick(world);
    const events = step(world, commands);
    this.hooks.afterTick(world, events);
    if (world.tick % CHECK_EVERY === 0) {
      this.sums.set(world.tick, sumOf(world));
      // Enough to answer even a guest a long way behind.
      this.sums.delete(world.tick - CHECK_EVERY * 60);
    }
  }

  /** Call after the ticks of each frame, and now and then even when the game is stopped. */
  flush(): void {
    const now = this.now();
    if (this.outbox.length > 0) {
      this.tellAll({ t: 'ticks', from: this.outboxFrom, ticks: this.outbox });
      this.outbox = [];
      this.spoke = now;
    } else if (now - this.spoke > SAY_SOMETHING_AFTER) {
      this.tellAll({ t: 'here' });
      this.spoke = now;
    }
    for (const guest of [...this.guests]) if (now - guest.heard > GIVE_UP_AFTER) this.drop(guest);
  }

  close(): void {
    for (const { link } of this.guests.splice(0)) {
      link.onClose = () => {};
      link.close();
    }
  }

  private hear(guest: Guest, message: FromGuest): void {
    guest.heard = this.now();
    if (typeof message !== 'object' || message === null) return;
    if (!guest.joined && message.t !== 'hello') return;
    switch (message.t) {
      case 'hello': {
        if (guest.joined) return;
        const why =
          message.version !== this.version
            ? `The host has version ${this.version} and you have ${String(message.version).slice(0, 12)}. Reload the page on both sides.`
            : this.world
              ? 'That game has already started'
              : this.players.length >= MOST_PLAYERS
                ? 'That game is full'
                : null;
        if (why) {
          this.tell(guest, { t: 'refused', why });
          this.guests.splice(this.guests.indexOf(guest), 1);
          return;
        }
        guest.joined = true;
        guest.player.name = cleanName(message.name, `Player ${this.players.length}`);
        this.tellLobby();
        return;
      }
      case 'pick':
        if (!this.world && isHero(message.hero)) guest.player.hero = message.hero;
        this.tellLobby();
        return;
      case 'ready':
        guest.player.ready = true;
        this.tellLobby();
        return;
      case 'chat':
        if (this.maySay(guest)) this.passOn(guest.player.name, message.text, guest);
        return;
      case 'ping':
        if (guest.heroId && this.maySay(guest)) this.pointOut(guest.heroId, message);
        return;
      case 'commands': {
        if (!this.world || !guest.heroId || !Array.isArray(message.commands)) return;
        for (const raw of message.commands.slice(0, MOST_COMMANDS)) {
          const command = cleanCommand(raw, guest.heroId);
          if (command) this.pending.push(command);
        }
        return;
      }
      case 'sum': {
        if (!this.world || !guest.heroId || message.game !== this.game) return;
        const right = this.sums.get(message.tick);
        if (right === undefined || right === message.sum) return;
        console.warn(`${guest.player.name}'s game had gone astray by tick ${message.tick}, and was put right`);
        // Whatever is waiting to go is part of the world being sent.
        this.flush();
        this.tell(guest, { t: 'world', world: packed(this.world) });
        return;
      }
    }
  }

  private drop(guest: Guest): void {
    const at = this.guests.indexOf(guest);
    if (at < 0) return;
    this.guests.splice(at, 1);
    guest.link.onClose = () => {};
    guest.link.close();
    if (!guest.joined) return;
    if (this.world && guest.heroId) this.pending.push({ type: 'leave', heroId: guest.heroId });
    this.tellLobby();
  }

  private tellLobby(): void {
    if (this.world) return;
    const { players } = this;
    this.hooks.lobbyChanged(players, 0);
    this.guests.filter((g) => g.joined).forEach((guest, i) => this.tell(guest, { t: 'lobby', you: i + 1, players }));
  }

  private tellAll(message: FromHost): void {
    for (const guest of this.guests) if (guest.joined) this.tell(guest, message);
  }

  private tell(guest: Guest, message: FromHost): void {
    guest.link.send(message);
  }
}

/** Ticks a guest keeps in hand, so that an uneven connection does not show. */
const IN_HAND = 3;

export class GuestSession {
  readonly isHost = false;
  world: World | null = null;
  /** Ticks received and not yet played. */
  private queue: Command[][] = [];
  private game = 0;
  private sending: Command[] = [];
  private spoke = 0;
  private heard: number;
  private ended = false;
  paused = false;
  speed = 1;

  constructor(
    private readonly hooks: Hooks,
    private readonly link: Link<FromGuest, FromHost>,
    version: string,
    name: string,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.heard = now();
    link.onMessage = (message) => this.hear(message);
    link.onClose = () => this.end('The connection to the host was lost');
    link.send({ t: 'hello', version, name });
  }

  pick(hero: HeroTypeId): void {
    this.link.send({ t: 'pick', hero });
  }

  setReady(): void {
    this.link.send({ t: 'ready' });
  }

  /** Shown here too once the host passes it on, so that everyone reads things in the same order. */
  say(text: string): void {
    this.link.send({ t: 'chat', text });
  }

  ping({ x, y }: { x: number; y: number }): void {
    this.link.send({ t: 'ping', x, y });
  }

  command(command: Command): void {
    this.sending.push(command);
  }

  /** How many times as fast as usual to play, to stay just behind the host. */
  get pace(): number {
    const spare = this.queue.length - IN_HAND * this.speed;
    // Gently at first, so that a small lag is made up without being noticed.
    return this.speed * (spare > 0 ? 1 + spare / 20 : spare < -1 ? 0.95 : 1);
  }

  get waiting(): number {
    return this.queue.length;
  }

  /** Milliseconds since the host was last heard from. */
  get silence(): number {
    return this.now() - this.heard;
  }

  /** Plays one tick if one has come. Returns false if not. */
  tick(): boolean {
    const { world } = this;
    if (!world || this.queue.length === 0) return false;
    this.hooks.beforeTick(world);
    const events = step(world, this.queue.shift()!);
    this.hooks.afterTick(world, events);
    if (world.tick % CHECK_EVERY === 0) this.link.send({ t: 'sum', game: this.game, tick: world.tick, sum: sumOf(world) });
    return true;
  }

  flush(): void {
    const now = this.now();
    if (this.sending.length > 0) {
      this.link.send({ t: 'commands', commands: this.sending });
      this.sending = [];
      this.spoke = now;
    } else if (now - this.spoke > SAY_SOMETHING_AFTER) {
      this.link.send({ t: 'here' });
      this.spoke = now;
    }
    if (this.silence > GIVE_UP_AFTER) this.end('Nothing has come from the host for a while');
  }

  close(): void {
    this.ended = true;
    this.link.onClose = () => {};
    this.link.close();
  }

  private end(why: string): void {
    if (this.ended) return;
    this.close();
    this.hooks.over(why);
  }

  private hear(message: FromHost): void {
    if (this.ended) return;
    this.heard = this.now();
    switch (message.t) {
      case 'refused':
        this.end(message.why);
        return;
      case 'lobby':
        this.world = null;
        this.queue = [];
        this.hooks.lobbyChanged(message.players, message.you);
        return;
      case 'start':
        this.game = message.game;
        this.queue = [];
        this.sending = [];
        this.world = createWorld(message.seed, undefined, undefined, message.players.map((p) => p.hero));
        this.hooks.started(this.world, message.you, new Map(message.players.map((p, i) => [i + 1, p.name])));
        return;
      case 'ticks': {
        const { world } = this;
        if (!world) return;
        // Those from before a world that was sent are already part of it.
        const next = world.tick + this.queue.length + 1;
        this.queue.push(...message.ticks.slice(Math.max(0, next - message.from)));
        return;
      }
      case 'chat': {
        const text = cleanChat(message.text);
        if (text) this.hooks.chatted(cleanName(message.from, 'Someone'), text, message.yours === true);
        return;
      }
      case 'ping': {
        const at = cleanPlace(message);
        if (at) this.hooks.pinged(message.heroId, at);
        return;
      }
      case 'pace':
        this.paused = message.paused;
        this.speed = message.speed;
        this.hooks.paceChanged(message.paused, message.speed);
        return;
      case 'world':
        this.world = unpacked(message.world);
        this.queue = [];
        this.hooks.replaced(this.world);
        return;
    }
  }
}

export type Session = HostSession | GuestSession;
