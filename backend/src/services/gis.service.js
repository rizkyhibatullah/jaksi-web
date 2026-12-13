import * as gisRepository from '../repositories/gis.repository.js';

export async function getRegions() {
  const rows = await gisRepository.listRegions();
  const byDistrict = new Map();
  for (const row of rows) {
    if (!byDistrict.has(row.district)) {
      byDistrict.set(row.district, []);
    }
    byDistrict.get(row.district).push(row.name);
  }
  return [...byDistrict.entries()].map(([district, subdistricts]) => ({ district, subdistricts }));
}

export async function getBoundaries({ simplify }) {
  return gisRepository.boundariesGeoJson(simplify ?? 0);
}

export async function getFacilities({ facilityType, district }) {
  return gisRepository.facilitiesGeoJson({ facilityType, district });
}

export async function getRoads({ minLng, minLat, maxLng, maxLat, limit, simplify }) {
  return gisRepository.roadsGeoJson({
    minLng,
    minLat,
    maxLng,
    maxLat,
    limit: limit ?? 500,
    simplify: simplify ?? 0,
  });
}
