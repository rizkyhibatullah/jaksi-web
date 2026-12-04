-- Katalog reward dan penukaran poin nasabah.

CREATE TABLE rewards (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  points_cost INTEGER NOT NULL,
  stock INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT rewards_points_cost_check CHECK (points_cost > 0),
  CONSTRAINT rewards_stock_check CHECK (stock IS NULL OR stock >= 0)
);

CREATE UNIQUE INDEX rewards_name_lower_unique_idx ON rewards (lower(name));
CREATE INDEX rewards_active_idx ON rewards (is_active, points_cost);

CREATE TABLE reward_redemptions (
  id BIGSERIAL PRIMARY KEY,
  reward_id BIGINT NOT NULL REFERENCES rewards(id) ON DELETE RESTRICT,
  nasabah_user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE RESTRICT,
  unit_id BIGINT REFERENCES waste_units(id) ON DELETE SET NULL,
  reward_name VARCHAR(120) NOT NULL,
  points_spent INTEGER NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  note TEXT,
  admin_note TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ,
  processed_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reward_redemptions_points_spent_check CHECK (points_spent > 0),
  CONSTRAINT reward_redemptions_status_check
    CHECK (status IN ('pending', 'fulfilled', 'rejected')),
  CONSTRAINT reward_redemptions_processed_check CHECK (
    (status = 'pending' AND processed_at IS NULL AND processed_by IS NULL)
    OR (status IN ('fulfilled', 'rejected') AND processed_at IS NOT NULL AND processed_by IS NOT NULL)
  )
);

CREATE INDEX reward_redemptions_user_idx
  ON reward_redemptions (nasabah_user_id, requested_at DESC);
CREATE INDEX reward_redemptions_status_idx
  ON reward_redemptions (status, requested_at DESC);
CREATE INDEX reward_redemptions_reward_idx
  ON reward_redemptions (reward_id);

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
    'reward_rejected'
  ));

COMMENT ON TABLE rewards IS
  'Katalog reward global yang dapat ditukar dengan poin nasabah. Stok NULL berarti tidak terbatas.';
COMMENT ON TABLE reward_redemptions IS
  'Riwayat penukaran reward. Stok dipotong saat pengajuan; penolakan mengembalikan stok dan poin.';
COMMENT ON COLUMN reward_redemptions.reward_name IS
  'Snapshot nama reward saat penukaran diajukan.';
COMMENT ON COLUMN reward_redemptions.points_spent IS
  'Poin yang dipakai pada penukaran. Poin pending dan fulfilled mengurangi poin tersedia.';
COMMENT ON COLUMN rewards.stock IS
  'Sisa stok reward. NULL berarti stok tidak terbatas.';
COMMENT ON COLUMN notifications.type IS
  'Jenis peristiwa notifikasi, termasuk perubahan harga acuan dan penukaran reward.';
