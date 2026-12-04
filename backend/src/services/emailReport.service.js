import { HttpError, validationError } from '../utils/httpError.js';
import { withTransaction } from '../database/transaction.js';
import * as emailOutboxRepository from '../repositories/emailOutbox.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import { isEmailConfigured } from './email.service.js';

const MAX_PAGE_SIZE = 100;

function pagination(page, limit) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(limit) || 20));
  return { page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit };
}

function validateRange(dateFrom, dateTo) {
  if (dateFrom && dateTo && new Date(dateFrom) > new Date(dateTo)) {
    throw validationError([
      { field: 'date_to', message: 'Tanggal akhir tidak boleh lebih awal dari tanggal mulai.' },
    ]);
  }
}

function serializeRow(row) {
  return {
    ...row,
    id: Number(row.id),
    notification_id: Number(row.notification_id),
    user_id: Number(row.user_id),
    attempts: Number(row.attempts),
  };
}

export async function getEmailSummary({ search, dateFrom, dateTo }) {
  validateRange(dateFrom, dateTo);
  const summary = await emailOutboxRepository.getAdminSummary({ search, dateFrom, dateTo });
  return {
    email_configured: isEmailConfigured(),
    total: summary.total,
    pending: summary.pending,
    sending: summary.sending,
    sent: summary.sent,
    failed: summary.failed,
  };
}

export async function listEmails({ status, search, dateFrom, dateTo, page, limit }) {
  validateRange(dateFrom, dateTo);
  const paging = pagination(page, limit);
  const { total, rows } = await emailOutboxRepository.listAdminOutbox({
    status,
    search,
    dateFrom,
    dateTo,
    limit: paging.limit,
    offset: paging.offset,
  });
  return {
    rows: rows.map(serializeRow),
    meta: { page: paging.page, limit: paging.limit, total },
  };
}

export async function resendEmail(actor, id) {
  return withTransaction(async (client) => {
    const requeued = await emailOutboxRepository.requeueFailed(id, client);
    if (!requeued) {
      const existing = await emailOutboxRepository.findAdminOutbox(id, client);
      if (!existing) {
        throw new HttpError(404, 'NOT_FOUND', 'Antrean email tidak ditemukan.');
      }
      throw new HttpError(
        409,
        'INVALID_STATE',
        'Hanya email berstatus gagal yang dapat dikirim ulang.',
      );
    }

    await auditRepository.record(
      {
        actorUserId: actor.id,
        action: 'email_requeued',
        entityType: 'notification_email_outbox',
        entityId: requeued.id,
        details: {
          recipient_email: requeued.recipient_email,
          notification_id: Number(requeued.notification_id),
        },
      },
      client,
    );

    return {
      id: Number(requeued.id),
      status: requeued.status,
      attempts: Number(requeued.attempts),
      scheduled_at: requeued.scheduled_at,
    };
  });
}
