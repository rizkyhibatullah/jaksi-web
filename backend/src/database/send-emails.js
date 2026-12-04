import { pool } from './pool.js';
import { isEmailConfigured } from '../services/email.service.js';
import { processEmailOutbox } from '../services/emailOutbox.service.js';

async function main() {
  if (!isEmailConfigured()) {
    console.log('SMTP belum dikonfigurasi; tidak ada email yang dikirim.');
    return;
  }
  const result = await processEmailOutbox();
  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    console.error(`Pengiriman email gagal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
