// -----------------------------------------------------------------------------
// UPB (Universal Powerline Bus) packet encoding, in the PIM "message mode".
//
// A packet is: [control word: 2 bytes][network][destination][source][command]
// [arguments...][checksum]. Control byte 1 carries the "link" flag (the
// destination is a link, i.e. a scene, not a device) and the packet length.
// The checksum is the two's complement of the sum of all the other bytes.
// Towards the PIM, a packet is the hex text of those bytes, prefixed with the
// byte 0x14 and ended by a carriage return; the PIM answers `PA` (accepted),
// `PE`/`PN`/`PB` (refused) and reports every packet it hears as `PU<hex>`.
// -----------------------------------------------------------------------------

export const COMMANDS = {
  ACTIVATE_LINK: 0x20,
  DEACTIVATE_LINK: 0x21,
  GOTO: 0x22,
  REPORT_STATE: 0x30,
  DEVICE_STATE_REPORT: 0x86,
};

export const LINK_FLAG = 0x80;
// Source id used when talking through the PIM (the id of no real device).
export const PIM_SOURCE_ID = 0xff;
// Control byte 2: one transmission, no acknowledgement requested.
const CONTROL_2 = 0x00;
const PACKET_PREFIX = '\x14';
const REGISTER_WRITE_PREFIX = '\x17';

export function checksum(bytes) {
  return -bytes.reduce((sum, byte) => sum + byte, 0) & 0xff;
}

const toHex = (bytes) =>
  bytes
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

/**
 * Build a packet as an array of bytes (checksum included).
 */
export function buildPacket({ network, destination, source = PIM_SOURCE_ID, link, command, args }) {
  const length = 7 + (args?.length ?? 0);
  const body = [
    (link ? LINK_FLAG : 0) | length,
    CONTROL_2,
    network,
    destination,
    source,
    command,
    ...(args ?? []),
  ];
  return [...body, checksum(body)];
}

/** The text line to write to the PIM for a packet. */
export function encodeLine(packet) {
  return `${PACKET_PREFIX}${toHex(packet)}\r`;
}

/** Line putting the PIM in message mode (register 0x70 = 0x02). */
export function messageModeLine() {
  const bytes = [0x70, 0x02];
  return `${REGISTER_WRITE_PREFIX}${toHex([...bytes, checksum(bytes)])}\r`;
}

/**
 * Parse a packet heard on the bus. Resolves `null` when it is not a valid
 * packet (bad hex, wrong length, bad checksum).
 */
export function parsePacket(hex) {
  if (!/^([0-9A-Fa-f]{2}){7,}$/.test(hex)) {
    return null;
  }
  const bytes = hex.match(/../g).map((pair) => parseInt(pair, 16));
  if ((bytes[0] & 0x1f) !== bytes.length || checksum(bytes.slice(0, -1)) !== bytes.at(-1)) {
    return null;
  }
  return {
    link: (bytes[0] & LINK_FLAG) !== 0,
    network: bytes[2],
    destination: bytes[3],
    source: bytes[4],
    command: bytes[5],
    args: bytes.slice(6, -1),
  };
}

/** Interpret one line sent by the PIM. */
export function parsePimLine(line) {
  const text = line.trim();
  if (text.startsWith('PU')) {
    const packet = parsePacket(text.slice(2));
    return packet ? { type: 'packet', packet } : { type: 'unknown' };
  }
  if (text === 'PA') return { type: 'accepted' };
  if (text === 'PE' || text === 'PN' || text === 'PB') return { type: 'refused', code: text };
  return { type: 'unknown' };
}

const clampLevel = (level) => Math.max(0, Math.min(100, Math.round(level)));

/** Goto: set a device to a level (0-100), fading over `fadeRate` (0-255, UPB rate code). */
export function gotoPacket({ network, device, level, fadeRate = 0xff }) {
  return buildPacket({
    network,
    destination: device,
    command: COMMANDS.GOTO,
    args: [clampLevel(level), fadeRate],
  });
}

export function linkPacket({ network, link, active }) {
  return buildPacket({
    network,
    destination: link,
    link: true,
    command: active ? COMMANDS.ACTIVATE_LINK : COMMANDS.DEACTIVATE_LINK,
  });
}

export function reportStatePacket({ network, device }) {
  return buildPacket({ network, destination: device, command: COMMANDS.REPORT_STATE });
}

/**
 * What a packet means for us, or `null`: a device state report (level 0-100
 * of the channel 1) or a link activation / deactivation.
 */
export function interpretPacket(packet) {
  if (packet.command === COMMANDS.DEVICE_STATE_REPORT && !packet.link && packet.args.length > 0) {
    return {
      kind: 'state',
      network: packet.network,
      device: packet.source,
      level: clampLevel(packet.args[0]),
    };
  }
  if (packet.link && packet.command === COMMANDS.ACTIVATE_LINK) {
    return { kind: 'link', network: packet.network, link: packet.destination, active: true };
  }
  if (packet.link && packet.command === COMMANDS.DEACTIVATE_LINK) {
    return { kind: 'link', network: packet.network, link: packet.destination, active: false };
  }
  return null;
}
