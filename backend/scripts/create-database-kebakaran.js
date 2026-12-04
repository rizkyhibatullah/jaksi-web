import pg from 'pg';
import { env } from '../src/config/env.js';

const { Client } = pg;

const DATABASE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

async function main() {
  const databaseName = env.kebakaranDbName;
  if (!DATABASE_NAME_PATTERN.test(databaseName)) {
    throw new Error('KEBAKARAN_DB_NAME hanya boleh memakai huruf, angka, dan garis bawah.');
  }

  const client = new Client({
    host: env.kebakaranDbHost,
    port: env.kebakaranDbPort,
    database: 'postgres',
    user: env.kebakaranDbUser,
    password: env.kebakaranDbPassword,
  });

  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      databaseName,
    ]);
    if (rowCount > 0) {
      console.log(`Database ${databaseName} sudah ada.`);
      return;
    }
    await client.query(`CREATE DATABASE "${databaseName}"`);
    console.log(`Database ${databaseName} berhasil dibuat.`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
