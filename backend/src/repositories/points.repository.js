import { pool } from '../database/pool.js';

export async function findPointBalance(userId, client = pool) {
  const { rows } = await client.query(
    `SELECT
       (SELECT COALESCE(sum(points_earned), 0)::bigint
        FROM waste_deposits
        WHERE nasabah_user_id = $1 AND status = 'posted') AS earned,
       (SELECT COALESCE(sum(points_spent), 0)::bigint
        FROM reward_redemptions
        WHERE nasabah_user_id = $1 AND status IN ('pending', 'fulfilled')) AS reward_spent,
       (SELECT COALESCE(sum(points_spent), 0)::bigint
        FROM point_conversions
        WHERE nasabah_user_id = $1 AND status IN ('pending', 'fulfilled')) AS conversion_spent`,
    [userId],
  );
  const earned = Number(rows[0].earned);
  const rewardSpent = Number(rows[0].reward_spent);
  const conversionSpent = Number(rows[0].conversion_spent);
  return {
    earned,
    spent: rewardSpent + conversionSpent,
    available: earned - rewardSpent - conversionSpent,
    reward_spent: rewardSpent,
    conversion_spent: conversionSpent,
  };
}
