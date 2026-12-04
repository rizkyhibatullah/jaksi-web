import { pool } from '../database/pool.js';

const SETTINGS_SELECT = `
  pcs.id, pcs.is_enabled, pcs.rupiah_per_point, pcs.min_points,
  pcs.max_points_per_request, pcs.updated_by, pcs.created_at, pcs.updated_at,
  u.display_name AS updated_by_name
`;

const CONVERSION_SELECT = `
  pc.id, pc.nasabah_user_id, pc.unit_id, pc.points_spent,
  pc.rupiah_per_point, pc.cash_amount, pc.status, pc.note, pc.admin_note,
  pc.requested_at, pc.processed_at, pc.processed_by, pc.balance_entry_id,
  pc.created_at, pc.updated_at,
  u.display_name AS nasabah_name, u.phone AS nasabah_phone, u.nik_last4,
  wu.name AS unit_name, pu.display_name AS processed_by_name
`;

export async function findSettings(client = pool) {
  const { rows } = await client.query(
    `SELECT ${SETTINGS_SELECT}
     FROM point_conversion_settings pcs
     LEFT JOIN admin_users u ON u.id = pcs.updated_by
     WHERE pcs.id = 1`,
  );
  return rows[0] ?? null;
}

export async function updateSettings(
  { isEnabled, rupiahPerPoint, minPoints, maxPointsPerRequest, updatedBy },
  client,
) {
  await client.query(
    `INSERT INTO point_conversion_settings
       (id, is_enabled, rupiah_per_point, min_points, max_points_per_request, updated_by)
     VALUES (1, $1, $2, $3, $4, $5)
     ON CONFLICT (id) DO UPDATE
     SET is_enabled = EXCLUDED.is_enabled,
         rupiah_per_point = EXCLUDED.rupiah_per_point,
         min_points = EXCLUDED.min_points,
         max_points_per_request = EXCLUDED.max_points_per_request,
         updated_by = EXCLUDED.updated_by,
         updated_at = now()
     RETURNING id`,
    [isEnabled, rupiahPerPoint, minPoints, maxPointsPerRequest, updatedBy],
  );
  return findSettings(client);
}

export async function createConversion(
  {
    nasabahUserId,
    unitId = null,
    pointsSpent,
    rupiahPerPoint,
    cashAmount,
    note = null,
  },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO point_conversions
       (nasabah_user_id, unit_id, points_spent, rupiah_per_point, cash_amount, note)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [nasabahUserId, unitId, pointsSpent, rupiahPerPoint, cashAmount, note],
  );
  return rows[0];
}

export async function lockConversionById(id, client) {
  const { rows } = await client.query(
    'SELECT * FROM point_conversions WHERE id = $1 FOR UPDATE',
    [id],
  );
  return rows[0] ?? null;
}

export async function findConversionById(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${CONVERSION_SELECT}
     FROM point_conversions pc
     JOIN admin_users u ON u.id = pc.nasabah_user_id
     LEFT JOIN waste_units wu ON wu.id = pc.unit_id
     LEFT JOIN admin_users pu ON pu.id = pc.processed_by
     WHERE pc.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function updateConversionStatus(
  id,
  { status, adminNote = null, processedBy, balanceEntryId = null },
  client,
) {
  const { rows } = await client.query(
    `UPDATE point_conversions
     SET status = $1,
         admin_note = $2,
         processed_at = now(),
         processed_by = $3,
         balance_entry_id = $4,
         updated_at = now()
     WHERE id = $5
     RETURNING id`,
    [status, adminNote, processedBy, balanceEntryId, id],
  );
  return rows[0] ?? null;
}

export async function listConversionsForUser(
  userId,
  { limit, offset },
  client = pool,
) {
  const [countResult, listResult] = await Promise.all([
    client.query(
      'SELECT count(*)::int AS total FROM point_conversions WHERE nasabah_user_id = $1',
      [userId],
    ),
    client.query(
      `SELECT ${CONVERSION_SELECT}
       FROM point_conversions pc
       JOIN admin_users u ON u.id = pc.nasabah_user_id
       LEFT JOIN waste_units wu ON wu.id = pc.unit_id
       LEFT JOIN admin_users pu ON pu.id = pc.processed_by
       WHERE pc.nasabah_user_id = $1
       ORDER BY pc.requested_at DESC, pc.id DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    ),
  ]);

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

function buildFilters({ status, search }) {
  const conditions = [];
  const params = [];

  if (status) {
    params.push(status);
    conditions.push(`pc.status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(u.display_name ILIKE $${params.length}
        OR u.phone ILIKE $${params.length}
        OR COALESCE(pc.note, '') ILIKE $${params.length})`,
    );
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function listAdminConversions({ status, search, limit, offset }) {
  const { where, params } = buildFilters({ status, search });
  const countResult = await pool.query(
    `SELECT count(*)::int AS total
     FROM point_conversions pc
     JOIN admin_users u ON u.id = pc.nasabah_user_id
     ${where}`,
    params,
  );

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT ${CONVERSION_SELECT}
     FROM point_conversions pc
     JOIN admin_users u ON u.id = pc.nasabah_user_id
     LEFT JOIN waste_units wu ON wu.id = pc.unit_id
     LEFT JOIN admin_users pu ON pu.id = pc.processed_by
     ${where}
     ORDER BY pc.requested_at DESC, pc.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, limit, offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function countConversionsByStatus(client = pool) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'pending')::int AS pending,
            count(*) FILTER (WHERE status = 'fulfilled')::int AS fulfilled,
            count(*) FILTER (WHERE status = 'rejected')::int AS rejected,
            COALESCE(sum(cash_amount) FILTER (WHERE status = 'fulfilled'), 0)::bigint
              AS fulfilled_cash_amount
     FROM point_conversions`,
  );
  return rows[0];
}
