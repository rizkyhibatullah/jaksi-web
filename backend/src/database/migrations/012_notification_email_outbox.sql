-- Antrean email notifikasi. Baris dibuat dalam transaksi yang sama dengan
-- notifikasi in-app, lalu dikirim oleh dispatcher di luar transaksi agar
-- kegagalan SMTP tidak membatalkan transaksi keuangan.

CREATE TABLE notification_email_outbox (
  id BIGSERIAL PRIMARY KEY,
  notification_id BIGINT NOT NULL UNIQUE
    REFERENCES notifications(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  recipient_email VARCHAR(320) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  scheduled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT notification_email_outbox_status_check
    CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
  CONSTRAINT notification_email_outbox_attempts_check CHECK (attempts >= 0)
);

CREATE INDEX notification_email_outbox_pending_idx
  ON notification_email_outbox (scheduled_at, id) WHERE status = 'pending';
CREATE INDEX notification_email_outbox_created_idx
  ON notification_email_outbox (created_at DESC);

COMMENT ON TABLE notification_email_outbox IS
  'Antrean email notifikasi yang dikirim asinkron oleh dispatcher.';
COMMENT ON COLUMN notification_email_outbox.status IS
  'pending menunggu kirim, sending sedang dikirim, sent terkirim, failed gagal permanen.';
COMMENT ON COLUMN notification_email_outbox.scheduled_at IS
  'Waktu kirim berikutnya; dipakai untuk backoff setelah kegagalan.';
