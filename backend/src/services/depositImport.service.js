import { env } from '../config/env.js';
import { parseCsv } from '../database/lib/csv.js';
import { NASABAH_STATUS, ROLES } from '../constants/roles.js';
import { DEPOSIT_CONDITION_VALUES } from '../constants/transactions.js';
import { HttpError, validationError } from '../utils/httpError.js';
import { jakartaDateString } from '../utils/date.js';
import * as nasabahRepository from '../repositories/nasabah.repository.js';
import * as wasteClassesRepository from '../repositories/wasteClasses.repository.js';
import { createDepositsBulk, resolveDepositItems } from './transactions.service.js';

const COLUMN_ALIASES = {
  telepon: ['telepon', 'phone', 'nomor_hp', 'no_hp'],
  tanggal: ['tanggal', 'tanggal_setoran', 'deposited_at'],
  material: ['material', 'kelas_sampah', 'waste_class'],
  kondisi: ['kondisi', 'condition'],
  berat_kg: ['berat_kg', 'berat', 'weight_kg'],
  harga_per_kg: ['harga_per_kg', 'harga', 'unit_price'],
  catatan: ['catatan', 'note'],
};

const REQUIRED_COLUMNS = ['telepon', 'material', 'berat_kg'];

const CONDITION_ALIASES = {
  bersih: 'clean',
  clean: 'clean',
  campur: 'mixed',
  mixed: 'mixed',
  kotor: 'contaminated',
  contaminated: 'contaminated',
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(T.*)?$/;
const MAX_REPORTED_ERRORS = 50;

function normalizeHeader(value) {
  return String(value).trim().toLowerCase().replace(/\s+/g, '_');
}

function mapColumns(headerRow) {
  const normalized = headerRow.map(normalizeHeader);
  const mapping = {};
  for (const [column, aliases] of Object.entries(COLUMN_ALIASES)) {
    const index = normalized.findIndex((value) => aliases.includes(value));
    mapping[column] = index;
  }
  return mapping;
}

function phoneVariants(value) {
  const cleaned = String(value).replace(/[\s-]/g, '');
  const digits = cleaned.replace(/^\+/, '');
  const local = digits.startsWith('62') ? `0${digits.slice(2)}` : digits;
  const national = local.startsWith('0') ? `62${local.slice(1)}` : local;
  return [...new Set([cleaned, digits, local, national, `+${national}`])].filter(Boolean);
}

function parseNumber(value) {
  const text = String(value).trim().replace(/\s/g, '');
  if (text === '') {
    return null;
  }
  const number = Number(text.replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}

function todayIsoDate() {
  return jakartaDateString();
}

function resolveDepositDate(value) {
  if (!value) {
    return { iso: `${todayIsoDate()}T00:00:00.000Z` };
  }
  if (!DATE_PATTERN.test(value)) {
    return { error: 'tanggal harus berformat YYYY-MM-DD atau ISO 8601.' };
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { error: 'tanggal tidak valid.' };
  }
  return { iso: parsed.toISOString() };
}

function collectRows(csvText) {
  const parsed = parseCsv(csvText);
  if (parsed.length === 0) {
    throw validationError([{ field: 'file', message: 'Berkas CSV kosong.' }]);
  }
  const [headerRow, ...dataRows] = parsed;
  const mapping = mapColumns(headerRow);
  const missing = REQUIRED_COLUMNS.filter((column) => mapping[column] === -1);
  if (missing.length > 0) {
    throw validationError([
      {
        field: 'header',
        message: `Kolom wajib tidak ditemukan: ${missing.join(', ')}.`,
      },
    ]);
  }
  if (dataRows.length === 0) {
    throw validationError([{ field: 'file', message: 'Berkas CSV tidak berisi baris data.' }]);
  }
  if (dataRows.length > env.depositImportMaxRows) {
    throw validationError([
      {
        field: 'file',
        message: `Maksimal ${env.depositImportMaxRows} baris data per impor.`,
      },
    ]);
  }
  return { mapping, dataRows };
}

function cell(row, index) {
  if (index === -1) {
    return '';
  }
  return (row[index] ?? '').trim();
}

function buildGroups({ mapping, dataRows }) {
  const errors = [];
  const groups = new Map();

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2;
    const phone = cell(row, mapping.telepon);
    const material = cell(row, mapping.material);
    const conditionText = cell(row, mapping.kondisi).toLowerCase();
    const weight = parseNumber(cell(row, mapping.berat_kg));
    const priceText = cell(row, mapping.harga_per_kg);
    const providedPrice = priceText === '' ? null : parseNumber(priceText);
    const note = cell(row, mapping.catatan);
    const date = resolveDepositDate(cell(row, mapping.tanggal));

    if (!phone) {
      errors.push({ field: `baris ${rowNumber}`, message: 'telepon wajib diisi.' });
    }
    if (!material) {
      errors.push({ field: `baris ${rowNumber}`, message: 'material wajib diisi.' });
    }
    if (weight === null || weight <= 0) {
      errors.push({
        field: `baris ${rowNumber}`,
        message: 'berat_kg harus berupa angka lebih dari 0.',
      });
    }
    if (
      priceText !== '' &&
      (providedPrice === null || !Number.isInteger(providedPrice) || providedPrice <= 0)
    ) {
      errors.push({
        field: `baris ${rowNumber}`,
        message: 'harga_per_kg opsional dan harus berupa bilangan bulat positif.',
      });
    }
    if (note.length > 500) {
      errors.push({
        field: `baris ${rowNumber}`,
        message: 'catatan maksimal 500 karakter.',
      });
    }
    if (date.error) {
      errors.push({ field: `baris ${rowNumber}`, message: date.error });
    }

    const condition = conditionText === '' ? 'clean' : CONDITION_ALIASES[conditionText];
    if (!condition || !DEPOSIT_CONDITION_VALUES.includes(condition)) {
      errors.push({
        field: `baris ${rowNumber}`,
        message: 'kondisi harus bersih, campur, atau kotor.',
      });
    }

    if (errors.some((error) => error.field === `baris ${rowNumber}`)) {
      return;
    }

    const phoneKey = phoneVariants(phone).find((variant) => variant.startsWith('0')) ?? phone;
    const key = `${phoneKey}|${date.iso}|${note}`;
    const existing = groups.get(key);
    if (existing) {
      existing.items.push({
        rowNumber,
        material,
        condition,
        weight_kg: weight,
        provided_price: providedPrice,
      });
      return;
    }
    groups.set(key, {
      rowNumber,
      phone,
      deposited_at: date.iso,
      note: note || null,
      items: [
        {
          rowNumber,
          material,
          condition,
          weight_kg: weight,
          provided_price: providedPrice,
        },
      ],
    });
  });

  return { groups: [...groups.values()], errors };
}

async function resolveReferences(actor, groups) {
  const phones = [...new Set(groups.flatMap((group) => phoneVariants(group.phone)))];
  const materials = [...new Set(groups.flatMap((group) => group.items.map((item) => item.material)))];
  const [nasabahRows, classRows] = await Promise.all([
    nasabahRepository.findNasabahByPhonesInUnit(actor.unit_id, phones),
    wasteClassesRepository.findByCodesOrNames(materials),
  ]);

  const nasabahByPhone = new Map();
  for (const row of nasabahRows) {
    for (const variant of phoneVariants(row.phone)) {
      nasabahByPhone.set(variant, row);
    }
  }
  const classByTerm = new Map();
  for (const row of classRows) {
    classByTerm.set(row.class_code.trim().toLowerCase(), row);
    classByTerm.set(row.display_name.trim().toLowerCase(), row);
  }

  const errors = [];
  const resolved = [];

  for (const group of groups) {
    const nasabah = phoneVariants(group.phone)
      .map((variant) => nasabahByPhone.get(variant))
      .find(Boolean);

    if (!nasabah) {
      errors.push({
        field: `baris ${group.rowNumber}`,
        message: 'nasabah dengan nomor HP tersebut tidak ditemukan di unit Anda.',
      });
      continue;
    }
    if (nasabah.role !== ROLES.NASABAH || !nasabah.is_active) {
      errors.push({
        field: `baris ${group.rowNumber}`,
        message: 'akun bukan nasabah aktif.',
      });
      continue;
    }
    if (nasabah.status !== NASABAH_STATUS.ACTIVE) {
      errors.push({
        field: `baris ${group.rowNumber}`,
        message: 'nasabah belum diverifikasi atau sedang ditangguhkan.',
      });
      continue;
    }

    const items = [];
    let groupValid = true;
    for (const item of group.items) {
      const wasteClass = classByTerm.get(item.material.trim().toLowerCase());
      if (!wasteClass) {
        errors.push({
          field: `baris ${item.rowNumber}`,
          message: `material "${item.material}" tidak dikenali.`,
        });
        groupValid = false;
        continue;
      }
      items.push({ item, wasteClass });
    }

    if (!groupValid) {
      continue;
    }

    resolved.push({ group, nasabah, items });
  }

  return { resolved, errors };
}

function roundWeight(value) {
  return Math.round(value * 1000) / 1000;
}

function toPayloads(priced) {
  return priced.map(({ group, nasabah, normalized }) => ({
    nasabah_user_id: nasabah.id,
    deposited_at: group.deposited_at,
    note: group.note,
    items: normalized.items.map((item) => ({
      waste_class_id: item.wasteClassId,
      condition: item.condition,
      weight_kg: Number(item.weightKg),
    })),
  }));
}

function buildPreview(priced) {
  const deposits = priced.map(({ group, nasabah, items, normalized }) => {
    const previewItems = normalized.items.map((pricedItem, index) => {
      const source = items[index];
      return {
        row_number: source.item.rowNumber,
        material: source.item.material,
        waste_class_id: pricedItem.wasteClassId,
        waste_class_code: source.wasteClass.class_code,
        waste_class_name: source.wasteClass.display_name,
        condition: pricedItem.condition,
        weight_kg: Number(pricedItem.weightKg),
        unit_price: pricedItem.unitPrice,
        price_effective_from: pricedItem.priceEffectiveFrom,
        amount: pricedItem.amount,
      };
    });
    const totalWeight = previewItems.reduce((total, item) => total + item.weight_kg, 0);
    const totalAmount = previewItems.reduce((total, item) => total + item.amount, 0);
    return {
      row_number: group.rowNumber,
      nasabah_user_id: nasabah.id,
      nasabah_name: nasabah.display_name,
      nasabah_phone: nasabah.phone,
      deposited_at: group.deposited_at,
      note: group.note,
      item_count: previewItems.length,
      total_weight_kg: roundWeight(totalWeight),
      total_amount: totalAmount,
      items: previewItems,
    };
  });

  return {
    deposits,
    summary: {
      deposit_count: deposits.length,
      item_count: deposits.reduce((total, deposit) => total + deposit.item_count, 0),
      total_weight_kg: roundWeight(
        deposits.reduce((total, deposit) => total + deposit.total_weight_kg, 0),
      ),
      total_amount: deposits.reduce((total, deposit) => total + deposit.total_amount, 0),
      nasabah_count: new Set(deposits.map((deposit) => deposit.nasabah_user_id)).size,
    },
  };
}

async function resolvePricing(resolved) {
  const priced = [];
  const errors = [];

  for (const entry of resolved) {
    const items = entry.items.map(({ item, wasteClass }) => ({
      waste_class_id: wasteClass.id,
      condition: item.condition,
      weight_kg: item.weight_kg,
    }));

    try {
      const normalized = await resolveDepositItems(items, entry.group.deposited_at);
      let mismatch = false;

      normalized.items.forEach((pricedItem, index) => {
        const source = entry.items[index].item;
        if (source.provided_price !== null && source.provided_price !== pricedItem.unitPrice) {
          errors.push({
            field: `baris ${source.rowNumber}`,
            message: `harga_per_kg ${source.provided_price} berbeda dengan harga acuan ${pricedItem.unitPrice}.`,
          });
          mismatch = true;
        }
      });

      if (!mismatch) {
        priced.push({ ...entry, normalized });
      }
    } catch (error) {
      if (error.code !== 'PRICE_UNAVAILABLE') {
        throw error;
      }
      for (const detail of error.details ?? []) {
        const match = /^items\[(\d+)\]$/.exec(detail.field);
        const source = entry.items[Number(match?.[1])]?.item;
        errors.push({
          field: `baris ${source?.rowNumber ?? entry.group.rowNumber}`,
          message: detail.message,
        });
      }
    }
  }

  return { priced, errors };
}

function decodeCsv(buffer) {
  if (!buffer || buffer.length === 0) {
    throw validationError([{ field: 'file', message: 'Berkas CSV wajib diunggah.' }]);
  }
  if (buffer.includes(0)) {
    throw new HttpError(
      415,
      'UNSUPPORTED_FILE_TYPE',
      'Berkas impor harus berupa teks CSV, bukan berkas biner.',
    );
  }
  return buffer.toString('utf8');
}

export async function previewDeposits(actor, buffer) {
  if (!actor.unit_id) {
    throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
  }

  const csvText = decodeCsv(buffer);
  const { groups, errors: formatErrors } = buildGroups(collectRows(csvText));

  let priced = [];
  let referenceErrors = [];
  let priceErrors = [];
  if (groups.length > 0) {
    const result = await resolveReferences(actor, groups);
    referenceErrors = result.errors;
    if (result.resolved.length > 0) {
      const pricing = await resolvePricing(result.resolved);
      priced = pricing.priced;
      priceErrors = pricing.errors;
    }
  }

  const errors = [...formatErrors, ...referenceErrors, ...priceErrors].slice(
    0,
    MAX_REPORTED_ERRORS,
  );
  const preview = buildPreview(priced);

  return {
    valid: errors.length === 0 && preview.summary.deposit_count > 0,
    errors,
    summary: preview.summary,
    deposits: preview.deposits,
  };
}

export async function importDeposits(actor, buffer) {
  if (!actor.unit_id) {
    throw new HttpError(403, 'UNIT_UNASSIGNED', 'Akun pengelola belum terhubung ke unit RT/RW.');
  }

  const csvText = decodeCsv(buffer);
  const { groups, errors: formatErrors } = buildGroups(collectRows(csvText));
  if (formatErrors.length > 0) {
    throw validationError(formatErrors.slice(0, MAX_REPORTED_ERRORS));
  }

  const { resolved, errors: referenceErrors } = await resolveReferences(actor, groups);
  if (referenceErrors.length > 0) {
    throw validationError(referenceErrors.slice(0, MAX_REPORTED_ERRORS));
  }

  const { priced, errors: priceErrors } = await resolvePricing(resolved);
  if (priceErrors.length > 0) {
    throw validationError(priceErrors.slice(0, MAX_REPORTED_ERRORS));
  }

  const deposits = await createDepositsBulk(actor, toPayloads(priced));

  const totalAmount = deposits.reduce((total, deposit) => total + deposit.total_amount, 0);
  const totalWeight = deposits.reduce((total, deposit) => total + deposit.total_weight_kg, 0);

  return {
    imported_deposits: deposits.length,
    imported_items: deposits.reduce((total, deposit) => total + deposit.items.length, 0),
    total_weight_kg: Math.round(totalWeight * 1000) / 1000,
    total_amount: totalAmount,
    deposits,
  };
}
