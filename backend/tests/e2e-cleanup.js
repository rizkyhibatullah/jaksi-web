import { readFile, unlink } from 'node:fs/promises';
import { pool } from '../src/database/pool.js';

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

  await pool.query('DELETE FROM material_mapping WHERE id = $1', [state.mappingId]);
  await pool.query('DELETE FROM facility_material_prices WHERE id = $1', [state.priceId]);
  await pool.query('DELETE FROM facilities WHERE id = $1', [state.facilityId]);
  await pool.query("DELETE FROM facilities WHERE facility_code LIKE 'E2E-FORM-%'");
  await pool.query('DELETE FROM waste_price_references WHERE created_by = $1', [state.adminId]);
  await pool.query('DELETE FROM admin_users WHERE id = $1', [state.adminId]);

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
    console.error(`Pembersihan E2E gagal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());