import { DatabaseSync } from 'node:sqlite';

const ENVELOPE_BYTES = { 0: 0, 1: 32, 2: 48, 3: 48, 4: 64 };

export function openGeoPackage(filePath) {
  return new DatabaseSync(filePath, { readOnly: true });
}

export function readGeometry(blob) {
  const buffer = Buffer.isBuffer(blob) ? blob : Buffer.from(blob);
  const flags = buffer[3];
  const empty = (flags & 0x10) !== 0;
  const envelopeCode = (flags >> 1) & 0x07;
  const littleEndian = (flags & 0x01) === 0x01;
  const srsId = littleEndian ? buffer.readInt32LE(4) : buffer.readInt32BE(4);
  const headerLength = 8 + (ENVELOPE_BYTES[envelopeCode] ?? 0);
  return { srsId, empty, wkb: buffer.subarray(headerLength) };
}
