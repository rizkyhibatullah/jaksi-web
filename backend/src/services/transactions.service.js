import { randomUUID } from 'node:crypto';
import { HttpError, validationError } from '../utils/httpError.js';
import { withTransaction } from '../database/transaction.js';
import { ROLES, NASABAH_STATUS } from '../constants/roles.js';
import {
  BALANCE_ENTRY_TYPE,
  DEPOSIT_CONDITION_LABELS,
  DEPOSIT_CONDITION_VALUES,
  DEPOSIT_STATUS,
  WITHDRAWAL_STATUS,
} from '../constants/transactions.js';
import { formatRupiah } from '../utils/currency.js';
import * as transactionsRepository from '../repositories/transactions.repository.js';
import * as pointsRepository from '../repositories/points.repository.js';
import * as wasteClassesRepository from '../repositories/wasteClasses.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import * as wastePricesService from './wastePrices.service.js';
import { detectImageFormat, extensionForMime } from '../utils/imageFormat.js';
import { rowsToCsv } from '../utils/csv.js';
import {
  DEPOSIT_STATUS_LABELS,
  WITHDRAWAL_STATUS_LABELS,
  formatReportDate,
} from '../utils/reportFormat.js';
import { NOTIFICATION_TYPE } from '../constants/notifications.js';
import { calculatePoints } from './points.service.js';
import * as notificationsService from './notifications.service.js';
import {
  removeWithdrawalProof,
  resolveWithdrawalProof,
  saveWithdrawalProof,
} from '../utils/fileStorage.js';

const MAX_PAGE_SIZE = 100;

function pagination(page, limit) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(limit) || 20));
  return { page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit };
}

function requireUnit(actor) {
  if (!actor.unit_id) {
    throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
  }
  return actor.unit_id;
}

function numberOrNull(value) {
  return value === null || value === undefined ? null : Number(value);
}

export function serializeDeposit(deposit) {
  const result = {
    ...deposit,
    total_weight_kg: Number(deposit.total_weight_kg),
    total_amount: Number(deposit.total_amount),
    total_sell_amount: numberOrNull(deposit.total_sell_amount),
    total_margin: numberOrNull(deposit.total_margin),
    points_earned: Number(deposit.points_earned ?? 0),
  };
  if (Array.isArray(deposit.items)) {
    result.items = deposit.items.map((item) => ({
      ...item,
      weight_kg: Number(item.weight_kg),
      unit_price: Number(item.unit_price),
      amount: Number(item.amount),
      sell_price: numberOrNull(item.sell_price),
      sell_amount: numberOrNull(item.sell_amount),
      margin_amount: numberOrNull(item.margin_amount),
    }));
  }
  return result;
}

export function serializeWithdrawal(withdrawal) {
  const { proof_path: proofPath, ...rest } = withdrawal;
  return {
    ...rest,
    amount: Number(rest.amount),
    proof_available: Boolean(proofPath || rest.proof_available),
  };
}

function toMilliKg(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw validationError([
      { field: 'items', message: 'Berat item harus lebih dari nol.' },
    ]);
  }
  return Math.round(amount * 1000);
}

function amountFromMilliKg(weightMilliKg, unitPrice) {
  return Math.round((weightMilliKg * unitPrice) / 1000);
}

export async function resolveDepositItems(items, depositedAt, client) {
  return normalizeDepositItems(items, depositedAt, client);
}

async function normalizeDepositItems(items, depositedAt, client) {
  if (!Array.isArray(items) || items.length === 0) {
    throw validationError([{ field: 'items', message: 'Minimal satu item setoran wajib diisi.' }]);
  }

  const businessDate = wastePricesService.resolveBusinessDate(depositedAt);
  const classIds = [...new Set(items.map((item) => Number(item.waste_class_id)))];
  const classes = await wasteClassesRepository.findByIds(classIds, client);
  const classById = new Map(classes.map((row) => [Number(row.id), row]));

  const baseItems = items.map((item, index) => {
    const wasteClassId = Number(item.waste_class_id);
    const wasteClass = classById.get(wasteClassId);
    if (!wasteClass) {
      throw validationError([
        { field: `items[${index}].waste_class_id`, message: 'Kelas sampah tidak ditemukan.' },
      ]);
    }
    if (!DEPOSIT_CONDITION_VALUES.includes(item.condition)) {
      throw validationError([
        { field: `items[${index}].condition`, message: 'Kondisi sampah tidak valid.' },
      ]);
    }
    return {
      index,
      wasteClassId,
      wasteClass,
      condition: item.condition,
      weightMilliKg: toMilliKg(item.weight_kg),
    };
  });

  const [priceMap, sellPriceMap] = await Promise.all([
    wastePricesService.getPriceMap(businessDate, client),
    wastePricesService.getSellPriceMap(businessDate, client),
  ]);
  const missing = [];
  let totalMilliKg = 0;
  let totalAmount = 0;
  let totalSellAmount = 0;
  let sellComplete = true;

  const normalized = baseItems.map((item) => {
    const priceKey = `${item.wasteClassId}:${item.condition}`;
    const price = priceMap.get(priceKey);
    if (!price) {
      missing.push({
        field: `items[${item.index}]`,
        message: `Harga acuan ${item.wasteClass.display_name} kondisi ${DEPOSIT_CONDITION_LABELS[item.condition]} per ${businessDate} belum diatur admin.`,
      });
      return null;
    }

    const amount = amountFromMilliKg(item.weightMilliKg, price.price);
    const sellPrice = sellPriceMap.get(priceKey) ?? null;
    const sellAmount = sellPrice
      ? amountFromMilliKg(item.weightMilliKg, sellPrice.price)
      : null;
    const marginAmount = sellAmount === null ? null : sellAmount - amount;

    totalMilliKg += item.weightMilliKg;
    totalAmount += amount;
    if (sellAmount === null) {
      sellComplete = false;
    } else {
      totalSellAmount += sellAmount;
    }

    return {
      wasteClassId: item.wasteClassId,
      materialName: item.wasteClass.display_name,
      condition: item.condition,
      weightKg: (item.weightMilliKg / 1000).toFixed(3),
      unitPrice: price.price,
      priceReferenceId: price.priceReferenceId,
      priceEffectiveFrom: price.effectiveFrom,
      amount,
      sellPriceReferenceId: sellPrice?.priceReferenceId ?? null,
      sellPrice: sellPrice?.price ?? null,
      sellPriceEffectiveFrom: sellPrice?.effectiveFrom ?? null,
      sellAmount,
      marginAmount,
    };
  });

  if (missing.length > 0) {
    throw new HttpError(
      409,
      'PRICE_UNAVAILABLE',
      `Harga acuan untuk ${missing.length} item belum diatur admin.`,
      missing,
    );
  }

  const totalMargin = sellComplete ? totalSellAmount - totalAmount : null;

  return {
    businessDate,
    items: normalized,
    totalWeightKg: (totalMilliKg / 1000).toFixed(3),
    totalAmount,
    totalSellAmount: sellComplete ? totalSellAmount : null,
    totalMargin,
    pointsEarned: calculatePoints(totalMargin),
  };
}

async function insertDeposit(actor, payload, client) {
  const unitId = requireUnit(actor);

  const profile = await transactionsRepository.lockNasabahProfile(
    payload.nasabah_user_id,
    client,
  );
  if (!profile || String(profile.unit_id) !== String(unitId)) {
    throw new HttpError(404, 'NOT_FOUND', 'Nasabah tidak ditemukan di unit Anda.');
  }
  if (profile.role !== ROLES.NASABAH || !profile.is_active) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Akun bukan nasabah aktif.');
  }
  if (profile.status !== NASABAH_STATUS.ACTIVE) {
    throw new HttpError(
      409,
      'INVALID_STATE',
      'Nasabah belum diverifikasi atau sedang ditangguhkan.',
    );
  }

  const depositedAt = payload.deposited_at ? new Date(payload.deposited_at) : new Date();
  const normalized = await normalizeDepositItems(payload.items, depositedAt, client);
  const deposit = await transactionsRepository.createDeposit(
    {
      unitId,
      nasabahUserId: profile.user_id,
      recordedBy: actor.id,
      depositedAt,
      totalWeightKg: normalized.totalWeightKg,
      totalAmount: normalized.totalAmount,
      totalSellAmount: normalized.totalSellAmount,
      totalMargin: normalized.totalMargin,
      pointsEarned: normalized.pointsEarned,
      note: payload.note ?? null,
    },
    client,
  );

  for (const item of normalized.items) {
    await transactionsRepository.createDepositItem(
      {
        depositId: deposit.id,
        wasteClassId: item.wasteClassId,
        materialName: item.materialName,
        condition: item.condition,
        weightKg: item.weightKg,
        unitPrice: item.unitPrice,
        priceReferenceId: item.priceReferenceId,
        priceEffectiveFrom: item.priceEffectiveFrom,
        amount: item.amount,
        sellPriceReferenceId: item.sellPriceReferenceId,
        sellPrice: item.sellPrice,
        sellPriceEffectiveFrom: item.sellPriceEffectiveFrom,
        sellAmount: item.sellAmount,
        marginAmount: item.marginAmount,
      },
      client,
    );
  }

  const balanceAfter = Number(profile.balance) + normalized.totalAmount;
  if (normalized.totalAmount > 0) {
    await transactionsRepository.insertBalanceEntry(
      {
        userId: profile.user_id,
        unitId,
        entryType: BALANCE_ENTRY_TYPE.DEPOSIT,
        amount: normalized.totalAmount,
        balanceAfter,
        referenceType: 'deposit',
        referenceId: deposit.id,
        description: `Setoran sampah #${deposit.id}`,
        createdBy: actor.id,
      },
      client,
    );
    await transactionsRepository.updateNasabahBalance(profile.user_id, balanceAfter, client);
  }
  await auditRepository.record(
    {
      actorUserId: actor.id,
      action: 'deposit_created',
      entityType: 'deposit',
      entityId: deposit.id,
      details: {
        unit_id: unitId,
        nasabah_user_id: profile.user_id,
        total_weight_kg: Number(normalized.totalWeightKg),
        total_amount: normalized.totalAmount,
        total_margin: normalized.totalMargin,
        points_earned: normalized.pointsEarned,
      },
    },
    client,
  );
  await notificationsService.notifyUser(client, {
    userId: profile.user_id,
    type: NOTIFICATION_TYPE.DEPOSIT_CREATED,
    title: 'Setoran sampah diterima',
    body: `Setoran #${deposit.id} sebesar ${formatRupiah(normalized.totalAmount)} (${Number(normalized.totalWeightKg)} kg) telah dicatat.${
      normalized.pointsEarned > 0
        ? ` Anda memperoleh ${normalized.pointsEarned} poin dari margin setoran ini.`
        : ''
    }`,
    referenceType: 'deposit',
    referenceId: deposit.id,
  });

  return serializeDeposit(
    await transactionsRepository.findDepositWithItems(deposit.id, client),
  );
}

export async function createDeposit(actor, payload) {
  return withTransaction((client) => insertDeposit(actor, payload, client));
}

export async function createDepositsBulk(actor, payloads) {
  return withTransaction(async (client) => {
    const deposits = [];
    for (const payload of payloads) {
      deposits.push(await insertDeposit(actor, payload, client));
    }
    return deposits;
  });
}

export async function voidDeposit(actor, id, reason) {
  const unitId = requireUnit(actor);

  return withTransaction(async (client) => {
    const deposit = await transactionsRepository.lockDeposit(id, client);
    if (!deposit || String(deposit.unit_id) !== String(unitId)) {
      throw new HttpError(404, 'NOT_FOUND', 'Setoran tidak ditemukan di unit Anda.');
    }
    if (deposit.status !== DEPOSIT_STATUS.POSTED) {
      throw new HttpError(409, 'INVALID_STATE', 'Setoran ini sudah dibatalkan.');
    }

    const profile = await transactionsRepository.lockNasabahProfile(
      deposit.nasabah_user_id,
      client,
    );
    if (!profile) {
      throw new HttpError(404, 'NOT_FOUND', 'Profil nasabah tidak ditemukan.');
    }

    const depositPoints = Number(deposit.points_earned ?? 0);
    if (depositPoints > 0) {
      const pointBalance = await pointsRepository.findPointBalance(
        deposit.nasabah_user_id,
        client,
      );
      if (pointBalance.available - depositPoints < 0) {
        throw new HttpError(
          409,
          'POINTS_IN_USE',
          'Poin dari setoran ini sudah digunakan untuk penukaran reward atau konversi saldo. Batalkan penukaran/konversi terkait terlebih dahulu.',
          { available: pointBalance.available, deposit_points: depositPoints },
        );
      }
    }

    const amount = Number(deposit.total_amount);
    const balance = Number(profile.balance);
    if (balance < amount) {
      throw new HttpError(
        409,
        'INVALID_STATE',
        'Saldo nasabah tidak mencukupi untuk membatalkan setoran ini.',
      );
    }

    await transactionsRepository.voidDeposit(
      id,
      { voidedBy: actor.id, reason },
      client,
    );

    if (amount > 0) {
      const balanceAfter = balance - amount;
      await transactionsRepository.insertBalanceEntry(
        {
          userId: deposit.nasabah_user_id,
          unitId,
          entryType: BALANCE_ENTRY_TYPE.DEPOSIT_REVERSAL,
          amount: -amount,
          balanceAfter,
          referenceType: 'deposit',
          referenceId: deposit.id,
          description: `Pembatalan setoran #${deposit.id}: ${reason}`,
          createdBy: actor.id,
        },
        client,
      );
      await transactionsRepository.updateNasabahBalance(
        deposit.nasabah_user_id,
        balanceAfter,
        client,
      );
    }

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'deposit_voided',
        entityType: 'deposit',
        entityId: deposit.id,
        details: {
          unit_id: unitId,
          nasabah_user_id: deposit.nasabah_user_id,
          amount,
          reason,
        },
      },
      client,
    );
    await notificationsService.notifyUser(client, {
      userId: profile.user_id,
      type: NOTIFICATION_TYPE.DEPOSIT_VOIDED,
      title: 'Setoran dibatalkan',
      body: `Setoran #${deposit.id} dibatalkan. Saldo dikurangi ${formatRupiah(amount)}. Alasan: ${reason}.`,
      referenceType: 'deposit',
      referenceId: deposit.id,
    });

    return serializeDeposit(
      await transactionsRepository.findDepositWithItems(deposit.id, client),
    );
  });
}

async function getDepositScoped(actor, id, scope) {
  const deposit = await transactionsRepository.findDepositWithItems(id);
  if (!deposit) {
    throw new HttpError(404, 'NOT_FOUND', 'Setoran tidak ditemukan.');
  }
  if (scope === 'manager' && String(deposit.unit_id) !== String(actor.unit_id)) {
    throw new HttpError(404, 'NOT_FOUND', 'Setoran tidak ditemukan di unit Anda.');
  }
  if (scope === 'nasabah' && String(deposit.nasabah_user_id) !== String(actor.id)) {
    throw new HttpError(404, 'NOT_FOUND', 'Setoran tidak ditemukan.');
  }
  return serializeDeposit(deposit);
}

export async function getUnitDeposit(actor, id) {
  requireUnit(actor);
  return getDepositScoped(actor, id, 'manager');
}

export async function getNasabahDeposit(actor, id) {
  return getDepositScoped(actor, id, 'nasabah');
}

async function listDepositsScoped({ unitId, nasabahUserId, dateFrom, dateTo, page, limit }) {
  const paging = pagination(page, limit);
  const { total, rows } = await transactionsRepository.listDeposits({
    unitId,
    nasabahUserId,
    dateFrom,
    dateTo,
    limit: paging.limit,
    offset: paging.offset,
  });
  return {
    rows: rows.map(serializeDeposit),
    meta: { page: paging.page, limit: paging.limit, total },
  };
}

export async function listUnitDeposits(actor, filters) {
  const unitId = requireUnit(actor);
  return listDepositsScoped({
    unitId,
    nasabahUserId: filters.nasabah_id,
    dateFrom: filters.date_from,
    dateTo: filters.date_to,
    page: filters.page,
    limit: filters.limit,
  });
}

export async function listNasabahDeposits(actor, filters) {
  return listDepositsScoped({
    nasabahUserId: actor.id,
    dateFrom: filters.date_from,
    dateTo: filters.date_to,
    page: filters.page,
    limit: filters.limit,
  });
}

export async function createWithdrawal(actor, payload) {
  const unitId = requireUnit(actor);
  const amount = Number(payload.amount);
  if (!Number.isInteger(amount) || amount <= 0) {
    throw validationError([{ field: 'amount', message: 'Jumlah pencairan tidak valid.' }]);
  }

  return withTransaction(async (client) => {
    const profile = await transactionsRepository.lockNasabahProfile(actor.id, client);
    if (!profile) {
      throw new HttpError(404, 'NOT_FOUND', 'Profil nasabah tidak ditemukan.');
    }
    if (profile.status !== NASABAH_STATUS.ACTIVE) {
      throw new HttpError(
        403,
        'NASABAH_NOT_ACTIVE',
        'Akun nasabah belum aktif. Tunggu verifikasi pengelola unit.',
      );
    }
    if (Number(profile.balance) < amount) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Saldo tidak mencukupi.');
    }

    const pending = await transactionsRepository.findPendingWithdrawalByUser(actor.id, client);
    if (pending) {
      throw new HttpError(
        409,
        'CONFLICT',
        'Masih ada pengajuan pencairan yang menunggu diproses.',
      );
    }

    const account = payload.bank_account_id
      ? await transactionsRepository.findBankAccountById(actor.id, payload.bank_account_id, client)
      : await transactionsRepository.findPrimaryBankAccount(actor.id, client);
    if (!account) {
      throw validationError([
        {
          field: 'bank_account_id',
          message: 'Tambahkan rekening bank terlebih dahulu sebelum mengajukan pencairan.',
        },
      ]);
    }

    const withdrawal = await transactionsRepository.createWithdrawal(
      {
        unitId: profile.unit_id,
        nasabahUserId: actor.id,
        bankAccountId: account.id,
        bankName: account.bank_name,
        accountNumber: account.account_number,
        accountHolder: account.account_holder,
        amount,
        note: payload.note ?? null,
      },
      client,
    );

    const balanceAfter = Number(profile.balance) - amount;
    await transactionsRepository.insertBalanceEntry(
      {
        userId: actor.id,
        unitId: profile.unit_id,
        entryType: BALANCE_ENTRY_TYPE.WITHDRAWAL,
        amount: -amount,
        balanceAfter,
        referenceType: 'withdrawal',
        referenceId: withdrawal.id,
        description: `Pengajuan pencairan #${withdrawal.id}`,
        createdBy: actor.id,
      },
      client,
    );
    await transactionsRepository.updateNasabahBalance(actor.id, balanceAfter, client);
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'withdrawal_requested',
        entityType: 'withdrawal',
        entityId: withdrawal.id,
        details: { unit_id: profile.unit_id, amount },
      },
      client,
    );
    await notificationsService.notifyUnitManager(client, profile.unit_id, {
      type: NOTIFICATION_TYPE.WITHDRAWAL_REQUESTED,
      title: 'Pengajuan pencairan baru',
      body: `${profile.display_name} mengajukan pencairan ${formatRupiah(amount)} ke ${account.bank_name} ${account.account_number}.`,
      referenceType: 'withdrawal',
      referenceId: withdrawal.id,
    });

    return serializeWithdrawal(
      await transactionsRepository.findWithdrawalById(withdrawal.id, client),
    );
  });
}

async function getWithdrawalScoped(actor, id, scope) {
  const withdrawal = await transactionsRepository.findWithdrawalById(id);
  if (!withdrawal) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan.');
  }
  if (scope === 'manager' && String(withdrawal.unit_id) !== String(actor.unit_id)) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan di unit Anda.');
  }
  if (scope === 'nasabah' && String(withdrawal.nasabah_user_id) !== String(actor.id)) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan.');
  }
  return serializeWithdrawal(withdrawal);
}

export async function getUnitWithdrawal(actor, id) {
  requireUnit(actor);
  return getWithdrawalScoped(actor, id, 'manager');
}

export async function getNasabahWithdrawal(actor, id) {
  return getWithdrawalScoped(actor, id, 'nasabah');
}

async function listWithdrawalsScoped({ unitId, nasabahUserId, status, page, limit }) {
  const paging = pagination(page, limit);
  const { total, rows } = await transactionsRepository.listWithdrawals({
    unitId,
    nasabahUserId,
    status,
    limit: paging.limit,
    offset: paging.offset,
  });
  return {
    rows: rows.map(serializeWithdrawal),
    meta: { page: paging.page, limit: paging.limit, total },
  };
}

export async function listUnitWithdrawals(actor, filters) {
  const unitId = requireUnit(actor);
  return listWithdrawalsScoped({
    unitId,
    nasabahUserId: filters.nasabah_id,
    status: filters.status,
    page: filters.page,
    limit: filters.limit,
  });
}

export async function listNasabahWithdrawals(actor, filters) {
  return listWithdrawalsScoped({
    nasabahUserId: actor.id,
    status: filters.status,
    page: filters.page,
    limit: filters.limit,
  });
}

async function refundWithdrawal(client, withdrawal, { status, actorId, rejectionReason = null }) {
  const profile = await transactionsRepository.lockNasabahProfile(
    withdrawal.nasabah_user_id,
    client,
  );
  if (!profile) {
    throw new HttpError(404, 'NOT_FOUND', 'Profil nasabah tidak ditemukan.');
  }

  await transactionsRepository.updateWithdrawal(
    withdrawal.id,
    {
      status,
      rejectionReason,
      processedAt: new Date(),
      processedBy: actorId,
    },
    client,
  );

  const balanceAfter = Number(profile.balance) + Number(withdrawal.amount);
  await transactionsRepository.insertBalanceEntry(
    {
      userId: withdrawal.nasabah_user_id,
      unitId: withdrawal.unit_id,
      entryType: BALANCE_ENTRY_TYPE.WITHDRAWAL_REFUND,
      amount: Number(withdrawal.amount),
      balanceAfter,
      referenceType: 'withdrawal',
      referenceId: withdrawal.id,
      description: `Pengembalian dana pencairan #${withdrawal.id}`,
      createdBy: actorId,
    },
    client,
  );
  await transactionsRepository.updateNasabahBalance(
    withdrawal.nasabah_user_id,
    balanceAfter,
    client,
  );

  return serializeWithdrawal(
    await transactionsRepository.findWithdrawalById(withdrawal.id, client),
  );
}

export async function cancelWithdrawal(actor, id) {
  const existing = await transactionsRepository.findWithdrawalById(id);
  if (!existing || String(existing.nasabah_user_id) !== String(actor.id)) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan.');
  }

  return withTransaction(async (client) => {
    const withdrawal = await transactionsRepository.lockWithdrawal(id, client);
    if (!withdrawal || String(withdrawal.nasabah_user_id) !== String(actor.id)) {
      throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan.');
    }
    if (withdrawal.status !== WITHDRAWAL_STATUS.PENDING) {
      throw new HttpError(409, 'INVALID_STATE', 'Pencairan ini sudah diproses.');
    }
    const result = await refundWithdrawal(client, withdrawal, {
      status: WITHDRAWAL_STATUS.CANCELLED,
      actorId: actor.id,
    });
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'withdrawal_cancelled',
        entityType: 'withdrawal',
        entityId: withdrawal.id,
        details: { amount: Number(withdrawal.amount) },
      },
      client,
    );
    await notificationsService.notifyUnitManager(client, withdrawal.unit_id, {
      type: NOTIFICATION_TYPE.WITHDRAWAL_CANCELLED,
      title: 'Pengajuan pencairan dibatalkan',
      body: `${actor.display_name ?? 'Nasabah'} membatalkan pengajuan pencairan ${formatRupiah(withdrawal.amount)}.`,
      referenceType: 'withdrawal',
      referenceId: withdrawal.id,
    });
    return result;
  });
}

export async function rejectWithdrawal(actor, id, reason) {
  const unitId = requireUnit(actor);
  return withTransaction(async (client) => {
    const withdrawal = await transactionsRepository.lockWithdrawal(id, client);
    if (!withdrawal || String(withdrawal.unit_id) !== String(unitId)) {
      throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan di unit Anda.');
    }
    if (withdrawal.status !== WITHDRAWAL_STATUS.PENDING) {
      throw new HttpError(409, 'INVALID_STATE', 'Pencairan ini sudah diproses.');
    }

    const result = await refundWithdrawal(client, withdrawal, {
      status: WITHDRAWAL_STATUS.REJECTED,
      actorId: actor.id,
      rejectionReason: reason,
    });
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'withdrawal_rejected',
        entityType: 'withdrawal',
        entityId: withdrawal.id,
        details: { amount: Number(withdrawal.amount), reason },
      },
      client,
    );
    await notificationsService.notifyUser(client, {
      userId: withdrawal.nasabah_user_id,
      type: NOTIFICATION_TYPE.WITHDRAWAL_REJECTED,
      title: 'Pencairan ditolak',
      body: `Pencairan #${withdrawal.id} sebesar ${formatRupiah(withdrawal.amount)} ditolak. Alasan: ${reason}.`,
      referenceType: 'withdrawal',
      referenceId: withdrawal.id,
    });
    return result;
  });
}

export async function payWithdrawal(actor, id, { buffer, mimeType }) {
  const unitId = requireUnit(actor);
  if (!buffer || buffer.length === 0) {
    throw validationError([{ field: 'proof', message: 'Bukti transfer wajib diunggah.' }]);
  }
  const detectedMime = detectImageFormat(buffer);
  if (!detectedMime || detectedMime !== mimeType) {
    throw new HttpError(
      415,
      'UNSUPPORTED_IMAGE_TYPE',
      'Bukti transfer harus berupa gambar JPG, JPEG, atau PNG yang valid.',
    );
  }

  const existing = await transactionsRepository.findWithdrawalById(id);
  if (!existing || String(existing.unit_id) !== String(unitId)) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan di unit Anda.');
  }
  if (existing.status !== WITHDRAWAL_STATUS.PENDING) {
    throw new HttpError(409, 'INVALID_STATE', 'Pencairan ini sudah diproses.');
  }

  const filename = `${randomUUID()}.${extensionForMime(detectedMime)}`;
  const proofPath = await saveWithdrawalProof(filename, buffer);

  try {
    return await withTransaction(async (client) => {
      const withdrawal = await transactionsRepository.lockWithdrawal(id, client);
      if (!withdrawal || String(withdrawal.unit_id) !== String(unitId)) {
        throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan di unit Anda.');
      }
      if (withdrawal.status !== WITHDRAWAL_STATUS.PENDING) {
        throw new HttpError(409, 'INVALID_STATE', 'Pencairan ini sudah diproses.');
      }

      await transactionsRepository.updateWithdrawal(
        id,
        {
          status: WITHDRAWAL_STATUS.PAID,
          proofPath,
          processedAt: new Date(),
          processedBy: actor.id,
        },
        client,
      );
      await auditRepository.record(
        {
          actorUserId: actor.id,
          action: 'withdrawal_paid',
          entityType: 'withdrawal',
          entityId: id,
          details: { amount: Number(withdrawal.amount) },
        },
        client,
      );
      await notificationsService.notifyUser(client, {
        userId: withdrawal.nasabah_user_id,
        type: NOTIFICATION_TYPE.WITHDRAWAL_PAID,
        title: 'Pencairan dibayar',
        body: `Pencairan #${id} sebesar ${formatRupiah(withdrawal.amount)} telah dibayar.`,
        referenceType: 'withdrawal',
        referenceId: withdrawal.id,
      });
      return serializeWithdrawal(
        await transactionsRepository.findWithdrawalById(id, client),
      );
    });
  } catch (error) {
    await removeWithdrawalProof(proofPath);
    throw error;
  }
}

export async function reverseWithdrawal(actor, id, reason) {
  const unitId = requireUnit(actor);

  const existing = await transactionsRepository.findWithdrawalById(id);
  if (!existing || String(existing.unit_id) !== String(unitId)) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan di unit Anda.');
  }
  if (existing.status !== WITHDRAWAL_STATUS.PAID) {
    throw new HttpError(
      409,
      'INVALID_STATE',
      'Hanya pencairan berstatus dibayar yang dapat dikoreksi.',
    );
  }

  return withTransaction(async (client) => {
    const withdrawal = await transactionsRepository.lockWithdrawal(id, client);
    if (!withdrawal || String(withdrawal.unit_id) !== String(unitId)) {
      throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan di unit Anda.');
    }
    if (withdrawal.status !== WITHDRAWAL_STATUS.PAID) {
      throw new HttpError(
        409,
        'INVALID_STATE',
        'Hanya pencairan berstatus dibayar yang dapat dikoreksi.',
      );
    }

    const profile = await transactionsRepository.lockNasabahProfile(
      withdrawal.nasabah_user_id,
      client,
    );
    if (!profile) {
      throw new HttpError(404, 'NOT_FOUND', 'Profil nasabah tidak ditemukan.');
    }

    const amount = Number(withdrawal.amount);
    const balanceAfter = Number(profile.balance) + amount;

    await transactionsRepository.updateWithdrawal(
      id,
      {
        status: WITHDRAWAL_STATUS.REVERSED,
        reversalReason: reason,
        reversedAt: new Date(),
        reversedBy: actor.id,
      },
      client,
    );
    await transactionsRepository.insertBalanceEntry(
      {
        userId: withdrawal.nasabah_user_id,
        unitId: withdrawal.unit_id,
        entryType: BALANCE_ENTRY_TYPE.WITHDRAWAL_REVERSAL,
        amount,
        balanceAfter,
        referenceType: 'withdrawal',
        referenceId: withdrawal.id,
        description: `Koreksi pencairan #${withdrawal.id}: ${reason}`,
        createdBy: actor.id,
      },
      client,
    );
    await transactionsRepository.updateNasabahBalance(
      withdrawal.nasabah_user_id,
      balanceAfter,
      client,
    );
    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'withdrawal_reversed',
        entityType: 'withdrawal',
        entityId: withdrawal.id,
        details: { amount, reason },
      },
      client,
    );
    await notificationsService.notifyUser(client, {
      userId: withdrawal.nasabah_user_id,
      type: NOTIFICATION_TYPE.WITHDRAWAL_REVERSED,
      title: 'Pencairan dikoreksi',
      body: `Pencairan #${withdrawal.id} sebesar ${formatRupiah(amount)} dikoreksi dan saldo dikembalikan. Alasan: ${reason}.`,
      referenceType: 'withdrawal',
      referenceId: withdrawal.id,
    });

    return serializeWithdrawal(
      await transactionsRepository.findWithdrawalById(withdrawal.id, client),
    );
  });
}

export async function getWithdrawalProofPath(actor, id, scope) {
  const withdrawal = await transactionsRepository.findWithdrawalById(id);
  if (!withdrawal) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan.');
  }
  if (scope === 'manager') {
    requireUnit(actor);
    if (String(withdrawal.unit_id) !== String(actor.unit_id)) {
      throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan di unit Anda.');
    }
  } else if (String(withdrawal.nasabah_user_id) !== String(actor.id)) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan.');
  }
  if (!withdrawal.proof_path) {
    throw new HttpError(404, 'NOT_FOUND', 'Bukti transfer belum tersedia.');
  }
  return resolveWithdrawalProof(withdrawal.proof_path);
}

export async function listNasabahLedger(actor, filters) {
  const paging = pagination(filters.page, filters.limit);
  const { total, rows } = await transactionsRepository.listBalanceEntries({
    userId: actor.id,
    entryType: filters.entry_type,
    limit: paging.limit,
    offset: paging.offset,
  });
  return {
    rows: rows.map((row) => ({ ...row, amount: Number(row.amount), balance_after: Number(row.balance_after) })),
    meta: { page: paging.page, limit: paging.limit, total },
  };
}

export async function getUnitTransactionSummary(unitId) {
  const summary = await transactionsRepository.getTransactionSummary(unitId);
  return {
    deposit_count: summary.deposit_count,
    deposit_amount: Number(summary.deposit_amount),
    deposit_weight_kg: Number(summary.deposit_weight),
    pending_withdrawals: summary.pending_withdrawals,
    pending_withdrawal_amount: Number(summary.pending_withdrawal_amount),
    paid_withdrawal_amount: Number(summary.paid_withdrawal_amount),
  };
}



function validateReportRange(dateFrom, dateTo) {
  if (dateFrom && dateTo && new Date(dateFrom) > new Date(dateTo)) {
    throw validationError([
      { field: 'date_to', message: 'Tanggal akhir tidak boleh lebih awal dari tanggal mulai.' },
    ]);
  }
}

export async function getUnitReport(actor, { dateFrom, dateTo }) {
  const unitId = requireUnit(actor);
  validateReportRange(dateFrom, dateTo);

  const [deposits, withdrawals, nasabahRows] = await Promise.all([
    transactionsRepository.getDepositReportSummary({ unitId, dateFrom, dateTo }),
    transactionsRepository.getWithdrawalReportSummary({ unitId, dateFrom, dateTo }),
    transactionsRepository.getNasabahReport({ unitId, dateFrom, dateTo }),
  ]);

  const nasabah = nasabahRows.map((row) => ({
    id: Number(row.id),
    display_name: row.display_name,
    phone: row.phone,
    status: row.status,
    balance: Number(row.balance),
    deposit_count: row.deposit_count,
    deposit_amount: Number(row.deposit_amount),
    deposit_weight_kg: Number(row.deposit_weight),
    voided_deposit_count: row.voided_deposit_count,
    paid_withdrawal_count: row.paid_withdrawal_count,
    paid_withdrawal_amount: Number(row.paid_withdrawal_amount),
    pending_withdrawal_count: row.pending_withdrawal_count,
    pending_withdrawal_amount: Number(row.pending_withdrawal_amount),
  }));

  return {
    summary: {
      unit_id: Number(unitId),
      unit_name: actor.unit_name ?? null,
      date_from: dateFrom ?? null,
      date_to: dateTo ?? null,
      deposit_count: deposits.deposit_count,
      deposit_amount: Number(deposits.deposit_amount),
      deposit_weight_kg: Number(deposits.deposit_weight),
      voided_deposit_count: deposits.voided_deposit_count,
      voided_deposit_amount: Number(deposits.voided_deposit_amount),
      paid_withdrawal_count: withdrawals.paid_withdrawal_count,
      paid_withdrawal_amount: Number(withdrawals.paid_withdrawal_amount),
      pending_withdrawal_count: withdrawals.pending_withdrawal_count,
      pending_withdrawal_amount: Number(withdrawals.pending_withdrawal_amount),
      rejected_withdrawal_count: withdrawals.rejected_withdrawal_count,
      cancelled_withdrawal_count: withdrawals.cancelled_withdrawal_count,
      reversed_withdrawal_count: withdrawals.reversed_withdrawal_count,
      reversed_withdrawal_amount: Number(withdrawals.reversed_withdrawal_amount),
      nasabah_count: nasabah.length,
      total_balance: nasabah.reduce((total, row) => total + row.balance, 0),
    },
    nasabah,
  };
}

export async function exportUnitReport(actor, { type, dateFrom, dateTo }) {
  const unitId = requireUnit(actor);
  validateReportRange(dateFrom, dateTo);

  const suffix = `${dateFrom ?? 'awal'}-${dateTo ?? 'akhir'}`;
  let filename;
  let csv;

  if (type === 'deposits') {
    const rows = await transactionsRepository.listDepositReportRows({ unitId, dateFrom, dateTo });
    filename = `laporan-setoran-unit-${unitId}-${suffix}.csv`;
    csv = rowsToCsv(
      [
        { key: 'tanggal', label: 'Tanggal' },
        { key: 'nasabah', label: 'Nasabah' },
        { key: 'telepon', label: 'Telepon' },
        { key: 'status', label: 'Status' },
        { key: 'berat_kg', label: 'Berat (kg)' },
        { key: 'total_rupiah', label: 'Total (Rp)' },
        { key: 'catatan', label: 'Catatan' },
        { key: 'alasan_pembatalan', label: 'Alasan Pembatalan' },
      ],
      rows.map((row) => ({
        tanggal: formatReportDate(row.deposited_at),
        nasabah: row.nasabah_name,
        telepon: row.nasabah_phone,
        status: DEPOSIT_STATUS_LABELS[row.status] ?? row.status,
        berat_kg: row.total_weight_kg,
        total_rupiah: row.total_amount,
        catatan: row.note,
        alasan_pembatalan: row.void_reason,
      })),
    );
  } else if (type === 'withdrawals') {
    const rows = await transactionsRepository.listWithdrawalReportRows({ unitId, dateFrom, dateTo });
    filename = `laporan-pencairan-unit-${unitId}-${suffix}.csv`;
    csv = rowsToCsv(
      [
        { key: 'tanggal', label: 'Tanggal Pengajuan' },
        { key: 'nasabah', label: 'Nasabah' },
        { key: 'telepon', label: 'Telepon' },
        { key: 'bank', label: 'Bank' },
        { key: 'nomor_rekening', label: 'Nomor Rekening' },
        { key: 'pemilik', label: 'Pemilik Rekening' },
        { key: 'jumlah_rupiah', label: 'Jumlah (Rp)' },
        { key: 'status', label: 'Status' },
        { key: 'diproses_pada', label: 'Diproses Pada' },
        { key: 'alasan_penolakan', label: 'Alasan Penolakan' },
        { key: 'alasan_koreksi', label: 'Alasan Koreksi' },
      ],
      rows.map((row) => ({
        tanggal: formatReportDate(row.requested_at),
        nasabah: row.nasabah_name,
        telepon: row.nasabah_phone,
        bank: row.bank_name,
        nomor_rekening: row.account_number,
        pemilik: row.account_holder,
        jumlah_rupiah: row.amount,
        status: WITHDRAWAL_STATUS_LABELS[row.status] ?? row.status,
        diproses_pada: formatReportDate(row.processed_at),
        alasan_penolakan: row.rejection_reason,
        alasan_koreksi: row.reversal_reason,
      })),
    );
  } else if (type === 'nasabah') {
    const rows = await transactionsRepository.getNasabahReport({ unitId, dateFrom, dateTo });
    filename = `laporan-nasabah-unit-${unitId}-${suffix}.csv`;
    csv = rowsToCsv(
      [
        { key: 'nasabah', label: 'Nasabah' },
        { key: 'telepon', label: 'Telepon' },
        { key: 'status', label: 'Status Akun' },
        { key: 'saldo_rupiah', label: 'Saldo (Rp)' },
        { key: 'setoran_count', label: 'Jumlah Setoran' },
        { key: 'setoran_amount', label: 'Nilai Setoran (Rp)' },
        { key: 'setoran_weight', label: 'Berat Setoran (kg)' },
        { key: 'voided_count', label: 'Setoran Dibatalkan' },
        { key: 'pencairan_count', label: 'Pencairan Dibayar' },
        { key: 'pencairan_amount', label: 'Nilai Pencairan (Rp)' },
        { key: 'pending_count', label: 'Pencairan Menunggu' },
      ],
      rows.map((row) => ({
        nasabah: row.display_name,
        telepon: row.phone,
        status: row.status,
        saldo_rupiah: row.balance,
        setoran_count: row.deposit_count,
        setoran_amount: row.deposit_amount,
        setoran_weight: row.deposit_weight,
        voided_count: row.voided_deposit_count,
        pencairan_count: row.paid_withdrawal_count,
        pencairan_amount: row.paid_withdrawal_amount,
        pending_count: row.pending_withdrawal_count,
      })),
    );
  } else {
    throw validationError([{ field: 'type', message: 'Jenis laporan tidak valid.' }]);
  }

  return { filename, csv };
}



