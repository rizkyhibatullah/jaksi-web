import * as facilitiesRepository from '../repositories/facilities.repository.js';
import * as pricesRepository from '../repositories/prices.repository.js';
import { notFoundError } from '../utils/httpError.js';

async function requireFacility(id) {
  const facility = await facilitiesRepository.findById(id);
  if (!facility) {
    throw notFoundError('Fasilitas tidak ditemukan.');
  }
  return facility;
}

export async function listFacilities(filters) {
  return facilitiesRepository.findMany(filters);
}

export async function getFacility(id) {
  return requireFacility(id);
}

export async function getFacilityMaterials(id) {
  await requireFacility(id);
  return facilitiesRepository.findMaterials(id);
}

export async function getFacilityPrices(id) {
  await requireFacility(id);
  return pricesRepository.findByFacility(id);
}
