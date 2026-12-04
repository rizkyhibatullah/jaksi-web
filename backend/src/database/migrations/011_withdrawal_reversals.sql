-- Koreksi pencairan yang sudah dibayar. Status paid tidak dikembalikan menjadi
-- pending; koreksi menetapkan status reversed dan mencatat entri ledger pembalik
-- agar jejak pembayaran serta bukti transfer tetap tersimpan.

ALTER TABLE withdrawals
  ADD COLUMN reversed_at TIMESTAMPTZ,
  ADD COLUMN reversed_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  ADD COLUMN reversal_reason TEXT;

ALTER TABLE withdrawals
  DROP CONSTRAINT withdrawals_status_check;

ALTER TABLE withdrawals
  ADD CONSTRAINT withdrawals_status_check
  CHECK (status IN ('pending', 'paid', 'rejected', 'cancelled', 'reversed'));

ALTER TABLE balance_entries
  DROP CONSTRAINT balance_entries_type_check;

ALTER TABLE balance_entries
  ADD CONSTRAINT balance_entries_type_check
  CHECK (entry_type IN (
    'deposit',
    'deposit_reversal',
    'withdrawal',
    'withdrawal_refund',
    'withdrawal_reversal'
  ));

ALTER TABLE notifications
  DROP CONSTRAINT notifications_type_check;

ALTER TABLE notifications
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN (
    'deposit_created',
    'deposit_voided',
    'withdrawal_requested',
    'withdrawal_paid',
    'withdrawal_rejected',
    'withdrawal_cancelled',
    'withdrawal_reversed'
  ));

CREATE INDEX withdrawals_reversed_idx
  ON withdrawals (reversed_at DESC) WHERE reversed_at IS NOT NULL;

COMMENT ON COLUMN withdrawals.reversal_reason IS
  'Alasan koreksi pencairan yang sudah dibayar.';
COMMENT ON COLUMN withdrawals.reversed_at IS
  'Waktu koreksi pencairan berstatus paid dicatat.';
