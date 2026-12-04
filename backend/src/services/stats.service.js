import * as statsRepository from '../repositories/stats.repository.js';

export async function getDashboard() {
  const { totals, byDistrict } = await statsRepository.findDashboard();
  return {
    facilities: {
      total: totals.facilities_total,
      with_coordinates: totals.facilities_with_coordinates,
      without_coordinates: totals.facilities_total - totals.facilities_with_coordinates,
      with_prices: totals.facilities_with_prices,
      by_type: {
        BSU: totals.facilities_bsu,
        BSI: totals.facilities_bsi,
        TPS3R: totals.facilities_tps3r,
      },
      by_type_with_coordinates: {
        BSU: totals.facilities_bsu_with_coordinates,
        BSI: totals.facilities_bsi_with_coordinates,
        TPS3R: totals.facilities_tps3r_with_coordinates,
      },
      by_district: byDistrict,
    },
    prices: {
      total: totals.prices_total,
      verified: totals.prices_verified,
      unverified: totals.prices_total - totals.prices_verified,
    },
    materials: {
      total: totals.materials_total,
      accepted: totals.materials_accepted,
      unknown: totals.materials_unknown,
    },
    waste_classes: { total: totals.waste_classes_total },
  };
}

export async function getOverview() {
  const row = await statsRepository.findOverview();
  return {
    facilities: {
      total: row.facilities_total,
      by_type: {
        BSU: row.facilities_bsu,
        BSI: row.facilities_bsi,
        TPS3R: row.facilities_tps3r,
      },
      with_coordinates: row.facilities_with_coordinates,
      with_prices: row.facilities_with_prices,
    },
    waste_classes: { total: row.waste_classes_total },
    prices: {
      total: row.prices_total,
      verified: row.prices_verified,
      unverified: row.prices_total - row.prices_verified,
    },
    detections: { total: row.detections_total },
    boundaries: { total: row.boundaries_total },
    roads: { total: row.roads_total },
  };
}
