// -----------------------------------------------------------------------------
// Client of a network PIM (UPB interface reachable over TCP, e.g. a serial
// server in front of a PIM). Serial PIMs are not reachable from the sandboxed
// container: put them behind a serial-to-network bridge.
//
// The client keeps the connection up (reconnects with a delay), sends one
// packet at a time (the PIM is half-duplex: next one after its PA/PE answer)
// and emits `packet` for every packet heard on the bus.
// -----------------------------------------------------------------------------

import net from 'node:net';
import { EventEmitter } from 'node:events';
import { createLogger } from '@gladysassistant/integration-sdk';
import { encodeLine, messageModeLine, parsePimLine } from './protocol.js';

const logger = createLogger({ name: 'pim' });
const ANSWER_TIMEOUT_MS = 3000;
const CONNECT_TIMEOUT_MS = 5000;
const RECONNECT_DELAY_MS = 10_000;

export class PimClient extends EventEmitter {
  constructor({ host, port }) {
    super();
    this.host = host;
    this.port = port;
    this.socket = null;
    this.connected = false;
    this.stopped = true;
    this.buffer = '';
    this.queue = [];
    this.pending = null;
    this.reconnectTimer = null;
  }

  start() {
    this.stopped = false;
    this.#connect();
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.reconnectTimer);
    this.#failAll(new Error('PIM client stopped'));
    this.socket?.destroy();
    this.socket = null;
    this.connected = false;
  }

  #connect() {
    const socket = net.createConnection({ host: this.host, port: this.port });
    this.socket = socket;
    socket.setEncoding('latin1');
    socket.setTimeout(CONNECT_TIMEOUT_MS, () => socket.destroy(new Error('connection timeout')));
    socket.on('connect', () => {
      socket.setTimeout(0);
      this.connected = true;
      logger.info(`Connected to the PIM ${this.host}:${this.port}`);
      socket.write(messageModeLine());
      this.emit('connected');
    });
    socket.on('data', (chunk) => this.#onData(chunk));
    socket.on('error', (err) => logger.warn(`PIM connection error: ${err.message}`));
    socket.on('close', () => {
      if (this.socket !== socket) return;
      const wasConnected = this.connected;
      this.connected = false;
      this.socket = null;
      this.#failAll(new Error('PIM connection closed'));
      if (wasConnected) this.emit('disconnected');
      if (!this.stopped) {
        this.reconnectTimer = setTimeout(() => this.#connect(), RECONNECT_DELAY_MS);
      }
    });
  }

  #onData(chunk) {
    this.buffer += chunk;
    let end = this.buffer.indexOf('\r');
    while (end !== -1) {
      const line = this.buffer.slice(0, end);
      this.buffer = this.buffer.slice(end + 1);
      this.#onLine(line);
      end = this.buffer.indexOf('\r');
    }
  }

  #onLine(line) {
    const message = parsePimLine(line);
    if (message.type === 'packet') {
      this.emit('packet', message.packet);
    } else if (message.type === 'accepted' || message.type === 'refused') {
      const pending = this.pending;
      if (!pending) return;
      this.pending = null;
      clearTimeout(pending.timer);
      if (message.type === 'accepted') pending.resolve();
      else pending.reject(new Error(`PIM refused the packet (${message.code})`));
      this.#next();
    }
  }

  /** Send a packet (array of bytes); resolves once the PIM accepted it. */
  send(packet) {
    return new Promise((resolve, reject) => {
      if (!this.connected) {
        reject(new Error('Not connected to the PIM'));
        return;
      }
      this.queue.push({ line: encodeLine(packet), resolve, reject });
      this.#next();
    });
  }

  #next() {
    if (this.pending || this.queue.length === 0 || !this.connected) return;
    const entry = this.queue.shift();
    entry.timer = setTimeout(() => {
      this.pending = null;
      entry.reject(new Error('The PIM did not answer'));
      this.#next();
    }, ANSWER_TIMEOUT_MS);
    this.pending = entry;
    this.socket.write(entry.line, 'latin1');
  }

  #failAll(err) {
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(err);
      this.pending = null;
    }
    for (const entry of this.queue.splice(0)) entry.reject(err);
  }
}

/**
 * Open a connection, check the PIM answers to the message-mode command, close.
 * Resolves nothing, rejects with a readable error.
 */
export function probePim({ host, port }) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const fail = (err) => {
      socket.destroy();
      reject(err);
    };
    socket.setEncoding('latin1');
    socket.setTimeout(CONNECT_TIMEOUT_MS, () => fail(new Error('timeout')));
    socket.on('error', fail);
    socket.on('connect', () => socket.write(messageModeLine()));
    socket.on('data', (chunk) => {
      if (chunk.includes('PA')) {
        socket.destroy();
        resolve();
      } else if (/P[ENB]/.test(chunk)) {
        fail(new Error('the PIM refused the command'));
      }
    });
  });
}
