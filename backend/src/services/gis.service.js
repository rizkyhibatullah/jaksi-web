import * as gisRepository from '../repositories/gis.repository.js';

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
