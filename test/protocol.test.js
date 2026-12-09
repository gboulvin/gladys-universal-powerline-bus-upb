import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPacket,
  checksum,
  encodeLine,
  gotoPacket,
  interpretPacket,
  linkPacket,
  messageModeLine,
  parsePacket,
  parsePimLine,
} from '../src/upb/protocol.js';

const hex = (packet) => packet.map((b) => b.toString(16).padStart(2, '0')).join('');

test('the checksum makes the sum of all bytes zero', () => {
  const packet = gotoPacket({ network: 1, device: 12, level: 50 });
  assert.equal(packet.reduce((a, b) => a + b, 0) & 0xff, 0);
  assert.equal(checksum([0x70, 0x02]), 0x8e);
});

test('a goto packet carries the length, ids, level and rate', () => {
  const packet = gotoPacket({ network: 1, device: 12, level: 150, fadeRate: 3 });
  assert.equal(packet[0], 0x09, 'no link flag, 9 bytes');
  assert.deepEqual(packet.slice(2, 8), [1, 12, 0xff, 0x22, 100, 3], 'level is clamped to 100');
});

test('a link packet sets the link flag', () => {
  const on = linkPacket({ network: 2, link: 5, active: true });
  const off = linkPacket({ network: 2, link: 5, active: false });
  assert.equal(on[0], 0x87);
  assert.equal(on[5], 0x20);
  assert.equal(off[5], 0x21);
});

test('encodeLine and messageModeLine build the PIM text lines', () => {
  assert.equal(messageModeLine(), '\x1770028E\r');
  const line = encodeLine(buildPacket({ network: 1, destination: 3, command: 0x30 }));
  assert.ok(line.startsWith('\x14') && line.endsWith('\r'));
  assert.match(line.slice(1, -1), /^[0-9A-F]+$/);
});

test('parsePacket round-trips and rejects corruption', () => {
  const packet = gotoPacket({ network: 1, device: 12, level: 40 });
  const parsed = parsePacket(hex(packet));
  assert.equal(parsed.destination, 12);
  assert.equal(parsed.command, 0x22);
  assert.deepEqual(parsed.args, [40, 0xff]);
  assert.equal(parsePacket(hex(packet).replace(/..$/, '00')), null, 'bad checksum');
  assert.equal(parsePacket('zz'), null);
  assert.equal(parsePacket(hex(packet.slice(1))), null, 'bad length');
});

test('parsePimLine understands the PIM answers', () => {
  assert.deepEqual(parsePimLine('PA'), { type: 'accepted' });
  assert.equal(parsePimLine('PE').type, 'refused');
  assert.equal(parsePimLine('PB').type, 'refused');
  assert.equal(parsePimLine('???').type, 'unknown');
  const line = `PU${hex(linkPacket({ network: 1, link: 5, active: true }))}`;
  assert.equal(parsePimLine(line).packet.destination, 5);
  assert.equal(parsePimLine('PUdeadbeef').type, 'unknown');
});

test('interpretPacket reads state reports and link events', () => {
  const state = buildPacket({
    network: 1,
    destination: 255,
    source: 12,
    command: 0x86,
    args: [75],
  });
  assert.deepEqual(interpretPacket(parsePacket(hex(state))), {
    kind: 'state',
    network: 1,
    device: 12,
    level: 75,
  });
  const link = interpretPacket(
    parsePacket(hex(linkPacket({ network: 1, link: 5, active: false }))),
  );
  assert.deepEqual(link, { kind: 'link', network: 1, link: 5, active: false });
  assert.equal(interpretPacket({ command: 0x99, args: [], link: false }), null);
});
