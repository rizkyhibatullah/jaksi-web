import pg from 'pg';
import { env } from '../../config/env.js';

const { Pool } = pg;

export const kebakaranPool = new Pool({
  host: env.kebakaranDbHost,
  port: env.kebakaranDbPort,
  database: env.kebakaranDbName,
  user: env.kebakaranDbUser,
  password: env.kebakaranDbPassword,
  max: 5,
});

kebakaranPool.on('error', (error) => {
  console.error('Koneksi PostgreSQL kebakaran idle gagal:', error.message);
});
