import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import {
  encryptNik,
  generateTemporaryPassword,
  hashNik,
  isValidNik,
  last4Nik,
  normalizeNik,
} from '../utils/crypto.js';
import { withTransaction } from '../database/transaction.js';
import { ROLES, NASABAH_STATUS } from '../constants/roles.js';
import * as adminRepository from '../repositories/admin.repository.js';
import * as nasabahRepository from '../repositories/nasabah.repository.js';
import * as wasteUnitsRepository from '../repositories/wasteUnits.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import { resolveRegion } from './region.service.js';

const TOKEN_ALGORITHM = 'HS256';
const BCRYPT_ROUNDS = 12;
const MIN_PASSWORD_LENGTH = 8;

function invalidCredentials() {
  return new HttpError(401, 'AUTH_INVALID', 'Identitas atau password salah.');
}

function sessionExpiry() {
  return new Date(Date.now() + env.jwtExpiresHours * 60 * 60 * 1000);
}

export function summarizeUser(user, profile = null) {
  const summary = {
    id: user.id,
    email: user.email,
    phone: user.phone,
    display_name: user.display_name,
    role: user.role,
    must_change_password: user.must_change_password,
    email_notifications_enabled: user.email_notifications_enabled !== false,
    nik_last4: user.nik_last4,
    unit_id: profile?.unit_id ?? user.unit_id ?? null,
    unit_name: profile?.unit_name ?? user.unit_name ?? null,
  };

  if (user.role === ROLES.NASABAH) {
    summary.nasabah = {
      status: profile?.status ?? user.nasabah_status ?? null,
      balance: profile?.balance ?? user.balance ?? 0,
      unit_id: profile?.unit_id ?? user.unit_id ?? null,
      unit_name: profile?.unit_name ?? user.unit_name ?? null,
    };
  }

  return summary;
}

export async function login({ identifier, password }) {
  const user = await adminRepository.findByIdentifier(identifier);
  if (!user || !user.is_active) {
    throw invalidCredentials();
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    throw invalidCredentials();
  }

  const sessionId = randomUUID();
  const expiresAt = sessionExpiry();
  await adminRepository.createSession({ id: sessionId, adminUserId: user.id, expiresAt });
  await adminRepository.touchLastLogin(user.id);

  const profile =
    user.role === ROLES.NASABAH ? await nasabahRepository.findProfileByUserId(user.id) : null;

  const token = jwt.sign(
    { sub: String(user.id), jti: sessionId, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresHours * 60 * 60, algorithm: TOKEN_ALGORITHM },
  );

  return { token, expiresAt, user: summarizeUser(user, profile) };
}

export function verifyToken(token) {
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: [TOKEN_ALGORITHM] });
    if (typeof payload !== 'object' || !payload.sub || !payload.jti) {
      return null;
    }
    return { userId: payload.sub, sessionId: payload.jti };
  } catch {
    return null;
  }
}

export async function loadSession(sessionId, idleMinutes) {
  return adminRepository.findActiveSession(sessionId, idleMinutes);
}

export async function touchSession(sessionId) {
  return adminRepository.touchSession(sessionId);
}

export async function logout(token) {
  const payload = token ? verifyToken(token) : null;
  if (payload) {
    await adminRepository.revokeSession(payload.sessionId);
  }
}

export async function assertUniqueIdentity({ email, phone, nikHash }, client) {
  if (email) {
    const existingEmail = await adminRepository.findByEmail(email, client);
    if (existingEmail) {
      throw new HttpError(409, 'CONFLICT', 'Email sudah terdaftar.');
    }
  }
  if (phone) {
    const existingPhone = await adminRepository.findByPhone(phone, client);
    if (existingPhone) {
      throw new HttpError(409, 'CONFLICT', 'Nomor HP sudah terdaftar.');
    }
  }
  if (nikHash) {
    const existingNik = await adminRepository.findByNikHash(nikHash, client);
    if (existingNik) {
      throw new HttpError(409, 'CONFLICT', 'NIK sudah terdaftar.');
    }
  }
}

export async function registerNasabah({
  displayName,
  nik,
  phone,
  email = null,
  password,
  address = null,
  district = null,
  subdistrict = null,
  rw = null,
  rt = null,
  unitId = null,
}) {
  const normalizedNik = normalizeNik(nik);
  if (!isValidNik(normalizedNik)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'NIK harus terdiri dari 16 digit angka.');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      `Password minimal ${MIN_PASSWORD_LENGTH} karakter.`,
    );
  }

  let unit = null;
  if (unitId) {
    unit = await wasteUnitsRepository.findById(unitId);
    if (!unit || !unit.is_active) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Unit pengelola tidak ditemukan atau tidak aktif.');
    }
  }

  const nikHash = hashNik(normalizedNik);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const region = await resolveRegion(
    district ?? unit?.district ?? null,
    subdistrict ?? unit?.subdistrict ?? null,
  );

  const user = await withTransaction(async (client) => {
    await assertUniqueIdentity({ email, phone, nikHash }, client);
    const created = await adminRepository.createUser(
      {
        email,
        passwordHash,
        displayName,
        phone,
        role: ROLES.NASABAH,
        isActive: true,
        mustChangePassword: false,
        nikHash,
        nikEncrypted: encryptNik(normalizedNik),
        nikLast4: last4Nik(normalizedNik),
      },
      client,
    );
    await nasabahRepository.createProfile(
      {
        userId: created.id,
        unitId: unit?.id ?? null,
        address,
        district: region.district,
        subdistrict: region.subdistrict,
        rw: rw ?? unit?.rw ?? null,
        rt: rt ?? unit?.rt ?? null,
        status: NASABAH_STATUS.PENDING,
      },
      client,
    );
    return created;
  });

  const profile = await nasabahRepository.findProfileByUserId(user.id);
  return summarizeUser(user, profile);
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      `Password baru minimal ${MIN_PASSWORD_LENGTH} karakter.`,
    );
  }

  const user = await adminRepository.findById(userId);
  if (!user) {
    throw new HttpError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  }

  const matches = await bcrypt.compare(currentPassword, user.password_hash);
  if (!matches) {
    throw new HttpError(400, 'AUTH_INVALID', 'Password saat ini salah.');
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await adminRepository.setPassword(user.id, passwordHash, false);
  await auditRepository.record({
    actorUserId: userId,
    action: 'password_changed',
    entityType: 'user',
    entityId: userId,
  });
  return { changed: true };
}

export async function updateOwnProfile(userId, payload) {
  const user = await adminRepository.findById(userId);
  if (!user) {
    throw new HttpError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  }

  const region =
    payload.district !== undefined && payload.subdistrict !== undefined
      ? await resolveRegion(payload.district, payload.subdistrict)
      : { district: payload.district, subdistrict: payload.subdistrict };

  await withTransaction(async (client) => {
    if (payload.email !== undefined && payload.email !== user.email) {
      const existing = await adminRepository.findByEmail(payload.email, client);
      if (existing && String(existing.id) !== String(userId)) {
        throw new HttpError(409, 'CONFLICT', 'Email sudah terdaftar.');
      }
    }
    if (payload.phone !== undefined && payload.phone !== user.phone) {
      const existing = await adminRepository.findByPhone(payload.phone, client);
      if (existing && String(existing.id) !== String(userId)) {
        throw new HttpError(409, 'CONFLICT', 'Nomor HP sudah terdaftar.');
      }
    }

    await adminRepository.updateUser(
      userId,
      {
        displayName: payload.display_name,
        email: payload.email,
        phone: payload.phone,
        emailNotificationsEnabled: payload.email_notifications_enabled,
      },
      client,
    );

    if (user.role === ROLES.NASABAH) {
      await nasabahRepository.updateProfile(
        userId,
        {
          address: payload.address,
          district: region.district,
          subdistrict: region.subdistrict,
          rw: payload.rw,
          rt: payload.rt,
        },
        client,
      );
    }
  });

  const updated = await adminRepository.findById(userId);
  const profile =
    updated.role === ROLES.NASABAH ? await nasabahRepository.findProfileByUserId(userId) : null;
  return summarizeUser(updated, profile);
}

export async function getUserSummary(userId) {
  const user = await adminRepository.findById(userId);
  if (!user) {
    throw new HttpError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  }
  const profile =
    user.role === ROLES.NASABAH ? await nasabahRepository.findProfileByUserId(userId) : null;
  return summarizeUser(user, profile);
}

export { generateTemporaryPassword, MIN_PASSWORD_LENGTH };
