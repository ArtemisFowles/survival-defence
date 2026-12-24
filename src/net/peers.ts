import { Peer, type DataConnection } from 'peerjs';
import type { FromGuest, FromHost } from './messages';
import type { Link } from './session';

// Finds the other browsers. PeerJS runs a free public service that introduces two browsers by a code. From then
// on they talk straight to each other, or through its relay where a network does not allow that. Nothing is hosted by us.

/** No letters or digits that are easily taken for each other. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const PREFIX = 'survival-defence-';
/** Milliseconds to wait for an answer before giving up. */
const PATIENCE = 20_000;

/** Tests bring their own introducer, as "host:port". Left empty, it is the public one. */
const OWN: string = import.meta.env.VITE_INTRODUCER ?? '';
const options = () => {
  if (!OWN) return {};
  const [host, port] = OWN.split(':');
  return { host: host!, port: Number(port), path: '/', secure: false, config: { iceServers: [] } };
};

function newCode(): string {
  // Whole numbers of the alphabet fit in 248, so that every letter is as likely as the next.
  let code = '';
  while (code.length < CODE_LENGTH) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n! < 248) code += LETTERS[n! % LETTERS.length];
  }
  return code;
}

/** A code as typed, without spaces or dashes and in capitals. */
export const tidyCode = (typed: string): string => typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
export const isCode = (code: string): boolean => code.length === CODE_LENGTH && [...code].every((c) => LETTERS.includes(c));

function linkOver<Out, In>(connection: DataConnection, closed: () => void = () => {}): Link<Out, In> {
  let shut = false;
  const link: Link<Out, In> = {
    // As text, which arrives exactly as it was sent, numbers included.
    send: (message) => {
      if (connection.open) void connection.send(JSON.stringify(message));
    },
    onMessage: () => {},
    onClose: () => {},
    close: () => {
      if (shut) return;
      shut = true;
      // Leaves time for the last thing said to arrive.
      setTimeout(() => connection.close(), 300);
      closed();
    },
  };
  connection.on('data', (data) => {
    if (typeof data !== 'string') return;
    let message: In;
    try {
      message = JSON.parse(data) as In;
    } catch {
      return; // Not from this game.
    }
    link.onMessage(message);
  });
  const gone = () => {
    if (!shut) link.onClose();
  };
  connection.on('close', gone);
  connection.on('error', gone);
  return link;
}

const WORDS: Record<string, string> = {
  'peer-unavailable': 'No game has that code. Check it with the host, who must keep the page open.',
  network: 'Could not reach the service that introduces players. Check the internet connection and try again.',
  'server-error': 'The service that introduces players is not answering. Try again in a while.',
  'socket-error': 'Could not reach the service that introduces players. Try again in a while.',
  'browser-incompatible': 'This browser cannot connect to others. Try another browser.',
};
const inWords = (error: { type?: string }) => WORDS[error.type ?? ''] ?? 'The connection failed. Try again.';

/** Closing the page tells the others at once, rather than leaving them to notice. */
const sayGoodbye = (peer: Peer) => window.addEventListener('pagehide', () => peer.destroy());

export interface Door {
  code: string;
  close(): void;
}

/** Opens a game to others and gives the code for it. */
export function openDoor(onGuest: (link: Link<FromHost, FromGuest>) => void): Promise<Door> {
  return new Promise((resolve, reject) => {
    const attempt = (left: number) => {
      const code = newCode();
      const peer = new Peer(PREFIX + code, options());
      sayGoodbye(peer);
      let open = false;
      const timer = setTimeout(() => {
        peer.destroy();
        reject(new Error(WORDS['server-error']));
      }, PATIENCE);
      peer.on('open', () => {
        clearTimeout(timer);
        if (open) return;
        open = true;
        resolve({ code, close: () => peer.destroy() });
      });
      peer.on('connection', (connection) => connection.on('open', () => onGuest(linkOver(connection))));
      // The introducer is only needed for new players. Those here already are not affected.
      peer.on('disconnected', () => {
        if (open && !peer.destroyed) setTimeout(() => !peer.destroyed && peer.disconnected && peer.reconnect(), 3000);
      });
      peer.on('error', (error) => {
        if (open) return;
        clearTimeout(timer);
        peer.destroy();
        if (error.type === 'unavailable-id' && left > 0) attempt(left - 1);
        else reject(new Error(inWords(error)));
      });
    };
    attempt(3);
  });
}

/** Gets through to the host with this code. */
export function knock(code: string): Promise<Link<FromGuest, FromHost>> {
  return new Promise((resolve, reject) => {
    const peer = new Peer(options());
    sayGoodbye(peer);
    let done = false;
    const fail = (why: string) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      peer.destroy();
      reject(new Error(why));
    };
    const timer = setTimeout(() => fail('Found the game but could not connect to it. A strict network at either end can prevent that.'), PATIENCE);
    peer.on('error', (error) => fail(inWords(error)));
    peer.on('open', () => {
      const connection = peer.connect(PREFIX + code, { reliable: true });
      const link = linkOver<FromGuest, FromHost>(connection, () => setTimeout(() => peer.destroy(), 600));
      connection.on('open', () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(link);
      });
    });
  });
}
