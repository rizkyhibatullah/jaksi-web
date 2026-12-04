import { pool } from '../database/pool.js';

export async function record(
  { actorUserId = null, action, entityType, entityId = null, details = null, ip = null, userAgent = null },
  client = pool,
) {
  await client.query(
    `INSERT INTO audit_logs
       (actor_user_id, action, entity_type, entity_id, details, ip, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      actorUserId,
      action,
      entityType,
      entityId === null ? null : String(entityId),
      details === null ? null : JSON.stringify(details),
      ip,
      userAgent,
    ],
  );
}

function buildFilters({ action, entityType, dateFrom, dateTo }) {
  const conditions = [];
  const params = [];

  if (action) {
    params.push(action);
    conditions.push(`al.action = $${params.length}`);
  }
  if (entityType) {
    params.push(entityType);
    conditions.push(`al.entity_type = $${params.length}`);
  }
  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`al.created_at::date >= $${params.length}::date`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`al.created_at::date <= $${params.length}::date`);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

const AUDIT_SELECT = `
  SELECT al.id, al.actor_user_id, u.display_name AS actor_name,
         al.action, al.entity_type, al.entity_id, al.details, al.ip,
         al.user_agent, al.created_at
  FROM audit_logs al
  LEFT JOIN admin_users u ON u.id = al.actor_user_id
`;

export async function findMany({ limit, offset, action, entityType, dateFrom, dateTo }) {
  const { where, params } = buildFilters({ action, entityType, dateFrom, dateTo });
  const countResult = await pool.query(`SELECT count(*)::int AS total FROM audit_logs al ${where}`, params);

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `${AUDIT_SELECT}
     ${where}
     ORDER BY al.created_at DESC, al.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, limit, offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function findAll({ action, entityType, dateFrom, dateTo }) {
  const { where, params } = buildFilters({ action, entityType, dateFrom, dateTo });
  const { rows } = await pool.query(
    `${AUDIT_SELECT}
     ${where}
     ORDER BY al.created_at, al.id`,
    params,
  );
  return rows;
}
