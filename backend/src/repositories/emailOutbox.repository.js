import { pool } from '../database/pool.js';

const OUTBOX_COLUMNS = `
  id, notification_id, user_id, recipient_email, subject, body,
  status, attempts, last_error, scheduled_at, sent_at, created_at, updated_at
`;

const ADMIN_LIST_COLUMNS = `
  o.id, o.notification_id, o.user_id, o.recipient_email, o.subject, o.status,
  o.attempts, o.last_error, o.scheduled_at, o.sent_at, o.created_at,
  u.display_name AS user_name, u.role AS user_role
`;

function buildAdminFilters({ search, dateFrom, dateTo, status }) {
  const conditions = [];
  const params = [];

  if (status) {
    params.push(status);
    conditions.push(`o.status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(o.recipient_email ILIKE $${params.length} OR u.display_name ILIKE $${params.length})`,
    );
  }
  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`o.created_at::date >= $${params.length}::date`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`o.created_at::date <= $${params.length}::date`);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

export async function enqueue(
  { notificationId, userId, recipientEmail, subject, body },
  client = pool,
) {
  await client.query(
    `INSERT INTO notification_email_outbox
       (notification_id, user_id, recipient_email, subject, body)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (notification_id) DO NOTHING`,
    [notificationId, userId, recipientEmail, subject, body],
  );
}

export async function claimPending(limit, client = pool) {
  await client.query(
    `UPDATE notification_email_outbox
     SET status = 'pending', updated_at = now()
     WHERE status = 'sending'
       AND updated_at < now() - interval '15 minutes'`,
  );

  const { rows } = await client.query(
    `UPDATE notification_email_outbox
     SET status = 'sending',
         attempts = attempts + 1,
         updated_at = now()
     WHERE id IN (
       SELECT id
       FROM notification_email_outbox
       WHERE status = 'pending'
         AND scheduled_at <= now()
       ORDER BY scheduled_at, id
       LIMIT $1
       FOR UPDATE SKIP LOCKED
     )
     RETURNING ${OUTBOX_COLUMNS}`,
    [limit],
  );
  return rows;
}

export async function markSent(id, client = pool) {
  await client.query(
    `UPDATE notification_email_outbox
     SET status = 'sent',
         sent_at = now(),
         last_error = NULL,
         updated_at = now()
     WHERE id = $1`,
    [id],
  );
}

export async function markFailed(
  { id, error, maxAttempts, retryDelaySeconds },
  client = pool,
) {
  await client.query(
    `UPDATE notification_email_outbox
     SET status = CASE WHEN attempts >= $2 THEN 'failed' ELSE 'pending' END,
         last_error = $3,
         scheduled_at = CASE
           WHEN attempts >= $2 THEN scheduled_at
           ELSE now() + ($4::int * interval '1 second')
         END,
         updated_at = now()
     WHERE id = $1`,
    [id, maxAttempts, error, retryDelaySeconds],
  );
}

export async function findAdminOutbox(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${ADMIN_LIST_COLUMNS}
     FROM notification_email_outbox o
     JOIN admin_users u ON u.id = o.user_id
     WHERE o.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function requeueFailed(id, client = pool) {
  const { rows } = await client.query(
    `UPDATE notification_email_outbox
     SET status = 'pending',
         attempts = 0,
         last_error = NULL,
         scheduled_at = now(),
         updated_at = now()
     WHERE id = $1 AND status = 'failed'
     RETURNING id, notification_id, user_id, recipient_email, status, attempts, scheduled_at`,
    [id],
  );
  return rows[0] ?? null;
}

export async function getAdminSummary({ search, dateFrom, dateTo }) {
  const { where, params } = buildAdminFilters({ search, dateFrom, dateTo });
  const { rows } = await pool.query(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE o.status = 'pending')::int AS pending,
            count(*) FILTER (WHERE o.status = 'sending')::int AS sending,
            count(*) FILTER (WHERE o.status = 'sent')::int AS sent,
            count(*) FILTER (WHERE o.status = 'failed')::int AS failed
     FROM notification_email_outbox o
     JOIN admin_users u ON u.id = o.user_id
     ${where}`,
    params,
  );
  return rows[0];
}

export async function listAdminOutbox({
  status,
  search,
  dateFrom,
  dateTo,
  limit,
  offset,
}) {
  const { where, params } = buildAdminFilters({ status, search, dateFrom, dateTo });
  const countResult = await pool.query(
    `SELECT count(*)::int AS total
     FROM notification_email_outbox o
     JOIN admin_users u ON u.id = o.user_id
     ${where}`,
    params,
  );

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT ${ADMIN_LIST_COLUMNS}
     FROM notification_email_outbox o
     JOIN admin_users u ON u.id = o.user_id
     ${where}
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, limit, offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}
