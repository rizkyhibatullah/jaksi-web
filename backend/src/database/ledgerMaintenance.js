import { pool } from './pool.js';

const ALLOW_FLAG = 'pilahin.allow_ledger_maintenance';

/**
 * Menjalankan operasi pemeliharaan ledger (mis. pembersihan data uji) dalam satu
 * transaksi dengan GUC lokal yang membuka blokir append-only. Jangan dipakai
 * untuk alur bisnis; koreksi saldo harus memakai entri pembalik.
 */
export async function withLedgerMaintenance(handler) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT set_config($1, $2, true)', [ALLOW_FLAG, 'on']);
    const result = await handler(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
