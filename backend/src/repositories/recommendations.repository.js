import { pool } from '../database/pool.js';

const RECOMMENDATION_COLUMNS = `
  f.id, f.facility_code, f.name, f.facility_type, f.address,
  f.district, f.subdistrict, f.latitude, f.longitude,
  f.coordinate_status, f.price_data_status,
  round(ST_Distance(f.geom, o.geom)::numeric, 1)::float8 AS distance_m
`;

export async function findNearby({
  longitude,
  latitude,
  radius,
  wasteClassId,
  materialName,
  verifiedOnly,
  sortBy,
  limit,
}) {
  const orderBy = sortBy === 'name' ? 'name ASC' : 'distance_m ASC, name ASC';
  const { rows } = await pool.query(
    `WITH origin AS (
       SELECT ST_Transform(ST_SetSRID(ST_MakePoint($1, $2), 4326), 32748) AS geom
     ),
     candidates AS (
       SELECT ${RECOMMENDATION_COLUMNS},
         EXISTS (
           SELECT 1 FROM facility_materials fm
           WHERE fm.facility_id = f.id
             AND fm.acceptance_status = 'accepted'
             AND fm.verification_status = 'verified'
             AND ($4::bigint IS NULL OR fm.waste_class_id = $4)
             AND ($5::text IS NULL OR fm.material_name = $5)
         ) AS has_verified_material
       FROM facilities f
       CROSS JOIN origin o
       WHERE f.geom IS NOT NULL
         AND f.operational_status = 'active'
         AND ST_DWithin(f.geom, o.geom, $3)
         AND EXISTS (
           SELECT 1 FROM facility_materials fm
           WHERE fm.facility_id = f.id
             AND fm.acceptance_status <> 'rejected'
             AND ($4::bigint IS NULL OR fm.waste_class_id = $4)
             AND ($5::text IS NULL OR fm.material_name = $5)
             AND (
               $6::boolean IS NOT TRUE
               OR (fm.acceptance_status = 'accepted' AND fm.verification_status = 'verified')
             )
         )
     )
     SELECT * FROM candidates
     ORDER BY has_verified_material DESC, ${orderBy}
     LIMIT $7`,
    [
      longitude,
      latitude,
      radius,
      wasteClassId ?? null,
      materialName ?? null,
      verifiedOnly === true,
      limit,
    ],
  );
  return rows;
}

export async function findMaterialsForFacilities(facilityIds, { wasteClassId, materialName }) {
  if (facilityIds.length === 0) {
    return [];
  }
  const { rows } = await pool.query(
    `SELECT fm.facility_id, fm.material_name, fm.acceptance_status, fm.verification_status,
            wc.id AS waste_class_id, wc.class_code, wc.display_name AS waste_class_name
     FROM facility_materials fm
     LEFT JOIN waste_classes wc ON wc.id = fm.waste_class_id
     WHERE fm.facility_id = ANY($1::bigint[])
       AND fm.acceptance_status <> 'rejected'
       AND ($2::bigint IS NULL OR fm.waste_class_id = $2)
       AND ($3::text IS NULL OR fm.material_name = $3)
     ORDER BY fm.facility_id, fm.material_name`,
    [facilityIds, wasteClassId ?? null, materialName ?? null],
  );
  return rows;
}
