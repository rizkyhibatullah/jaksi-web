import { readFile, unlink } from 'node:fs/promises';
import { pool } from '../src/database/pool.js';
import { withLedgerMaintenance } from '../src/database/ledgerMaintenance.js';

const statePath = process.env.TEST_STATE_PATH;

async function main() {
  if (!statePath) {
    console.error('TEST_STATE_PATH wajib diisi.');
    process.exitCode = 1;
    return;
  }

  let state;
  try {
    state = JSON.parse(await readFile(statePath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      return;
    }
    throw error;
  }

  const userIds = [state.manager?.id, state.nasabah?.id, state.moduleAdmin?.id].filter(Boolean);

  if (userIds.length > 0) {
    await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::bigint[])', [userIds]);
    await pool.query(
      `DELETE FROM point_conversions
       WHERE nasabah_user_id = ANY($1::bigint[]) OR processed_by = ANY($1::bigint[])`,
      [userIds],
    );
    await pool.query(
      `DELETE FROM reward_redemptions
       WHERE nasabah_user_id = ANY($1::bigint[]) OR processed_by = ANY($1::bigint[])`,
      [userIds],
    );
    await pool.query(
      'DELETE FROM rewards WHERE created_by = ANY($1::bigint[]) OR updated_by = ANY($1::bigint[])',
      [userIds],
    );
    await withLedgerMaintenance((client) =>
      client.query(
        `DELETE FROM balance_entries
         WHERE user_id = ANY($1::bigint[]) OR created_by = ANY($1::bigint[])`,
        [userIds],
      ),
    );
    await pool.query(
      `DELETE FROM waste_deposits
       WHERE nasabah_user_id = ANY($1::bigint[]) OR recorded_by = ANY($1::bigint[])`,
      [userIds],
    );
  }

  if (state.sellPriceReferenceId) {
    await pool.query('DELETE FROM waste_sell_price_references WHERE id = $1', [
      state.sellPriceReferenceId,
    ]);
  }
  if (state.buyPriceReferenceId) {
    await pool.query('DELETE FROM waste_price_references WHERE id = $1', [
      state.buyPriceReferenceId,
    ]);
  }

  if (userIds.length > 0) {
    await pool.query('DELETE FROM bank_accounts WHERE user_id = ANY($1::bigint[])', [userIds]);
    await pool.query('DELETE FROM audit_logs WHERE actor_user_id = ANY($1::bigint[])', [userIds]);
    await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [userIds]);
  }

  if (state.unit?.id) {
    await pool.query('DELETE FROM waste_units WHERE id = $1', [state.unit.id]);
  }

  if (state.originalConversionSettings) {
    const settings = state.originalConversionSettings;
    await pool.query(
      `UPDATE point_conversion_settings
       SET is_enabled = $1,
           rupiah_per_point = $2,
           min_points = $3,
           max_points_per_request = $4,
           updated_by = $5,
           updated_at = $6
       WHERE id = 1`,
      [
        settings.is_enabled,
        settings.rupiah_per_point,
        settings.min_points,
        settings.max_points_per_request,
        settings.updated_by,
        settings.updated_at,
      ],
    );
  }

  try {
    await unlink(statePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

main()
  .catch((error) => {
    console.error(`Pembersihan reward E2E gagal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
