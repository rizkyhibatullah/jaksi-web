import { pool } from '../database/pool.js';

const USER_COLUMNS = `
  u.id, u.email, u.password_hash, u.display_name, u.phone, u.role,
  u.is_active, u.must_change_password, u.email_notifications_enabled,
  u.nik_last4, u.last_login_at, u.created_at
`;

const USER_SUMMARY_COLUMNS = `
  u.id, u.email, u.display_name, u.phone, u.role,
  u.is_active, u.must_change_password, u.nik_last4, u.last_login_at, u.created_at,
  np.status AS nasabah_status, np.balance, np.unit_id, wu.name AS unit_name
`;

export async function findByEmail(email, client = pool) {
  if (!email) {
    return null;
  }
  const { rows } = await client.query(
    `SELECT ${USER_COLUMNS} FROM admin_users u
     WHERE u.email IS NOT NULL AND lower(u.email) = lower($1)`,
    [email],
  );
  return rows[0] ?? null;
}

export async function findByIdentifier(identifier, client = pool) {
  const { rows } = await client.query(
    `SELECT ${USER_COLUMNS} FROM admin_users u
     WHERE (u.email IS NOT NULL AND lower(u.email) = lower($1))
        OR u.phone = $1
     LIMIT 1`,
    [identifier],
  );
  return rows[0] ?? null;
}

export async function findById(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${USER_COLUMNS} FROM admin_users u WHERE u.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function findByPhone(phone, client = pool) {
  if (!phone) {
    return null;
  }
  const { rows } = await client.query(
    `SELECT ${USER_COLUMNS} FROM admin_users u WHERE u.phone = $1`,
    [phone],
  );
  return rows[0] ?? null;
}

export async function findByNikHash(nikHash, client = pool) {
  if (!nikHash) {
    return null;
  }
  const { rows } = await client.query(
    `SELECT ${USER_COLUMNS} FROM admin_users u WHERE u.nik_hash = $1`,
    [nikHash],
  );
  return rows[0] ?? null;
}

export async function findActiveSession(sessionId, idleMinutes) {
  const { rows } = await pool.query(
    `SELECT s.id, s.admin_user_id, s.expires_at,
            u.email, u.display_name, u.phone, u.role, u.must_change_password,
            u.email_notifications_enabled,
            COALESCE(wu.id, np.unit_id) AS unit_id,
            COALESCE(wu.name, npu.name) AS unit_name,
            np.status AS nasabah_status
     FROM admin_sessions s
     JOIN admin_users u ON u.id = s.admin_user_id
     LEFT JOIN nasabah_profiles np ON np.user_id = u.id
     LEFT JOIN waste_units npu ON npu.id = np.unit_id
     LEFT JOIN LATERAL (
       SELECT id, name FROM waste_units
       WHERE manager_user_id = u.id AND is_active = true
       ORDER BY id
       LIMIT 1
     ) wu ON true
     WHERE s.id = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > now()
       AND s.last_seen_at > now() - ($2::int * interval '1 minute')
       AND u.is_active = true`,
    [sessionId, idleMinutes],
  );
  return rows[0] ?? null;
}

export async function touchSession(sessionId) {
  await pool.query(
    `UPDATE admin_sessions
     SET last_seen_at = now()
     WHERE id = $1 AND last_seen_at < now() - interval '60 seconds'`,
    [sessionId],
  );
}

export async function createSession({ id, adminUserId, expiresAt }) {
  await pool.query(
    'INSERT INTO admin_sessions (id, admin_user_id, expires_at) VALUES ($1, $2, $3)',
    [id, adminUserId, expiresAt],
  );
}

export async function revokeSession(sessionId) {
  await pool.query(
    'UPDATE admin_sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL',
    [sessionId],
  );
}

export async function touchLastLogin(adminUserId) {
  await pool.query('UPDATE admin_users SET last_login_at = now() WHERE id = $1', [adminUserId]);
}

export async function createUser(
  {
    email = null,
    passwordHash,
    displayName,
    phone = null,
    role,
    isActive = true,
    mustChangePassword = false,
    nikHash = null,
    nikEncrypted = null,
    nikLast4 = null,
    createdBy = null,
  },
  client = pool,
) {
  const { rows } = await client.query(
    `INSERT INTO admin_users
       (email, password_hash, display_name, phone, role, is_active,
        must_change_password, nik_hash, nik_encrypted, nik_last4, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id, email, display_name, phone, role, is_active,
               must_change_password, nik_last4, created_at`,
    [
      email,
      passwordHash,
      displayName,
      phone,
      role,
      isActive,
      mustChangePassword,
      nikHash,
      nikEncrypted,
      nikLast4,
      createdBy,
    ],
  );
  return rows[0];
}

export async function createAdmin({ email, passwordHash, displayName }) {
  return createUser({ email, passwordHash, displayName, role: 'super_admin' });
}

function buildUserFilters(filters) {
  const conditions = [];
  const params = [];

  if (filters.search) {
    params.push(`%${filters.search}%`);
    conditions.push(
      `(u.display_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.phone ILIKE $${params.length})`,
    );
  }
  if (filters.role) {
    params.push(filters.role);
    conditions.push(`u.role = $${params.length}`);
  }
  if (filters.isActive !== undefined && filters.isActive !== null) {
    params.push(filters.isActive);
    conditions.push(`u.is_active = $${params.length}`);
  }
  if (filters.unitId) {
    params.push(filters.unitId);
    conditions.push(`np.unit_id = $${params.length}`);
  }
  if (filters.nasabahStatus) {
    params.push(filters.nasabahStatus);
    conditions.push(`np.status = $${params.length}`);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function findMany(filters) {
  const { where, params } = buildUserFilters(filters);
  const joins = `
    LEFT JOIN nasabah_profiles np ON np.user_id = u.id
    LEFT JOIN waste_units wu ON wu.id = np.unit_id
  `;
  const countResult = await pool.query(
    `SELECT count(*)::int AS total FROM admin_users u ${joins} ${where}`,
    params,
  );

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT ${USER_SUMMARY_COLUMNS}
     FROM admin_users u
     ${joins}
     ${where}
     ORDER BY u.created_at DESC, u.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, filters.limit, filters.offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

const UPDATABLE_FIELDS = {
  displayName: 'display_name',
  email: 'email',
  phone: 'phone',
  role: 'role',
  isActive: 'is_active',
  emailNotificationsEnabled: 'email_notifications_enabled',
};

export async function updateUser(id, updates, client = pool) {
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
  const { rows } = await client.query(
    `UPDATE admin_users
     SET ${assignments.join(', ')}, updated_at = now()
     WHERE id = $${params.length}
     RETURNING id, email, display_name, phone, role, is_active,
               must_change_password, email_notifications_enabled, nik_last4, created_at`,
    params,
  );
  return rows[0] ?? null;
}

export async function setPassword(id, passwordHash, mustChangePassword, client = pool) {
  const { rows } = await client.query(
    `UPDATE admin_users
     SET password_hash = $1, must_change_password = $2, updated_at = now()
     WHERE id = $3
     RETURNING id, email, display_name, role, must_change_password`,
    [passwordHash, mustChangePassword, id],
  );
  return rows[0] ?? null;
}

export async function countByRole() {
  const { rows } = await pool.query(
    `SELECT role, count(*)::int AS total FROM admin_users GROUP BY role ORDER BY role`,
  );
  return rows;
}
