-- Fase transaksi: setoran sampah, ledger saldo rupiah, dan pencairan manual.
-- Setoran dan pencairan tidak dihapus; koreksi dilakukan melalui status/ledger.

CREATE TABLE waste_deposits (
  id BIGSERIAL PRIMARY KEY,
  unit_id BIGINT NOT NULL REFERENCES waste_units(id) ON DELETE RESTRICT,
  nasabah_user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  recorded_by BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  deposited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  total_weight_kg NUMERIC(12,3) NOT NULL,
  total_amount BIGINT NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT waste_deposits_weight_check CHECK (total_weight_kg > 0),
  CONSTRAINT waste_deposits_amount_check CHECK (total_amount >= 0)
);

CREATE INDEX waste_deposits_unit_idx ON waste_deposits (unit_id, deposited_at DESC);
CREATE INDEX waste_deposits_nasabah_idx ON waste_deposits (nasabah_user_id, deposited_at DESC);

COMMENT ON TABLE waste_deposits IS 'Setoran sampah nasabah pada unit RT/RW.';
COMMENT ON COLUMN waste_deposits.total_amount IS 'Total nilai setoran dalam rupiah. Harga per item disimpan sebagai snapshot.';

CREATE TABLE waste_deposit_items (
  id BIGSERIAL PRIMARY KEY,
  deposit_id BIGINT NOT NULL REFERENCES waste_deposits(id) ON DELETE CASCADE,
  waste_class_id BIGINT NOT NULL REFERENCES waste_classes(id) ON DELETE RESTRICT,
  material_name VARCHAR(128) NOT NULL,
  condition VARCHAR(16) NOT NULL,
  weight_kg NUMERIC(10,3) NOT NULL,
  unit_price BIGINT NOT NULL,
  amount BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT waste_deposit_items_condition_check
    CHECK (condition IN ('clean', 'mixed', 'contaminated')),
  CONSTRAINT waste_deposit_items_weight_check CHECK (weight_kg > 0),
  CONSTRAINT waste_deposit_items_price_check CHECK (unit_price >= 0),
  CONSTRAINT waste_deposit_items_amount_check CHECK (amount >= 0)
);

CREATE INDEX waste_deposit_items_deposit_idx ON waste_deposit_items (deposit_id);

COMMENT ON COLUMN waste_deposit_items.unit_price IS 'Harga per kg dalam rupiah saat setoran dicatat.';

CREATE TABLE balance_entries (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  unit_id BIGINT NOT NULL REFERENCES waste_units(id) ON DELETE RESTRICT,
  entry_type VARCHAR(24) NOT NULL,
  amount BIGINT NOT NULL,
  balance_after BIGINT NOT NULL,
  reference_type VARCHAR(24) NOT NULL,
  reference_id BIGINT NOT NULL,
  description TEXT,
  created_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT balance_entries_type_check
    CHECK (entry_type IN ('deposit', 'withdrawal', 'withdrawal_refund')),
  CONSTRAINT balance_entries_amount_check CHECK (amount <> 0),
  CONSTRAINT balance_entries_balance_check CHECK (balance_after >= 0),
  CONSTRAINT balance_entries_reference_type_check
    CHECK (reference_type IN ('deposit', 'withdrawal'))
);

CREATE INDEX balance_entries_user_idx ON balance_entries (user_id, created_at DESC);
CREATE INDEX balance_entries_unit_idx ON balance_entries (unit_id, created_at DESC);
CREATE UNIQUE INDEX balance_entries_reference_unique_idx
  ON balance_entries (reference_type, reference_id, entry_type);

COMMENT ON TABLE balance_entries IS 'Ledger saldo rupiah. Positif menambah saldo, negatif mengurangi.';
COMMENT ON COLUMN balance_entries.amount IS 'Nilai rupiah bertanda; negatif untuk debit pencairan.';

CREATE TABLE withdrawals (
  id BIGSERIAL PRIMARY KEY,
  unit_id BIGINT NOT NULL REFERENCES waste_units(id) ON DELETE RESTRICT,
  nasabah_user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  bank_account_id BIGINT REFERENCES bank_accounts(id) ON DELETE SET NULL,
  bank_name VARCHAR(64) NOT NULL,
  account_number VARCHAR(32) NOT NULL,
  account_holder VARCHAR(128) NOT NULL,
  amount BIGINT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  note TEXT,
  rejection_reason TEXT,
  proof_path TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  processed_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT withdrawals_amount_check CHECK (amount > 0),
  CONSTRAINT withdrawals_status_check
    CHECK (status IN ('pending', 'paid', 'rejected', 'cancelled'))
);

CREATE INDEX withdrawals_unit_idx ON withdrawals (unit_id, requested_at DESC);
CREATE INDEX withdrawals_nasabah_idx ON withdrawals (nasabah_user_id, requested_at DESC);
CREATE INDEX withdrawals_status_idx ON withdrawals (status, requested_at DESC);
CREATE UNIQUE INDEX withdrawals_pending_user_unique_idx
  ON withdrawals (nasabah_user_id) WHERE status = 'pending';

COMMENT ON TABLE withdrawals IS 'Pengajuan pencairan saldo nasabah yang diproses manual oleh pengelola unit.';
COMMENT ON COLUMN withdrawals.proof_path IS 'Path bukti transfer yang diunggah pengelola saat status menjadi paid.';
