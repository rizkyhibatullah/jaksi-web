import { readdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { pool } from '../database/pool.js';

export async function pruneSessions(
  { retentionDays = env.sessionRetentionDays } = {},
  client = pool,
) {
  const { rowCount } = await client.query(
    `DELETE FROM admin_sessions
     WHERE expires_at < now()
        OR (revoked_at IS NOT NULL
            AND revoked_at < now() - ($1::int * interval '1 day'))`,
    [Math.max(0, Number(retentionDays) || 0)],
  );
  return { deleted: rowCount };
}

export async function pruneNotifications(
  { retentionDays = env.notificationRetentionDays } = {},
  client = pool,
) {
  const { rowCount } = await client.query(
    `DELETE FROM notifications
     WHERE read_at IS NOT NULL
       AND read_at < now() - ($1::int * interval '1 day')`,
    [Math.max(0, Number(retentionDays) || 0)],
  );
  return { deleted: rowCount };
}

export async function pruneEmailOutbox(
  { retentionDays = env.notificationRetentionDays } = {},
  client = pool,
) {
  const { rowCount } = await client.query(
    `DELETE FROM notification_email_outbox
     WHERE status IN ('sent', 'failed')
       AND updated_at < now() - ($1::int * interval '1 day')`,
    [Math.max(0, Number(retentionDays) || 0)],
  );
  return { deleted: rowCount };
}

export async function pruneOrphanedWithdrawalProofs({
  maxAgeHours = env.withdrawalOrphanAgeHours,
  storageDir = env.withdrawalStorageDir,
} = {}) {
  let entries;
  try {
    entries = await readdir(storageDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { scanned: 0, removed: 0 };
    }
    throw error;
  }

  const { rows } = await pool.query(
    'SELECT proof_path FROM withdrawals WHERE proof_path IS NOT NULL',
  );
  const referenced = new Set(rows.map((row) => path.resolve(row.proof_path)));
  const cutoff = Date.now() - Math.max(0, Number(maxAgeHours) || 0) * 60 * 60 * 1000;

  let scanned = 0;
  let removed = 0;

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }
    const fullPath = path.resolve(storageDir, entry.name);
    if (referenced.has(fullPath)) {
      continue;
    }

    let info;
    try {
      info = await stat(fullPath);
    } catch (error) {
      if (error.code === 'ENOENT') {
        continue;
      }
      throw error;
    }
    if (info.mtimeMs > cutoff) {
      continue;
    }

    scanned += 1;
    try {
      await unlink(fullPath);
      removed += 1;
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  return { scanned, removed };
}

export async function runCleanup({
  sessionRetentionDays = env.sessionRetentionDays,
  notificationRetentionDays = env.notificationRetentionDays,
  orphanMaxAgeHours = env.withdrawalOrphanAgeHours,
} = {}) {
  const sessions = await pruneSessions({ retentionDays: sessionRetentionDays });
  const notifications = await pruneNotifications({
    retentionDays: notificationRetentionDays,
  });
  const emailOutbox = await pruneEmailOutbox({
    retentionDays: notificationRetentionDays,
  });
  const withdrawalProofs = await pruneOrphanedWithdrawalProofs({
    maxAgeHours: orphanMaxAgeHours,
  });
  return { sessions, notifications, emailOutbox, withdrawalProofs };
}
