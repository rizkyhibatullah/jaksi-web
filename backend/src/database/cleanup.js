import { pool } from '../database/pool.js';
import { runCleanup } from '../services/maintenance.service.js';

async function main() {
  const result = await runCleanup();
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    console.error(`Pembersihan gagal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
