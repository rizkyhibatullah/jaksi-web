import { pool } from '../database/pool.js';

const DEPOSIT_SELECT = `
  d.id, d.unit_id, d.nasabah_user_id, d.recorded_by, d.deposited_at,
  d.total_weight_kg, d.total_amount, d.total_sell_amount, d.total_margin, d.points_earned,
  d.note, d.status, d.voided_at, d.voided_by, d.void_reason,
  d.created_at, d.updated_at,
  u.display_name AS nasabah_name, u.phone AS nasabah_phone, u.nik_last4,
  wu.name AS unit_name, ru.display_name AS recorded_by_name,
  vu.display_name AS voided_by_name,
  (SELECT count(*)::int FROM waste_deposit_items i WHERE i.deposit_id = d.id) AS item_count,
  COALESCE(it.items, '[]'::json) AS items
`;

const WITHDRAWAL_SELECT = `
  w.id, w.unit_id, w.nasabah_user_id, w.bank_account_id, w.bank_name,
  w.account_number, w.account_holder, w.amount, w.status, w.note,
  w.rejection_reason, w.requested_at, w.processed_at, w.processed_by,
  w.reversal_reason, w.reversed_at, w.reversed_by,
  w.created_at, w.updated_at,
  u.display_name AS nasabah_name, u.phone AS nasabah_phone, u.nik_last4,
  wu.name AS unit_name, pu.display_name AS processed_by_name,
  rvu.display_name AS reversed_by_name,
  (w.proof_path IS NOT NULL) AS proof_available
`;

export async function lockNasabahProfile(userId, client) {
  const { rows } = await client.query(
    `SELECT np.user_id, np.unit_id, np.balance, np.status,
            u.display_name, u.role, u.is_active
     FROM nasabah_profiles np
     JOIN admin_users u ON u.id = np.user_id
     WHERE np.user_id = $1
     FOR UPDATE OF np`,
    [userId],
  );
  return rows[0] ?? null;
}

export async function updateNasabahBalance(userId, balance, client) {
  const { rows } = await client.query(
    `UPDATE nasabah_profiles
     SET balance = $1, updated_at = now()
     WHERE user_id = $2
     RETURNING user_id, balance`,
    [balance, userId],
  );
  return rows[0] ?? null;
}

export async function insertBalanceEntry(
  {
    userId,
    unitId,
    entryType,
    amount,
    balanceAfter,
    referenceType,
    referenceId,
    description = null,
    createdBy = null,
  },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO balance_entries
       (user_id, unit_id, entry_type, amount, balance_after,
        reference_type, reference_id, description, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id, user_id, entry_type, amount, balance_after, created_at`,
    [
      userId,
      unitId,
      entryType,
      amount,
      balanceAfter,
      referenceType,
      referenceId,
      description,
      createdBy,
    ],
  );
  return rows[0];
}

export async function createDeposit(
  {
    unitId,
    nasabahUserId,
    recordedBy,
    depositedAt,
    totalWeightKg,
    totalAmount,
    totalSellAmount = null,
    totalMargin = null,
    pointsEarned = 0,
    note = null,
  },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO waste_deposits
       (unit_id, nasabah_user_id, recorded_by, deposited_at,
        total_weight_kg, total_amount, total_sell_amount, total_margin, points_earned, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id, unit_id, nasabah_user_id, deposited_at, total_weight_kg, total_amount,
               total_sell_amount, total_margin, points_earned`,
    [
      unitId,
      nasabahUserId,
      recordedBy,
      depositedAt,
      totalWeightKg,
      totalAmount,
      totalSellAmount,
      totalMargin,
      pointsEarned,
      note,
    ],
  );
  return rows[0];
}

export async function createDepositItem(
  {
    depositId,
    wasteClassId,
    materialName,
    condition,
    weightKg,
    unitPrice,
    priceReferenceId,
    priceEffectiveFrom,
    amount,
    sellPriceReferenceId = null,
    sellPrice = null,
    sellPriceEffectiveFrom = null,
    sellAmount = null,
    marginAmount = null,
  },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO waste_deposit_items
       (deposit_id, waste_class_id, material_name, condition, weight_kg, unit_price,
        price_reference_id, price_effective_from, amount,
        sell_price_reference_id, sell_price, sell_price_effective_from, sell_amount, margin_amount)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::date, $9, $10, $11, $12::date, $13, $14)
     RETURNING id`,
    [
      depositId,
      wasteClassId,
      materialName,
      condition,
      weightKg,
      unitPrice,
      priceReferenceId,
      priceEffectiveFrom,
      amount,
      sellPriceReferenceId,
      sellPrice,
      sellPriceEffectiveFrom,
      sellAmount,
      marginAmount,
    ],
  );
  return rows[0];
}

export async function lockDeposit(id, client) {
  const { rows } = await client.query(
    'SELECT * FROM waste_deposits WHERE id = $1 FOR UPDATE',
    [id],
  );
  return rows[0] ?? null;
}

export async function voidDeposit(id, { voidedBy, reason }, client) {
  const { rows } = await client.query(
    `UPDATE waste_deposits
     SET status = 'voided',
         voided_at = now(),
         voided_by = $1,
         void_reason = $2,
         updated_at = now()
     WHERE id = $3
     RETURNING id, status, voided_at, voided_by, void_reason`,
    [voidedBy, reason, id],
  );
  return rows[0] ?? null;
}

export async function findDepositWithItems(id, client = pool) {
  const depositResult = await client.query(
    `SELECT ${DEPOSIT_SELECT}
     FROM waste_deposits d
     JOIN admin_users u ON u.id = d.nasabah_user_id
     JOIN waste_units wu ON wu.id = d.unit_id
     LEFT JOIN admin_users ru ON ru.id = d.recorded_by
     LEFT JOIN admin_users vu ON vu.id = d.voided_by
     LEFT JOIN LATERAL (
       SELECT json_agg(json_build_object(
         'id', i.id,
         'waste_class_id', i.waste_class_id,
         'material_name', i.material_name,
         'condition', i.condition,
         'weight_kg', i.weight_kg,
         'unit_price', i.unit_price,
         'price_reference_id', i.price_reference_id,
         'price_effective_from', to_char(i.price_effective_from, 'YYYY-MM-DD'),
         'sell_price_reference_id', i.sell_price_reference_id,
         'sell_price', i.sell_price,
         'sell_price_effective_from', to_char(i.sell_price_effective_from, 'YYYY-MM-DD'),
         'sell_amount', i.sell_amount,
         'margin_amount', i.margin_amount,
         'amount', i.amount,
         'class_code', wc.class_code,
         'class_name', wc.display_name
       ) ORDER BY i.id) AS items
       FROM waste_deposit_items i
       JOIN waste_classes wc ON wc.id = i.waste_class_id
       WHERE i.deposit_id = d.id
     ) it ON true
     WHERE d.id = $1`,
    [id],
  );
  const deposit = depositResult.rows[0];
  if (!deposit) {
    return null;
  }
  return deposit;
}

export async function listDeposits({ unitId, nasabahUserId, dateFrom, dateTo, limit, offset }) {
  const conditions = [];
  const params = [];

  if (unitId) {
    params.push(unitId);
    conditions.push(`d.unit_id = $${params.length}`);
  }
  if (nasabahUserId) {
    params.push(nasabahUserId);
    conditions.push(`d.nasabah_user_id = $${params.length}`);
  }
  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`d.deposited_at::date >= $${params.length}::date`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`d.deposited_at::date <= $${params.length}::date`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await pool.query(
    `SELECT count(*)::int AS total FROM waste_deposits d ${where}`,
    params,
  );

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT ${DEPOSIT_SELECT}
     FROM waste_deposits d
     JOIN admin_users u ON u.id = d.nasabah_user_id
     JOIN waste_units wu ON wu.id = d.unit_id
     LEFT JOIN admin_users ru ON ru.id = d.recorded_by
     LEFT JOIN admin_users vu ON vu.id = d.voided_by
     LEFT JOIN LATERAL (
       SELECT json_agg(json_build_object(
         'id', i.id,
         'waste_class_id', i.waste_class_id,
         'material_name', i.material_name,
         'condition', i.condition,
         'weight_kg', i.weight_kg,
         'unit_price', i.unit_price,
         'price_reference_id', i.price_reference_id,
         'price_effective_from', to_char(i.price_effective_from, 'YYYY-MM-DD'),
         'sell_price_reference_id', i.sell_price_reference_id,
         'sell_price', i.sell_price,
         'sell_price_effective_from', to_char(i.sell_price_effective_from, 'YYYY-MM-DD'),
         'sell_amount', i.sell_amount,
         'margin_amount', i.margin_amount,
         'amount', i.amount,
         'class_code', wc.class_code,
         'class_name', wc.display_name
       ) ORDER BY i.id) AS items
       FROM waste_deposit_items i
       JOIN waste_classes wc ON wc.id = i.waste_class_id
       WHERE i.deposit_id = d.id
     ) it ON true
     ${where}
     ORDER BY d.deposited_at DESC, d.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, limit, offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function findBankAccountById(userId, accountId, client) {
  const { rows } = await client.query(
    `SELECT id, bank_name, account_number, account_holder, is_primary
     FROM bank_accounts
     WHERE user_id = $1 AND id = $2`,
    [userId, accountId],
  );
  return rows[0] ?? null;
}

export async function findPrimaryBankAccount(userId, client) {
  const { rows } = await client.query(
    `SELECT id, bank_name, account_number, account_holder, is_primary
     FROM bank_accounts
     WHERE user_id = $1
     ORDER BY is_primary DESC, id
     LIMIT 1`,
    [userId],
  );
  return rows[0] ?? null;
}

export async function findPendingWithdrawalByUser(userId, client) {
  const { rows } = await client.query(
    `SELECT id, amount, status FROM withdrawals
     WHERE nasabah_user_id = $1 AND status = 'pending'
     LIMIT 1`,
    [userId],
  );
  return rows[0] ?? null;
}

export async function createWithdrawal(
  {
    unitId,
    nasabahUserId,
    bankAccountId,
    bankName,
    accountNumber,
    accountHolder,
    amount,
    note = null,
  },
  client,
) {
  const { rows } = await client.query(
    `INSERT INTO withdrawals
       (unit_id, nasabah_user_id, bank_account_id, bank_name,
        account_number, account_holder, amount, note)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, unit_id, nasabah_user_id, amount, status, requested_at`,
    [
      unitId,
      nasabahUserId,
      bankAccountId,
      bankName,
      accountNumber,
      accountHolder,
      amount,
      note,
    ],
  );
  return rows[0];
}

export async function lockWithdrawal(id, client) {
  const { rows } = await client.query(
    `SELECT * FROM withdrawals WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

const WITHDRAWAL_UPDATABLE = {
  status: 'status',
  proofPath: 'proof_path',
  rejectionReason: 'rejection_reason',
  processedAt: 'processed_at',
  processedBy: 'processed_by',
  reversalReason: 'reversal_reason',
  reversedAt: 'reversed_at',
  reversedBy: 'reversed_by',
};

export async function updateWithdrawal(id, updates, client) {
  const assignments = [];
  const params = [];

  for (const [key, column] of Object.entries(WITHDRAWAL_UPDATABLE)) {
    if (updates[key] !== undefined) {
      params.push(updates[key]);
      assignments.push(`${column} = $${params.length}`);
    }
  }

  if (assignments.length === 0) {
    return;
  }

  params.push(id);
  await client.query(
    `UPDATE withdrawals
     SET ${assignments.join(', ')}, updated_at = now()
     WHERE id = $${params.length}`,
    params,
  );
}

export async function findWithdrawalById(id, client = pool) {
  const { rows } = await client.query(
    `SELECT ${WITHDRAWAL_SELECT}, w.proof_path
     FROM withdrawals w
     JOIN admin_users u ON u.id = w.nasabah_user_id
     JOIN waste_units wu ON wu.id = w.unit_id
     LEFT JOIN admin_users pu ON pu.id = w.processed_by
     LEFT JOIN admin_users rvu ON rvu.id = w.reversed_by
     WHERE w.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function listWithdrawals({
  unitId,
  nasabahUserId,
  status,
  dateFrom,
  dateTo,
  limit,
  offset,
}) {
  const conditions = [];
  const params = [];

  if (unitId) {
    params.push(unitId);
    conditions.push(`w.unit_id = $${params.length}`);
  }
  if (nasabahUserId) {
    params.push(nasabahUserId);
    conditions.push(`w.nasabah_user_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`w.status = $${params.length}`);
  }
  if (dateFrom) {
    params.push(dateFrom);
    conditions.push(`w.requested_at::date >= $${params.length}::date`);
  }
  if (dateTo) {
    params.push(dateTo);
    conditions.push(`w.requested_at::date <= $${params.length}::date`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await pool.query(
    `SELECT count(*)::int AS total FROM withdrawals w ${where}`,
    params,
  );

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT ${WITHDRAWAL_SELECT}
     FROM withdrawals w
     JOIN admin_users u ON u.id = w.nasabah_user_id
     JOIN waste_units wu ON wu.id = w.unit_id
     LEFT JOIN admin_users pu ON pu.id = w.processed_by
     LEFT JOIN admin_users rvu ON rvu.id = w.reversed_by
     ${where}
     ORDER BY
       CASE w.status WHEN 'pending' THEN 0 ELSE 1 END,
       w.requested_at DESC,
       w.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, limit, offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function listBalanceEntries({ userId, entryType, limit, offset }) {
  const conditions = ['be.user_id = $1'];
  const params = [userId];

  if (entryType) {
    params.push(entryType);
    conditions.push(`be.entry_type = $${params.length}`);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const countResult = await pool.query(
    `SELECT count(*)::int AS total FROM balance_entries be ${where}`,
    params,
  );

  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;
  const listResult = await pool.query(
    `SELECT be.id, be.entry_type, be.amount, be.balance_after,
            be.reference_type, be.reference_id, be.description,
            be.created_at, be.created_by, u.display_name AS created_by_name
     FROM balance_entries be
     LEFT JOIN admin_users u ON u.id = be.created_by
     ${where}
     ORDER BY be.created_at DESC, be.id DESC
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    [...params, limit, offset],
  );

  return { total: countResult.rows[0].total, rows: listResult.rows };
}

export async function getTransactionSummary(unitId) {
  const { rows } = await pool.query(
    `SELECT
       (SELECT count(*)::int FROM waste_deposits WHERE unit_id = $1) AS deposit_count,
       (SELECT COALESCE(sum(total_amount), 0)::bigint FROM waste_deposits WHERE unit_id = $1)
         AS deposit_amount,
       (SELECT COALESCE(sum(total_weight_kg), 0) FROM waste_deposits WHERE unit_id = $1)
         AS deposit_weight,
       (SELECT count(*)::int FROM withdrawals WHERE unit_id = $1 AND status = 'pending')
         AS pending_withdrawals,
       (SELECT COALESCE(sum(amount), 0)::bigint FROM withdrawals
          WHERE unit_id = $1 AND status = 'pending') AS pending_withdrawal_amount,
       (SELECT COALESCE(sum(amount), 0)::bigint FROM withdrawals
          WHERE unit_id = $1 AND status = 'paid') AS paid_withdrawal_amount`,
    [unitId],
  );
  return rows[0];
}






export async function getDepositReportSummary({ unitId, dateFrom, dateTo }) {
  const { rows } = await pool.query(
    `SELECT
       count(*) FILTER (WHERE status = 'posted')::int AS deposit_count,
       COALESCE(sum(total_amount) FILTER (WHERE status = 'posted'), 0)::bigint
         AS deposit_amount,
       COALESCE(sum(total_weight_kg) FILTER (WHERE status = 'posted'), 0)
         AS deposit_weight,
       count(*) FILTER (WHERE status = 'voided')::int AS voided_deposit_count,
       COALESCE(sum(total_amount) FILTER (WHERE status = 'voided'), 0)::bigint
         AS voided_deposit_amount
     FROM waste_deposits
     WHERE ($1::bigint IS NULL OR unit_id = $1)
       AND ($2::date IS NULL OR deposited_at::date >= $2::date)
       AND ($3::date IS NULL OR deposited_at::date <= $3::date)`,
    [unitId, dateFrom, dateTo],
  );
  return rows[0];
}

export async function getWithdrawalReportSummary({ unitId, dateFrom, dateTo }) {
  const { rows } = await pool.query(
    `SELECT
       count(*) FILTER (WHERE status = 'paid')::int AS paid_withdrawal_count,
       COALESCE(sum(amount) FILTER (WHERE status = 'paid'), 0)::bigint
         AS paid_withdrawal_amount,
       count(*) FILTER (WHERE status = 'pending')::int AS pending_withdrawal_count,
       COALESCE(sum(amount) FILTER (WHERE status = 'pending'), 0)::bigint
         AS pending_withdrawal_amount,
       count(*) FILTER (WHERE status = 'rejected')::int AS rejected_withdrawal_count,
       count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_withdrawal_count,
       count(*) FILTER (WHERE status = 'reversed')::int AS reversed_withdrawal_count,
       COALESCE(sum(amount) FILTER (WHERE status = 'reversed'), 0)::bigint
         AS reversed_withdrawal_amount
     FROM withdrawals
     WHERE ($1::bigint IS NULL OR unit_id = $1)
       AND ($2::date IS NULL OR requested_at::date >= $2::date)
       AND ($3::date IS NULL OR requested_at::date <= $3::date)`,
    [unitId, dateFrom, dateTo],
  );
  return rows[0];
}

export async function getNasabahReport({ unitId, dateFrom, dateTo }) {
  const { rows } = await pool.query(
    `SELECT u.id, u.display_name, u.phone, np.status, np.balance,
            COALESCE(d.deposit_count, 0)::int AS deposit_count,
            COALESCE(d.deposit_amount, 0)::bigint AS deposit_amount,
            COALESCE(d.deposit_weight, 0) AS deposit_weight,
            COALESCE(d.voided_deposit_count, 0)::int AS voided_deposit_count,
            COALESCE(w.paid_withdrawal_count, 0)::int AS paid_withdrawal_count,
            COALESCE(w.paid_withdrawal_amount, 0)::bigint AS paid_withdrawal_amount,
            COALESCE(w.pending_withdrawal_count, 0)::int AS pending_withdrawal_count,
            COALESCE(w.pending_withdrawal_amount, 0)::bigint AS pending_withdrawal_amount
     FROM nasabah_profiles np
     JOIN admin_users u ON u.id = np.user_id
     LEFT JOIN (
       SELECT nasabah_user_id,
              count(*) FILTER (WHERE status = 'posted')::int AS deposit_count,
              COALESCE(sum(total_amount) FILTER (WHERE status = 'posted'), 0)::bigint
                AS deposit_amount,
              COALESCE(sum(total_weight_kg) FILTER (WHERE status = 'posted'), 0)
                AS deposit_weight,
              count(*) FILTER (WHERE status = 'voided')::int AS voided_deposit_count
       FROM waste_deposits
       WHERE ($1::bigint IS NULL OR unit_id = $1)
         AND ($2::date IS NULL OR deposited_at::date >= $2::date)
         AND ($3::date IS NULL OR deposited_at::date <= $3::date)
       GROUP BY nasabah_user_id
     ) d ON d.nasabah_user_id = np.user_id
     LEFT JOIN (
       SELECT nasabah_user_id,
              count(*) FILTER (WHERE status = 'paid')::int AS paid_withdrawal_count,
              COALESCE(sum(amount) FILTER (WHERE status = 'paid'), 0)::bigint
                AS paid_withdrawal_amount,
              count(*) FILTER (WHERE status = 'pending')::int AS pending_withdrawal_count,
              COALESCE(sum(amount) FILTER (WHERE status = 'pending'), 0)::bigint
                AS pending_withdrawal_amount
       FROM withdrawals
       WHERE ($1::bigint IS NULL OR unit_id = $1)
         AND ($2::date IS NULL OR requested_at::date >= $2::date)
         AND ($3::date IS NULL OR requested_at::date <= $3::date)
       GROUP BY nasabah_user_id
     ) w ON w.nasabah_user_id = np.user_id
     WHERE ($1::bigint IS NULL OR np.unit_id = $1)
     ORDER BY u.display_name, u.id`,
    [unitId, dateFrom, dateTo],
  );
  return rows;
}

export async function listDepositReportRows({ unitId, dateFrom, dateTo }) {
  const { rows } = await pool.query(
    `SELECT d.deposited_at, d.status, d.total_weight_kg, d.total_amount,
            d.note, d.void_reason,
            u.display_name AS nasabah_name, u.phone AS nasabah_phone,
            wu.name AS unit_name, wu.code AS unit_code
     FROM waste_deposits d
     JOIN admin_users u ON u.id = d.nasabah_user_id
     JOIN waste_units wu ON wu.id = d.unit_id
     WHERE ($1::bigint IS NULL OR d.unit_id = $1)
       AND ($2::date IS NULL OR d.deposited_at::date >= $2::date)
       AND ($3::date IS NULL OR d.deposited_at::date <= $3::date)
     ORDER BY d.deposited_at, d.id`,
    [unitId ?? null, dateFrom, dateTo],
  );
  return rows;
}

export async function listWithdrawalReportRows({ unitId, dateFrom, dateTo }) {
  const { rows } = await pool.query(
    `SELECT w.requested_at, w.processed_at, w.status, w.amount,
            w.bank_name, w.account_number, w.account_holder, w.rejection_reason,
            w.reversal_reason,
            (w.proof_path IS NOT NULL) AS proof_available,
            u.display_name AS nasabah_name, u.phone AS nasabah_phone,
            wu.name AS unit_name, wu.code AS unit_code
     FROM withdrawals w
     JOIN admin_users u ON u.id = w.nasabah_user_id
     JOIN waste_units wu ON wu.id = w.unit_id
     WHERE ($1::bigint IS NULL OR w.unit_id = $1)
       AND ($2::date IS NULL OR w.requested_at::date >= $2::date)
       AND ($3::date IS NULL OR w.requested_at::date <= $3::date)
     ORDER BY w.requested_at, w.id`,
    [unitId ?? null, dateFrom, dateTo],
  );
  return rows;
}


export async function getUnitReportRows({ unitId, dateFrom, dateTo }) {
  const { rows } = await pool.query(
    `SELECT wu.id, wu.code, wu.name, wu.district, wu.subdistrict,
            COALESCE(d.deposit_count, 0)::int AS deposit_count,
            COALESCE(d.deposit_amount, 0)::bigint AS deposit_amount,
            COALESCE(d.deposit_weight, 0) AS deposit_weight,
            COALESCE(d.voided_deposit_count, 0)::int AS voided_deposit_count,
            COALESCE(w.paid_withdrawal_count, 0)::int AS paid_withdrawal_count,
            COALESCE(w.paid_withdrawal_amount, 0)::bigint AS paid_withdrawal_amount,
            COALESCE(w.pending_withdrawal_count, 0)::int AS pending_withdrawal_count,
            COALESCE(w.pending_withdrawal_amount, 0)::bigint AS pending_withdrawal_amount,
            COALESCE(n.nasabah_count, 0)::int AS nasabah_count,
            COALESCE(n.total_balance, 0)::bigint AS total_balance
     FROM waste_units wu
     LEFT JOIN (
       SELECT unit_id,
              count(*) FILTER (WHERE status = 'posted')::int AS deposit_count,
              COALESCE(sum(total_amount) FILTER (WHERE status = 'posted'), 0)::bigint
                AS deposit_amount,
              COALESCE(sum(total_weight_kg) FILTER (WHERE status = 'posted'), 0)
                AS deposit_weight,
              count(*) FILTER (WHERE status = 'voided')::int AS voided_deposit_count
       FROM waste_deposits
       WHERE ($1::bigint IS NULL OR unit_id = $1)
         AND ($2::date IS NULL OR deposited_at::date >= $2::date)
         AND ($3::date IS NULL OR deposited_at::date <= $3::date)
       GROUP BY unit_id
     ) d ON d.unit_id = wu.id
     LEFT JOIN (
       SELECT unit_id,
              count(*) FILTER (WHERE status = 'paid')::int AS paid_withdrawal_count,
              COALESCE(sum(amount) FILTER (WHERE status = 'paid'), 0)::bigint
                AS paid_withdrawal_amount,
              count(*) FILTER (WHERE status = 'pending')::int AS pending_withdrawal_count,
              COALESCE(sum(amount) FILTER (WHERE status = 'pending'), 0)::bigint
                AS pending_withdrawal_amount
       FROM withdrawals
       WHERE ($1::bigint IS NULL OR unit_id = $1)
         AND ($2::date IS NULL OR requested_at::date >= $2::date)
         AND ($3::date IS NULL OR requested_at::date <= $3::date)
       GROUP BY unit_id
     ) w ON w.unit_id = wu.id
     LEFT JOIN (
       SELECT unit_id, count(*)::int AS nasabah_count,
              COALESCE(sum(balance), 0)::bigint AS total_balance
       FROM nasabah_profiles
       GROUP BY unit_id
     ) n ON n.unit_id = wu.id
     WHERE ($1::bigint IS NULL OR wu.id = $1)
     ORDER BY wu.name, wu.id`,
    [unitId, dateFrom, dateTo],
  );
  return rows;
}
