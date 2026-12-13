import { HttpError, notFoundError, validationError } from '../utils/httpError.js';
import * as repository from '../repositories/adminVerification.repository.js';
import { resolveRegion } from './region.service.js';

function missingField(field) {
  return validationError([{ field, message: 'Isi minimal satu field untuk diperbarui.' }]);
}

function normalizeOptionalText(value) {
  if (value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}



export async function createFacility({
  facilityCode,
  name,
  facilityType,
  address,
  district,
  subdistrict,
  latitude,
  longitude,
  operationalStatus,
  priceDataStatus,
}) {
  const normalizedCode = String(facilityCode).trim();
  const existing = await repository.findFacilityByCode(normalizedCode);
  if (existing) {
    throw new HttpError(409, 'CONFLICT', 'Kode fasilitas sudah dipakai.');
  }

  const hasLatitude = latitude !== null && latitude !== undefined;
  const hasLongitude = longitude !== null && longitude !== undefined;
  if (hasLatitude !== hasLongitude) {
    throw validationError([
      {
        field: hasLatitude ? 'longitude' : 'latitude',
        message: 'Latitude dan longitude harus diisi bersama atau dikosongkan bersama.',
      },
    ]);
  }

  const region = await resolveRegion(
    normalizeOptionalText(district),
    normalizeOptionalText(subdistrict),
  );

  return repository.createFacility({
    facilityCode: normalizedCode,
    name: String(name).trim(),
    facilityType,
    address: normalizeOptionalText(address),
    district: region.district,
    subdistrict: region.subdistrict,
    latitude: hasLatitude ? Number(latitude) : null,
    longitude: hasLongitude ? Number(longitude) : null,
    operationalStatus: operationalStatus ?? 'active',
    priceDataStatus: priceDataStatus ?? 'unavailable',
  });
}

export async function getFacility(id) {
  const facility = await repository.findFacility(id);
  if (!facility) {
    throw notFoundError('Fasilitas tidak ditemukan.');
  }
  return facility;
}

export async function updateFacility(id, changes) {
  const provided = Object.values(changes).some((value) => value !== undefined);
  if (!provided) {
    throw missingField('name');
  }

  const existing = await repository.findFacility(id);
  if (!existing) {
    throw notFoundError('Fasilitas tidak ditemukan.');
  }

  const nextLatitude =
    changes.latitude !== undefined
      ? changes.latitude
      : changes.longitude !== undefined
        ? existing.latitude
        : undefined;
  const nextLongitude =
    changes.longitude !== undefined
      ? changes.longitude
      : changes.latitude !== undefined
        ? existing.longitude
        : undefined;

  if (changes.latitude !== undefined || changes.longitude !== undefined) {
    const hasLatitude = nextLatitude !== null && nextLatitude !== undefined;
    const hasLongitude = nextLongitude !== null && nextLongitude !== undefined;
    if (hasLatitude !== hasLongitude) {
      throw validationError([
        {
          field: hasLatitude ? 'longitude' : 'latitude',
          message: 'Latitude dan longitude harus diisi bersama atau dikosongkan bersama.',
        },
      ]);
    }
  }

  const nextDistrict =
    changes.district === undefined ? existing.district : normalizeOptionalText(changes.district);
  const nextSubdistrict =
    changes.subdistrict === undefined
      ? existing.subdistrict
      : normalizeOptionalText(changes.subdistrict);
  const region = await resolveRegion(nextDistrict, nextSubdistrict);

  const facility = await repository.updateFacilityDetails(id, {
    name: changes.name === undefined ? undefined : String(changes.name).trim(),
    facility_type: changes.facilityType,
    address:
      changes.address === undefined ? undefined : normalizeOptionalText(changes.address),
    district: region.district,
    subdistrict: region.subdistrict,
    operational_status: changes.operationalStatus,
    price_data_status: changes.priceDataStatus,
    latitude:
      changes.latitude === undefined && changes.longitude === undefined ? undefined : nextLatitude,
    longitude:
      changes.latitude === undefined && changes.longitude === undefined ? undefined : nextLongitude,
  });
  if (!facility) {
    throw notFoundError('Fasilitas tidak ditemukan.');
  }
  return facility;
}

export async function deactivateFacility(id) {
  const existing = await repository.findFacility(id);
  if (!existing) {
    throw notFoundError('Fasilitas tidak ditemukan.');
  }
  const facility = await repository.deactivateFacility(id);
  if (!facility) {
    throw notFoundError('Fasilitas tidak ditemukan.');
  }
  return facility;
}

export async function updateFacilityMaterial(facilityId, materialId, { acceptanceStatus, verificationStatus }) {
  if (!acceptanceStatus && !verificationStatus) {
    throw missingField('acceptance_status');
  }

  const existing = await repository.findFacilityMaterial(facilityId, materialId);
  if (!existing) {
    throw notFoundError('Material fasilitas tidak ditemukan.');
  }

  const finalAcceptance = acceptanceStatus ?? existing.acceptance_status;
  const finalVerification = verificationStatus ?? existing.verification_status;

  if (finalVerification === 'verified' && finalAcceptance === 'unknown') {
    throw validationError([
      {
        field: 'acceptance_status',
        message: 'Status penerimaan harus accepted atau rejected sebelum material diverifikasi.',
      },
    ]);
  }

  const material = await repository.updateFacilityMaterial(facilityId, materialId, {
    acceptanceStatus,
    verificationStatus,
  });
  if (!material) {
    throw notFoundError('Material fasilitas tidak ditemukan.');
  }
  return material;
}

export async function updatePrice(id, { unit, verificationStatus }) {
  if (unit === undefined && verificationStatus === undefined) {
    throw missingField('unit');
  }

  const existing = await repository.findPrice(id);
  if (!existing) {
    throw notFoundError('Harga tidak ditemukan.');
  }

  const unitChanged = unit !== undefined && unit !== existing.unit;
  const effectiveVerification =
    verificationStatus ?? (unitChanged && existing.verification_status === 'verified' ? 'unverified_unit' : undefined);
  const finalUnit = unit ?? existing.unit;
  const finalVerification = effectiveVerification ?? existing.verification_status;

  if (finalVerification === 'verified' && (finalUnit === null || finalUnit === undefined || finalUnit.trim() === '')) {
    throw validationError([
      { field: 'unit', message: 'Satuan wajib diisi sebelum harga diverifikasi.' },
    ]);
  }

  const price = await repository.updatePrice(id, { unit, verificationStatus: effectiveVerification });
  if (!price) {
    throw notFoundError('Harga tidak ditemukan.');
  }
  return price;
}

export async function listMaterialMappings() {
  return repository.findMaterialMappings();
}

export async function updateMaterialMapping(id, { wasteClassId, mappingStatus, verificationNotes }) {
  if (wasteClassId === undefined && mappingStatus === undefined && verificationNotes === undefined) {
    throw missingField('waste_class_id');
  }

  const existing = await repository.findMaterialMapping(id);
  if (!existing) {
    throw notFoundError('Pemetaan material tidak ditemukan.');
  }

  let requestedClassId;
  if (mappingStatus === 'unmapped') {
    requestedClassId = null;
  } else if (wasteClassId !== undefined) {
    requestedClassId = wasteClassId;
  }

  const finalClassId =
    requestedClassId === undefined ? existing.waste_class_id : requestedClassId;
  const finalStatus = mappingStatus ?? existing.mapping_status;

  if (finalStatus !== 'unmapped' && finalClassId === null) {
    throw validationError([
      {
        field: 'waste_class_id',
        message: 'Material harus dipetakan ke kelas sampah sebelum diverifikasi.',
      },
    ]);
  }

  if (finalClassId !== null) {
    const wasteClass = await repository.findWasteClass(finalClassId);
    if (!wasteClass) {
      throw validationError([
        { field: 'waste_class_id', message: 'Kelas sampah tidak ditemukan.' },
      ]);
    }
  }

  const mapping = await repository.updateMaterialMapping(id, {
    wasteClassId: requestedClassId,
    mappingStatus,
    verificationNotes:
      verificationNotes === undefined ? undefined : normalizeOptionalText(verificationNotes),
  });
  if (!mapping) {
    throw notFoundError('Pemetaan material tidak ditemukan.');
  }
  return mapping;
}

export async function updateWasteClassInstructions(id, { sortingInstruction, handlingInstruction }) {
  if (sortingInstruction === undefined && handlingInstruction === undefined) {
    throw missingField('sorting_instruction');
  }

  const existing = await repository.findWasteClass(id);
  if (!existing) {
    throw notFoundError('Kelas sampah tidak ditemukan.');
  }

  const wasteClass = await repository.updateWasteClassInstructions(id, {
    sortingInstruction:
      sortingInstruction === undefined ? undefined : normalizeOptionalText(sortingInstruction),
    handlingInstruction:
      handlingInstruction === undefined ? undefined : normalizeOptionalText(handlingInstruction),
  });
  if (!wasteClass) {
    throw notFoundError('Kelas sampah tidak ditemukan.');
  }
  return wasteClass;
}