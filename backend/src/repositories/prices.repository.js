import { pool } from '../database/pool.js';

const PRICE_COLUMNS = `
  p.id, p.facility_id, f.name AS facility_name, p.material_name, p.waste_class_id,
  p.price, p.unit, p.source_type, p.source_url, p.scraped_at, p.verification_status
`;

export async function findByFacility(facilityId) {
  const { rows } = await pool.query(
    `SELECT ${PRICE_COLUMNS}
     FROM facility_material_prices p
     LEFT JOIN facilities f ON f.id = p.facility_id
     WHERE p.facility_id = $1
     ORDER BY p.material_name, p.price`,
    [facilityId],
  );
  return rows;
}

export async function findCandidates({ wasteClassId, facilityId, materialName, limit = 20 }) {
  const { rows } = await pool.query(
    `SELECT ${PRICE_COLUMNS}
     FROM facility_material_prices p
     LEFT JOIN facilities f ON f.id = p.facility_id
     WHERE p.waste_class_id = $1
       AND ($2::bigint IS NULL OR p.facility_id = $2)
       AND ($3::text IS NULL OR p.material_name = $3)
     ORDER BY
       (p.verification_status = 'verified') DESC,
       (p.facility_id IS NOT NULL) DESC,
       p.price,
       p.facility_id
     LIMIT $4`,
    [wasteClassId, facilityId ?? null, materialName ?? null, limit],
  );
  return rows;
}

export async function findByFacilityIds(facilityIds, { wasteClassId, materialName }) {
  if (facilityIds.length === 0) {
    return [];
  }
  const { rows } = await pool.query(
    `SELECT ${PRICE_COLUMNS}
     FROM facility_material_prices p
     LEFT JOIN facilities f ON f.id = p.facility_id
     WHERE p.facility_id = ANY($1::bigint[])
       AND ($2::bigint IS NULL OR p.waste_class_id = $2)
       AND ($3::text IS NULL OR p.material_name = $3)
     ORDER BY p.facility_id, p.material_name, p.price`,
    [facilityIds, wasteClassId ?? null, materialName ?? null],
  );
  return rows;
}
