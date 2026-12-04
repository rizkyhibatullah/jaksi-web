import test from 'node:test';
import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { pool } from '../src/database/pool.js';
import { withLedgerMaintenance } from '../src/database/ledgerMaintenance.js';
import {
  detectBalanceDrift,
  reconcileBalances,
} from '../src/services/balanceReconciliation.service.js';

function isCheckViolation(error) {
  return error.code === '23514';
}

function isAppendOnlyViolation(error) {
  return error.code === '42501';
}

test('trigger dan rekonsiliasi menjaga konsistensi saldo', async (t) => {
  const stamp = Date.now();
  const referenceBase = randomInt(1, 2_000_000_000);

  const userId = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, 'balance-integrity-test', 'Nasabah Uji Saldo', 'nasabah')
       RETURNING id`,
      [`balance-${stamp}-${randomUUID()}@example.test`],
    )
  ).rows[0].id;

  const unitId = (
    await pool.query(
      `INSERT INTO waste_units (code, name, district, subdistrict)
       VALUES ($1, 'Unit Uji Saldo', 'Jakarta Barat', 'Kelurahan Uji')
       RETURNING id`,
      [`BAL-${stamp}`],
    )
  ).rows[0].id;

  await pool.query(
    `INSERT INTO nasabah_profiles (user_id, status) VALUES ($1, 'active')`,
    [userId],
  );

  function insertEntry({ amount, balanceAfter, referenceId }) {
    return pool.query(
      `INSERT INTO balance_entries
         (user_id, unit_id, entry_type, amount, balance_after, reference_type, reference_id)
       VALUES ($1, $2, 'deposit', $3, $4, 'deposit', $5)
       RETURNING id`,
      [userId, unitId, amount, balanceAfter, referenceId],
    );
  }

  async function storedBalance() {
    const { rows } = await pool.query(
      'SELECT balance FROM nasabah_profiles WHERE user_id = $1',
      [userId],
    );
    return Number(rows[0].balance);
  }

  try {
    await t.test('menolak entri ledger dengan balance_after tidak konsisten', async () => {
      await assert.rejects(
        insertEntry({ amount: 1000, balanceAfter: 500, referenceId: referenceBase }),
        isCheckViolation,
      );
      assert.equal(await storedBalance(), 0);
    });

    let firstEntryId;
    let secondEntryId;

    await t.test('menyelaraskan saldo dari ledger dan menolak ubahan manual', async () => {
      const inserted = await insertEntry({
        amount: 1000,
        balanceAfter: 1000,
        referenceId: referenceBase,
      });
      firstEntryId = inserted.rows[0].id;
      assert.equal(await storedBalance(), 1000);

      const second = await insertEntry({
        amount: 500,
        balanceAfter: 1500,
        referenceId: referenceBase + 1,
      });
      secondEntryId = second.rows[0].id;
      assert.equal(await storedBalance(), 1500);

      await assert.rejects(
        pool.query('UPDATE nasabah_profiles SET balance = 5000 WHERE user_id = $1', [userId]),
        isCheckViolation,
      );
      assert.equal(await storedBalance(), 1500);
    });

    await t.test('menolak UPDATE dan DELETE manual pada ledger', async () => {
      await assert.rejects(
        pool.query('UPDATE balance_entries SET amount = 1 WHERE id = $1', [secondEntryId]),
        isAppendOnlyViolation,
      );
      await assert.rejects(
        pool.query('DELETE FROM balance_entries WHERE id = $1', [secondEntryId]),
        isAppendOnlyViolation,
      );

      const { rows } = await pool.query(
        'SELECT amount, balance_after FROM balance_entries WHERE id = $1',
        [secondEntryId],
      );
      assert.equal(Number(rows[0].amount), 500);
      assert.equal(Number(rows[0].balance_after), 1500);
      assert.equal(await storedBalance(), 1500);
    });

    await t.test('mendeteksi ledger tidak konsisten dan tidak memperbaikinya otomatis', async () => {
      await withLedgerMaintenance((client) =>
        client.query('DELETE FROM balance_entries WHERE id = $1', [firstEntryId]),
      );

      const drift = await detectBalanceDrift({ userId });
      assert.equal(drift.length, 1);
      assert.equal(drift[0].stored_balance, 1500);
      assert.equal(drift[0].latest_balance_after, 1500);
      assert.equal(drift[0].ledger_total, 500);
      assert.equal(drift[0].ledger_inconsistent, true);

      const result = await reconcileBalances({ fix: true, userId });
      assert.equal(result.drift_count, 1);
      assert.equal(result.fixed_count, 0);
      assert.equal(result.unresolved_count, 1);
      assert.equal(result.entries[0].action, 'skipped_ledger_inconsistent');
      assert.equal(await storedBalance(), 1500);
    });

    await t.test('memperbaiki drift ketika ledger konsisten', async () => {
      await withLedgerMaintenance((client) =>
        client.query('DELETE FROM balance_entries WHERE id = $1', [secondEntryId]),
      );

      const drift = await detectBalanceDrift({ userId });
      assert.equal(drift.length, 1);
      assert.equal(drift[0].latest_balance_after, 0);
      assert.equal(drift[0].ledger_total, 0);
      assert.equal(drift[0].ledger_inconsistent, false);

      const result = await reconcileBalances({ fix: true, userId });
      assert.equal(result.drift_count, 1);
      assert.equal(result.fixed_count, 1);
      assert.equal(result.unresolved_count, 0);
      assert.equal(result.entries[0].action, 'balance_synced');
      assert.equal(await storedBalance(), 0);
    });
  } finally {
    await withLedgerMaintenance((client) =>
      client.query('DELETE FROM balance_entries WHERE user_id = $1', [userId]),
    );
    await pool.query('DELETE FROM admin_users WHERE id = $1', [userId]);
    await pool.query('DELETE FROM waste_units WHERE id = $1', [unitId]);
  }
});
