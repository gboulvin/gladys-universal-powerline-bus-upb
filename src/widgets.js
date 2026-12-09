// -----------------------------------------------------------------------------
// Dashboard widget: the state of the PIM link, the brightness of the dimmers
// and one button per link (scene). Contents are declarative (see the SDK).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { externalIdOf, FEATURE, parseDevices } from './devices/index.js';

const logger = createLogger({ name: 'widgets' });

export const UPB_STATUS_WIDGET = 'upb_status';
const ACTIONS = { ACTIVATE_LINK: 'activate_link' };
// Keep the content within the widget budget.
const MAX_TILES = 4;
const MAX_BUTTONS = 4;

export const WIDGETS = {
  [UPB_STATUS_WIDGET]: {
    async get(gladys, { config, bridge }) {
      logger.debug(`onWidgetGet <- ${UPB_STATUS_WIDGET}`);
      const { devices } = parseDevices(config.devices);
      const connected = bridge.connected;
      const components = [
        {
          type: 'status',
          items: [
            {
              label: {
                en: 'PIM',
                fr: 'PIM',
                de: 'PIM',
                es: 'PIM',
              },
              icon: 'wifi',
              value: connected
                ? { en: 'Connected', fr: 'Connecté', de: 'Verbunden', es: 'Conectado' }
                : {
                    en: 'Disconnected',
                    fr: 'Déconnecté',
                    de: 'Getrennt',
                    es: 'Desconectado',
                  },
              color: connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
            },
            {
              label: { en: 'Network', fr: 'Réseau', de: 'Netzwerk', es: 'Red' },
              icon: 'network',
              value: String(config.network_id),
              color: WIDGET_COLORS.NEUTRAL,
            },
          ],
        },
      ];
      for (const entry of devices.filter((d) => d.kind === 'dimmer').slice(0, MAX_TILES)) {
        const ids = gladys.externalIds('dimmer', `${config.network_id}-${entry.id}`);
        components.push({
          type: 'value',
          label: entry.name,
          icon: 'sun',
          device_feature: ids.feature(FEATURE.BRIGHTNESS),
        });
      }
      for (const entry of devices.filter((d) => d.kind === 'link').slice(0, MAX_BUTTONS)) {
        components.push({
          type: 'button',
          label: entry.name,
          icon: 'play',
          style: 'secondary',
          // `params` are declared here and sent back as-is.
          action: {
            key: ACTIONS.ACTIVATE_LINK,
            params: { device: externalIdOf(gladys, config, entry) },
          },
        });
      }
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, params, config, bridge }) {
      logger.info(`onWidgetAction <- ${UPB_STATUS_WIDGET}.${actionKey}`);
      if (actionKey !== ACTIONS.ACTIVATE_LINK) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const entry = parseDevices(config.devices).devices.find(
        (d) => d.kind === 'link' && externalIdOf(gladys, config, d) === params.device,
      );
      if (!entry) throw new Error('Unknown link');
      await bridge.setLink(entry.id, true);
      return {
        en: `Link ${entry.id} activated`,
        fr: `Lien ${entry.id} activé`,
        de: `Link ${entry.id} aktiviert`,
        es: `Enlace ${entry.id} activado`,
      };
    },
  },
};

/** Nudge the core to re-pull every widget now (connection or config change). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
