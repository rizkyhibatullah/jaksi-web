import { pool } from '../database/pool.js';

const REALIZED_FILTER = `
  d.status = 'posted'
  AND ($1::bigint IS NULL OR d.unit_id = $1)
  AND ($2::date IS NULL OR d.deposited_at::date >= $2::date)
  AND ($3::date IS NULL OR d.deposited_at::date <= $3::date)
`;

export async function findRealizedMarginSummary({ unitId, dateFrom, dateTo }) {
  const { rows } = await pool.query(
    `SELECT
       count(*)::int AS deposit_count,
       count(*) FILTER (WHERE total_margin IS NOT NULL)::int AS deposit_with_margin_count,
       count(*) FILTER (WHERE total_margin IS NULL)::int AS deposit_without_margin_count,
       sum(total_amount) FILTER (WHERE total_margin IS NOT NULL)::bigint AS buy_amount,
       sum(total_sell_amount) FILTER (WHERE total_margin IS NOT NULL)::bigint AS sell_amount,
       sum(total_margin)::bigint AS margin_amount,
       COALESCE(sum(points_earned), 0)::bigint AS points
     FROM waste_deposits d
     WHERE ${REALIZED_FILTER}`,
    [unitId ?? null, dateFrom ?? null, dateTo ?? null],
  );
  return rows[0];
}

export async function findRealizedMarginByMaterial({ unitId, dateFrom, dateTo }) {
  const { rows } = await pool.query(
    `SELECT
       i.waste_class_id,
       i.condition,
       COALESCE(sum(i.weight_kg), 0) AS total_weight_kg,
       sum(i.weight_kg) FILTER (WHERE i.margin_amount IS NOT NULL) AS margin_weight_kg,
       sum(i.amount) FILTER (WHERE i.margin_amount IS NOT NULL)::bigint AS buy_amount,
       sum(i.sell_amount) FILTER (WHERE i.margin_amount IS NOT NULL)::bigint AS sell_amount,
       sum(i.margin_amount)::bigint AS margin_amount,
       count(*)::int AS item_count
     FROM waste_deposit_items i
     JOIN waste_deposits d ON d.id = i.deposit_id
     WHERE ${REALIZED_FILTER}
     GROUP BY i.waste_class_id, i.condition
     ORDER BY i.waste_class_id, i.condition`,
    [unitId ?? null, dateFrom ?? null, dateTo ?? null],
  );
  return rows;
}
