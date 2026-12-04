import { pool } from '../database/pool.js';

const PROFILE_COLUMNS = `
  np.user_id, np.unit_id, np.address, np.district, np.subdistrict, np.rw, np.rt,
  np.balance, np.status, np.verified_at, np.verified_by, np.created_at, np.updated_at,
  wu.name AS unit_name, wu.code AS unit_code
`;

export async function findProfileByUserId(userId, client = pool) {
  const { rows } = await client.query(
    `SELECT ${PROFILE_COLUMNS}
     FROM nasabah_profiles np
     LEFT JOIN waste_units wu ON wu.id = np.unit_id
     WHERE np.user_id = $1`,
    [userId],
  );
  return rows[0] ?? null;
}

export async function createProfile(
  {
    userId,
    unitId = null,
    address = null,
    district = null,
    subdistrict = null,
    rw = null,
    rt = null,
    status = 'pending',
    verifiedBy = null,
  },
  client = pool,
) {
  const { rows } = await client.query(
    `INSERT INTO nasabah_profiles
       (user_id, unit_id, address, district, subdistrict, rw, rt, status, verified_by, verified_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING user_id, unit_id, balance, status, created_at`,
    [
      userId,
      unitId,
      address,
      district,
      subdistrict,
      rw,
      rt,
      status,
      verifiedBy,
      status === 'active' ? new Date() : null,
    ],
  );
  return rows[0];
}

const PROFILE_UPDATABLE = {
  address: 'address',
  district: 'district',
  subdistrict: 'subdistrict',
  rw: 'rw',
  rt: 'rt',
  unitId: 'unit_id',
};

export async function updateProfile(userId, updates, client = pool) {
  const assignments = [];
  const params = [];

  for (const [key, column] of Object.entries(PROFILE_UPDATABLE)) {
    if (updates[key] !== undefined) {
      params.push(updates[key]);
      assignments.push(`${column} = $${params.length}`);
    }
  }

  if (assignments.length === 0) {
    return findProfileByUserId(userId, client);
  }

  params.push(userId);
  await client.query(
    `UPDATE nasabah_profiles
     SET ${assignments.join(', ')}, updated_at = now()
     WHERE user_id = $${params.length}`,
    params,
  );
  return findProfileByUserId(userId, client);
}

export async function setStatus(userId, status, verifiedBy = null, client = pool) {
  const { rows } = await client.query(
    `UPDATE nasabah_profiles
     SET status = $1::varchar,
         verified_at = CASE WHEN $1::varchar = 'active' THEN now() ELSE verified_at END,
         verified_by = CASE WHEN $1::varchar = 'active' THEN $2 ELSE verified_by END,
         updated_at = now()
     WHERE user_id = $3
     RETURNING user_id, status, verified_at, verified_by`,
    [status, verifiedBy, userId],
  );
  return rows[0] ?? null;
}

export async function updateBalance(userId, balance, client = pool) {
  const { rows } = await client.query(
    `UPDATE nasabah_profiles
     SET balance = $1, updated_at = now()
     WHERE user_id = $2
     RETURNING user_id, balance`,
    [balance, userId],
  );
  return rows[0] ?? null;
}

function buildListFilters(unitId, filters) {
  const conditions = ['np.unit_id = $1'];
  const params = [unitId];

  if (filters.search) {
    params.push(`%${filters.search}%`);
    conditions.push(
      `(u.display_name ILIKE $${params.length} OR u.phone ILIKE $${params.length} OR u.nik_last4 = $${params.length})`,
    );
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`np.status = $${params.length}`);
  }

  return {
    where: `WHERE ${conditions.join(' AND ')}`,
    params,
  };
}

export async function listByUnit(unitId, filters) {
  const { where, params } = buildListFilters(unitId, filters);
  const countResult = await pool.query(
    `SELECT count(*)::int AS total
     FROM nasabah_profiles np
     JOIN admin_users u ON u.id = np.user_id
     ${where}`,
    params,
  );

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT u.id, u.display_name, u.phone, u.email, u.nik_last4, u.is_active,
            np.status, np.balance, np.address, np.district, np.subdistrict,
            np.rw, np.rt, np.unit_id, np.created_at, np.verified_at,
            wu.name AS unit_name
     FROM nasabah_profiles np
     JOIN admin_users u ON u.id = np.user_id
     LEFT JOIN waste_units wu ON wu.id = np.unit_id
     ${where}
     ORDER BY np.created_at DESC, u.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, filters.limit, filters.offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function findNasabahInUnit(unitId, userId) {
  const { rows } = await pool.query(
    `SELECT u.id, u.display_name, u.phone, u.email, u.nik_last4, u.is_active,
            np.status, np.balance, np.unit_id, np.address, np.district,
            np.subdistrict, np.rw, np.rt
     FROM nasabah_profiles np
     JOIN admin_users u ON u.id = np.user_id
     WHERE np.unit_id = $1 AND np.user_id = $2`,
    [unitId, userId],
  );
  return rows[0] ?? null;
}

export async function findNasabahByPhonesInUnit(unitId, phones) {
  if (phones.length === 0) {
    return [];
  }
  const { rows } = await pool.query(
    `SELECT u.id, u.display_name, u.phone, u.role, u.is_active, np.status, np.unit_id
     FROM nasabah_profiles np
     JOIN admin_users u ON u.id = np.user_id
     WHERE np.unit_id = $1 AND u.phone = ANY($2::text[])`,
    [unitId, phones],
  );
  return rows;
}

export async function countByStatus() {
  const { rows } = await pool.query(
    `SELECT status, count(*)::int AS total FROM nasabah_profiles GROUP BY status ORDER BY status`,
  );
  return rows;
}

export async function getUnitStats(unitId) {
  const { rows } = await pool.query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'pending')::int AS pending,
            count(*) FILTER (WHERE status = 'active')::int AS active,
            count(*) FILTER (WHERE status = 'suspended')::int AS suspended,
            COALESCE(sum(balance), 0)::bigint AS balance
     FROM nasabah_profiles
     WHERE unit_id = $1`,
    [unitId],
  );
  return rows[0];
}

export async function sumPostedDepositsByUser(userId, client = pool) {
  const { rows } = await client.query(
    `SELECT COALESCE(sum(total_amount), 0)::bigint AS total_amount,
            count(*)::int AS deposit_count,
            COALESCE(sum(points_earned), 0)::bigint AS total_points,
            sum(total_margin)::bigint AS total_margin,
            count(*) FILTER (WHERE total_margin IS NOT NULL)::int AS margin_deposit_count
     FROM waste_deposits
     WHERE nasabah_user_id = $1
       AND status = 'posted'`,
    [userId],
  );
  return rows[0];
}

export async function findMonthlyDepositGrowth(userId, months, client = pool) {
  const { rows } = await client.query(
    `WITH month_series AS (
       SELECT generate_series(
         date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta')
           - (($2 - 1) * interval '1 month'),
         date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta'),
         interval '1 month'
       ) AS month_start
     )
     SELECT to_char(m.month_start, 'YYYY-MM') AS month,
            COALESCE(sum(d.total_amount), 0)::bigint AS total_amount,
            COALESCE(sum(d.total_weight_kg), 0)::numeric AS total_weight_kg,
            count(d.id)::int AS deposit_count
     FROM month_series m
     LEFT JOIN waste_deposits d
       ON d.nasabah_user_id = $1
      AND d.status = 'posted'
      AND (d.deposited_at AT TIME ZONE 'Asia/Jakarta') >= m.month_start
      AND (d.deposited_at AT TIME ZONE 'Asia/Jakarta') < m.month_start + interval '1 month'
     GROUP BY m.month_start
     ORDER BY m.month_start`,
    [userId, months],
  );
  return rows;
}

export async function listBankAccounts(userId) {
  const { rows } = await pool.query(
    `SELECT id, bank_name, account_number, account_holder, is_primary, created_at
     FROM bank_accounts
     WHERE user_id = $1
     ORDER BY is_primary DESC, id`,
    [userId],
  );
  return rows;
}

export async function findBankAccount(userId, id) {
  const { rows } = await pool.query(
    'SELECT id, user_id, bank_name, account_number, account_holder, is_primary FROM bank_accounts WHERE user_id = $1 AND id = $2',
    [userId, id],
  );
  return rows[0] ?? null;
}

export async function createBankAccount(
  { userId, bankName, accountNumber, accountHolder, isPrimary = true },
  client = pool,
) {
  if (isPrimary) {
    await client.query('UPDATE bank_accounts SET is_primary = false WHERE user_id = $1', [userId]);
  }
  const { rows } = await client.query(
    `INSERT INTO bank_accounts (user_id, bank_name, account_number, account_holder, is_primary)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, bank_name, account_number, account_holder, is_primary, created_at`,
    [userId, bankName, accountNumber, accountHolder, isPrimary],
  );
  return rows[0];
}

export async function deleteBankAccount(userId, id) {
  const { rowCount } = await pool.query('DELETE FROM bank_accounts WHERE user_id = $1 AND id = $2', [
    userId,
    id,
  ]);
  return rowCount > 0;
}

export async function setPrimaryBankAccount(userId, id, client = pool) {
  await client.query('UPDATE bank_accounts SET is_primary = false WHERE user_id = $1', [userId]);
  const { rows } = await client.query(
    `UPDATE bank_accounts SET is_primary = true, updated_at = now()
     WHERE user_id = $1 AND id = $2
     RETURNING id, bank_name, account_number, account_holder, is_primary`,
    [userId, id],
  );
  return rows[0] ?? null;
}
