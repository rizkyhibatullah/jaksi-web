-- Harga jual (offtaker) global dan poin otomatis berbasis margin.

CREATE TABLE waste_sell_price_references (
  id BIGSERIAL PRIMARY KEY,
  waste_class_id BIGINT NOT NULL REFERENCES waste_classes(id) ON DELETE RESTRICT,
  condition VARCHAR(16) NOT NULL,
  unit VARCHAR(16) NOT NULL DEFAULT 'kg',
  price BIGINT NOT NULL,
  effective_from DATE NOT NULL,
  notes TEXT,
  created_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT waste_sell_price_references_condition_check
    CHECK (condition IN ('clean', 'mixed', 'contaminated')),
  CONSTRAINT waste_sell_price_references_unit_check CHECK (unit = 'kg'),
  CONSTRAINT waste_sell_price_references_price_check CHECK (price > 0)
);

CREATE UNIQUE INDEX waste_sell_price_references_start_unique_idx
  ON waste_sell_price_references (waste_class_id, condition, effective_from);

CREATE INDEX waste_sell_price_references_lookup_idx
  ON waste_sell_price_references (waste_class_id, condition, effective_from DESC);

ALTER TABLE waste_deposit_items
  ADD COLUMN sell_price_reference_id BIGINT
    REFERENCES waste_sell_price_references(id) ON DELETE RESTRICT,
  ADD COLUMN sell_price BIGINT,
  ADD COLUMN sell_price_effective_from DATE,
  ADD COLUMN sell_amount BIGINT,
  ADD COLUMN margin_amount BIGINT;

ALTER TABLE waste_deposit_items
  ADD CONSTRAINT waste_deposit_items_sell_price_check
    CHECK (sell_price IS NULL OR sell_price > 0),
  ADD CONSTRAINT waste_deposit_items_sell_amount_check
    CHECK (sell_amount IS NULL OR sell_amount >= 0),
  ADD CONSTRAINT waste_deposit_items_margin_check
    CHECK (margin_amount IS NULL OR sell_amount IS NOT NULL);

CREATE INDEX waste_deposit_items_sell_price_reference_idx
  ON waste_deposit_items (sell_price_reference_id);

ALTER TABLE waste_deposits
  ADD COLUMN total_sell_amount BIGINT,
  ADD COLUMN total_margin BIGINT,
  ADD COLUMN points_earned INTEGER NOT NULL DEFAULT 0;

ALTER TABLE waste_deposits
  ADD CONSTRAINT waste_deposits_points_earned_check CHECK (points_earned >= 0),
  ADD CONSTRAINT waste_deposits_total_margin_check
    CHECK (total_margin IS NULL OR total_sell_amount IS NOT NULL);

COMMENT ON TABLE waste_sell_price_references IS
  'Harga jual bank sampah ke offtaker per kelas material dan kondisi. Baris bersifat append-only; versi berlaku sampai versi berikutnya.';

COMMENT ON COLUMN waste_deposit_items.sell_price IS
  'Snapshot harga jual per kg saat setoran dicatat. NULL bila harga jual belum diatur.';

COMMENT ON COLUMN waste_deposit_items.margin_amount IS
  'Selisih nilai jual dan nilai beli item. NULL bila harga jual belum tersedia.';

COMMENT ON COLUMN waste_deposits.total_margin IS
  'Total margin setoran. NULL bila ada item tanpa harga jual; tidak pernah dianggap nol.';

COMMENT ON COLUMN waste_deposits.points_earned IS
  'Poin otomatis nasabah dari margin setoran (1 poin per Rp1.000 margin, dibulatkan ke bawah).';
