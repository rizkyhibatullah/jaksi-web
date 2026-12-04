import { pool } from '../database/pool.js';

const FACILITY_COLUMNS = `
  f.id, f.facility_code, f.name, f.facility_type, f.address,
  f.district, f.subdistrict, f.latitude, f.longitude,
  f.operational_status, f.coordinate_status, f.price_data_status,
  f.computed_district, f.computed_subdistrict, f.duplicate_coordinate_group
`;

function buildFilters(filters) {
  const conditions = [];
  const params = [];

  if (filters.district) {
    params.push(filters.district);
    conditions.push(`f.district = $${params.length}`);
  }
  if (filters.subdistrict) {
    params.push(filters.subdistrict);
    conditions.push(`f.subdistrict = $${params.length}`);
  }
  if (filters.facilityType) {
    params.push(filters.facilityType);
    conditions.push(`f.facility_type = $${params.length}`);
  }
  if (filters.material) {
    params.push(filters.material);
    conditions.push(
      `EXISTS (SELECT 1 FROM facility_materials fm WHERE fm.facility_id = f.id AND fm.material_name = $${params.length})`,
    );
  }
  if (filters.wasteClassId) {
    params.push(filters.wasteClassId);
    conditions.push(
      `EXISTS (SELECT 1 FROM facility_materials fm WHERE fm.facility_id = f.id AND fm.waste_class_id = $${params.length})`,
    );
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    conditions.push(`(f.name ILIKE $${params.length} OR f.address ILIKE $${params.length})`);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function findMany(filters) {
  const { where, params } = buildFilters(filters);
  const countResult = await pool.query(`SELECT count(*)::int AS total FROM facilities f ${where}`, params);

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT ${FACILITY_COLUMNS}
     FROM facilities f
     ${where}
     ORDER BY f.name
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, filters.limit, filters.offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${FACILITY_COLUMNS}, f.source_district, f.source_subdistrict
     FROM facilities f
     WHERE f.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findMaterials(facilityId) {
  const { rows } = await pool.query(
    `SELECT fm.id, fm.material_name, fm.acceptance_status, fm.verification_status, fm.source,
            fm.verified_at,
            wc.id AS waste_class_id, wc.class_code, wc.display_name AS waste_class_name, wc.category
     FROM facility_materials fm
     LEFT JOIN waste_classes wc ON wc.id = fm.waste_class_id
     WHERE fm.facility_id = $1
     ORDER BY fm.material_name`,
    [facilityId],
  );
  return rows;
}
