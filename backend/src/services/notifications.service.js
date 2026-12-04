import { HttpError } from '../utils/httpError.js';
import { env } from '../config/env.js';
import * as notificationsRepository from '../repositories/notifications.repository.js';
import * as emailOutboxRepository from '../repositories/emailOutbox.repository.js';
import { isEmailConfigured } from './email.service.js';

const MAX_PAGE_SIZE = 100;
const EMAIL_SUBJECT_PREFIX = '[JAKSI] ';

function pagination(page, limit) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(limit) || 20));
  return { page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit };
}

function buildEmailBody(notification) {
  const baseUrl = env.appPublicUrl.replace(/\/+$/, '');
  return [
    notification.body ?? notification.title,
    '',
    `Buka aplikasi: ${baseUrl}/masuk`,
    '',
    'Email otomatis dari JAKSI. Jangan balas email ini.',
  ].join('\n');
}

async function createNotificationWithEmail(client, payload, { sendEmail = true } = {}) {
  const notification = await notificationsRepository.createNotification(payload, client);
  const {
    recipient_email: recipientEmail,
    recipient_email_enabled: recipientEmailEnabled,
    ...result
  } = notification;

  if (sendEmail && recipientEmail && recipientEmailEnabled !== false && isEmailConfigured()) {
    await emailOutboxRepository.enqueue(
      {
        notificationId: result.id,
        userId: result.user_id,
        recipientEmail,
        subject: `${EMAIL_SUBJECT_PREFIX}${result.title}`,
        body: buildEmailBody(result),
      },
      client,
    );
  }

  return result;
}

export async function notifyUser(client, payload, options = {}) {
  return createNotificationWithEmail(client, payload, options);
}

export async function notifyUnitManager(client, unitId, payload) {
  const managerId = await notificationsRepository.findUnitManagerId(unitId, client);
  if (!managerId) {
    return null;
  }
  return createNotificationWithEmail(client, { ...payload, userId: managerId });
}

export async function notifyActiveUnitManagers(client, payload) {
  const managerIds = await notificationsRepository.findActiveUnitManagerIds(client);
  const notifications = [];
  for (const userId of managerIds) {
    notifications.push(await createNotificationWithEmail(client, { ...payload, userId }));
  }
  return notifications;
}

export async function notifyActiveNasabah(client, payload, { sendEmail = false } = {}) {
  const nasabahIds = await notificationsRepository.findActiveNasabahIds(client);
  const notifications = [];
  for (const userId of nasabahIds) {
    notifications.push(
      await createNotificationWithEmail(client, { ...payload, userId }, { sendEmail }),
    );
  }
  return notifications;
}

export async function listNotifications(actor, { page, limit, unreadOnly }) {
  const paging = pagination(page, limit);
  const { total, unread, rows } = await notificationsRepository.listForUser({
    userId: actor.id,
    limit: paging.limit,
    offset: paging.offset,
    unreadOnly,
  });
  return {
    rows,
    meta: { page: paging.page, limit: paging.limit, total, unread },
  };
}

export async function markRead(actor, id) {
  const notification = await notificationsRepository.markRead(actor.id, id);
  if (!notification) {
    throw new HttpError(404, 'NOT_FOUND', 'Notifikasi tidak ditemukan.');
  }
  return notification;
}

export async function markAllRead(actor) {
  const updated = await notificationsRepository.markAllRead(actor.id);
  return { updated, unread: 0 };
}
