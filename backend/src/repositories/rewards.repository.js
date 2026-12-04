import { pool } from '../database/pool.js';

const REWARD_COLUMNS = `
  id, name, description, points_cost, stock, is_active,
  created_by, updated_by, created_at, updated_at
`;

const REDEMPTION_SELECT = `
  rr.id, rr.reward_id, rr.nasabah_user_id, rr.unit_id, rr.reward_name,
  rr.points_spent, rr.status, rr.note, rr.admin_note, rr.requested_at,
  rr.processed_at, rr.processed_by, rr.created_at, rr.updated_at,
  u.display_name AS nasabah_name, u.phone AS nasabah_phone, u.nik_last4,
  wu.name AS unit_name, pu.display_name AS processed_by_name
`;

export async function listActiveRewards(client = pool) {
  const { rows } = await client.query(
    `SELECT ${REWARD_COLUMNS}
     FROM rewards
     WHERE is_active = true
     ORDER BY points_cost, lower(name), id`,
  );
  return rows;
}

export async function listRewards(client = pool) {
  const { rows } = await client.query(
    `SELECT ${REWARD_COLUMNS}
     FROM rewards
     ORDER BY is_active DESC, points_cost, lower(name), id`,
  );
  return rows;
}

export async function findRewardById(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${REWARD_COLUMNS} FROM rewards WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function lockRewardById(id, client) {
  const { rows } = await client.query(
    `SELECT ${REWARD_COLUMNS} FROM rewards WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

export async function createReward(
  { name, description = null, pointsCost, stock = null, isActive = true, createdBy = null },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO rewards
       (name, description, points_cost, stock, is_active, created_by, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $6)
     RETURNING ${REWARD_COLUMNS}`,
    [name, description, pointsCost, stock, isActive, createdBy],
  );
  return rows[0];
}

const REWARD_UPDATABLE = {
  name: 'name',
  description: 'description',
  pointsCost: 'points_cost',
  stock: 'stock',
  isActive: 'is_active',
};

export async function updateReward(id, updates, client) {
  const assignments = [];
  const params = [];

  for (const [key, column] of Object.entries(REWARD_UPDATABLE)) {
    if (updates[key] !== undefined) {
      params.push(updates[key]);
      assignments.push(`${column} = $${params.length}`);
    }
  }

  if (assignments.length === 0) {
    return findRewardById(id, client);
  }

  params.push(id);
  const { rows } = await client.query(
    `UPDATE rewards
     SET ${assignments.join(', ')}, updated_at = now()
     WHERE id = $${params.length}
     RETURNING ${REWARD_COLUMNS}`,
    params,
  );
  return rows[0] ?? null;
}

export async function decrementStock(id, client) {
  const { rowCount } = await client.query(
    `UPDATE rewards
     SET stock = stock - 1, updated_at = now()
     WHERE id = $1 AND stock IS NOT NULL AND stock > 0`,
    [id],
  );
  return rowCount > 0;
}

export async function incrementStock(id, client) {
  const { rowCount } = await client.query(
    `UPDATE rewards
     SET stock = stock + 1, updated_at = now()
     WHERE id = $1 AND stock IS NOT NULL`,
    [id],
  );
  return rowCount > 0;
}

export async function createRedemption(
  {
    rewardId,
    nasabahUserId,
    unitId = null,
    rewardName,
    pointsSpent,
    note = null,
  },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO reward_redemptions
       (reward_id, nasabah_user_id, unit_id, reward_name, points_spent, note)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [rewardId, nasabahUserId, unitId, rewardName, pointsSpent, note],
  );
  return rows[0];
}

export async function lockRedemptionById(id, client) {
  const { rows } = await client.query(
    'SELECT * FROM reward_redemptions WHERE id = $1 FOR UPDATE',
    [id],
  );
  return rows[0] ?? null;
}

export async function findRedemptionById(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${REDEMPTION_SELECT}
     FROM reward_redemptions rr
     JOIN admin_users u ON u.id = rr.nasabah_user_id
     LEFT JOIN waste_units wu ON wu.id = rr.unit_id
     LEFT JOIN admin_users pu ON pu.id = rr.processed_by
     WHERE rr.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function updateRedemptionStatus(
  id,
  { status, adminNote = null, processedBy },
  client,
) {
  const { rows } = await client.query(
    `UPDATE reward_redemptions
     SET status = $1,
         admin_note = $2,
         processed_at = now(),
         processed_by = $3,
         updated_at = now()
     WHERE id = $4
     RETURNING id`,
    [status, adminNote, processedBy, id],
  );
  return rows[0] ?? null;
}

export async function listRedemptionsForUser(
  userId,
  { limit, offset },
  client = pool,
) {
  const [countResult, listResult] = await Promise.all([
    client.query(
      'SELECT count(*)::int AS total FROM reward_redemptions WHERE nasabah_user_id = $1',
      [userId],
    ),
    client.query(
      `SELECT ${REDEMPTION_SELECT}
       FROM reward_redemptions rr
       JOIN admin_users u ON u.id = rr.nasabah_user_id
       LEFT JOIN waste_units wu ON wu.id = rr.unit_id
       LEFT JOIN admin_users pu ON pu.id = rr.processed_by
       WHERE rr.nasabah_user_id = $1
       ORDER BY rr.requested_at DESC, rr.id DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    ),
  ]);

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

function buildRedemptionFilters({ status, search }) {
  const conditions = [];
  const params = [];

  if (status) {
    params.push(status);
    conditions.push(`rr.status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(rr.reward_name ILIKE $${params.length}
        OR u.display_name ILIKE $${params.length}
        OR u.phone ILIKE $${params.length}
        OR COALESCE(rr.note, '') ILIKE $${params.length})`,
    );
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function listAdminRedemptions({ status, search, limit, offset }) {
  const { where, params } = buildRedemptionFilters({ status, search });
  const countResult = await pool.query(
    `SELECT count(*)::int AS total
     FROM reward_redemptions rr
     JOIN admin_users u ON u.id = rr.nasabah_user_id
     ${where}`,
    params,
  );

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT ${REDEMPTION_SELECT}
     FROM reward_redemptions rr
     JOIN admin_users u ON u.id = rr.nasabah_user_id
     LEFT JOIN waste_units wu ON wu.id = rr.unit_id
     LEFT JOIN admin_users pu ON pu.id = rr.processed_by
     ${where}
     ORDER BY rr.requested_at DESC, rr.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, limit, offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function countRedemptionsByStatus(client = pool) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'pending')::int AS pending,
            count(*) FILTER (WHERE status = 'fulfilled')::int AS fulfilled,
            count(*) FILTER (WHERE status = 'rejected')::int AS rejected
     FROM reward_redemptions`,
  );
  return rows[0];
}
