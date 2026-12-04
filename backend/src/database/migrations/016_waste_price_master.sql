CREATE TABLE waste_price_references (
  id BIGSERIAL PRIMARY KEY,
  waste_class_id BIGINT NOT NULL REFERENCES waste_classes(id) ON DELETE RESTRICT,
  condition VARCHAR(16) NOT NULL,
  unit VARCHAR(16) NOT NULL DEFAULT 'kg',
  price BIGINT NOT NULL,
  effective_from DATE NOT NULL,
  notes TEXT,
  created_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT waste_price_references_condition_check
    CHECK (condition IN ('clean', 'mixed', 'contaminated')),
  CONSTRAINT waste_price_references_unit_check CHECK (unit = 'kg'),
  CONSTRAINT waste_price_references_price_check CHECK (price > 0)
);

CREATE UNIQUE INDEX waste_price_references_start_unique_idx
  ON waste_price_references (waste_class_id, condition, effective_from);

CREATE INDEX waste_price_references_lookup_idx
  ON waste_price_references (waste_class_id, condition, effective_from DESC);

ALTER TABLE waste_deposit_items
  ADD COLUMN price_reference_id BIGINT REFERENCES waste_price_references(id) ON DELETE RESTRICT,
  ADD COLUMN price_effective_from DATE;

CREATE INDEX waste_deposit_items_price_reference_idx
  ON waste_deposit_items (price_reference_id);

COMMENT ON TABLE waste_price_references IS
  'Harga acuan bank sampah global per kelas material dan kondisi. Baris bersifat append-only; versi berlaku sampai versi berikutnya.';

COMMENT ON COLUMN waste_price_references.unit IS
  'Satuan harga acuan. Saat ini hanya kg.';

COMMENT ON COLUMN waste_price_references.effective_from IS
  'Tanggal mulai berlaku. Harga aktif pada suatu tanggal adalah versi terbaru dengan effective_from <= tanggal tersebut.';

COMMENT ON COLUMN waste_deposit_items.price_reference_id IS
  'Versi harga acuan yang dipakai saat setoran dicatat. NULL untuk setoran lama sebelum fitur harga acuan.';

COMMENT ON COLUMN waste_deposit_items.price_effective_from IS
  'Snapshot tanggal mulai berlaku versi harga acuan yang dipakai.';
