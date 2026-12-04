import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { pool } from '../src/database/pool.js';
import { withTransaction } from '../src/database/transaction.js';
import * as emailOutboxRepository from '../src/repositories/emailOutbox.repository.js';
import { processEmailOutbox } from '../src/services/emailOutbox.service.js';
import * as notificationsService from '../src/services/notifications.service.js';

const app = createApp();

async function createUser(email) {
  const { rows } = await pool.query(
    `INSERT INTO admin_users (email, password_hash, display_name)
     VALUES ($1, 'email-outbox-test', 'Email Outbox Test') RETURNING id`,
    [email],
  );
  return rows[0].id;
}

async function createNotification(userId, title) {
  const { rows } = await pool.query(
    `INSERT INTO notifications (user_id, type, title, body)
     VALUES ($1, 'deposit_created', $2, 'Isi notifikasi uji.') RETURNING id`,
    [userId, title],
  );
  return rows[0].id;
}

test('antrean email notifikasi terkirim dan dicoba ulang saat gagal', async () => {
  const email = `email-outbox-${Date.now()}-${randomUUID()}@example.test`;
  const userId = await createUser(email);
  const sentNotificationId = await createNotification(userId, 'Uji terkirim');
  const retriedNotificationId = await createNotification(userId, 'Uji ulang');

  try {
    await emailOutboxRepository.enqueue({
      notificationId: sentNotificationId,
      userId,
      recipientEmail: email,
      subject: '[JAKSI] Uji terkirim',
      body: 'Isi email uji.',
    });

    const delivered = [];
    const sentResult = await processEmailOutbox({
      limit: 10,
      sendMail: async (message) => {
        delivered.push(message);
      },
    });
    assert.ok(sentResult.sent >= 1);
    assert.ok(
      delivered.some(
        (message) => message.to === email && message.subject === '[JAKSI] Uji terkirim',
      ),
    );

    const sentRow = await pool.query(
      'SELECT status, attempts, sent_at FROM notification_email_outbox WHERE notification_id = $1',
      [sentNotificationId],
    );
    assert.equal(sentRow.rows[0].status, 'sent');
    assert.equal(sentRow.rows[0].attempts, 1);
    assert.ok(sentRow.rows[0].sent_at);

    await emailOutboxRepository.enqueue({
      notificationId: retriedNotificationId,
      userId,
      recipientEmail: email,
      subject: '[JAKSI] Uji ulang',
      body: 'Isi email uji ulang.',
    });

    const failedResult = await processEmailOutbox({
      limit: 10,
      maxAttempts: 2,
      retryDelaySeconds: 0,
      sendMail: async () => {
        throw new Error('SMTP tidak tersedia');
      },
    });
    assert.ok(failedResult.failed >= 1);

    const pendingRow = await pool.query(
      'SELECT status, attempts, last_error FROM notification_email_outbox WHERE notification_id = $1',
      [retriedNotificationId],
    );
    assert.equal(pendingRow.rows[0].status, 'pending');
    assert.equal(pendingRow.rows[0].attempts, 1);
    assert.equal(pendingRow.rows[0].last_error, 'SMTP tidak tersedia');

    await processEmailOutbox({
      limit: 10,
      maxAttempts: 2,
      retryDelaySeconds: 0,
      sendMail: async () => {},
    });

    const retriedRow = await pool.query(
      'SELECT status, attempts FROM notification_email_outbox WHERE notification_id = $1',
      [retriedNotificationId],
    );
    assert.equal(retriedRow.rows[0].status, 'sent');
    assert.equal(retriedRow.rows[0].attempts, 2);
  } finally {
    await pool.query('DELETE FROM admin_users WHERE id = $1', [userId]);
  }
});

test('laporan status email tersedia untuk super admin dan pengguna', async () => {
  const stamp = `${Date.now()}-${randomUUID()}`;
  const password = 'EmailReportPass123';
  const passwordHash = await bcrypt.hash(password, 4);
  const adminEmail = `email-report-admin-${stamp}@example.test`;
  const recipientEmail = `email-report-user-${stamp}@example.test`;
  const createdUserIds = [];

  const admin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, 'Admin Email Report', 'super_admin') RETURNING id`,
      [adminEmail, passwordHash],
    )
  ).rows[0];
  createdUserIds.push(admin.id);

  const recipient = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role, is_active)
       VALUES ($1, $2, 'Penerima Email Report', 'nasabah', true) RETURNING id`,
      [recipientEmail, passwordHash],
    )
  ).rows[0];
  createdUserIds.push(recipient.id);

  async function createOutboxNotification(title) {
    const notificationId = await createNotification(recipient.id, title);
    await emailOutboxRepository.enqueue({
      notificationId,
      userId: recipient.id,
      recipientEmail,
      subject: `[JAKSI] ${title}`,
      body: 'Isi email laporan.',
    });
    return notificationId;
  }

  try {
    const sentNotificationId = await createOutboxNotification('Laporan terkirim');
    const failedNotificationId = await createOutboxNotification('Laporan gagal');

    await pool.query(
      `UPDATE notification_email_outbox
       SET status = 'sent', attempts = 1, sent_at = now()
       WHERE notification_id = $1`,
      [sentNotificationId],
    );
    await pool.query(
      `UPDATE notification_email_outbox
       SET status = 'failed', attempts = 3, last_error = 'SMTP tidak tersedia'
       WHERE notification_id = $1`,
      [failedNotificationId],
    );

    const adminAgent = request.agent(app);
    const recipientAgent = request.agent(app);

    await adminAgent
      .post('/api/v1/auth/login')
      .send({ identifier: adminEmail, password })
      .expect(200);
    await recipientAgent
      .post('/api/v1/auth/login')
      .send({ identifier: recipientEmail, password })
      .expect(200);

    const summary = await adminAgent
      .get(`/api/v1/admin/emails/summary?search=${encodeURIComponent(recipientEmail)}`)
      .expect(200);
    assert.equal(typeof summary.body.data.email_configured, 'boolean');
    assert.equal(summary.body.data.total, 2);
    assert.equal(summary.body.data.sent, 1);
    assert.equal(summary.body.data.failed, 1);
    assert.equal(summary.body.data.pending, 0);

    const failedList = await adminAgent
      .get(
        `/api/v1/admin/emails?status=failed&search=${encodeURIComponent(recipientEmail)}&limit=10`,
      )
      .expect(200);
    assert.equal(failedList.body.meta.total, 1);
    assert.equal(failedList.body.data[0].status, 'failed');
    assert.equal(failedList.body.data[0].attempts, 3);
    assert.equal(failedList.body.data[0].last_error, 'SMTP tidak tersedia');
    assert.equal(failedList.body.data[0].user_name, 'Penerima Email Report');
    assert.equal(failedList.body.data[0].recipient_email, recipientEmail);

    await adminAgent
      .get('/api/v1/admin/emails?status=bukan-status')
      .expect(400);
    await adminAgent
      .get('/api/v1/admin/emails/summary?date_from=2099-01-01&date_to=2000-01-01')
      .expect(400);

    await recipientAgent.get('/api/v1/admin/emails/summary').expect(403);

    const notifications = await recipientAgent
      .get('/api/v1/notifications?limit=20')
      .expect(200);
    const statusByTitle = new Map(
      notifications.body.data.map((row) => [row.title, row.email_status]),
    );
    assert.equal(statusByTitle.get('Laporan terkirim'), 'sent');
    assert.equal(statusByTitle.get('Laporan gagal'), 'failed');
    assert.equal(statusByTitle.get('Uji terkirim'), undefined);

    const failedId = failedList.body.data[0].id;
    const resent = await adminAgent
      .post(`/api/v1/admin/emails/${failedId}/resend`)
      .expect(200);
    assert.equal(resent.body.data.email.status, 'pending');
    assert.equal(resent.body.data.email.attempts, 0);

    const requeuedRow = await pool.query(
      'SELECT status, attempts, last_error FROM notification_email_outbox WHERE id = $1',
      [failedId],
    );
    assert.equal(requeuedRow.rows[0].status, 'pending');
    assert.equal(requeuedRow.rows[0].attempts, 0);
    assert.equal(requeuedRow.rows[0].last_error, null);

    await adminAgent.post(`/api/v1/admin/emails/${failedId}/resend`).expect(409);
    await recipientAgent.post(`/api/v1/admin/emails/${failedId}/resend`).expect(403);
    await adminAgent.post('/api/v1/admin/emails/999999999/resend').expect(404);

    const sentList = await adminAgent
      .get(`/api/v1/admin/emails?status=sent&search=${encodeURIComponent(recipientEmail)}`)
      .expect(200);
    await adminAgent
      .post(`/api/v1/admin/emails/${sentList.body.data[0].id}/resend`)
      .expect(409);
  } finally {
    if (createdUserIds.length > 0) {
      await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [
        createdUserIds,
      ]);
    }
  }
});

test('preferensi email mematikan antrean tanpa mematikan notifikasi in-app', async () => {
  const email = `email-preference-${Date.now()}-${randomUUID()}@example.test`;
  const password = 'EmailPreferencePass123';
  const passwordHash = await bcrypt.hash(password, 4);
  const userId = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, 'Preferensi Email', 'nasabah') RETURNING id`,
      [email, passwordHash],
    )
  ).rows[0].id;

  const previousEmailEnabled = env.emailEnabled;
  env.emailEnabled = true;

  try {
    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/login')
      .send({ identifier: email, password })
      .expect(200);

    const initial = await agent.get('/api/v1/auth/me').expect(200);
    assert.equal(initial.body.data.user.email_notifications_enabled, true);

    const updated = await agent
      .patch('/api/v1/auth/me')
      .send({ email_notifications_enabled: false })
      .expect(200);
    assert.equal(updated.body.data.user.email_notifications_enabled, false);

    await withTransaction((client) =>
      notificationsService.notifyUser(client, {
        userId,
        type: 'deposit_created',
        title: 'Preferensi nonaktif',
        body: 'Tetap masuk in-app.',
      }),
    );

    let outbox = await pool.query(
      'SELECT count(*)::int AS total FROM notification_email_outbox WHERE user_id = $1',
      [userId],
    );
    assert.equal(outbox.rows[0].total, 0);

    await agent
      .patch('/api/v1/auth/me')
      .send({ email_notifications_enabled: true })
      .expect(200);

    await withTransaction((client) =>
      notificationsService.notifyUser(client, {
        userId,
        type: 'deposit_created',
        title: 'Preferensi aktif',
        body: 'Masuk antrean email.',
      }),
    );

    outbox = await pool.query(
      'SELECT count(*)::int AS total FROM notification_email_outbox WHERE user_id = $1',
      [userId],
    );
    assert.equal(outbox.rows[0].total, 1);

    const inApp = await pool.query(
      'SELECT count(*)::int AS total FROM notifications WHERE user_id = $1',
      [userId],
    );
    assert.equal(inApp.rows[0].total, 2);
  } finally {
    env.emailEnabled = previousEmailEnabled;
    await pool.query('DELETE FROM admin_users WHERE id = $1', [userId]);
  }
});
