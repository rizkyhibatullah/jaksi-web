import { pool } from '../database/pool.js';

const NOTIFICATION_COLUMNS = `
  id, user_id, type, title, body, reference_type, reference_id, read_at, created_at
`;

export async function createNotification(
  { userId, type, title, body = null, referenceType = null, referenceId = null },
  client = pool,
) {
  const { rows } = await client.query(
    `WITH inserted AS (
       INSERT INTO notifications
         (user_id, type, title, body, reference_type, reference_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${NOTIFICATION_COLUMNS}
     )
     SELECT inserted.*, u.email AS recipient_email,
            u.email_notifications_enabled AS recipient_email_enabled
     FROM inserted
     LEFT JOIN admin_users u ON u.id = inserted.user_id`,
    [userId, type, title, body, referenceType, referenceId],
  );
  return rows[0];
}

export async function findUnitManagerId(unitId, client = pool) {
  const { rows } = await client.query(
    'SELECT manager_user_id FROM waste_units WHERE id = $1',
    [unitId],
  );
  return rows[0]?.manager_user_id ?? null;
}

export async function findActiveUnitManagerIds(client = pool) {
  const { rows } = await client.query(
    `SELECT DISTINCT wu.manager_user_id AS user_id
     FROM waste_units wu
     JOIN admin_users u ON u.id = wu.manager_user_id
     WHERE wu.is_active = true
       AND u.is_active = true
       AND u.role = 'unit_manager'
       AND wu.manager_user_id IS NOT NULL
     ORDER BY wu.manager_user_id`,
  );
  return rows.map((row) => row.user_id);
}

export async function findActiveNasabahIds(client = pool) {
  const { rows } = await client.query(
    `SELECT DISTINCT np.user_id
     FROM nasabah_profiles np
     JOIN admin_users u ON u.id = np.user_id
     WHERE np.status = 'active'
       AND u.is_active = true
       AND u.role = 'nasabah'
     ORDER BY np.user_id`,
  );
  return rows.map((row) => row.user_id);
}

export async function listForUser({ userId, limit, offset, unreadOnly = false }) {
  const conditions = ['n.user_id = $1'];
  if (unreadOnly) {
    conditions.push('n.read_at IS NULL');
  }
  const where = `WHERE ${conditions.join(' AND ')}`;

  const [countResult, unreadResult, listResult] = await Promise.all([
    pool.query(`SELECT count(*)::int AS total FROM notifications n ${where}`, [userId]),
    pool.query(
      'SELECT count(*)::int AS total FROM notifications WHERE user_id = $1 AND read_at IS NULL',
      [userId],
    ),
    pool.query(
      `SELECT n.id, n.user_id, n.type, n.title, n.body, n.reference_type,
              n.reference_id, n.read_at, n.created_at,
              o.status AS email_status,
              o.sent_at AS email_sent_at
       FROM notifications n
       LEFT JOIN notification_email_outbox o ON o.notification_id = n.id
       ${where}
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    ),
  ]);

  return {
    total: countResult.rows[0].total,
    unread: unreadResult.rows[0].total,
    rows: listResult.rows,
  };
}

export async function markRead(userId, id, client = pool) {
  const { rows } = await client.query(
    `UPDATE notifications
     SET read_at = COALESCE(read_at, now())
     WHERE user_id = $1 AND id = $2
     RETURNING ${NOTIFICATION_COLUMNS}`,
    [userId, id],
  );
  return rows[0] ?? null;
}

export async function markAllRead(userId, client = pool) {
  const { rowCount } = await client.query(
    'UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL',
    [userId],
  );
  return rowCount;
}
