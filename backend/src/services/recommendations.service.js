import * as recommendationsRepository from '../repositories/recommendations.repository.js';
import * as pricesRepository from '../repositories/prices.repository.js';

const DEFAULT_RADIUS_METERS = 3000;
const DEFAULT_LIMIT = 20;

function groupByFacility(rows) {
  const grouped = new Map();
  for (const row of rows) {
    const list = grouped.get(row.facility_id) ?? [];
    list.push(row);
    grouped.set(row.facility_id, list);
  }
  return grouped;
}

const DISTANCE_NOTE = 'Jarak berupa garis lurus, bukan jarak tempuh.';
const VERIFICATION_NOTE =
  'Status penerimaan material mengikuti data sumber dan dapat berubah. Material yang belum terverifikasi belum tentu menerima sampah tersebut.';

export async function recommendFacilities({
  latitude,
  longitude,
  wasteClassId,
  materialName,
  verifiedOnly,
  radius,
  sortBy,
  limit,
}) {
  const effectiveRadius = radius ?? DEFAULT_RADIUS_METERS;
  const effectiveLimit = limit ?? DEFAULT_LIMIT;
  const onlyVerified = verifiedOnly === true;

  const facilities = await recommendationsRepository.findNearby({
    longitude,
    latitude,
    radius: effectiveRadius,
    wasteClassId,
    materialName,
    verifiedOnly: onlyVerified,
    sortBy: sortBy ?? 'distance',
    limit: effectiveLimit,
  });

  if (facilities.length === 0) {
    return {
      facilities: [],
      meta: {
        count: 0,
        radius_m: effectiveRadius,
        verified_only: onlyVerified,
        distance_note: DISTANCE_NOTE,
        verification_note: VERIFICATION_NOTE,
      },
    };
  }

  const facilityIds = facilities.map((facility) => facility.id);
  const [materials, prices] = await Promise.all([
    recommendationsRepository.findMaterialsForFacilities(facilityIds, { wasteClassId, materialName }),
    pricesRepository.findByFacilityIds(facilityIds, { wasteClassId, materialName }),
  ]);

  const materialsByFacility = groupByFacility(materials);
  const pricesByFacility = groupByFacility(prices);

  return {
    facilities: facilities.map((facility) => ({
      ...facility,
      materials: materialsByFacility.get(facility.id) ?? [],
      prices: (pricesByFacility.get(facility.id) ?? []).map((price) => ({
        ...price,
        price: Number(price.price),
      })),
    })),
    meta: {
      count: facilities.length,
      radius_m: effectiveRadius,
      verified_only: onlyVerified,
      distance_note: DISTANCE_NOTE,
      verification_note: VERIFICATION_NOTE,
    },
  };
}
