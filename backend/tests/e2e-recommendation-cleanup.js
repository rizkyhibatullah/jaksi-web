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

  const facilityIds = [
    state.unknownFacilityId,
    state.verifiedFacilityId,
    state.rejectedFacilityId,
  ].filter(Boolean);

  if (facilityIds.length > 0) {
    await pool.query('DELETE FROM facilities WHERE id = ANY($1::bigint[])', [facilityIds]);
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
    console.error(`Pembersihan rekomendasi E2E gagal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
