import { readFile, unlink } from 'node:fs/promises';
import { pool } from '../src/database/pool.js';
import { withLedgerMaintenance } from '../src/database/ledgerMaintenance.js';
import { removeWithdrawalProof } from '../src/utils/fileStorage.js';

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

  const createdUsers = await pool.query(
    "SELECT id FROM admin_users WHERE email LIKE 'e2e-created-%@example.test'",
  );
  const userIds = [
    state.manager?.id,
    state.nasabah?.id,
    state.moduleAdmin?.id,
    ...createdUsers.rows.map((row) => row.id),
  ].filter(Boolean);

  if (userIds.length > 0) {
    const proofRows = await pool.query(
      'SELECT proof_path FROM withdrawals WHERE nasabah_user_id = ANY($1::bigint[])',
      [userIds],
    );
    for (const row of proofRows.rows) {
      await removeWithdrawalProof(row.proof_path);
    }

    await withLedgerMaintenance((client) =>
      client.query(
        `DELETE FROM balance_entries
         WHERE user_id = ANY($1::bigint[]) OR created_by = ANY($1::bigint[])`,
        [userIds],
      ),
    );
    await pool.query(
      `DELETE FROM withdrawals
       WHERE nasabah_user_id = ANY($1::bigint[]) OR processed_by = ANY($1::bigint[])`,
      [userIds],
    );
    await pool.query(
      `DELETE FROM waste_deposits
       WHERE nasabah_user_id = ANY($1::bigint[]) OR recorded_by = ANY($1::bigint[])`,
      [userIds],
    );
    if (Array.isArray(state.priceReferenceIds) && state.priceReferenceIds.length > 0) {
      await pool.query('DELETE FROM waste_price_references WHERE id = ANY($1::bigint[])', [
        state.priceReferenceIds,
      ]);
    }
    await pool.query('DELETE FROM bank_accounts WHERE user_id = ANY($1::bigint[])', [userIds]);
    await pool.query('DELETE FROM audit_logs WHERE actor_user_id = ANY($1::bigint[])', [userIds]);
    await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [userIds]);
  }

  if (state.unit?.id) {
    await pool.query('DELETE FROM waste_units WHERE id = $1', [state.unit.id]);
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
    console.error(`Pembersihan transaksi E2E gagal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
