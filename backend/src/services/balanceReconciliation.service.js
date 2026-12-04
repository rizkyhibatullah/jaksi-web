import { withTransaction } from '../database/transaction.js';
import * as balanceIntegrityRepository from '../repositories/balanceIntegrity.repository.js';

function serializeRow(row) {
  return {
    user_id: Number(row.user_id),
    display_name: row.display_name,
    stored_balance: Number(row.stored_balance),
    latest_balance_after: Number(row.latest_balance_after),
    ledger_total: Number(row.ledger_total),
    ledger_inconsistent: Boolean(row.ledger_inconsistent),
  };
}

export async function detectBalanceDrift({ userId = null } = {}) {
  const rows = await balanceIntegrityRepository.listBalanceDrift(undefined, { userId });
  return rows.map(serializeRow);
}

function splitByRepairability(entries) {
  return {
    fixable: entries.filter((row) => !row.ledger_inconsistent),
    unresolved: entries.filter((row) => row.ledger_inconsistent),
  };
}

export async function reconcileBalances({ fix = false, userId = null } = {}) {
  if (!fix) {
    const entries = await detectBalanceDrift({ userId });
    const { fixable, unresolved } = splitByRepairability(entries);
    return {
      mode: 'check',
      drift_count: entries.length,
      fixable_count: fixable.length,
      unresolved_count: unresolved.length,
      entries,
    };
  }

  return withTransaction(async (client) => {
    const rows = await balanceIntegrityRepository.listBalanceDrift(client, {
      forUpdate: true,
      userId,
    });
    const entries = rows.map(serializeRow);
    const { fixable, unresolved } = splitByRepairability(entries);

    for (const row of fixable) {
      await balanceIntegrityRepository.updateProfileBalance(
        row.user_id,
        row.latest_balance_after,
        client,
      );
    }

    return {
      mode: 'fix',
      drift_count: entries.length,
      fixed_count: fixable.length,
      unresolved_count: unresolved.length,
      entries: entries.map((row) => ({
        ...row,
        action: row.ledger_inconsistent ? 'skipped_ledger_inconsistent' : 'balance_synced',
      })),
    };
  });
}
