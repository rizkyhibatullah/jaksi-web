import { HttpError } from '../utils/httpError.js';
import { withTransaction } from '../database/transaction.js';
import { ROLES } from '../constants/roles.js';
import * as wasteUnitsRepository from '../repositories/wasteUnits.repository.js';
import * as adminRepository from '../repositories/admin.repository.js';
import * as nasabahRepository from '../repositories/nasabah.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import { resolveRegion } from './region.service.js';

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const UNIT_CODE_MAX_LENGTH = 32;
const UNIT_CODE_MAX_ATTEMPTS = 50;

function pagination(page, limit) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(limit) || DEFAULT_PAGE_SIZE));
  return { limit: safeLimit, offset: (safePage - 1) * safeLimit, page: safePage };
}

async function assertManagerCandidate(managerUserId, client) {
  if (!managerUserId) {
    return;
  }
  const user = await adminRepository.findById(managerUserId, client);
  if (!user) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Pengelola tidak ditemukan.');
  }
  if (user.role !== ROLES.UNIT_MANAGER) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Pengguna yang dipilih bukan pengelola unit.');
  }
}

function slugify(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildUnitCodeBase({ subdistrict, rw, rt }) {
  const parts = [slugify(subdistrict) || 'UNIT'];
  const rwPart = slugify(rw);
  const rtPart = slugify(rt);
  if (rwPart) {
    parts.push(`RW${rwPart}`);
  }
  if (rtPart) {
    parts.push(`RT${rtPart}`);
  }
  return parts
    .join('-')
    .replace(/-+/g, '-')
    .slice(0, UNIT_CODE_MAX_LENGTH)
    .replace(/-+$/g, '');
}

function withCodeSuffix(base, suffix) {
  const tail = `-${suffix}`;
  return `${base.slice(0, UNIT_CODE_MAX_LENGTH - tail.length).replace(/-+$/g, '')}${tail}`;
}

async function generateUnitCode({ subdistrict, rw, rt }) {
  const base = buildUnitCodeBase({ subdistrict, rw, rt });
  for (let suffix = 1; suffix <= UNIT_CODE_MAX_ATTEMPTS; suffix += 1) {
    const candidate = suffix === 1 ? base : withCodeSuffix(base, suffix);
    const existing = await wasteUnitsRepository.findByCode(candidate);
    if (!existing) {
      return candidate;
    }
  }
  throw new HttpError(
    409,
    'CONFLICT',
    'Kode unit otomatis tidak tersedia. Isi kode unit secara manual.',
  );
}

export async function listUnits(filters) {
  const { page, limit, offset } = pagination(filters.page, filters.limit);
  const { total, rows } = await wasteUnitsRepository.findMany({
    search: filters.search,
    district: filters.district,
    subdistrict: filters.subdistrict,
    isActive: filters.is_active,
    limit,
    offset,
  });
  return { rows, meta: { page, limit, total } };
}

export async function listPublicUnits() {
  const { rows } = await wasteUnitsRepository.findMany({
    isActive: true,
    limit: MAX_PAGE_SIZE,
    offset: 0,
  });
  return rows.map((unit) => ({
    id: unit.id,
    code: unit.code,
    name: unit.name,
    district: unit.district,
    subdistrict: unit.subdistrict,
    rw: unit.rw,
    rt: unit.rt,
    phone: unit.phone,
    service_schedule: unit.service_schedule,
  }));
}

export async function listOptions() {
  return wasteUnitsRepository.listOptions();
}

export async function getUnit(id) {
  const unit = await wasteUnitsRepository.findById(id);
  if (!unit) {
    throw new HttpError(404, 'NOT_FOUND', 'Unit pengelola tidak ditemukan.');
  }
  const stats = await nasabahRepository.getUnitStats(unit.id);
  return { unit, stats };
}

export async function getManagerUnit(actor) {
  if (!actor.unit_id) {
    throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
  }
  return getUnit(actor.unit_id);
}

export async function getManagerStats(actor) {
  if (!actor.unit_id) {
    throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
  }
  return nasabahRepository.getUnitStats(actor.unit_id);
}

export async function createUnit(actor, payload) {
  await assertManagerCandidate(payload.manager_user_id);

  const region = await resolveRegion(payload.district, payload.subdistrict);
  const explicitCode = payload.code ? payload.code.trim() : null;
  if (explicitCode) {
    const existing = await wasteUnitsRepository.findByCode(explicitCode);
    if (existing) {
      throw new HttpError(409, 'CONFLICT', 'Kode unit sudah digunakan.');
    }
  }

  const maxAttempts = explicitCode ? 1 : UNIT_CODE_MAX_ATTEMPTS;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const code =
      explicitCode ?? (await generateUnitCode({ ...region, rw: payload.rw, rt: payload.rt }));
    try {
      return await withTransaction(async (client) => {
        if (payload.manager_user_id) {
          await wasteUnitsRepository.clearManagerFromOtherUnits(
            payload.manager_user_id,
            null,
            client,
          );
        }
        const created = await wasteUnitsRepository.createUnit(
          {
            code,
            name: payload.name,
            district: region.district,
            subdistrict: region.subdistrict,
            rw: payload.rw ?? null,
            rt: payload.rt ?? null,
            managerUserId: payload.manager_user_id ?? null,
            facilityId: payload.facility_id ?? null,
            phone: payload.phone ?? null,
            serviceSchedule: payload.service_schedule ?? null,
            isActive: payload.is_active ?? true,
          },
          client,
        );
        await auditRepository.record(
          {
            actorUserId: actor.id,
            action: 'unit_created',
            entityType: 'waste_unit',
            entityId: created.id,
            details: { code: created.code, manager_user_id: created.manager_user_id },
          },
          client,
        );
        return created;
      });
    } catch (error) {
      if (error?.code !== '23505') {
        throw error;
      }
      if (explicitCode) {
        throw new HttpError(409, 'CONFLICT', 'Kode unit sudah digunakan.');
      }
    }
  }

  throw new HttpError(
    409,
    'CONFLICT',
    'Kode unit otomatis tidak tersedia. Isi kode unit secara manual.',
  );
}

export async function updateUnit(actor, id, payload) {
  const existing = await wasteUnitsRepository.findById(id);
  if (!existing) {
    throw new HttpError(404, 'NOT_FOUND', 'Unit pengelola tidak ditemukan.');
  }
  if (payload.manager_user_id !== undefined) {
    await assertManagerCandidate(payload.manager_user_id);
  }
  const region =
    payload.district !== undefined && payload.subdistrict !== undefined
      ? await resolveRegion(payload.district, payload.subdistrict)
      : { district: payload.district, subdistrict: payload.subdistrict };

  const unit = await withTransaction(async (client) => {
    if (payload.manager_user_id) {
      await wasteUnitsRepository.clearManagerFromOtherUnits(payload.manager_user_id, id, client);
    }
    const updated = await wasteUnitsRepository.updateUnit(
      id,
      {
        name: payload.name,
        district: region.district,
        subdistrict: region.subdistrict,
        rw: payload.rw,
        rt: payload.rt,
        managerUserId: payload.manager_user_id,
        facilityId: payload.facility_id,
        phone: payload.phone,
        serviceSchedule: payload.service_schedule,
        isActive: payload.is_active,
      },
      client,
    );
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'unit_updated',
        entityType: 'waste_unit',
        entityId: id,
        details: { fields: Object.keys(payload) },
      },
      client,
    );
    return updated;
  });

  return unit;
}

export async function deactivateUnit(actor, id) {
  const existing = await wasteUnitsRepository.findById(id);
  if (!existing) {
    throw new HttpError(404, 'NOT_FOUND', 'Unit pengelola tidak ditemukan.');
  }
  await wasteUnitsRepository.updateUnit(id, { isActive: false });
  await auditRepository.record({
    actorUserId: actor.id,
    action: 'unit_deactivated',
    entityType: 'waste_unit',
    entityId: id,
  });
  return { id, is_active: false };
}
