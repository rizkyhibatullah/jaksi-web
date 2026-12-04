import { env } from '../config/env.js';
import { isEmailConfigured, sendEmail } from './email.service.js';
import * as emailOutboxRepository from '../repositories/emailOutbox.repository.js';

const DEFAULT_BATCH_SIZE = 20;

export async function processEmailOutbox({
  sendMail = sendEmail,
  limit = DEFAULT_BATCH_SIZE,
  maxAttempts = env.emailMaxAttempts,
  retryDelaySeconds = env.emailRetryDelaySeconds,
} = {}) {
  const rows = await emailOutboxRepository.claimPending(limit);

  let sent = 0;
  let failed = 0;

  for (const row of rows) {
    let delivered = false;
    try {
      await sendMail({
        to: row.recipient_email,
        subject: row.subject,
        text: row.body,
      });
      delivered = true;
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Email outbox #${row.id} gagal: ${message}`);
      await emailOutboxRepository.markFailed({
        id: row.id,
        error: message,
        maxAttempts,
        retryDelaySeconds,
      });
    }

    if (delivered) {
      await emailOutboxRepository.markSent(row.id);
      sent += 1;
    }
  }

  return { processed: rows.length, sent, failed };
}

export function startEmailDispatcher({
  intervalSeconds = env.emailDispatchIntervalSeconds,
  ...options
} = {}) {
  if (!isEmailConfigured()) {
    return null;
  }

  const intervalMs = Math.max(5, Number(intervalSeconds) || 60) * 1000;
  let running = false;

  async function tick() {
    if (running) {
      return;
    }
    running = true;
    try {
      const result = await processEmailOutbox(options);
      if (result.processed > 0) {
        console.log(
          `Dispatcher email: ${result.sent} terkirim, ${result.failed} gagal dari ${result.processed} antrean.`,
        );
      }
    } catch (error) {
      console.error(`Dispatcher email gagal: ${error.message}`);
    } finally {
      running = false;
    }
  }

  tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return timer;
}
