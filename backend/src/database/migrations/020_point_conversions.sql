-- Konversi poin nasabah ke saldo rupiah, terpisah dari penukaran reward.

CREATE TABLE point_conversion_settings (
  id SMALLINT PRIMARY KEY,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  rupiah_per_point INTEGER,
  min_points INTEGER NOT NULL DEFAULT 10,
  max_points_per_request INTEGER NOT NULL DEFAULT 1000,
  updated_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT point_conversion_settings_singleton_check CHECK (id = 1),
  CONSTRAINT point_conversion_settings_rate_check
    CHECK (rupiah_per_point IS NULL OR rupiah_per_point > 0),
  CONSTRAINT point_conversion_settings_min_check CHECK (min_points > 0),
  CONSTRAINT point_conversion_settings_max_check
    CHECK (max_points_per_request > 0 AND max_points_per_request >= min_points),
  CONSTRAINT point_conversion_settings_enabled_check
    CHECK (NOT is_enabled OR rupiah_per_point IS NOT NULL)
);

INSERT INTO point_conversion_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE point_conversions (
  id BIGSERIAL PRIMARY KEY,
  nasabah_user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  unit_id BIGINT REFERENCES waste_units(id) ON DELETE SET NULL,
  points_spent INTEGER NOT NULL,
  rupiah_per_point INTEGER NOT NULL,
  cash_amount BIGINT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  note TEXT,
  admin_note TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  processed_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  balance_entry_id BIGINT UNIQUE REFERENCES balance_entries(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT point_conversions_points_check CHECK (points_spent > 0),
  CONSTRAINT point_conversions_rate_check CHECK (rupiah_per_point > 0),
  CONSTRAINT point_conversions_cash_check CHECK (cash_amount > 0),
  CONSTRAINT point_conversions_amount_check
    CHECK (cash_amount = points_spent::bigint * rupiah_per_point),
  CONSTRAINT point_conversions_status_check
    CHECK (status IN ('pending', 'fulfilled', 'rejected')),
  CONSTRAINT point_conversions_processed_check CHECK (
    (status = 'pending' AND processed_at IS NULL AND processed_by IS NULL)
    OR (status IN ('fulfilled', 'rejected') AND processed_at IS NOT NULL AND processed_by IS NOT NULL)
  ),
  CONSTRAINT point_conversions_balance_entry_check
    CHECK ((status = 'fulfilled') = (balance_entry_id IS NOT NULL))
);

CREATE INDEX point_conversions_user_idx
  ON point_conversions (nasabah_user_id, requested_at DESC);
CREATE INDEX point_conversions_status_idx
  ON point_conversions (status, requested_at DESC);
CREATE INDEX point_conversions_unit_idx
  ON point_conversions (unit_id, requested_at DESC);

ALTER TABLE balance_entries
  DROP CONSTRAINT balance_entries_type_check;

ALTER TABLE balance_entries
  ADD CONSTRAINT balance_entries_type_check
  CHECK (entry_type IN (
    'deposit',
    'deposit_reversal',
    'withdrawal',
    'withdrawal_refund',
    'withdrawal_reversal',
    'point_conversion'
  ));

ALTER TABLE balance_entries
  DROP CONSTRAINT balance_entries_reference_type_check;

ALTER TABLE balance_entries
  ADD CONSTRAINT balance_entries_reference_type_check
  CHECK (reference_type IN ('deposit', 'withdrawal', 'point_conversion'));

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
    'withdrawal_reversed',
    'waste_price_updated',
    'reward_redeemed',
    'reward_fulfilled',
    'reward_rejected',
    'point_conversion_requested',
    'point_conversion_fulfilled',
    'point_conversion_rejected'
  ));

COMMENT ON TABLE point_conversion_settings IS
  'Pengaturan global konversi poin ke saldo rupiah. Baris tunggal id = 1.';
COMMENT ON TABLE point_conversions IS
  'Pengajuan konversi poin nasabah ke saldo rupiah. Poin ditahan saat pending dan saldo dikreditkan saat fulfilled.';
COMMENT ON COLUMN point_conversions.rupiah_per_point IS
  'Snapshot nilai rupiah per poin saat pengajuan, agar perubahan rate tidak mengubah pengajuan lama.';
COMMENT ON COLUMN point_conversions.balance_entry_id IS
  'Entri ledger saldo yang mengkreditkan hasil konversi saat status fulfilled.';
