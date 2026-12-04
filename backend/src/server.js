import { createApp } from './app.js';
import { env } from './config/env.js';
import { kebakaranPool } from './database/kebakaran/pool.js';
import { pool } from './database/pool.js';
import { startEmailDispatcher } from './services/emailOutbox.service.js';

const app = createApp();
const server = app.listen(env.port, () => {
  console.log(`API JAKSI (Jakarta Siaga) berjalan di http://localhost:${env.port}/api/v1`);
});

const emailTimer = startEmailDispatcher();
if (emailTimer) {
  console.log(`Dispatcher email aktif setiap ${env.emailDispatchIntervalSeconds} detik.`);
}

function shutdown(signal) {
  console.log(`Menerima ${signal}, menutup server.`);
  if (emailTimer) {
    clearInterval(emailTimer);
  }
  server.close(async () => {
    await Promise.all([pool.end(), kebakaranPool.end()]);
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
