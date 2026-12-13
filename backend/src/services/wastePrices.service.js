import { HttpError, validationError } from '../utils/httpError.js';
import { withTransaction } from '../database/transaction.js';
import {
  DEPOSIT_CONDITION_LABELS,
  DEPOSIT_CONDITION_VALUES,
} from '../constants/transactions.js';
import { NOTIFICATION_TYPE } from '../constants/notifications.js';
import { isValidIsoDate, jakartaDateString } from '../utils/date.js';
import { formatRupiah } from '../utils/currency.js';
import * as repository from '../repositories/wastePrices.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import * as notificationsService from './notifications.service.js';

const PRICE_UNIT = 'kg';
const MAX_PRICE = 1_000_000_000;
const MAX_NOTES_LENGTH = 500;
const MAX_NEWS_LIMIT = 50;
const DEFAULT_NEWS_LIMIT = 20;

export const PRICE_TYPE = {
  BUY: 'buy',
  SELL: 'sell',
};

function serializePrice(row) {
  return {
    ...row,
    price_reference_id: row.price_reference_id === null ? null : Number(row.price_reference_id),
    waste_class_id: Number(row.waste_class_id),
    price: row.price === null ? null : Number(row.price),
  };
}

function serializeNews(row) {
  const price = Number(row.price);
  const previousPrice = row.previous_price === null ? null : Number(row.previous_price);
  const changeAmount = previousPrice === null ? null : price - previousPrice;
  return {
    ...row,
    price_reference_id: Number(row.price_reference_id),
    waste_class_id: Number(row.waste_class_id),
    price,
    previous_price: previousPrice,
    change_amount: changeAmount,
    change_percentage:
      previousPrice === null || previousPrice === 0
        ? null
        : Math.round((changeAmount / previousPrice) * 10000) / 100,
  };
}

function normalizeDate(value, field = 'date') {
  const date =
    value === null || value === undefined
      ? jakartaDateString()
      : value instanceof Date
        ? jakartaDateString(value)
        : value;
  if (!isValidIsoDate(date)) {
    throw validationError([{ field, message: `${field} harus tanggal valid YYYY-MM-DD.` }]);
  }
  return date;
}

function normalizePricePayload(payload) {
  const wasteClassId = Number(payload.waste_class_id);
  if (!Number.isInteger(wasteClassId) || wasteClassId <= 0) {
    throw validationError([{ field: 'waste_class_id', message: 'Kelas sampah wajib dipilih.' }]);
  }
  if (!DEPOSIT_CONDITION_VALUES.includes(payload.condition)) {
    throw validationError([{ field: 'condition', message: 'Kondisi sampah tidak valid.' }]);
  }
  const price = Number(payload.price);
  if (!Number.isInteger(price) || price <= 0 || price > MAX_PRICE) {
    throw validationError([
      { field: 'price', message: `Harga harus bilangan bulat antara 1 dan ${MAX_PRICE}.` },
    ]);
  }
  if (!isValidIsoDate(payload.effective_from)) {
    throw validationError([
      { field: 'effective_from', message: 'effective_from harus tanggal valid YYYY-MM-DD.' },
    ]);
  }
  const notes =
    payload.notes === null || payload.notes === undefined
      ? null
      : String(payload.notes).trim() || null;
  if (notes && notes.length > MAX_NOTES_LENGTH) {
    throw validationError([
      { field: 'notes', message: `Catatan maksimal ${MAX_NOTES_LENGTH} karakter.` },
    ]);
  }
  return {
    wasteClassId,
    condition: payload.condition,
    price,
    effectiveFrom: payload.effective_from,
    notes,
  };
}

export function resolveBusinessDate(value) {
  const date =
    value === null || value === undefined ? jakartaDateString() : jakartaDateString(value);
  if (!isValidIsoDate(date)) {
    throw validationError([
      { field: 'deposited_at', message: 'deposited_at bukan tanggal yang valid.' },
    ]);
  }
  return date;
}

export async function getPriceMap(date, client, priceType = PRICE_TYPE.BUY) {
  const businessDate = normalizeDate(date);
  const rows =
    priceType === PRICE_TYPE.SELL
      ? await repository.findCurrentSellPrices(businessDate, client)
      : await repository.findCurrentPrices(businessDate, client);
  return new Map(
    rows.map((row) => [
      `${row.waste_class_id}:${row.condition}`,
      {
        priceReferenceId: Number(row.price_reference_id),
        price: Number(row.price),
        effectiveFrom: row.effective_from,
        unit: row.unit,
      },
    ]),
  );
}

export function getSellPriceMap(date, client) {
  return getPriceMap(date, client, PRICE_TYPE.SELL);
}

async function listPrices(date, priceType) {
  const businessDate = normalizeDate(date);
  const rows =
    priceType === PRICE_TYPE.SELL
      ? await repository.findCurrentSellMatrix(businessDate)
      : await repository.findCurrentMatrix(businessDate);
  return {
    date: businessDate,
    prices: rows.map(serializePrice),
  };
}

export async function listAdminPrices(date) {
  return listPrices(date, PRICE_TYPE.BUY);
}

export async function listAdminSellPrices(date) {
  return listPrices(date, PRICE_TYPE.SELL);
}

export async function listUnitPrices(date) {
  const businessDate = normalizeDate(date);
  const rows = await repository.findCurrentPrices(businessDate);
  return {
    date: businessDate,
    prices: rows.map(serializePrice),
  };
}

export async function listPriceNews(limit) {
  const parsedLimit =
    limit === null || limit === undefined || limit === '' ? NaN : Number(limit);
  const safeLimit = Number.isInteger(parsedLimit)
    ? Math.min(MAX_NEWS_LIMIT, Math.max(1, parsedLimit))
    : DEFAULT_NEWS_LIMIT;
  const rows = await repository.findRecentNews(safeLimit);
  return { news: rows.map(serializeNews) };
}

async function getPriceHistory({ wasteClassId, condition }, priceType) {
  const id = Number(wasteClassId);
  if (!Number.isInteger(id) || id <= 0) {
    throw validationError([{ field: 'waste_class_id', message: 'Kelas sampah tidak valid.' }]);
  }
  if (!DEPOSIT_CONDITION_VALUES.includes(condition)) {
    throw validationError([{ field: 'condition', message: 'Kondisi sampah tidak valid.' }]);
  }
  const rows =
    priceType === PRICE_TYPE.SELL
      ? await repository.findSellHistory(id, condition)
      : await repository.findHistory(id, condition);
  return rows.map((row) => ({
    ...row,
    price_reference_id: Number(row.price_reference_id),
    waste_class_id: Number(row.waste_class_id),
    price: Number(row.price),
  }));
}

export function getHistory(filters) {
  return getPriceHistory(filters, PRICE_TYPE.BUY);
}

export function getSellHistory(filters) {
  return getPriceHistory(filters, PRICE_TYPE.SELL);
}

async function createPriceVersion(actor, payload, priceType) {
  const normalized = normalizePricePayload(payload);
  const isBuy = priceType === PRICE_TYPE.BUY;

  return withTransaction(async (client) => {
    const wasteClass = await repository.lockWasteClass(normalized.wasteClassId, client);
    if (!wasteClass) {
      throw new HttpError(404, 'NOT_FOUND', 'Kelas sampah tidak ditemukan.');
    }

    const existing = isBuy
      ? await repository.findPriceAtDate(
          normalized.wasteClassId,
          normalized.condition,
          normalized.effectiveFrom,
          client,
        )
      : await repository.findSellPriceAtDate(
          normalized.wasteClassId,
          normalized.condition,
          normalized.effectiveFrom,
          client,
        );
    if (existing) {
      throw new HttpError(
        409,
        'CONFLICT',
        'Harga untuk material, kondisi, dan tanggal tersebut sudah ada.',
      );
    }

    const previous = isBuy
      ? await repository.findPriceBeforeDate(
          normalized.wasteClassId,
          normalized.condition,
          normalized.effectiveFrom,
          client,
        )
      : await repository.findSellPriceBeforeDate(
          normalized.wasteClassId,
          normalized.condition,
          normalized.effectiveFrom,
          client,
        );

    const pricePayload = {
      wasteClassId: normalized.wasteClassId,
      condition: normalized.condition,
      unit: PRICE_UNIT,
      price: normalized.price,
      effectiveFrom: normalized.effectiveFrom,
      notes: normalized.notes,
      createdBy: actor.id,
    };
    const created = isBuy
      ? await repository.createPrice(pricePayload, client)
      : await repository.createSellPrice(pricePayload, client);

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: isBuy ? 'waste_price_created' : 'waste_sell_price_created',
        entityType: isBuy ? 'waste_price' : 'waste_sell_price',
        entityId: created.id,
        details: {
          waste_class_id: normalized.wasteClassId,
          waste_class_name: wasteClass.display_name,
          condition: normalized.condition,
          unit: PRICE_UNIT,
          price: normalized.price,
          effective_from: normalized.effectiveFrom,
          previous_price: previous ? Number(previous.price) : null,
          previous_effective_from: previous ? previous.effective_from : null,
          notes: normalized.notes,
        },
      },
      client,
    );

    if (isBuy && previous) {
      const notificationPayload = {
        type: NOTIFICATION_TYPE.WASTE_PRICE_UPDATED,
        title: 'Harga acuan diperbarui',
        body: `Harga ${wasteClass.display_name} kondisi ${DEPOSIT_CONDITION_LABELS[normalized.condition]} berubah dari ${formatRupiah(previous.price)} menjadi ${formatRupiah(normalized.price)}/kg berlaku ${normalized.effectiveFrom}.`,
        referenceType: 'waste_price',
        referenceId: created.id,
      };
      await notificationsService.notifyActiveUnitManagers(client, notificationPayload);
      await notificationsService.notifyActiveNasabah(client, notificationPayload, {
        sendEmail: false,
      });
    }

    return serializePrice({
      price_reference_id: created.id,
      waste_class_id: normalized.wasteClassId,
      class_code: wasteClass.class_code,
      class_name: wasteClass.class_name,
      display_name: wasteClass.display_name,
      category: wasteClass.category,
      condition: normalized.condition,
      unit: PRICE_UNIT,
      price: normalized.price,
      effective_from: normalized.effectiveFrom,
      notes: normalized.notes,
    });
  });
}

export function createPrice(actor, payload) {
  return createPriceVersion(actor, payload, PRICE_TYPE.BUY);
}

export function createSellPrice(actor, payload) {
  return createPriceVersion(actor, payload, PRICE_TYPE.SELL);
}
