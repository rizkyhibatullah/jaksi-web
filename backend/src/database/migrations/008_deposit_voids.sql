-- Koreksi setoran tanpa menghapus data: setoran dibatalkan (void) dan saldo
-- dinetralkan melalui entri ledger pembalik.

ALTER TABLE waste_deposits
  ADD COLUMN status VARCHAR(16) NOT NULL DEFAULT 'posted',
  ADD COLUMN voided_at TIMESTAMPTZ,
  ADD COLUMN voided_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  ADD COLUMN void_reason TEXT;

ALTER TABLE waste_deposits
  ADD CONSTRAINT waste_deposits_status_check
  CHECK (status IN ('posted', 'voided'));

CREATE INDEX waste_deposits_status_idx ON waste_deposits (status, deposited_at DESC);

COMMENT ON COLUMN waste_deposits.status IS 'posted selama berlaku, voided setelah dibatalkan pengelola.';
COMMENT ON COLUMN waste_deposits.void_reason IS 'Alasan pembatalan setoran.';

ALTER TABLE balance_entries
  DROP CONSTRAINT balance_entries_type_check;

ALTER TABLE balance_entries
  ADD CONSTRAINT balance_entries_type_check
  CHECK (entry_type IN ('deposit', 'deposit_reversal', 'withdrawal', 'withdrawal_refund'));
