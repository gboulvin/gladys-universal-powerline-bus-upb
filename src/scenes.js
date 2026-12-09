// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` (same keys) and registered by
// index.js with `gladys.onSceneAction`. Scene TRIGGERS are fired by the bridge
// (src/bridge.js) when a link is heard on the bus.
//
// Throwing fails this action only (the scene logs it and continues); the
// resolved object carries the declared `outputs`.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { findEntry } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

// UPB fade rate codes, in seconds (the code is the index in the UPB table).
const FADE_RATES = [0, 0.8, 1.6, 3.3, 5, 6.6, 8, 10, 20, 30, 60, 120, 300, 600, 1800, 3600];

/** Closest UPB fade code for a duration in seconds (0xff = device default). */
export function fadeRateCode(seconds) {
  if (seconds === undefined || seconds === null || seconds === '') return 0xff;
  const target = Number(seconds);
  let best = 0;
  FADE_RATES.forEach((rate, code) => {
    if (Math.abs(rate - target) < Math.abs(FADE_RATES[best] - target)) best = code;
  });
  return best;
}

const linkId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1 || id > 250) throw new Error('Link id must be 1-250');
  return id;
};

export const SCENE_ACTIONS = {
  async activate_link(gladys, { fields, bridge }) {
    logger.info(`Scene action activate_link <- ${fields.link}`);
    await bridge.setLink(linkId(fields.link), true);
    return { sent: true };
  },

  async deactivate_link(gladys, { fields, bridge }) {
    logger.info(`Scene action deactivate_link <- ${fields.link}`);
    await bridge.setLink(linkId(fields.link), false);
    return { sent: true };
  },

  async set_level(gladys, { fields, bridge, config }) {
    logger.info(`Scene action set_level <- ${fields.device}`);
    const entry = findEntry(gladys, config, fields.device);
    if (!entry || entry.kind === 'link') throw new Error('Choose a dimmer or a switch');
    const level = Math.max(0, Math.min(100, Number(fields.level)));
    await bridge.setLevel(entry, level, fadeRateCode(fields.fade));
    return { sent: true };
  },
};
