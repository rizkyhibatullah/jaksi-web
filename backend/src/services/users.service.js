import bcrypt from 'bcryptjs';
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
import { ROLES, NASABAH_STATUS, ALL_ROLES } from '../constants/roles.js';
import * as adminRepository from '../repositories/admin.repository.js';
import * as nasabahRepository from '../repositories/nasabah.repository.js';
import * as wasteUnitsRepository from '../repositories/wasteUnits.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import { assertUniqueIdentity, summarizeUser, MIN_PASSWORD_LENGTH } from './auth.service.js';
import { resolveRegion } from './region.service.js';

const BCRYPT_ROUNDS = 12;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const ADMIN_CREATION_ROLES = [ROLES.MODULE_ADMIN, ROLES.SUPER_ADMIN];

function pagination(page, limit) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(limit) || DEFAULT_PAGE_SIZE));
  return { limit: safeLimit, offset: (safePage - 1) * safeLimit, page: safePage };
}

function resolveTemporaryPassword(explicitPassword) {
  if (explicitPassword) {
    if (explicitPassword.length < MIN_PASSWORD_LENGTH) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        `Password sementara minimal ${MIN_PASSWORD_LENGTH} karakter.`,
      );
    }
    return explicitPassword;
  }
  if (env.nasabahDefaultPassword) {
    return env.nasabahDefaultPassword;
  }
  return generateTemporaryPassword();
}

function resolveUnitId(actor, requestedUnitId) {
  if (actor.role === ROLES.UNIT_MANAGER) {
    if (!actor.unit_id) {
      throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
    }
    if (requestedUnitId && String(requestedUnitId) !== String(actor.unit_id)) {
      throw new HttpError(403, 'FORBIDDEN', 'Tidak dapat mengakses unit lain.');
    }
    return actor.unit_id;
  }
  if (!requestedUnitId) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'unit_id wajib diisi untuk menambah nasabah.');
  }
  return requestedUnitId;
}

async function requireUnit(unitId, client) {
  const unit = await wasteUnitsRepository.findById(unitId, client);
  if (!unit || !unit.is_active) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Unit pengelola tidak ditemukan atau tidak aktif.');
  }
  return unit;
}

function assertManageable(actor, target) {
  if (String(actor.id) === String(target.id)) {
    throw new HttpError(403, 'FORBIDDEN', 'Tidak dapat mengubah akun sendiri melalui endpoint ini.');
  }
  if (actor.role === ROLES.MODULE_ADMIN) {
    if ([ROLES.SUPER_ADMIN, ROLES.MODULE_ADMIN].includes(target.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Tidak berwenang mengelola akun administrator.');
    }
  }
}

async function assertUniqueContact({ email, phone }, excludeId, client) {
  if (email) {
    const existingEmail = await adminRepository.findByEmail(email, client);
    if (existingEmail && String(existingEmail.id) !== String(excludeId)) {
      throw new HttpError(409, 'CONFLICT', 'Email sudah terdaftar.');
    }
  }
  if (phone) {
    const existingPhone = await adminRepository.findByPhone(phone, client);
    if (existingPhone && String(existingPhone.id) !== String(excludeId)) {
      throw new HttpError(409, 'CONFLICT', 'Nomor HP sudah terdaftar.');
    }
  }
}

export async function listUsers(filters) {
  const { page, limit, offset } = pagination(filters.page, filters.limit);
  const { total, rows } = await adminRepository.findMany({
    search: filters.search,
    role: filters.role,
    isActive: filters.is_active,
    unitId: filters.unit_id,
    nasabahStatus: filters.status,
    limit,
    offset,
  });
  return { rows, meta: { page, limit, total } };
}

export async function listUnitNasabah(actor, filters) {
  if (!actor.unit_id) {
    throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
  }
  const { page, limit, offset } = pagination(filters.page, filters.limit);
  const { total, rows } = await nasabahRepository.listByUnit(actor.unit_id, {
    search: filters.search,
    status: filters.status,
    limit,
    offset,
  });
  return { rows, meta: { page, limit, total } };
}

export async function getUnitNasabah(actor, userId) {
  if (!actor.unit_id) {
    throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
  }
  const nasabah = await nasabahRepository.findNasabahInUnit(actor.unit_id, userId);
  if (!nasabah) {
    throw new HttpError(404, 'NOT_FOUND', 'Nasabah tidak ditemukan di unit Anda.');
  }
  return nasabah;
}

export async function getAdminStats() {
  const [roleCounts, nasabahCounts, activeUnits] = await Promise.all([
    adminRepository.countByRole(),
    nasabahRepository.countByStatus(),
    wasteUnitsRepository.countActive(),
  ]);

  const roles = Object.fromEntries(roleCounts.map((row) => [row.role, row.total]));
  const nasabah = Object.fromEntries(nasabahCounts.map((row) => [row.status, row.total]));

  return {
    users_by_role: {
      super_admin: roles[ROLES.SUPER_ADMIN] ?? 0,
      module_admin: roles[ROLES.MODULE_ADMIN] ?? 0,
      unit_manager: roles[ROLES.UNIT_MANAGER] ?? 0,
      nasabah: roles[ROLES.NASABAH] ?? 0,
    },
    nasabah_by_status: {
      pending: nasabah[NASABAH_STATUS.PENDING] ?? 0,
      active: nasabah[NASABAH_STATUS.ACTIVE] ?? 0,
      suspended: nasabah[NASABAH_STATUS.SUSPENDED] ?? 0,
    },
    active_units: activeUnits,
  };
}

export async function getUserDetail(userId) {
  const user = await adminRepository.findById(userId);
  if (!user) {
    throw new HttpError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  }
  const profile =
    user.role === ROLES.NASABAH ? await nasabahRepository.findProfileByUserId(userId) : null;
  return { user: summarizeUser(user, profile), profile };
}

export async function createManager(actor, payload) {
  if (!payload.unit_id) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'unit_id wajib diisi untuk pengelola unit.');
  }
  const unit = await requireUnit(payload.unit_id);
  const temporaryPassword = resolveTemporaryPassword(payload.temporary_password);
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);

  const user = await withTransaction(async (client) => {
    await assertUniqueIdentity({ email: payload.email, phone: payload.phone }, client);
    const created = await adminRepository.createUser(
      {
        email: payload.email ?? null,
        passwordHash,
        displayName: payload.display_name,
        phone: payload.phone,
        role: ROLES.UNIT_MANAGER,
        isActive: true,
        mustChangePassword: true,
        createdBy: actor.id,
      },
      client,
    );
    await wasteUnitsRepository.clearManagerFromOtherUnits(created.id, unit.id, client);
    await wasteUnitsRepository.updateUnit(unit.id, { managerUserId: created.id }, client);
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'unit_manager_created',
        entityType: 'user',
        entityId: created.id,
        details: { unit_id: unit.id, unit_code: unit.code },
      },
      client,
    );
    return created;
  });

  return { user: summarizeUser({ ...user, unit_id: unit.id, unit_name: unit.name }), temporary_password: temporaryPassword };
}

export async function createAdmin(actor, payload) {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw new HttpError(403, 'FORBIDDEN', 'Hanya super admin yang dapat membuat akun admin.');
  }
  const role = payload.role ?? ROLES.MODULE_ADMIN;
  if (!ADMIN_CREATION_ROLES.includes(role)) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Role admin harus module_admin atau super_admin.',
    );
  }
  if (!payload.email) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Email wajib diisi untuk akun admin.');
  }

  const temporaryPassword = resolveTemporaryPassword(payload.temporary_password);
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);

  const user = await withTransaction(async (client) => {
    await assertUniqueIdentity({ email: payload.email, phone: payload.phone }, client);
    const created = await adminRepository.createUser(
      {
        email: payload.email,
        passwordHash,
        displayName: payload.display_name,
        phone: payload.phone ?? null,
        role,
        isActive: true,
        mustChangePassword: true,
        createdBy: actor.id,
      },
      client,
    );
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'admin_created',
        entityType: 'user',
        entityId: created.id,
        details: { role },
      },
      client,
    );
    return created;
  });

  return { user: summarizeUser(user), temporary_password: temporaryPassword };
}

export async function createNasabah(actor, payload) {
  const normalizedNik = normalizeNik(payload.nik);
  if (!isValidNik(normalizedNik)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'NIK harus terdiri dari 16 digit angka.');
  }
  if (!payload.phone) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Nomor HP wajib diisi untuk login nasabah.');
  }

  const unitId = resolveUnitId(actor, payload.unit_id);
  const unit = await requireUnit(unitId);
  const region = await resolveRegion(
    payload.district ?? unit.district,
    payload.subdistrict ?? unit.subdistrict,
  );
  const temporaryPassword = resolveTemporaryPassword(payload.temporary_password);
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);
  const nikHash = hashNik(normalizedNik);

  const user = await withTransaction(async (client) => {
    await assertUniqueIdentity(
      { email: payload.email, phone: payload.phone, nikHash },
      client,
    );
    const created = await adminRepository.createUser(
      {
        email: payload.email ?? null,
        passwordHash,
        displayName: payload.display_name,
        phone: payload.phone,
        role: ROLES.NASABAH,
        isActive: true,
        mustChangePassword: true,
        nikHash,
        nikEncrypted: encryptNik(normalizedNik),
        nikLast4: last4Nik(normalizedNik),
        createdBy: actor.id,
      },
      client,
    );
    await nasabahRepository.createProfile(
      {
        userId: created.id,
        unitId: unit.id,
        address: payload.address ?? null,
        district: region.district,
        subdistrict: region.subdistrict,
        rw: payload.rw ?? unit.rw,
        rt: payload.rt ?? unit.rt,
        status: NASABAH_STATUS.ACTIVE,
        verifiedBy: actor.id,
      },
      client,
    );
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'nasabah_created',
        entityType: 'user',
        entityId: created.id,
        details: { unit_id: unit.id },
      },
      client,
    );
    return created;
  });

  const profile = await nasabahRepository.findProfileByUserId(user.id);
  return {
    user: summarizeUser({ ...user, nik_last4: last4Nik(normalizedNik) }, profile),
    temporary_password: temporaryPassword,
  };
}

export async function updateUser(actor, userId, payload) {
  const target = await adminRepository.findById(userId);
  if (!target) {
    throw new HttpError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  }
  assertManageable(actor, target);

  if (payload.role !== undefined) {
    if (!ALL_ROLES.includes(payload.role)) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Role tidak valid.');
    }
    if (actor.role === ROLES.MODULE_ADMIN && ![ROLES.UNIT_MANAGER, ROLES.NASABAH].includes(payload.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Tidak berwenang memberikan role tersebut.');
    }
    if (target.role === ROLES.NASABAH && payload.role !== ROLES.NASABAH) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Role nasabah tidak dapat diubah.');
    }
    if (target.role !== ROLES.NASABAH && payload.role === ROLES.NASABAH) {
      throw new HttpError(
        400,
        'VALIDATION_ERROR',
        'Akun non-nasabah tidak dapat diubah menjadi nasabah.',
      );
    }
  }

  const updated = await withTransaction(async (client) => {
    await assertUniqueContact(
      { email: payload.email, phone: payload.phone },
      userId,
      client,
    );
    const result = await adminRepository.updateUser(
      userId,
      {
        displayName: payload.display_name,
        email: payload.email,
        phone: payload.phone,
        role: payload.role,
        isActive: payload.is_active,
      },
      client,
    );
    if (target.role === ROLES.NASABAH && payload.unit_id !== undefined) {
      await requireUnit(payload.unit_id, client);
      await nasabahRepository.updateProfile(userId, { unitId: payload.unit_id }, client);
    }
    if (target.role === ROLES.UNIT_MANAGER && payload.role && payload.role !== ROLES.UNIT_MANAGER) {
      await wasteUnitsRepository.clearManagerFromOtherUnits(userId, null, client);
    }
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'user_updated',
        entityType: 'user',
        entityId: userId,
        details: { fields: Object.keys(payload) },
      },
      client,
    );
    return result;
  });

  const profile =
    target.role === ROLES.NASABAH ? await nasabahRepository.findProfileByUserId(userId) : null;
  return summarizeUser(updated ?? target, profile);
}

export async function resetPassword(actor, userId) {
  const target = await adminRepository.findById(userId);
  if (!target) {
    throw new HttpError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  }
  assertManageable(actor, target);

  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);
  await adminRepository.setPassword(userId, passwordHash, true);
  await auditRepository.record({
    actorUserId: actor.id,
    action: 'password_reset',
    entityType: 'user',
    entityId: userId,
  });

  return { temporary_password: temporaryPassword };
}

export async function verifyNasabah(actor, userId) {
  const profile = await nasabahRepository.findProfileByUserId(userId);
  if (!profile) {
    throw new HttpError(404, 'NOT_FOUND', 'Nasabah tidak ditemukan.');
  }
  if (actor.role === ROLES.UNIT_MANAGER && String(profile.unit_id) !== String(actor.unit_id)) {
    throw new HttpError(403, 'FORBIDDEN', 'Nasabah berada di luar unit Anda.');
  }
  if (profile.status !== NASABAH_STATUS.PENDING) {
    throw new HttpError(409, 'INVALID_STATE', 'Nasabah sudah diverifikasi atau disuspend.');
  }

  const updated = await nasabahRepository.setStatus(userId, NASABAH_STATUS.ACTIVE, actor.id);
  await auditRepository.record({
    actorUserId: actor.id,
    action: 'nasabah_verified',
    entityType: 'user',
    entityId: userId,
    details: { unit_id: profile.unit_id },
  });
  return updated;
}

export async function setNasabahStatus(actor, userId, status) {
  const profile = await nasabahRepository.findProfileByUserId(userId);
  if (!profile) {
    throw new HttpError(404, 'NOT_FOUND', 'Nasabah tidak ditemukan.');
  }
  if (actor.role === ROLES.UNIT_MANAGER && String(profile.unit_id) !== String(actor.unit_id)) {
    throw new HttpError(403, 'FORBIDDEN', 'Nasabah berada di luar unit Anda.');
  }
  if (![NASABAH_STATUS.ACTIVE, NASABAH_STATUS.SUSPENDED].includes(status)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Status nasabah tidak valid.');
  }

  const updated = await withTransaction(async (client) => {
    const result = await nasabahRepository.setStatus(userId, status, actor.id, client);
    await adminRepository.updateUser(
      userId,
      { isActive: status === NASABAH_STATUS.ACTIVE },
      client,
    );
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'nasabah_status_changed',
        entityType: 'user',
        entityId: userId,
        details: { status },
      },
      client,
    );
    return result;
  });
  return updated;
}
