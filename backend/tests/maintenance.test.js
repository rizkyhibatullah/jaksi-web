import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../src/config/env.js';
import { pool } from '../src/database/pool.js';
import {
  pruneNotifications,
  pruneOrphanedWithdrawalProofs,
  pruneSessions,
} from '../src/services/maintenance.service.js';

test('pembersihan sesi, notifikasi, dan bukti transfer orphan', async () => {
  const userId = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name)
       VALUES ($1, 'maintenance-test', 'Maintenance Test') RETURNING id`,
      [`maintenance-${Date.now()}-${randomUUID()}@example.test`],
    )
  ).rows[0].id;

  const sessionIds = {
    expired: randomUUID(),
    active: randomUUID(),
    revokedOld: randomUUID(),
    revokedRecent: randomUUID(),
  };

  const orphanFile = path.join(env.withdrawalStorageDir, `orphan-${randomUUID()}.png`);
  const newFile = path.join(env.withdrawalStorageDir, `new-${randomUUID()}.png`);

  try {
    await pool.query(
      `INSERT INTO admin_sessions (id, admin_user_id, expires_at, revoked_at)
       VALUES
         ($1, $5, now() - interval '1 hour', NULL),
         ($2, $5, now() + interval '1 hour', NULL),
         ($3, $5, now() + interval '1 hour', now() - interval '40 days'),
         ($4, $5, now() + interval '1 hour', now() - interval '1 day')`,
      [
        sessionIds.expired,
        sessionIds.active,
        sessionIds.revokedOld,
        sessionIds.revokedRecent,
        userId,
      ],
    );

    const sessions = await pruneSessions({ retentionDays: 30 });
    assert.ok(sessions.deleted >= 2);

    const remainingSessions = await pool.query(
      'SELECT id FROM admin_sessions WHERE admin_user_id = $1 ORDER BY id',
      [userId],
    );
    const remainingIds = remainingSessions.rows.map((row) => row.id);
    assert.deepEqual(remainingIds.sort(), [sessionIds.active, sessionIds.revokedRecent].sort());

    const notificationRows = await pool.query(
      `INSERT INTO notifications
         (user_id, type, title, body, read_at, created_at)
       VALUES
         ($1, 'deposit_created', 'Lama dibaca', NULL, now() - interval '100 days',
          now() - interval '100 days'),
         ($1, 'deposit_created', 'Baru dibaca', NULL, now() - interval '1 day',
          now() - interval '1 day'),
         ($1, 'deposit_created', 'Lama belum dibaca', NULL, NULL,
          now() - interval '100 days')
       RETURNING id, title`,
      [userId],
    );
    assert.equal(notificationRows.rows.length, 3);

    const notifications = await pruneNotifications({ retentionDays: 90 });
    assert.ok(notifications.deleted >= 1);

    const remainingNotifications = await pool.query(
      'SELECT title FROM notifications WHERE user_id = $1 ORDER BY title',
      [userId],
    );
    assert.deepEqual(
      remainingNotifications.rows.map((row) => row.title),
      ['Baru dibaca', 'Lama belum dibaca'],
    );

    await mkdir(env.withdrawalStorageDir, { recursive: true });
    await writeFile(orphanFile, Buffer.from('orphan'));
    await writeFile(newFile, Buffer.from('new'));
    const oldTime = new Date(Date.now() - 48 * 60 * 60 * 1000);
    await utimes(orphanFile, oldTime, oldTime);

    const proofs = await pruneOrphanedWithdrawalProofs({ maxAgeHours: 24 });
    assert.ok(proofs.removed >= 1);

    await assert.rejects(unlink(orphanFile), { code: 'ENOENT' });
    await unlink(newFile);
  } finally {
    await pool.query('DELETE FROM admin_users WHERE id = $1', [userId]);
    for (const filePath of [orphanFile, newFile]) {
      try {
        await unlink(filePath);
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }
    }
  }
});

