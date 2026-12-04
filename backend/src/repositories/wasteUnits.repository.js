import { pool } from '../database/pool.js';

const UNIT_COLUMNS = `
  wu.id, wu.code, wu.name, wu.district, wu.subdistrict, wu.rw, wu.rt,
  wu.manager_user_id, wu.facility_id, wu.phone, wu.service_schedule,
  wu.is_active, wu.created_at, wu.updated_at,
  u.display_name AS manager_name, u.email AS manager_email,
  f.name AS facility_name
`;

const UNIT_JOINS = `
  LEFT JOIN admin_users u ON u.id = wu.manager_user_id
  LEFT JOIN facilities f ON f.id = wu.facility_id
`;

function buildFilters(filters) {
  const conditions = [];
  const params = [];

  if (filters.search) {
    params.push(`%${filters.search}%`);
    conditions.push(
      `(wu.name ILIKE $${params.length} OR wu.code ILIKE $${params.length} OR wu.subdistrict ILIKE $${params.length})`,
    );
  }
  if (filters.district) {
    params.push(filters.district);
    conditions.push(`wu.district = $${params.length}`);
  }
  if (filters.subdistrict) {
    params.push(filters.subdistrict);
    conditions.push(`wu.subdistrict = $${params.length}`);
  }
  if (filters.isActive !== undefined && filters.isActive !== null) {
    params.push(filters.isActive);
    conditions.push(`wu.is_active = $${params.length}`);
  }
  if (filters.managerUserId) {
    params.push(filters.managerUserId);
    conditions.push(`wu.manager_user_id = $${params.length}`);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function findMany(filters) {
  const { where, params } = buildFilters(filters);
  const countResult = await pool.query(`SELECT count(*)::int AS total FROM waste_units wu ${where}`, params);

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT ${UNIT_COLUMNS}
     FROM waste_units wu
     ${UNIT_JOINS}
     ${where}
     ORDER BY wu.district, wu.subdistrict, wu.name
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, filters.limit, filters.offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function findById(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${UNIT_COLUMNS} FROM waste_units wu ${UNIT_JOINS} WHERE wu.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findByCode(code, client = pool) {
  const { rows } = await client.query('SELECT id FROM waste_units WHERE code = $1', [code]);
  return rows[0] ?? null;
}

export async function findByManager(userId) {
  const { rows } = await pool.query(
    `SELECT ${UNIT_COLUMNS}
     FROM waste_units wu
     ${UNIT_JOINS}
     WHERE wu.manager_user_id = $1 AND wu.is_active = true
     ORDER BY wu.id
     LIMIT 1`,
    [userId],
  );
  return rows[0] ?? null;
}

export async function createUnit(
  {
    code,
    name,
    district,
    subdistrict,
    rw = null,
    rt = null,
    managerUserId = null,
    facilityId = null,
    phone = null,
    serviceSchedule = null,
    isActive = true,
  },
  client = pool,
) {
  const { rows } = await client.query(
    `INSERT INTO waste_units
       (code, name, district, subdistrict, rw, rt, manager_user_id,
        facility_id, phone, service_schedule, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id`,
    [
      code,
      name,
      district,
      subdistrict,
      rw,
      rt,
      managerUserId,
      facilityId,
      phone,
      serviceSchedule,
      isActive,
    ],
  );
  return findById(rows[0].id, client);
}

const UPDATABLE_FIELDS = {
  name: 'name',
  district: 'district',
  subdistrict: 'subdistrict',
  rw: 'rw',
  rt: 'rt',
  managerUserId: 'manager_user_id',
  facilityId: 'facility_id',
  phone: 'phone',
  serviceSchedule: 'service_schedule',
  isActive: 'is_active',
};

export async function updateUnit(id, updates, client = pool) {
  const assignments = [];
  const params = [];

  for (const [key, column] of Object.entries(UPDATABLE_FIELDS)) {
    if (updates[key] !== undefined) {
      params.push(updates[key]);
      assignments.push(`${column} = $${params.length}`);
    }
  }

  if (assignments.length === 0) {
    return null;
  }

  params.push(id);
  await client.query(
    `UPDATE waste_units SET ${assignments.join(', ')}, updated_at = now() WHERE id = $${params.length}`,
    params,
  );
  return findById(id, client);
}

export async function clearManagerFromOtherUnits(managerUserId, exceptUnitId, client = pool) {
  if (!managerUserId) {
    return;
  }
  await client.query(
    `UPDATE waste_units
     SET manager_user_id = NULL, updated_at = now()
     WHERE manager_user_id = $1
       AND ($2::bigint IS NULL OR id <> $2)`,
    [managerUserId, exceptUnitId],
  );
}

export async function countActive() {
  const { rows } = await pool.query(
    'SELECT count(*)::int AS total FROM waste_units WHERE is_active = true',
  );
  return rows[0].total;
}

export async function listOptions() {
  const { rows } = await pool.query(
    `SELECT id, code, name, district, subdistrict, rw, rt, is_active
     FROM waste_units
     ORDER BY is_active DESC, district, subdistrict, name`,
  );
  return rows;
}
