import { pool } from './pool.js';
import { reconcileBalances } from '../services/balanceReconciliation.service.js';

function readUserId() {
  const inline = process.argv.find((arg) => arg.startsWith('--user-id='));
  const raw = inline ? inline.slice('--user-id='.length) : null;
  if (!raw) {
    return null;
  }
  const userId = Number(raw);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Nilai --user-id harus bilangan bulat positif.');
  }
  return userId;
}

const fix = process.argv.includes('--fix');

async function main() {
  const userId = readUserId();
  const result = await reconcileBalances({ fix, userId });
  console.log(JSON.stringify(result, null, 2));

  if (result.unresolved_count > 0) {
    process.exitCode = 1;
  } else if (!fix && result.drift_count > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(`Rekonsiliasi saldo gagal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
