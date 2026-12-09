// -----------------------------------------------------------------------------
// Entry point of the Universal Powerline Bus (UPB) integration: SDK wiring
// only. The handlers are registered BEFORE connect(); the logic lives in
// src/bridge.js (PIM and bus) and src/devices/ (device list).
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { UpbBridge } from './src/bridge.js';
import { buildDiscoveredDevices, parseDevices } from './src/devices/index.js';
import { probePim } from './src/upb/pim.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const bridge = new UpbBridge(gladys);
let config = normalizeConfig();

const MISSING_HOST = {
  en: 'Set the PIM address first.',
  fr: "Renseignez d'abord l'adresse du PIM.",
  de: 'Geben Sie zuerst die PIM-Adresse ein.',
  es: 'Indique primero la dirección del PIM.',
};

async function reportStatus() {
  if (!config.pim_host) {
    await gladys.setConnectionStatus(false, MISSING_HOST);
  } else if (bridge.connected) {
    await gladys.setConnectionStatus(true);
  } else {
    await gladys.setConnectionStatus(false, {
      en: 'The PIM is unreachable, check its address.',
      fr: 'Le PIM est injoignable, vérifiez son adresse.',
      de: 'Das PIM ist nicht erreichbar, prüfen Sie die Adresse.',
      es: 'No se puede acceder al PIM, compruebe su dirección.',
    });
  }
  refreshWidgets(gladys);
}

bridge.onConnectionChange = () => {
  reportStatus().catch((err) => logger.error('Status report failed', err));
};

async function applyConfig(newConfig) {
  config = normalizeConfig(newConfig);
  bridge.configure(config);
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  await reportStatus();
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the configured devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await bridge.onSetValue(device, feature, value);
});

gladys.onPoll(async (device) => {
  await bridge.poll(device);
});

// Button of the Configuration screen: check the PIM answers.
gladys.onAction('test_connection', async () => {
  if (!config.pim_host) return MISSING_HOST;
  try {
    await probePim({ host: config.pim_host, port: config.pim_port });
  } catch (err) {
    throw new Error(`PIM ${config.pim_host}:${config.pim_port}: ${err.message}`, { cause: err });
  }
  const { devices, errors } = parseDevices(config.devices);
  return {
    en: `PIM reachable. ${devices.length} device(s) configured, ${errors.length} invalid line(s).`,
    fr: `PIM joignable. ${devices.length} appareil(s) configuré(s), ${errors.length} ligne(s) invalide(s).`,
    de: `PIM erreichbar. ${devices.length} Gerät(e) konfiguriert, ${errors.length} ungültige Zeile(n).`,
    es: `PIM accesible. ${devices.length} dispositivo(s) configurado(s), ${errors.length} línea(s) no válida(s).`,
  };
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, bridge }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, bridge }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config, bridge }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  await applyConfig(newConfig);
});

gladys.on('connected', async () => {
  try {
    await applyConfig(await gladys.getConfig());
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, prüfen Sie die Logs.',
        es: 'Falló la inicialización, revise los registros.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  bridge.stop();
});

logger.info('Starting the Universal Powerline Bus (UPB) integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
