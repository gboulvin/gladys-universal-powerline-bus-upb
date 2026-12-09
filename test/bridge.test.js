import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFile } from 'node:fs/promises';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { normalizeConfig } from '../src/config.js';
import { buildDiscoveredDevices, findEntry, parseDevices } from '../src/devices/index.js';
import { LINK_ACTIVATED_TRIGGER, LINK_DEACTIVATED_TRIGGER, UpbBridge } from '../src/bridge.js';
import { SCENE_ACTIONS, fadeRateCode } from '../src/scenes.js';
import { WIDGETS, refreshWidgets } from '../src/widgets.js';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { linkPacket } from '../src/upb/protocol.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);

const DEVICES = 'dimmer:12:Living room\nswitch:13:Garden plug; link:5:Evening';
const config = normalizeConfig({ pim_host: 'pim.local', devices: DEVICES });

class FakePim extends EventEmitter {
  connected = true;
  sent = [];
  start() {}
  stop() {
    this.stopped = true;
  }
  async send(packet) {
    this.sent.push(packet);
  }
}

function setup() {
  const gladys = createFakeGladys();
  let pim;
  const bridge = new UpbBridge(gladys, {
    createPim: () => {
      pim = new FakePim();
      return pim;
    },
  });
  bridge.configure(config);
  return { gladys, bridge, pim };
}

const featureOf = (gladys, kind, id, key) => gladys.externalIds(kind, `1-${id}`).feature(key);

test('parseDevices reads entries and reports the invalid ones', () => {
  const { devices, errors } = parseDevices(
    `${DEVICES}\nbulb:1:x\nswitch:300:y\ndimmer:12:dup\nlink:9`,
  );
  assert.deepEqual(
    devices.map((d) => [d.kind, d.id, d.name]),
    [
      ['dimmer', 12, 'Living room'],
      ['switch', 13, 'Garden plug'],
      ['link', 5, 'Evening'],
      ['link', 9, 'UPB link 9'],
    ],
  );
  assert.equal(errors.length, 3);
});

test('Gladys accepts the discovery payload, with every column it needs', async () => {
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, config);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 3);
  for (const device of devices) {
    for (const f of device.features) {
      assert.ok(f.name && Number.isFinite(f.min) && Number.isFinite(f.max) && f.min <= f.max);
      assert.equal(typeof f.read_only, 'boolean');
      assert.equal(typeof f.has_feedback, 'boolean');
    }
  }
  const dimmer = devices[0];
  assert.equal(dimmer.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(dimmer.should_poll, true);
  assert.equal(devices[2].should_poll, false);
});

test('external ids come from the network and device ids, not the name', () => {
  const gladys = createFakeGladys();
  const a = buildDiscoveredDevices(gladys, config)[0].external_id;
  const b = buildDiscoveredDevices(gladys, { ...config, devices: 'dimmer:12:Renamed' })[0]
    .external_id;
  assert.equal(a, b);
  assert.equal(findEntry(gladys, config, a).id, 12);
});

test('turning a dimmer on goes to 100 %, brightness sets the level', async () => {
  const { gladys, bridge, pim } = setup();
  const device = { external_id: buildDiscoveredDevices(gladys, config)[0].external_id };
  const onOff = { external_id: featureOf(gladys, 'dimmer', 12, 'on-off') };
  const brightness = { external_id: featureOf(gladys, 'dimmer', 12, 'brightness') };
  await bridge.onSetValue(device, brightness, 40);
  assert.deepEqual(pim.sent[0].slice(3, 8), [12, 0xff, 0x22, 40, 0xff]);
  await bridge.onSetValue(device, onOff, 0);
  assert.equal(pim.sent[1][6], 0);
  await bridge.onSetValue(device, onOff, 1);
  assert.equal(pim.sent[2][6], 40, 'restores the last level');
  assert.equal(gladys.fake.states.at(-1).state, 40);
});

test('a link switch activates and deactivates the link', async () => {
  const { gladys, bridge, pim } = setup();
  const device = { external_id: buildDiscoveredDevices(gladys, config)[2].external_id };
  const feature = { external_id: featureOf(gladys, 'link', 5, 'on-off') };
  await bridge.onSetValue(device, feature, 1);
  await bridge.onSetValue(device, feature, 0);
  assert.deepEqual(
    pim.sent.map((p) => [p[0] & 0x80, p[3], p[5]]),
    [
      [0x80, 5, 0x20],
      [0x80, 5, 0x21],
    ],
  );
});

test('commands fail clearly when the PIM is down', async () => {
  const { bridge, pim } = setup();
  pim.connected = false;
  await assert.rejects(bridge.setLink(5, true), /Not connected to the PIM/);
});

test('polling asks the device for its state, links are skipped', async () => {
  const { gladys, bridge, pim } = setup();
  const devices = buildDiscoveredDevices(gladys, config);
  await bridge.poll(devices[0]);
  await bridge.poll(devices[2]);
  assert.equal(pim.sent.length, 1);
  assert.equal(pim.sent[0][5], 0x30);
});

test('a state report updates the features of the device', async () => {
  const { gladys, bridge } = setup();
  await bridge.handlePacket({
    link: false,
    network: 1,
    destination: 255,
    source: 12,
    command: 0x86,
    args: [60],
  });
  const states = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.equal(states[featureOf(gladys, 'dimmer', 12, 'on-off')], 1);
  assert.equal(states[featureOf(gladys, 'dimmer', 12, 'brightness')], 60);
});

test('a link heard on the bus fires the matching scene trigger with declared keys', async () => {
  const { gladys, bridge } = setup();
  const heard = (active) => {
    const p = linkPacket({ network: 1, link: 5, active });
    return { link: true, network: 1, destination: 5, source: 3, command: p[5], args: [] };
  };
  await bridge.handlePacket(heard(true));
  await bridge.handlePacket(heard(false));
  await bridge.handlePacket({ ...heard(true), network: 2 });
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [LINK_ACTIVATED_TRIGGER, LINK_DEACTIVATED_TRIGGER],
  );
  const declared = manifest.scene_triggers.find((t) => t.key === LINK_ACTIVATED_TRIGGER);
  const allowed = [...declared.fields, ...declared.variables].map((f) => f.key);
  for (const key of Object.keys(gladys.fake.sceneEvents[0].data)) {
    assert.ok(allowed.includes(key), `${key} is declared`);
  }
  assert.equal(gladys.fake.sceneEvents[0].data.name, 'Evening');
});

test('the bridge reconnects only when the PIM address changes', () => {
  const { bridge, pim } = setup();
  bridge.configure({ ...config, devices: 'link:1:A' });
  assert.equal(pim.stopped, undefined);
  bridge.configure({ ...config, pim_port: 9999 });
  assert.equal(pim.stopped, true);
  bridge.configure({ ...config, pim_host: '' });
  assert.equal(bridge.pim, null);
});

test('scene actions send the right packets', async () => {
  const { gladys, bridge, pim } = setup();
  const ctx = { bridge, config };
  assert.deepEqual(await SCENE_ACTIONS.activate_link(gladys, { ...ctx, fields: { link: 5 } }), {
    sent: true,
  });
  await SCENE_ACTIONS.deactivate_link(gladys, { ...ctx, fields: { link: 5 } });
  const device = buildDiscoveredDevices(gladys, config)[0].external_id;
  await SCENE_ACTIONS.set_level(gladys, { ...ctx, fields: { device, level: 30, fade: 5 } });
  assert.deepEqual(
    pim.sent.map((p) => p[5]),
    [0x20, 0x21, 0x22],
  );
  assert.deepEqual(pim.sent[2].slice(6, 8), [30, 4]);
  await assert.rejects(SCENE_ACTIONS.activate_link(gladys, { ...ctx, fields: { link: 0 } }));
  const link = buildDiscoveredDevices(gladys, config)[2].external_id;
  await assert.rejects(
    SCENE_ACTIONS.set_level(gladys, { ...ctx, fields: { device: link, level: 1 } }),
  );
  assert.equal(fadeRateCode(undefined), 0xff);
});

test('the widget content is valid, live and its buttons work', async () => {
  const { gladys, bridge, pim } = setup();
  const widget = WIDGETS.upb_status;
  const content = await widget.get(gladys, { settings: {}, config, bridge });
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  for (const tile of content.components.filter((c) => c.device_feature)) {
    assert.ok(featureIds.has(tile.device_feature));
  }
  const button = content.components.find((c) => c.type === 'button');
  const message = await widget.action(gladys, {
    actionKey: button.action.key,
    params: button.action.params,
    config,
    bridge,
  });
  assert.ok(message.en.length <= 200);
  assert.equal(pim.sent[0][5], 0x20);
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', params: {}, config, bridge }));
  const offline = new UpbBridge(gladys);
  assert.deepEqual(
    validateWidgetContent(await widget.get(gladys, { config, bridge: offline })),
    [],
  );
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
