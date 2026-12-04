import crypto from 'node:crypto';
import { env } from '../config/env.js';

const NIK_PATTERN = /^\d{16}$/;
const ENCRYPTION_VERSION = 'v1';
const KEY_SALT = 'pilahin-nik-v1';

function deriveKey() {
  if (env.nikEncryptionKey) {
    return crypto.createHash('sha256').update(env.nikEncryptionKey).digest();
  }
  return crypto.scryptSync(env.jwtSecret, KEY_SALT, 32);
}

const encryptionKey = deriveKey();
const hmacKey = crypto.createHmac('sha256', encryptionKey).update('nik-hmac').digest();

export function normalizeNik(value) {
  return String(value ?? '').replace(/\s+/g, '');
}

export function isValidNik(value) {
  return NIK_PATTERN.test(normalizeNik(value));
}

export function hashNik(value) {
  return crypto.createHmac('sha256', hmacKey).update(normalizeNik(value)).digest('hex');
}

export function encryptNik(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv);
  const ciphertext = Buffer.concat([cipher.update(normalizeNik(value), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    ENCRYPTION_VERSION,
    iv.toString('base64url'),
    tag.toString('base64url'),
    ciphertext.toString('base64url'),
  ].join('.');
}

export function decryptNik(payload) {
  if (typeof payload !== 'string') {
    return null;
  }
  const [version, ivPart, tagPart, dataPart] = payload.split('.');
  if (version !== ENCRYPTION_VERSION || !ivPart || !tagPart || !dataPart) {
    return null;
  }
  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      encryptionKey,
      Buffer.from(ivPart, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(dataPart, 'base64url')),
      decipher.final(),
    ]);
    return plaintext.toString('utf8');
  } catch {
    return null;
  }
}

export function maskNik(value) {
  const nik = normalizeNik(value);
  if (!isValidNik(nik)) {
    return null;
  }
  return `************${nik.slice(-4)}`;
}

export function last4Nik(value) {
  const nik = normalizeNik(value);
  return isValidNik(nik) ? nik.slice(-4) : null;
}

export function generateTemporaryPassword(length = 10) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(length);
  let password = '';
  for (let index = 0; index < length; index += 1) {
    password += alphabet[bytes[index] % alphabet.length];
  }
  return password;
}
