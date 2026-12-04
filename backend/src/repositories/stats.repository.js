import { pool } from '../database/pool.js';

export async function findDashboard() {
  const [totals, byDistrict] = await Promise.all([
    pool.query(`
      SELECT
        (SELECT count(*)::int FROM facilities) AS facilities_total,
        (SELECT count(*)::int FROM facilities WHERE geom IS NOT NULL) AS facilities_with_coordinates,
        (SELECT count(*)::int FROM facilities WHERE facility_type = 'BSU') AS facilities_bsu,
        (SELECT count(*)::int FROM facilities WHERE facility_type = 'BSI') AS facilities_bsi,
        (SELECT count(*)::int FROM facilities WHERE facility_type = 'TPS3R') AS facilities_tps3r,
        (SELECT count(*)::int FROM facilities WHERE price_data_status = 'available') AS facilities_with_prices,
        (SELECT count(*)::int FROM facilities WHERE facility_type = 'BSU' AND geom IS NOT NULL) AS facilities_bsu_with_coordinates,
        (SELECT count(*)::int FROM facilities WHERE facility_type = 'BSI' AND geom IS NOT NULL) AS facilities_bsi_with_coordinates,
        (SELECT count(*)::int FROM facilities WHERE facility_type = 'TPS3R' AND geom IS NOT NULL) AS facilities_tps3r_with_coordinates,
        (SELECT count(*)::int FROM facility_material_prices) AS prices_total,
        (SELECT count(*)::int FROM facility_material_prices WHERE verification_status = 'verified') AS prices_verified,
        (SELECT count(*)::int FROM facility_materials) AS materials_total,
        (SELECT count(*)::int FROM facility_materials WHERE acceptance_status = 'accepted') AS materials_accepted,
        (SELECT count(*)::int FROM facility_materials WHERE acceptance_status = 'unknown') AS materials_unknown,
        (SELECT count(*)::int FROM waste_classes) AS waste_classes_total
    `),
    pool.query(`
      SELECT
        COALESCE(district, 'Belum terisi') AS name,
        count(*)::int AS total,
        count(*) FILTER (WHERE geom IS NOT NULL)::int AS with_coordinates
      FROM facilities
      GROUP BY COALESCE(district, 'Belum terisi')
      ORDER BY total DESC, name ASC
    `),
  ]);

  return {
    totals: totals.rows[0],
    byDistrict: byDistrict.rows,
  };
}

export async function findOverview() {
  const { rows } = await pool.query(`
    SELECT
      (SELECT count(*)::int FROM facilities) AS facilities_total,
      (SELECT count(*)::int FROM facilities WHERE facility_type = 'BSU') AS facilities_bsu,
      (SELECT count(*)::int FROM facilities WHERE facility_type = 'BSI') AS facilities_bsi,
      (SELECT count(*)::int FROM facilities WHERE facility_type = 'TPS3R') AS facilities_tps3r,
        (SELECT count(*)::int FROM facilities WHERE price_data_status = 'available') AS facilities_with_prices,
      (SELECT count(*)::int FROM facilities WHERE geom IS NOT NULL) AS facilities_with_coordinates,
      (SELECT count(*)::int FROM facilities WHERE price_data_status = 'available') AS facilities_with_prices,
      (SELECT count(*)::int FROM waste_classes) AS waste_classes_total,
      (SELECT count(*)::int FROM facility_material_prices) AS prices_total,
      (SELECT count(*)::int FROM facility_material_prices WHERE verification_status = 'verified') AS prices_verified,
      (SELECT count(*)::int FROM detection_reports) AS detections_total,
      (SELECT count(*)::int FROM administrative_boundaries) AS boundaries_total,
      (SELECT count(*)::int FROM road_network) AS roads_total
  `);
  return rows[0];
}
