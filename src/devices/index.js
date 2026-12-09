// -----------------------------------------------------------------------------
// Devices of the UPB network.
//
// UPB devices cannot be discovered on the bus: the user lists them in the
// `devices` config field, one entry per line (or separated by `;`):
//
//   dimmer:12:Living room     a dimmer (on/off + brightness)
//   switch:13:Garden plug     an on/off switch or relay
//   link:5:Evening scene      a link, i.e. a UPB scene (activate / deactivate)
//
// The id is the UPB id set with UPStart (1-250) and, with the network id, it
// is what the external ids are built from.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_KINDS = ['dimmer', 'switch', 'link'];
export const FEATURE = { ON_OFF: 'on-off', BRIGHTNESS: 'brightness' };

/**
 * Parse the `devices` config field.
 * @returns {{ devices: {kind: string, id: number, name: string}[], errors: string[] }}
 */
export function parseDevices(text = '') {
  const devices = [];
  const errors = [];
  const seen = new Set();
  for (const raw of String(text).split(/[\n;]/)) {
    const entry = raw.trim();
    if (!entry) continue;
    const match = entry.match(/^([a-z]+)\s*:\s*(\d+)\s*(?::\s*(.*))?$/i);
    const kind = match?.[1].toLowerCase();
    const id = Number(match?.[2]);
    if (!match || !DEVICE_KINDS.includes(kind) || id < 1 || id > 250) {
      errors.push(entry);
      continue;
    }
    const key = `${kind}:${id}`;
    if (seen.has(key)) {
      errors.push(entry);
      continue;
    }
    seen.add(key);
    const defaultName = `UPB ${kind} ${id}`;
    devices.push({ kind, id, name: match[3]?.trim() || defaultName });
  }
  return { devices, errors };
}

const platformId = (config, entry) => `${config.network_id}-${entry.id}`;

export function externalIdOf(gladys, config, entry) {
  return gladys.externalIds(entry.kind, platformId(config, entry)).device;
}

function buildDevice(gladys, config, entry) {
  const ids = gladys.externalIds(entry.kind, platformId(config, entry));
  const common = { name: entry.name, external_id: ids.device };
  const binary = (category, type, name = 'On/Off') => ({
    name,
    external_id: ids.feature(FEATURE.ON_OFF),
    category,
    type,
    min: 0,
    max: 1,
    read_only: false,
    has_feedback: entry.kind !== 'link',
    keep_history: entry.kind !== 'link',
  });
  if (entry.kind === 'dimmer') {
    return {
      ...common,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        binary(DEVICE_FEATURE_CATEGORIES.LIGHT, DEVICE_FEATURE_TYPES.LIGHT.BINARY),
        {
          name: 'Brightness',
          external_id: ids.feature(FEATURE.BRIGHTNESS),
          category: DEVICE_FEATURE_CATEGORIES.LIGHT,
          type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 100,
          read_only: false,
          has_feedback: true,
          keep_history: true,
        },
      ],
    };
  }
  if (entry.kind === 'switch') {
    return {
      ...common,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [binary(DEVICE_FEATURE_CATEGORIES.SWITCH, DEVICE_FEATURE_TYPES.SWITCH.BINARY)],
    };
  }
  // A link has no state on the bus: the switch only sends activate/deactivate.
  return {
    ...common,
    should_poll: false,
    features: [
      binary(DEVICE_FEATURE_CATEGORIES.SWITCH, DEVICE_FEATURE_TYPES.SWITCH.BINARY, 'Scene'),
    ],
  };
}

export function buildDiscoveredDevices(gladys, config) {
  return parseDevices(config.devices).devices.map((entry) => buildDevice(gladys, config, entry));
}

/** The configured entry a Gladys device (by external_id) stands for. */
export function findEntry(gladys, config, externalId) {
  return parseDevices(config.devices).devices.find(
    (entry) => externalIdOf(gladys, config, entry) === externalId,
  );
}
