import { pool } from '../database/pool.js';

const DRIFT_SELECT = `
  WITH ledger AS (
    SELECT be.user_id,
           COALESCE(sum(be.amount), 0)::bigint AS ledger_total,
           (SELECT last_entry.balance_after
            FROM balance_entries last_entry
            WHERE last_entry.user_id = be.user_id
            ORDER BY last_entry.id DESC
            LIMIT 1) AS latest_balance_after
    FROM balance_entries be
    GROUP BY be.user_id
  )
  SELECT np.user_id,
         u.display_name,
         np.balance::bigint AS stored_balance,
         COALESCE(l.latest_balance_after, 0)::bigint AS latest_balance_after,
         COALESCE(l.ledger_total, 0)::bigint AS ledger_total,
         (l.latest_balance_after IS NOT NULL
          AND l.latest_balance_after <> l.ledger_total) AS ledger_inconsistent
  FROM nasabah_profiles np
  JOIN admin_users u ON u.id = np.user_id
  LEFT JOIN ledger l ON l.user_id = np.user_id
  WHERE (
    np.balance <> COALESCE(l.latest_balance_after, 0)
    OR (l.latest_balance_after IS NOT NULL AND l.latest_balance_after <> l.ledger_total)
  )
  AND ($1::bigint IS NULL OR np.user_id = $1)
  ORDER BY np.user_id
`;

export async function listBalanceDrift(client = pool, { forUpdate = false, userId = null } = {}) {
  const lockClause = forUpdate ? 'FOR UPDATE OF np' : '';
  const { rows } = await client.query(`${DRIFT_SELECT} ${lockClause}`, [userId ?? null]);
  return rows;
}

export async function updateProfileBalance(userId, balance, client = pool) {
  const { rows } = await client.query(
    `UPDATE nasabah_profiles
     SET balance = $1, updated_at = now()
     WHERE user_id = $2
     RETURNING user_id, balance`,
    [balance, userId],
  );
  return rows[0] ?? null;
}
