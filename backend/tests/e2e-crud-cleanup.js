import { pool } from '../src/database/pool.js';

async function main() {
  await pool.query("DELETE FROM facilities WHERE facility_code LIKE 'E2E-FORM-%'");
}

main()
  .catch((error) => {
    console.error(`Pembersihan CRUD E2E gagal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());