import { pool } from '../database/pool.js';
import { isEmailConfigured } from '../services/email.service.js';

function uptimeSeconds() {
  return Math.round(process.uptime());
}

export function live(req, res) {
  return res.json({ data: { status: 'ok', uptime_seconds: uptimeSeconds() } });
}

export async function ready(req, res) {
  const startedAt = Date.now();
  try {
    await pool.query('SELECT 1');
    return res.json({
      data: {
        status: 'ok',
        database: 'ok',
        database_latency_ms: Date.now() - startedAt,
        uptime_seconds: uptimeSeconds(),
        email_configured: isEmailConfigured(),
      },
    });
  } catch (error) {
    console.error('Health check gagal:', error.message);
    return res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database tidak dapat diakses.',
      },
    });
  }
}

export const check = ready;
