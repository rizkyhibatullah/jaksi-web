import { HttpError, validationError } from '../utils/httpError.js';
import { withTransaction } from '../database/transaction.js';
import { ROLES, NASABAH_STATUS } from '../constants/roles.js';
import { NOTIFICATION_TYPE } from '../constants/notifications.js';
import * as rewardsRepository from '../repositories/rewards.repository.js';
import * as pointsRepository from '../repositories/points.repository.js';
import * as transactionsRepository from '../repositories/transactions.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import * as notificationsService from './notifications.service.js';

const MAX_PAGE_SIZE = 100;
const MAX_NAME_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_NOTE_LENGTH = 500;

export const REDEMPTION_STATUS = {
  PENDING: 'pending',
  FULFILLED: 'fulfilled',
  REJECTED: 'rejected',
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

function normalizeName(value) {
  const name = String(value ?? '').trim();
  if (!name) {
    throw validationError([{ field: 'name', message: 'Nama reward wajib diisi.' }]);
  }
  if (name.length > MAX_NAME_LENGTH) {
    throw validationError([
      { field: 'name', message: `Nama reward maksimal ${MAX_NAME_LENGTH} karakter.` },
    ]);
  }
  return name;
}

function normalizePointsCost(value) {
  const pointsCost = Number(value);
  if (!Number.isInteger(pointsCost) || pointsCost <= 0) {
    throw validationError([
      { field: 'points_cost', message: 'Biaya poin harus bilangan bulat positif.' },
    ]);
  }
  return pointsCost;
}

function normalizeStock(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const stock = Number(value);
  if (!Number.isInteger(stock) || stock < 0) {
    throw validationError([{ field: 'stock', message: 'Stok harus bilangan bulat nol atau lebih.' }]);
  }
  return stock;
}

export function serializeReward(reward) {
  return {
    ...reward,
    id: Number(reward.id),
    points_cost: Number(reward.points_cost),
    stock: reward.stock === null ? null : Number(reward.stock),
  };
}

export function serializeRedemption(redemption) {
  return {
    ...redemption,
    id: Number(redemption.id),
    reward_id: Number(redemption.reward_id),
    nasabah_user_id: Number(redemption.nasabah_user_id),
    unit_id: redemption.unit_id === null ? null : Number(redemption.unit_id),
    points_spent: Number(redemption.points_spent),
    processed_by: redemption.processed_by === null ? null : Number(redemption.processed_by),
  };
}

function rewardAvailability(reward, points) {
  const inStock = reward.stock === null || Number(reward.stock) > 0;
  return {
    ...serializeReward(reward),
    in_stock: inStock,
    can_redeem: reward.is_active && inStock && points.available >= Number(reward.points_cost),
  };
}

export async function listNasabahRewards(userId) {
  const [rewards, points] = await Promise.all([
    rewardsRepository.listActiveRewards(),
    pointsRepository.findPointBalance(userId),
  ]);
  return {
    points,
    rewards: rewards.map((reward) => rewardAvailability(reward, points)),
  };
}

export async function listNasabahRedemptions(userId, filters) {
  const paging = pagination(filters.page, filters.limit);
  const { total, rows } = await rewardsRepository.listRedemptionsForUser(userId, paging);
  return {
    rows: rows.map(serializeRedemption),
    meta: { page: paging.page, limit: paging.limit, total },
  };
}

function normalizeRedemptionNote(note) {
  return normalizeText(note, { maxLength: MAX_NOTE_LENGTH, field: 'note' });
}

export async function redeemReward(actor, rewardId, payload) {
  const note = normalizeRedemptionNote(payload.note);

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

    const reward = await rewardsRepository.lockRewardById(rewardId, client);
    if (!reward) {
      throw new HttpError(404, 'NOT_FOUND', 'Reward tidak ditemukan.');
    }
    if (!reward.is_active) {
      throw new HttpError(409, 'REWARD_INACTIVE', 'Reward sudah tidak aktif.');
    }
    if (reward.stock !== null && Number(reward.stock) <= 0) {
      throw new HttpError(409, 'OUT_OF_STOCK', 'Stok reward sudah habis.');
    }

    const points = await pointsRepository.findPointBalance(actor.id, client);
    const pointsCost = Number(reward.points_cost);
    if (points.available < pointsCost) {
      throw new HttpError(
        409,
        'INSUFFICIENT_POINTS',
        `Poin tersedia tidak mencukupi. Dibutuhkan ${pointsCost} poin, tersedia ${points.available} poin.`,
        { available: points.available, required: pointsCost },
      );
    }

    if (reward.stock !== null) {
      const reserved = await rewardsRepository.decrementStock(reward.id, client);
      if (!reserved) {
        throw new HttpError(409, 'OUT_OF_STOCK', 'Stok reward sudah habis.');
      }
    }

    const created = await rewardsRepository.createRedemption(
      {
        rewardId: reward.id,
        nasabahUserId: actor.id,
        unitId: profile.unit_id,
        rewardName: reward.name,
        pointsSpent: pointsCost,
        note,
      },
      client,
    );

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'reward_redeemed',
        entityType: 'reward_redemption',
        entityId: created.id,
        details: {
          reward_id: reward.id,
          reward_name: reward.name,
          points_spent: pointsCost,
          unit_id: profile.unit_id,
        },
      },
      client,
    );

    await notificationsService.notifyUser(
      client,
      {
        userId: actor.id,
        type: NOTIFICATION_TYPE.REWARD_REDEEMED,
        title: 'Penukaran reward diajukan',
        body: `Penukaran "${reward.name}" sebesar ${pointsCost} poin sedang menunggu konfirmasi admin.`,
        referenceType: 'reward_redemption',
        referenceId: created.id,
      },
      { sendEmail: false },
    );

    return {
      redemption: serializeRedemption(
        await rewardsRepository.findRedemptionById(created.id, client),
      ),
      points: {
        earned: points.earned,
        spent: points.spent + pointsCost,
        available: points.available - pointsCost,
      },
    };
  });
}

export async function listAdminRewards() {
  const [rewards, redemptionCounts] = await Promise.all([
    rewardsRepository.listRewards(),
    rewardsRepository.countRedemptionsByStatus(),
  ]);
  const serialized = rewards.map(serializeReward);
  return {
    rewards: serialized,
    summary: {
      total: serialized.length,
      active: serialized.filter((reward) => reward.is_active).length,
      inactive: serialized.filter((reward) => !reward.is_active).length,
      out_of_stock: serialized.filter(
        (reward) => reward.stock !== null && reward.stock <= 0,
      ).length,
      redemptions: {
        total: Number(redemptionCounts.total),
        pending: Number(redemptionCounts.pending),
        fulfilled: Number(redemptionCounts.fulfilled),
        rejected: Number(redemptionCounts.rejected),
      },
    },
  };
}

export async function createReward(actor, payload) {
  const name = normalizeName(payload.name);
  const description = normalizeText(payload.description, {
    maxLength: MAX_DESCRIPTION_LENGTH,
    field: 'description',
  });
  const pointsCost = normalizePointsCost(payload.points_cost);
  const stock = normalizeStock(payload.stock);
  const isActive = payload.is_active ?? true;

  return withTransaction(async (client) => {
    let created;
    try {
      created = await rewardsRepository.createReward(
        { name, description, pointsCost, stock, isActive, createdBy: actor.id },
        client,
      );
    } catch (error) {
      if (error.code === '23505') {
        throw new HttpError(409, 'CONFLICT', 'Nama reward sudah digunakan.');
      }
      throw error;
    }

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'reward_created',
        entityType: 'reward',
        entityId: created.id,
        details: {
          name,
          description,
          points_cost: pointsCost,
          stock,
          is_active: isActive,
        },
      },
      client,
    );

    return serializeReward(created);
  });
}

export async function updateReward(actor, id, payload) {
  const updates = {};

  if (payload.name !== undefined) {
    updates.name = normalizeName(payload.name);
  }
  if (payload.description !== undefined) {
    updates.description = normalizeText(payload.description, {
      maxLength: MAX_DESCRIPTION_LENGTH,
      field: 'description',
    });
  }
  if (payload.points_cost !== undefined) {
    updates.pointsCost = normalizePointsCost(payload.points_cost);
  }
  if (payload.stock !== undefined) {
    updates.stock = normalizeStock(payload.stock);
  }
  if (payload.is_active !== undefined) {
    updates.isActive = payload.is_active;
  }

  if (Object.keys(updates).length === 0) {
    throw validationError([{ field: 'body', message: 'Tidak ada perubahan yang dikirim.' }]);
  }

  return withTransaction(async (client) => {
    const existing = await rewardsRepository.lockRewardById(id, client);
    if (!existing) {
      throw new HttpError(404, 'NOT_FOUND', 'Reward tidak ditemukan.');
    }

    let updated;
    try {
      updated = await rewardsRepository.updateReward(id, updates, client);
    } catch (error) {
      if (error.code === '23505') {
        throw new HttpError(409, 'CONFLICT', 'Nama reward sudah digunakan.');
      }
      throw error;
    }

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'reward_updated',
        entityType: 'reward',
        entityId: id,
        details: { changes: updates },
      },
      client,
    );

    return serializeReward(updated);
  });
}

export async function listAdminRedemptions(filters) {
  const paging = pagination(filters.page, filters.limit);
  const [list, counts] = await Promise.all([
    rewardsRepository.listAdminRedemptions({
      status: filters.status,
      search: normalizeText(filters.search, { maxLength: MAX_NAME_LENGTH, field: 'search' }),
      limit: paging.limit,
      offset: paging.offset,
    }),
    rewardsRepository.countRedemptionsByStatus(),
  ]);

  return {
    rows: list.rows.map(serializeRedemption),
    meta: {
      page: paging.page,
      limit: paging.limit,
      total: list.total,
      summary: {
        total: Number(counts.total),
        pending: Number(counts.pending),
        fulfilled: Number(counts.fulfilled),
        rejected: Number(counts.rejected),
      },
    },
  };
}

function notificationForProcessedRedemption(redemption, status, adminNote) {
  const noteSuffix = adminNote ? ` Catatan admin: ${adminNote}` : '';
  if (status === REDEMPTION_STATUS.FULFILLED) {
    return {
      type: NOTIFICATION_TYPE.REWARD_FULFILLED,
      title: 'Penukaran reward disetujui',
      body: `Penukaran "${redemption.reward_name}" sebesar ${redemption.points_spent} poin telah diproses.${noteSuffix}`,
    };
  }
  return {
    type: NOTIFICATION_TYPE.REWARD_REJECTED,
    title: 'Penukaran reward ditolak',
    body: `Penukaran "${redemption.reward_name}" sebesar ${redemption.points_spent} poin ditolak. Poin tersedia telah dikembalikan.${noteSuffix}`,
  };
}

export async function processRedemption(actor, id, payload) {
  const status = payload.status;
  if (![REDEMPTION_STATUS.FULFILLED, REDEMPTION_STATUS.REJECTED].includes(status)) {
    throw validationError([
      { field: 'status', message: 'Status harus fulfilled atau rejected.' },
    ]);
  }
  const adminNote = normalizeText(payload.admin_note, {
    maxLength: MAX_NOTE_LENGTH,
    field: 'admin_note',
  });

  return withTransaction(async (client) => {
    const redemption = await rewardsRepository.lockRedemptionById(id, client);
    if (!redemption) {
      throw new HttpError(404, 'NOT_FOUND', 'Penukaran reward tidak ditemukan.');
    }
    if (redemption.status !== REDEMPTION_STATUS.PENDING) {
      throw new HttpError(409, 'INVALID_STATE', 'Penukaran reward sudah diproses.');
    }

    if (status === REDEMPTION_STATUS.REJECTED) {
      await rewardsRepository.lockRewardById(redemption.reward_id, client);
      await rewardsRepository.incrementStock(redemption.reward_id, client);
    }

    await rewardsRepository.updateRedemptionStatus(
      id,
      { status, adminNote, processedBy: actor.id },
      client,
    );

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action:
          status === REDEMPTION_STATUS.FULFILLED ? 'reward_fulfilled' : 'reward_rejected',
        entityType: 'reward_redemption',
        entityId: id,
        details: {
          reward_id: redemption.reward_id,
          reward_name: redemption.reward_name,
          points_spent: Number(redemption.points_spent),
          status,
          admin_note: adminNote,
        },
      },
      client,
    );

    await notificationsService.notifyUser(
      client,
      {
        userId: redemption.nasabah_user_id,
        ...notificationForProcessedRedemption(redemption, status, adminNote),
        referenceType: 'reward_redemption',
        referenceId: id,
      },
      { sendEmail: false },
    );

    return serializeRedemption(await rewardsRepository.findRedemptionById(id, client));
  });
}
