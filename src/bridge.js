// -----------------------------------------------------------------------------
// The bridge between Gladys and the PIM: runs the commands (device and link),
// turns what is heard on the bus into states and scene events.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { PimClient } from './upb/pim.js';
import { gotoPacket, interpretPacket, linkPacket, reportStatePacket } from './upb/protocol.js';
import { FEATURE, findEntry, parseDevices } from './devices/index.js';

const logger = createLogger({ name: 'bridge' });

export const LINK_ACTIVATED_TRIGGER = 'link_activated';
export const LINK_DEACTIVATED_TRIGGER = 'link_deactivated';
export const SCENE_TRIGGER_KEYS = [LINK_ACTIVATED_TRIGGER, LINK_DEACTIVATED_TRIGGER];

export class UpbBridge {
  /**
   * @param gladys SDK instance
   * @param {{ createPim?: (opts: {host: string, port: number}) => object }} [options]
   */
  constructor(gladys, { createPim = (opts) => new PimClient(opts) } = {}) {
    this.gladys = gladys;
    this.createPim = createPim;
    this.config = null;
    this.pim = null;
    this.pimKey = null;
    // Last non-zero level of each dimmer, restored by "on".
    this.lastLevels = new Map();
  }

  get connected() {
    return Boolean(this.pim?.connected);
  }

  /** Apply a (new) config: reconnect only when the PIM address changed. */
  configure(config) {
    this.config = config;
    const key = config.pim_host ? `${config.pim_host}:${config.pim_port}` : null;
    if (key === this.pimKey) return;
    this.stop();
    this.pimKey = key;
    if (!key) return;
    this.pim = this.createPim({ host: config.pim_host, port: config.pim_port });
    this.pim.on('packet', (packet) => {
      this.handlePacket(packet).catch((err) => logger.error('Packet handling failed', err));
    });
    this.pim.on('connected', () => this.#onConnectionChange(true));
    this.pim.on('disconnected', () => this.#onConnectionChange(false));
    this.pim.start();
  }

  stop() {
    this.pim?.stop();
    this.pim = null;
    this.pimKey = null;
  }

  #onConnectionChange(connected) {
    this.onConnectionChange?.(connected);
  }

  #requirePim() {
    if (!this.pim?.connected) {
      throw new Error('Not connected to the PIM: check the address in the configuration.');
    }
    return this.pim;
  }

  async setLevel(entry, level, fadeRate) {
    await this.#requirePim().send(
      gotoPacket({ network: this.config.network_id, device: entry.id, level, fadeRate }),
    );
    if (level > 0) this.lastLevels.set(entry.id, level);
  }

  async setLink(linkId, active) {
    await this.#requirePim().send(
      linkPacket({ network: this.config.network_id, link: linkId, active }),
    );
  }

  /** Gladys command on a feature of a device. */
  async onSetValue(device, feature, value) {
    const entry = findEntry(this.gladys, this.config, device.external_id);
    if (!entry) throw new Error(`Unknown device ${device.external_id}`);
    const ids = this.gladys.externalIds(entry.kind, `${this.config.network_id}-${entry.id}`);
    if (entry.kind === 'link') {
      await this.setLink(entry.id, value === 1);
      await this.gladys.publishState(feature.external_id, value === 1 ? 1 : 0);
      return;
    }
    if (feature.external_id === ids.feature(FEATURE.BRIGHTNESS)) {
      const level = Math.max(0, Math.min(100, Number(value)));
      await this.setLevel(entry, level);
      await this.gladys.publishState(ids.feature(FEATURE.ON_OFF), level > 0 ? 1 : 0);
      await this.gladys.publishState(feature.external_id, level);
      return;
    }
    const level = value === 1 ? (this.lastLevels.get(entry.id) ?? 100) : 0;
    await this.setLevel(entry, level);
    await this.gladys.publishState(feature.external_id, value === 1 ? 1 : 0);
    if (entry.kind === 'dimmer') {
      await this.gladys.publishState(ids.feature(FEATURE.BRIGHTNESS), level);
    }
  }

  /** Ask a device its state: the answer arrives as a packet. */
  async poll(device) {
    const entry = findEntry(this.gladys, this.config, device.external_id);
    if (!entry || entry.kind === 'link') return;
    await this.#requirePim().send(
      reportStatePacket({ network: this.config.network_id, device: entry.id }),
    );
  }

  /** A packet heard on the bus. */
  async handlePacket(packet) {
    const event = interpretPacket(packet);
    if (!event || event.network !== this.config.network_id) return;
    const { devices } = parseDevices(this.config.devices);
    if (event.kind === 'state') {
      const entry = devices.find((d) => d.kind !== 'link' && d.id === event.device);
      if (!entry) return;
      const ids = this.gladys.externalIds(entry.kind, `${event.network}-${entry.id}`);
      if (event.level > 0) this.lastLevels.set(entry.id, event.level);
      await this.gladys.publishState(ids.feature(FEATURE.ON_OFF), event.level > 0 ? 1 : 0);
      if (entry.kind === 'dimmer') {
        await this.gladys.publishState(ids.feature(FEATURE.BRIGHTNESS), event.level);
      }
      return;
    }
    // A link (scene) was activated or deactivated by a wall switch, a remote...
    const entry = devices.find((d) => d.kind === 'link' && d.id === event.link);
    if (entry) {
      const ids = this.gladys.externalIds('link', `${event.network}-${entry.id}`);
      await this.gladys.publishState(ids.feature(FEATURE.ON_OFF), event.active ? 1 : 0);
    }
    await this.gladys.publishSceneEvent(
      event.active ? LINK_ACTIVATED_TRIGGER : LINK_DEACTIVATED_TRIGGER,
      { link: event.link, network: event.network, name: entry?.name ?? `Link ${event.link}` },
    );
  }
}
