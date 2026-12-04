import { pool } from '../database/pool.js';

const MATERIAL_COLUMNS = `
  id, facility_id, material_name, waste_class_id,
  acceptance_status, verification_status, verified_at, updated_at
`;

const PRICE_COLUMNS = `
  id, facility_id, material_name, waste_class_id, price, unit,
  source_type, source_url, verification_status
`;

const MAPPING_COLUMNS = `
  mm.id, mm.material_name, mm.waste_class_id, mm.mapping_status,
  mm.verification_notes, mm.updated_at,
  wc.class_code, wc.display_name AS waste_class_name
`;

const CLASS_COLUMNS = `
  id, class_code, class_name, display_name, category,
  sorting_instruction, handling_instruction, updated_at
`;

const FACILITY_DETAIL_COLUMNS = `
  id, facility_code, name, facility_type, address, district, subdistrict,
  latitude, longitude, operational_status, price_data_status, coordinate_status,
  source_district, source_subdistrict, computed_district, computed_subdistrict,
  duplicate_coordinate_group, created_at, updated_at
`;

export async function findFacility(id) {
  const { rows } = await pool.query(
    `SELECT ${FACILITY_DETAIL_COLUMNS} FROM facilities WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findFacilityByCode(facilityCode) {
  const { rows } = await pool.query(
    'SELECT id FROM facilities WHERE facility_code = $1',
    [facilityCode],
  );
  return rows[0] ?? null;
}

export async function createFacility({
  facilityCode,
  name,
  facilityType,
  address,
  district,
  subdistrict,
  latitude,
  longitude,
  operationalStatus,
  priceDataStatus,
}) {
  const hasCoordinates = latitude !== null && longitude !== null;
  const { rows } = await pool.query(
    `INSERT INTO facilities
       (facility_code, name, facility_type, address, district, subdistrict,
        latitude, longitude, geom, operational_status, price_data_status, coordinate_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
             CASE WHEN $7::float8 IS NOT NULL AND $8::float8 IS NOT NULL
               THEN ST_Transform(ST_SetSRID(ST_MakePoint($8, $7), 4326), 32748)
             END,
             $9, $10, $11)
     RETURNING ${FACILITY_DETAIL_COLUMNS}`,
    [
      facilityCode,
      name,
      facilityType,
      address,
      district,
      subdistrict,
      latitude,
      longitude,
      operationalStatus,
      priceDataStatus,
      hasCoordinates ? 'inside_boundary' : 'missing',
    ],
  );
  return rows[0] ?? null;
}

export async function updateFacilityDetails(id, changes) {
  const assignments = [];
  const params = [id];

  const textFields = {
    name: 'name',
    facility_type: 'facility_type',
    address: 'address',
    district: 'district',
    subdistrict: 'subdistrict',
    operational_status: 'operational_status',
    price_data_status: 'price_data_status',
  };
  for (const [key, column] of Object.entries(textFields)) {
    if (changes[key] !== undefined) {
      params.push(changes[key]);
      assignments.push(`${column} = $${params.length}`);
    }
  }

  const coordinatesChanged = changes.latitude !== undefined || changes.longitude !== undefined;
  if (coordinatesChanged) {
    params.push(changes.latitude ?? null);
    const latIndex = params.length;
    params.push(changes.longitude ?? null);
    const lngIndex = params.length;
    assignments.push(`latitude = $${latIndex}`, `longitude = $${lngIndex}`);
    assignments.push(`geom = CASE
      WHEN $${latIndex}::float8 IS NOT NULL AND $${lngIndex}::float8 IS NOT NULL
        THEN ST_Transform(ST_SetSRID(ST_MakePoint($${lngIndex}, $${latIndex}), 4326), 32748)
      ELSE NULL
    END`);
    assignments.push(`coordinate_status = CASE
      WHEN $${latIndex}::float8 IS NOT NULL AND $${lngIndex}::float8 IS NOT NULL
        THEN 'inside_boundary'
      ELSE 'missing'
    END`);
  }

  if (assignments.length === 0) {
    return findFacility(id);
  }

  const { rows } = await pool.query(
    `UPDATE facilities
     SET ${assignments.join(', ')}, updated_at = now()
     WHERE id = $1
     RETURNING ${FACILITY_DETAIL_COLUMNS}`,
    params,
  );
  return rows[0] ?? null;
}

export async function deactivateFacility(id) {
  const { rows } = await pool.query(
    `UPDATE facilities
     SET operational_status = 'inactive', updated_at = now()
     WHERE id = $1
     RETURNING ${FACILITY_DETAIL_COLUMNS}`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findFacilityMaterial(facilityId, materialId) {
  const { rows } = await pool.query(
    `SELECT ${MATERIAL_COLUMNS} FROM facility_materials WHERE id = $1 AND facility_id = $2`,
    [materialId, facilityId],
  );
  return rows[0] ?? null;
}

export async function updateFacilityMaterial(facilityId, materialId, { acceptanceStatus, verificationStatus }) {
  const { rows } = await pool.query(
    `UPDATE facility_materials
     SET acceptance_status = COALESCE($3, acceptance_status),
         verification_status = COALESCE($4, verification_status),
         verified_at = CASE
           WHEN $4 = 'verified' THEN now()
           WHEN $4 IS NOT NULL THEN NULL
           ELSE verified_at
         END,
         updated_at = now()
     WHERE id = $2 AND facility_id = $1
     RETURNING ${MATERIAL_COLUMNS}`,
    [facilityId, materialId, acceptanceStatus ?? null, verificationStatus ?? null],
  );
  return rows[0] ?? null;
}

export async function findPrice(id) {
  const { rows } = await pool.query(
    `SELECT ${PRICE_COLUMNS} FROM facility_material_prices WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function updatePrice(id, { unit, verificationStatus }) {
  const { rows } = await pool.query(
    `UPDATE facility_material_prices
     SET unit = COALESCE($2, unit),
         verification_status = COALESCE($3, verification_status)
     WHERE id = $1
     RETURNING ${PRICE_COLUMNS}`,
    [id, unit ?? null, verificationStatus ?? null],
  );
  return rows[0] ?? null;
}
export async function findMaterialMappings() {
  const { rows } = await pool.query(
    `SELECT ${MAPPING_COLUMNS}
     FROM material_mapping mm
     LEFT JOIN waste_classes wc ON wc.id = mm.waste_class_id
     ORDER BY mm.material_name`,
  );
  return rows;
}

export async function findMaterialMapping(id) {
  const { rows } = await pool.query(
    `SELECT ${MAPPING_COLUMNS}
     FROM material_mapping mm
     LEFT JOIN waste_classes wc ON wc.id = mm.waste_class_id
     WHERE mm.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function updateMaterialMapping(id, { wasteClassId, mappingStatus, verificationNotes }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const assignments = [];
    const params = [id];

    if (wasteClassId !== undefined) {
      params.push(wasteClassId);
      assignments.push(`waste_class_id = $${params.length}`);
    }
    if (mappingStatus !== undefined) {
      params.push(mappingStatus);
      assignments.push(`mapping_status = $${params.length}`);
    }
    if (verificationNotes !== undefined) {
      params.push(verificationNotes);
      assignments.push(`verification_notes = $${params.length}`);
    }

    if (assignments.length === 0) {
      await client.query('ROLLBACK');
      return findMaterialMapping(id);
    }

    const updated = await client.query(
      `UPDATE material_mapping
       SET ${assignments.join(', ')}, updated_at = now()
       WHERE id = $1
       RETURNING material_name, waste_class_id`,
      params,
    );
    if (updated.rowCount === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    const { material_name: materialName, waste_class_id: finalClassId } = updated.rows[0];

    await client.query(
      `UPDATE facility_materials
       SET waste_class_id = $2, updated_at = now()
       WHERE material_name = $1`,
      [materialName, finalClassId],
    );
    await client.query(
      `UPDATE facility_material_prices
       SET waste_class_id = $2
       WHERE material_name = $1`,
      [materialName, finalClassId],
    );

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return findMaterialMapping(id);
}

export async function updateWasteClassInstructions(id, { sortingInstruction, handlingInstruction }) {
  const assignments = [];
  const params = [id];

  if (sortingInstruction !== undefined) {
    params.push(sortingInstruction);
    assignments.push(`sorting_instruction = $${params.length}`);
  }
  if (handlingInstruction !== undefined) {
    params.push(handlingInstruction);
    assignments.push(`handling_instruction = $${params.length}`);
  }

  if (assignments.length === 0) {
    return findWasteClass(id);
  }

  const { rows } = await pool.query(
    `UPDATE waste_classes
     SET ${assignments.join(', ')}, updated_at = now()
     WHERE id = $1
     RETURNING ${CLASS_COLUMNS}`,
    params,
  );
  return rows[0] ?? null;
}

export async function findWasteClass(id) {
  const { rows } = await pool.query(
    `SELECT ${CLASS_COLUMNS} FROM waste_classes WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}
