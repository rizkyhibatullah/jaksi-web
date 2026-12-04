import pg from 'pg';
import { env } from '../config/env.js';

const { Pool } = pg;

export const pool = new Pool({
  host: env.dbHost,
  port: env.dbPort,
  database: env.dbName,
  user: env.dbUser,
  password: env.dbPassword,
  max: 5,
});

pool.on('error', (error) => {
  console.error('Koneksi PostgreSQL idle gagal:', error.message);
});
