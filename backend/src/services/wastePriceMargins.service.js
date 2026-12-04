import { validationError } from '../utils/httpError.js';
import { isValidIsoDate, jakartaDateString } from '../utils/date.js';
import * as wastePricesRepository from '../repositories/wastePrices.repository.js';
import * as marginsRepository from '../repositories/wastePriceMargins.repository.js';

function normalizeDate(value, field, fallback = null) {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  if (!isValidIsoDate(value)) {
    throw validationError([{ field, message: `${field} harus tanggal valid YYYY-MM-DD.` }]);
  }
  return value;
}

function roundPercentage(value) {
  return Math.round(value * 100) / 100;
}

function numberOrNull(value) {
  return value === null || value === undefined ? null : Number(value);
}

function serializeRealized(row) {
  return {
    item_count: Number(row.item_count ?? 0),
    total_weight_kg: Number(row.total_weight_kg ?? 0),
    margin_weight_kg: numberOrNull(row.margin_weight_kg),
    buy_amount: numberOrNull(row.buy_amount),
    sell_amount: numberOrNull(row.sell_amount),
    margin_amount: numberOrNull(row.margin_amount),
  };
}

function emptyRealized() {
  return {
    item_count: 0,
    total_weight_kg: 0,
    margin_weight_kg: null,
    buy_amount: null,
    sell_amount: null,
    margin_amount: null,
  };
}

export async function getMarginDashboard({ unitId = null, date, dateFrom, dateTo }) {
  const businessDate = normalizeDate(date, 'date') ?? jakartaDateString();
  const rangeFrom = normalizeDate(dateFrom, 'date_from');
  const rangeTo = normalizeDate(dateTo, 'date_to');
  if (rangeFrom && rangeTo && rangeFrom > rangeTo) {
    throw validationError([
      { field: 'date_to', message: 'Tanggal akhir tidak boleh lebih awal dari tanggal mulai.' },
    ]);
  }

  const [buyRows, sellRows, realizedRows, realizedSummary] = await Promise.all([
    wastePricesRepository.findCurrentMatrix(businessDate),
    wastePricesRepository.findCurrentSellMatrix(businessDate),
    marginsRepository.findRealizedMarginByMaterial({
      unitId,
      dateFrom: rangeFrom,
      dateTo: rangeTo,
    }),
    marginsRepository.findRealizedMarginSummary({
      unitId,
      dateFrom: rangeFrom,
      dateTo: rangeTo,
    }),
  ]);

  const sellByKey = new Map(
    sellRows.map((row) => [`${row.waste_class_id}:${row.condition}`, row]),
  );
  const realizedByKey = new Map(
    realizedRows.map((row) => [`${row.waste_class_id}:${row.condition}`, row]),
  );

  let buyPriceCount = 0;
  let sellPriceCount = 0;
  let bothPriceCount = 0;
  let marginPerKgTotal = 0;

  const margins = buyRows.map((row) => {
    const key = `${row.waste_class_id}:${row.condition}`;
    const sellRow = sellByKey.get(key) ?? null;
    const buyPrice = row.price === null ? null : Number(row.price);
    const sellPrice = sellRow?.price === null || sellRow?.price === undefined
      ? null
      : Number(sellRow.price);
    const hasBoth = buyPrice !== null && sellPrice !== null;
    const marginPerKg = hasBoth ? sellPrice - buyPrice : null;
    const marginPercentage =
      hasBoth && buyPrice > 0 ? roundPercentage((marginPerKg / buyPrice) * 100) : null;

    if (buyPrice !== null) {
      buyPriceCount += 1;
    }
    if (sellPrice !== null) {
      sellPriceCount += 1;
    }
    if (hasBoth) {
      bothPriceCount += 1;
      marginPerKgTotal += marginPerKg;
    }

    const realizedRow = realizedByKey.get(key);

    return {
      waste_class_id: Number(row.waste_class_id),
      class_code: row.class_code,
      class_name: row.class_name,
      display_name: row.display_name,
      category: row.category,
      condition: row.condition,
      buy_price: buyPrice,
      buy_effective_from: row.effective_from ?? null,
      sell_price: sellPrice,
      sell_effective_from: sellRow?.effective_from ?? null,
      margin_per_kg: marginPerKg,
      margin_percentage: marginPercentage,
      realized: realizedRow ? serializeRealized(realizedRow) : emptyRealized(),
    };
  });

  const averageMarginPerKg =
    bothPriceCount === 0 ? null : Math.round((marginPerKgTotal / bothPriceCount) * 100) / 100;

  return {
    date: businessDate,
    date_from: rangeFrom,
    date_to: rangeTo,
    unit_id: unitId === null ? null : Number(unitId),
    summary: {
      combination_count: margins.length,
      buy_price_count: buyPriceCount,
      sell_price_count: sellPriceCount,
      both_price_count: bothPriceCount,
      missing_buy_count: margins.length - buyPriceCount,
      missing_sell_count: margins.length - sellPriceCount,
      average_margin_per_kg: averageMarginPerKg,
      realized: {
        deposit_count: Number(realizedSummary.deposit_count ?? 0),
        deposit_with_margin_count: Number(realizedSummary.deposit_with_margin_count ?? 0),
        deposit_without_margin_count: Number(realizedSummary.deposit_without_margin_count ?? 0),
        buy_amount: numberOrNull(realizedSummary.buy_amount),
        sell_amount: numberOrNull(realizedSummary.sell_amount),
        margin_amount: numberOrNull(realizedSummary.margin_amount),
        points: Number(realizedSummary.points ?? 0),
      },
    },
    margins,
  };
}
