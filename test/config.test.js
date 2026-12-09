import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig trims the host and coerces numbers coming from a form', () => {
  const config = normalizeConfig({ pim_host: ' 10.0.0.5 ', pim_port: '2102', network_id: '7' });
  assert.equal(config.pim_host, '10.0.0.5');
  assert.equal(config.pim_port, 2102);
  assert.equal(config.network_id, 7);
});

test('normalizeConfig falls back to the defaults on garbage', () => {
  const config = normalizeConfig({ pim_port: 'x', network_id: null });
  assert.equal(config.pim_port, DEFAULT_CONFIG.pim_port);
  assert.equal(config.network_id, DEFAULT_CONFIG.network_id);
});
