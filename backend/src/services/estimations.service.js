import * as wasteClassesRepository from '../repositories/wasteClasses.repository.js';
import * as facilitiesRepository from '../repositories/facilities.repository.js';
import * as pricesRepository from '../repositories/prices.repository.js';
import { notFoundError } from '../utils/httpError.js';

function normalizeUnit(unit) {
  if (unit === null || unit === undefined) {
    return null;
  }
  const normalized = String(unit).trim().toLowerCase();
  return normalized.length > 0 ? normalized : null;
}

function isMassUnit(unit) {
  return unit !== null && /(^|\s)(kg|kilogram|kilo)(\s|$)/.test(unit);
}

function summarizeClass(wasteClass) {
  return {
    id: wasteClass.id,
    class_code: wasteClass.class_code,
    display_name: wasteClass.display_name,
    category: wasteClass.category,
  };
}

function mapPriceOption(option) {
  return {
    id: option.id,
    facility_id: option.facility_id,
    facility_name: option.facility_name,
    material_name: option.material_name,
    price: Number(option.price),
    unit: normalizeUnit(option.unit),
    source_type: option.source_type,
    source_url: option.source_url,
    scraped_at: option.scraped_at,
    verification_status: option.verification_status,
  };
}

function buildPriceRange(options) {
  const units = new Set(options.map((option) => normalizeUnit(option.unit)));
  if (units.size !== 1) {
    return null;
  }
  const prices = options.map((option) => Number(option.price));
  return {
    min: Math.min(...prices),
    max: Math.max(...prices),
    unit: [...units][0],
  };
}

export async function createEstimation({ wasteClassId, actualWeightKg, facilityId, materialName = null }) {
  const wasteClass = await wasteClassesRepository.findById(wasteClassId);
  if (!wasteClass) {
    throw notFoundError('Kelas sampah tidak ditemukan.');
  }

  const normalizedMaterial = materialName === null ? null : String(materialName).trim() || null;

  let facility = null;
  if (facilityId !== null) {
    facility = await facilitiesRepository.findById(facilityId);
    if (!facility) {
      throw notFoundError('Fasilitas tidak ditemukan.');
    }
  }

  const options = await pricesRepository.findCandidates({
    wasteClassId,
    facilityId,
    materialName: normalizedMaterial,
  });
  const priceOptions = options.map(mapPriceOption);
  const notes = [];

  const result = {
    waste_class: summarizeClass(wasteClass),
    material: normalizedMaterial ?? wasteClass.display_name,
    actual_weight_kg: actualWeightKg,
    facility: facility === null ? null : { id: facility.id, name: facility.name },
    price_reference: null,
    unit: null,
    source_type: null,
    source_url: null,
    price_range: buildPriceRange(options),
    price_options: priceOptions,
    estimated_value: null,
    estimation_status: 'price_unavailable',
    notes,
  };

  if (options.length === 0) {
    notes.push(
      normalizedMaterial === null
        ? 'Harga untuk kelas sampah ini belum tersedia pada data sumber.'
        : `Harga untuk material ${normalizedMaterial} pada kelas sampah ini belum tersedia.`,
    );
    return result;
  }

  const distinctPrices = new Set(options.map((option) => `${option.price}|${normalizeUnit(option.unit) ?? ''}`));

  if (facilityId === null) {
    result.estimation_status = 'price_selection_required';
    notes.push('Tersedia harga dari beberapa fasilitas. Pilih fasilitas atau harga referensi terlebih dahulu.');
    return result;
  }

  if (distinctPrices.size > 1) {
    result.estimation_status = 'price_conflict';
    notes.push('Terdapat lebih dari satu harga berbeda untuk fasilitas dan kelas ini sehingga harga belum dapat dipilih otomatis.');
    return result;
  }

  const selected = options[0];
  const unit = normalizeUnit(selected.unit);

  result.material = selected.material_name;
  result.price_reference = Number(selected.price);
  result.unit = unit;
  result.source_type = selected.source_type;
  result.source_url = selected.source_url;

  if (selected.verification_status !== 'verified') {
    result.estimation_status = 'price_unverified';
    notes.push(
      'Harga belum diverifikasi oleh administrator sehingga estimasi nilai tidak dihitung. Pilih harga terverifikasi atau minta verifikasi.',
    );
    return result;
  }

  if (unit === null) {
    result.estimation_status = 'unit_unverified';
    notes.push('Satuan harga belum tersedia pada data sumber sehingga estimasi nilai tidak dihitung.');
    return result;
  }

  if (!isMassUnit(unit)) {
    result.estimation_status = 'unit_mismatch';
    notes.push('Satuan harga bukan satuan berat sehingga estimasi nilai tidak dihitung.');
    return result;
  }

  result.estimation_status = 'computed';
  result.estimated_value = Number((actualWeightKg * Number(selected.price)).toFixed(2));
  notes.push('Estimasi dihitung dari berat aktual dikali harga per satuan berat.');
  return result;
}
