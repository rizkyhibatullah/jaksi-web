import { pool } from '../database/pool.js';

const BUY_PRICE_TABLE = 'waste_price_references';
const SELL_PRICE_TABLE = 'waste_sell_price_references';

const PRICE_SELECT = `
  p.id AS price_reference_id,
  p.waste_class_id,
  p.condition,
  p.unit,
  p.price,
  to_char(p.effective_from, 'YYYY-MM-DD') AS effective_from
`;

export async function lockWasteClass(id, client) {
  const { rows } = await client.query(
    `SELECT id, class_code, class_name, display_name, category
     FROM waste_classes
     WHERE id = $1
     FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

async function findPriceAtDateIn(table, wasteClassId, condition, effectiveFrom, client) {
  const { rows } = await client.query(
    `SELECT ${PRICE_SELECT}
     FROM ${table} p
     WHERE p.waste_class_id = $1
       AND p.condition = $2
       AND p.effective_from = $3::date`,
    [wasteClassId, condition, effectiveFrom],
  );
  return rows[0] ?? null;
}

async function findPriceBeforeDateIn(table, wasteClassId, condition, effectiveFrom, client) {
  const { rows } = await client.query(
    `SELECT ${PRICE_SELECT}
     FROM ${table} p
     WHERE p.waste_class_id = $1
       AND p.condition = $2
       AND p.effective_from < $3::date
     ORDER BY p.effective_from DESC
     LIMIT 1`,
    [wasteClassId, condition, effectiveFrom],
  );
  return rows[0] ?? null;
}

async function createPriceIn(
  table,
  { wasteClassId, condition, unit, price, effectiveFrom, notes, createdBy },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO ${table}
       (waste_class_id, condition, unit, price, effective_from, notes, created_by)
     VALUES ($1, $2, $3, $4, $5::date, $6, $7)
     RETURNING id`,
    [wasteClassId, condition, unit, price, effectiveFrom, notes, createdBy],
  );
  return rows[0];
}

async function findCurrentPricesIn(table, date, client) {
  const { rows } = await client.query(
    `SELECT DISTINCT ON (p.waste_class_id, p.condition)
       ${PRICE_SELECT}
     FROM ${table} p
     WHERE p.effective_from <= $1::date
     ORDER BY p.waste_class_id, p.condition, p.effective_from DESC`,
    [date],
  );
  return rows;
}

async function findCurrentMatrixIn(table, date) {
  const { rows } = await pool.query(
    `SELECT wc.id AS waste_class_id,
            wc.class_code,
            wc.class_name,
            wc.display_name,
            wc.category,
            c.condition,
            p.id AS price_reference_id,
            p.unit,
            p.price,
            to_char(p.effective_from, 'YYYY-MM-DD') AS effective_from
     FROM waste_classes wc
     CROSS JOIN (
       VALUES ('clean', 1), ('mixed', 2), ('contaminated', 3)
     ) AS c(condition, sort_order)
     LEFT JOIN LATERAL (
       SELECT p.id, p.unit, p.price, p.effective_from
       FROM ${table} p
       WHERE p.waste_class_id = wc.id
         AND p.condition = c.condition
         AND p.effective_from <= $1::date
       ORDER BY p.effective_from DESC
       LIMIT 1
     ) p ON true
     ORDER BY wc.id, c.sort_order`,
    [date],
  );
  return rows;
}

async function findHistoryIn(table, wasteClassId, condition) {
  const { rows } = await pool.query(
    `SELECT p.id AS price_reference_id,
            p.waste_class_id,
            p.condition,
            p.unit,
            p.price,
            to_char(p.effective_from, 'YYYY-MM-DD') AS effective_from,
            to_char(
              lead(p.effective_from) OVER (ORDER BY p.effective_from) - 1,
              'YYYY-MM-DD'
            ) AS effective_to,
            p.notes,
            p.created_at,
            u.display_name AS created_by_name
     FROM ${table} p
     LEFT JOIN admin_users u ON u.id = p.created_by
     WHERE p.waste_class_id = $1
       AND p.condition = $2
     ORDER BY p.effective_from DESC`,
    [wasteClassId, condition],
  );
  return rows;
}

export function findPriceAtDate(wasteClassId, condition, effectiveFrom, client = pool) {
  return findPriceAtDateIn(BUY_PRICE_TABLE, wasteClassId, condition, effectiveFrom, client);
}

export function findSellPriceAtDate(wasteClassId, condition, effectiveFrom, client = pool) {
  return findPriceAtDateIn(SELL_PRICE_TABLE, wasteClassId, condition, effectiveFrom, client);
}

export function findPriceBeforeDate(wasteClassId, condition, effectiveFrom, client = pool) {
  return findPriceBeforeDateIn(BUY_PRICE_TABLE, wasteClassId, condition, effectiveFrom, client);
}

export function findSellPriceBeforeDate(wasteClassId, condition, effectiveFrom, client = pool) {
  return findPriceBeforeDateIn(
    SELL_PRICE_TABLE,
    wasteClassId,
    condition,
    effectiveFrom,
    client,
  );
}

export function createPrice(payload, client) {
  return createPriceIn(BUY_PRICE_TABLE, payload, client);
}

export function createSellPrice(payload, client) {
  return createPriceIn(SELL_PRICE_TABLE, payload, client);
}

export function findCurrentPrices(date, client = pool) {
  return findCurrentPricesIn(BUY_PRICE_TABLE, date, client);
}

export function findCurrentSellPrices(date, client = pool) {
  return findCurrentPricesIn(SELL_PRICE_TABLE, date, client);
}

export function findCurrentMatrix(date) {
  return findCurrentMatrixIn(BUY_PRICE_TABLE, date);
}

export function findCurrentSellMatrix(date) {
  return findCurrentMatrixIn(SELL_PRICE_TABLE, date);
}

export function findHistory(wasteClassId, condition) {
  return findHistoryIn(BUY_PRICE_TABLE, wasteClassId, condition);
}

export function findSellHistory(wasteClassId, condition) {
  return findHistoryIn(SELL_PRICE_TABLE, wasteClassId, condition);
}

export async function findRecentNews(limit) {
  const { rows } = await pool.query(
    `SELECT p.id AS price_reference_id,
            p.waste_class_id,
            wc.class_code,
            wc.display_name,
            wc.category,
            p.condition,
            p.unit,
            p.price,
            to_char(p.effective_from, 'YYYY-MM-DD') AS effective_from,
            p.notes,
            p.created_at,
            u.display_name AS created_by_name,
            prev.price AS previous_price,
            to_char(prev.effective_from, 'YYYY-MM-DD') AS previous_effective_from
     FROM waste_price_references p
     JOIN waste_classes wc ON wc.id = p.waste_class_id
     LEFT JOIN admin_users u ON u.id = p.created_by
     LEFT JOIN LATERAL (
       SELECT p2.price, p2.effective_from
       FROM waste_price_references p2
       WHERE p2.waste_class_id = p.waste_class_id
         AND p2.condition = p.condition
         AND p2.effective_from < p.effective_from
       ORDER BY p2.effective_from DESC
       LIMIT 1
     ) prev ON true
     ORDER BY p.created_at DESC, p.id DESC
     LIMIT $1`,
    [limit],
  );
  return rows;
}
