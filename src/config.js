// -----------------------------------------------------------------------------
// Integration configuration: defaults and normalization of what the user fills
// in Gladys, from the `config_schema` of the manifest.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  pim_host: '',
  pim_port: 2101, // usual port of the network PIMs
  network_id: 1,
  devices: '',
};

const toInt = (value, fallback) => {
  const number = Number(value);
  return Number.isInteger(number) ? number : fallback;
};

/**
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    pim_host: String(raw.pim_host ?? DEFAULT_CONFIG.pim_host).trim(),
    pim_port: toInt(raw.pim_port ?? DEFAULT_CONFIG.pim_port, DEFAULT_CONFIG.pim_port),
    network_id: toInt(raw.network_id ?? DEFAULT_CONFIG.network_id, DEFAULT_CONFIG.network_id),
    devices: String(raw.devices ?? DEFAULT_CONFIG.devices),
  };
}
