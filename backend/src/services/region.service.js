import * as gisRepository from '../repositories/gis.repository.js';

function normalize(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export async function resolveRegion(district, subdistrict) {
  if (!district || !subdistrict) {
    return { district, subdistrict };
  }
  const regions = await gisRepository.listRegions();
  const match = regions.find(
    (region) =>
      normalize(region.district) === normalize(district) &&
      normalize(region.name) === normalize(subdistrict),
  );
  return match ? { district: match.district, subdistrict: match.name } : { district, subdistrict };
}
