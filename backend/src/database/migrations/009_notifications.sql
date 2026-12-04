-- Notifikasi in-app untuk aktivitas setoran dan pencairan.
-- Notifikasi tidak menggantikan audit_logs; keduanya memiliki tujuan berbeda.

CREATE TABLE notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  type VARCHAR(48) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT,
  reference_type VARCHAR(32),
  reference_id BIGINT,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT notifications_type_check
    CHECK (type IN (
      'deposit_created',
      'deposit_voided',
      'withdrawal_requested',
      'withdrawal_paid',
      'withdrawal_rejected',
      'withdrawal_cancelled'
    ))
);

CREATE INDEX notifications_user_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_unread_idx ON notifications (user_id) WHERE read_at IS NULL;

COMMENT ON TABLE notifications IS 'Notifikasi in-app per pengguna. read_at NULL berarti belum dibaca.';
COMMENT ON COLUMN notifications.reference_id IS 'ID setoran atau pencairan terkait, tanpa foreign key agar riwayat notifikasi tetap ada.';
