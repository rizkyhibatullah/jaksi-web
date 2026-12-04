import { HttpError, validationError } from '../utils/httpError.js';
import { withTransaction } from '../database/transaction.js';
import { ROLES, NASABAH_STATUS } from '../constants/roles.js';
import { NOTIFICATION_TYPE } from '../constants/notifications.js';
import { BALANCE_ENTRY_TYPE } from '../constants/transactions.js';
import { formatRupiah } from '../utils/currency.js';
import * as pointConversionsRepository from '../repositories/pointConversions.repository.js';
import * as pointsRepository from '../repositories/points.repository.js';
import * as transactionsRepository from '../repositories/transactions.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import * as notificationsService from './notifications.service.js';

const MAX_PAGE_SIZE = 100;
const MAX_NOTE_LENGTH = 500;
const MAX_POINTS = 1000000000;
const MAX_RUPIAH_PER_POINT = 1000000;

export const POINT_CONVERSION_STATUS = {
  PENDING: 'pending',
  FULFILLED: 'fulfilled',
  REJECTED: 'rejected',
};

const DEFAULT_SETTINGS = {
  id: 1,
  is_enabled: false,
  rupiah_per_point: null,
  min_points: 10,
  max_points_per_request: 1000,
  updated_by: null,
  updated_by_name: null,
  updated_at: null,
};

function pagination(page, limit) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(limit) || 20));
  return { page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit };
}

function normalizeText(value, { maxLength, field }) {
  if (value === null || value === undefined) {
    return null;
  }
  const text = String(value).trim();
  if (!text) {
    return null;
  }
  if (text.length > maxLength) {
    throw validationError([{ field, message: `${field} maksimal ${maxLength} karakter.` }]);
  }
  return text;
}

function normalizePoints(value) {
  const points = Number(value);
  if (!Number.isInteger(points) || points <= 0 || points > MAX_POINTS) {
    throw validationError([
      {
        field: 'points',
        message: `Poin harus bilangan bulat antara 1 dan ${MAX_POINTS}.`,
      },
    ]);
  }
  return points;
}

function normalizeRate(value) {
  const rate = Number(value);
  if (!Number.isInteger(rate) || rate <= 0 || rate > MAX_RUPIAH_PER_POINT) {
    throw validationError([
      {
        field: 'rupiah_per_point',
        message: `Nilai rupiah per poin harus bilangan bulat antara 1 dan ${MAX_RUPIAH_PER_POINT}.`,
      },
    ]);
  }
  return rate;
}

function normalizeMinPoints(value) {
  const points = Number(value);
  if (!Number.isInteger(points) || points <= 0 || points > MAX_POINTS) {
    throw validationError([
      {
        field: 'min_points',
        message: `Minimum poin harus bilangan bulat antara 1 dan ${MAX_POINTS}.`,
      },
    ]);
  }
  return points;
}

function normalizeMaxPoints(value) {
  const points = Number(value);
  if (!Number.isInteger(points) || points <= 0 || points > MAX_POINTS) {
    throw validationError([
      {
        field: 'max_points_per_request',
        message: `Maksimum poin harus bilangan bulat antara 1 dan ${MAX_POINTS}.`,
      },
    ]);
  }
  return points;
}

function numberOrNull(value) {
  return value === null ? null : Number(value);
}

export function serializeSettings(settings) {
  const value = settings ?? DEFAULT_SETTINGS;
  return {
    ...value,
    id: Number(value.id),
    rupiah_per_point: numberOrNull(value.rupiah_per_point),
    min_points: Number(value.min_points),
    max_points_per_request: Number(value.max_points_per_request),
    updated_by: value.updated_by === null ? null : Number(value.updated_by),
  };
}

export function serializeConversion(conversion) {
  return {
    ...conversion,
    id: Number(conversion.id),
    nasabah_user_id: Number(conversion.nasabah_user_id),
    unit_id: conversion.unit_id === null ? null : Number(conversion.unit_id),
    points_spent: Number(conversion.points_spent),
    rupiah_per_point: Number(conversion.rupiah_per_point),
    cash_amount: Number(conversion.cash_amount),
    processed_by:
      conversion.processed_by === null ? null : Number(conversion.processed_by),
    balance_entry_id:
      conversion.balance_entry_id === null ? null : Number(conversion.balance_entry_id),
  };
}

function publicSettings(settings) {
  const value = serializeSettings(settings);
  return {
    enabled: value.is_enabled,
    rupiah_per_point: value.rupiah_per_point,
    min_points: value.min_points,
    max_points_per_request: value.max_points_per_request,
  };
}

export async function getNasabahPoints(userId) {
  const [points, settings] = await Promise.all([
    pointsRepository.findPointBalance(userId),
    pointConversionsRepository.findSettings(),
  ]);
  return { points, conversion: publicSettings(settings) };
}

export async function listNasabahConversions(userId, filters) {
  const paging = pagination(filters.page, filters.limit);
  const { total, rows } = await pointConversionsRepository.listConversionsForUser(
    userId,
    paging,
  );
  return {
    rows: rows.map(serializeConversion),
    meta: { page: paging.page, limit: paging.limit, total },
  };
}

export async function requestConversion(actor, payload) {
  const requestedPoints = normalizePoints(payload.points);
  const note = normalizeText(payload.note, {
    maxLength: MAX_NOTE_LENGTH,
    field: 'note',
  });

  return withTransaction(async (client) => {
    const profile = await transactionsRepository.lockNasabahProfile(actor.id, client);
    if (!profile) {
      throw new HttpError(404, 'NOT_FOUND', 'Profil nasabah tidak ditemukan.');
    }
    if (profile.role !== ROLES.NASABAH || !profile.is_active) {
      throw new HttpError(403, 'FORBIDDEN', 'Akun bukan nasabah aktif.');
    }
    if (profile.status !== NASABAH_STATUS.ACTIVE) {
      throw new HttpError(
        403,
        'NASABAH_NOT_ACTIVE',
        'Akun nasabah belum aktif. Tunggu verifikasi pengelola unit.',
      );
    }
    if (profile.unit_id === null) {
      throw new HttpError(
        409,
        'INVALID_STATE',
        'Nasabah belum terhubung ke unit RT/RW.',
      );
    }

    const settingsRow = await pointConversionsRepository.findSettings(client);
    const settings = serializeSettings(settingsRow);
    if (!settings.is_enabled || settings.rupiah_per_point === null) {
      throw new HttpError(
        409,
        'CONVERSION_DISABLED',
        'Konversi poin ke saldo sedang tidak tersedia.',
      );
    }
    if (requestedPoints < settings.min_points) {
      throw validationError([
        {
          field: 'points',
          message: `Minimum konversi ${settings.min_points} poin.`,
        },
      ]);
    }
    if (requestedPoints > settings.max_points_per_request) {
      throw validationError([
        {
          field: 'points',
          message: `Maksimum konversi ${settings.max_points_per_request} poin per pengajuan.`,
        },
      ]);
    }

    const points = await pointsRepository.findPointBalance(actor.id, client);
    if (points.available < requestedPoints) {
      throw new HttpError(
        409,
        'INSUFFICIENT_POINTS',
        `Poin tersedia tidak mencukupi. Dibutuhkan ${requestedPoints} poin, tersedia ${points.available} poin.`,
        { available: points.available, required: requestedPoints },
      );
    }

    const cashAmount = requestedPoints * settings.rupiah_per_point;
    const created = await pointConversionsRepository.createConversion(
      {
        nasabahUserId: actor.id,
        unitId: profile.unit_id,
        pointsSpent: requestedPoints,
        rupiahPerPoint: settings.rupiah_per_point,
        cashAmount,
        note,
      },
      client,
    );

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'point_conversion_requested',
        entityType: 'point_conversion',
        entityId: created.id,
        details: {
          points_spent: requestedPoints,
          rupiah_per_point: settings.rupiah_per_point,
          cash_amount: cashAmount,
          unit_id: profile.unit_id,
        },
      },
      client,
    );

    await notificationsService.notifyUser(
      client,
      {
        userId: actor.id,
        type: NOTIFICATION_TYPE.POINT_CONVERSION_REQUESTED,
        title: 'Konversi poin diajukan',
        body: `Konversi ${requestedPoints} poin menjadi ${formatRupiah(cashAmount)} sedang menunggu konfirmasi admin.`,
        referenceType: 'point_conversion',
        referenceId: created.id,
      },
      { sendEmail: false },
    );

    return {
      conversion: serializeConversion(
        await pointConversionsRepository.findConversionById(created.id, client),
      ),
      points: await pointsRepository.findPointBalance(actor.id, client),
    };
  });
}

export async function listAdminConversions(filters) {
  const paging = pagination(filters.page, filters.limit);
  const [list, counts] = await Promise.all([
    pointConversionsRepository.listAdminConversions({
      status: filters.status,
      search: normalizeText(filters.search, {
        maxLength: 120,
        field: 'search',
      }),
      limit: paging.limit,
      offset: paging.offset,
    }),
    pointConversionsRepository.countConversionsByStatus(),
  ]);

  const summary = counts;
  return {
    rows: list.rows.map(serializeConversion),
    meta: {
      page: paging.page,
      limit: paging.limit,
      total: list.total,
      summary: {
        total: Number(summary.total),
        pending: Number(summary.pending),
        fulfilled: Number(summary.fulfilled),
        rejected: Number(summary.rejected),
        fulfilled_cash_amount: Number(summary.fulfilled_cash_amount),
      },
    },
  };
}

export async function getAdminSettings() {
  return serializeSettings(await pointConversionsRepository.findSettings());
}

export async function updateSettings(actor, payload) {
  const provided = [
    'is_enabled',
    'rupiah_per_point',
    'min_points',
    'max_points_per_request',
  ].some((field) => payload[field] !== undefined);
  if (!provided) {
    throw validationError([
      { field: 'body', message: 'Tidak ada perubahan yang dikirim.' },
    ]);
  }

  return withTransaction(async (client) => {
    const existing = serializeSettings(
      await pointConversionsRepository.findSettings(client),
    );

    const next = {
      isEnabled:
        payload.is_enabled === undefined ? existing.is_enabled : payload.is_enabled,
      rupiahPerPoint:
        payload.rupiah_per_point === undefined
          ? existing.rupiah_per_point
          : normalizeRate(payload.rupiah_per_point),
      minPoints:
        payload.min_points === undefined
          ? existing.min_points
          : normalizeMinPoints(payload.min_points),
      maxPointsPerRequest:
        payload.max_points_per_request === undefined
          ? existing.max_points_per_request
          : normalizeMaxPoints(payload.max_points_per_request),
    };

    if (next.maxPointsPerRequest < next.minPoints) {
      throw validationError([
        {
          field: 'max_points_per_request',
          message: 'Maksimum poin harus lebih besar atau sama dengan minimum poin.',
        },
      ]);
    }
    if (next.isEnabled && next.rupiahPerPoint === null) {
      throw validationError([
        {
          field: 'rupiah_per_point',
          message: 'Nilai rupiah per poin wajib diisi sebelum konversi diaktifkan.',
        },
      ]);
    }

    const updated = await pointConversionsRepository.updateSettings(
      {
        ...next,
        updatedBy: actor.id,
      },
      client,
    );

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'point_conversion_settings_updated',
        entityType: 'point_conversion_settings',
        entityId: 1,
        details: {
          is_enabled: next.isEnabled,
          rupiah_per_point: next.rupiahPerPoint,
          min_points: next.minPoints,
          max_points_per_request: next.maxPointsPerRequest,
        },
      },
      client,
    );

    return serializeSettings(updated);
  });
}

export async function processConversion(actor, id, payload) {
  const status = payload.status;
  if (
    ![POINT_CONVERSION_STATUS.FULFILLED, POINT_CONVERSION_STATUS.REJECTED].includes(
      status,
    )
  ) {
    throw validationError([
      { field: 'status', message: 'Status harus fulfilled atau rejected.' },
    ]);
  }
  const adminNote = normalizeText(payload.admin_note, {
    maxLength: MAX_NOTE_LENGTH,
    field: 'admin_note',
  });

  return withTransaction(async (client) => {
    const conversion = await pointConversionsRepository.lockConversionById(
      id,
      client,
    );
    if (!conversion) {
      throw new HttpError(404, 'NOT_FOUND', 'Konversi poin tidak ditemukan.');
    }
    if (conversion.status !== POINT_CONVERSION_STATUS.PENDING) {
      throw new HttpError(409, 'INVALID_STATE', 'Konversi poin sudah diproses.');
    }

    let balanceEntryId = null;
    if (status === POINT_CONVERSION_STATUS.FULFILLED) {
      const profile = await transactionsRepository.lockNasabahProfile(
        conversion.nasabah_user_id,
        client,
      );
      if (!profile) {
        throw new HttpError(404, 'NOT_FOUND', 'Profil nasabah tidak ditemukan.');
      }

      const unitId = conversion.unit_id ?? profile.unit_id;
      if (unitId === null) {
        throw new HttpError(
          409,
          'INVALID_STATE',
          'Nasabah belum terhubung ke unit RT/RW.',
        );
      }

      const amount = Number(conversion.cash_amount);
      const balanceAfter = Number(profile.balance) + amount;
      const entry = await transactionsRepository.insertBalanceEntry(
        {
          userId: conversion.nasabah_user_id,
          unitId,
          entryType: BALANCE_ENTRY_TYPE.POINT_CONVERSION,
          amount,
          balanceAfter,
          referenceType: 'point_conversion',
          referenceId: conversion.id,
          description: `Konversi ${conversion.points_spent} poin #${conversion.id}`,
          createdBy: actor.id,
        },
        client,
      );
      await transactionsRepository.updateNasabahBalance(
        conversion.nasabah_user_id,
        balanceAfter,
        client,
      );
      balanceEntryId = entry.id;
    }

    await pointConversionsRepository.updateConversionStatus(
      id,
      {
        status,
        adminNote,
        processedBy: actor.id,
        balanceEntryId,
      },
      client,
    );

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action:
          status === POINT_CONVERSION_STATUS.FULFILLED
            ? 'point_conversion_fulfilled'
            : 'point_conversion_rejected',
        entityType: 'point_conversion',
        entityId: id,
        details: {
          points_spent: Number(conversion.points_spent),
          rupiah_per_point: Number(conversion.rupiah_per_point),
          cash_amount: Number(conversion.cash_amount),
          status,
          admin_note: adminNote,
        },
      },
      client,
    );

    const approved = status === POINT_CONVERSION_STATUS.FULFILLED;
    const noteSuffix = adminNote ? ` Catatan admin: ${adminNote}` : '';
    await notificationsService.notifyUser(
      client,
      {
        userId: conversion.nasabah_user_id,
        type: approved
          ? NOTIFICATION_TYPE.POINT_CONVERSION_FULFILLED
          : NOTIFICATION_TYPE.POINT_CONVERSION_REJECTED,
        title: approved ? 'Konversi poin disetujui' : 'Konversi poin ditolak',
        body: approved
          ? `Konversi ${conversion.points_spent} poin menjadi ${formatRupiah(conversion.cash_amount)} telah ditambahkan ke saldo.${noteSuffix}`
          : `Konversi ${conversion.points_spent} poin ditolak. Poin tersedia telah dikembalikan.${noteSuffix}`,
        referenceType: 'point_conversion',
        referenceId: id,
      },
      { sendEmail: false },
    );

    return serializeConversion(
      await pointConversionsRepository.findConversionById(id, client),
    );
  });
}
