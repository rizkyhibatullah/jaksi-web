-- Fondasi identitas tiga tingkat: super admin, pengelola unit RT/RW, dan nasabah.
-- Nama tabel admin_users dipertahankan agar kompatibel dengan modul yang sudah berjalan,
-- tetapi kini menyimpan seluruh akun pengguna sistem.

ALTER TABLE admin_users
  ADD COLUMN role VARCHAR(24) NOT NULL DEFAULT 'super_admin',
  ADD COLUMN phone VARCHAR(32),
  ADD COLUMN nik_hash VARCHAR(64),
  ADD COLUMN nik_encrypted TEXT,
  ADD COLUMN nik_last4 VARCHAR(4),
  ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN created_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL;

ALTER TABLE admin_users ALTER COLUMN email DROP NOT NULL;

ALTER TABLE admin_users
  ADD CONSTRAINT admin_users_role_check
  CHECK (role IN ('super_admin', 'module_admin', 'unit_manager', 'nasabah'));

CREATE UNIQUE INDEX admin_users_nik_hash_idx
  ON admin_users (nik_hash)
  WHERE nik_hash IS NOT NULL;

CREATE UNIQUE INDEX admin_users_phone_idx
  ON admin_users (phone)
  WHERE phone IS NOT NULL;

CREATE INDEX admin_users_role_idx ON admin_users (role);
CREATE INDEX admin_users_created_by_idx ON admin_users (created_by);

COMMENT ON COLUMN admin_users.role IS 'super_admin, module_admin, unit_manager, atau nasabah.';
COMMENT ON COLUMN admin_users.nik_hash IS 'HMAC-SHA256 NIK untuk pemeriksaan duplikat. NIK asli tidak disimpan sebagai teks biasa.';
COMMENT ON COLUMN admin_users.nik_encrypted IS 'NIK terenkripsi AES-256-GCM. Hanya didekripsi untuk verifikasi terotorisasi.';
COMMENT ON COLUMN admin_users.nik_last4 IS 'Empat digit terakhir NIK untuk tampilan bermasker.';

CREATE TABLE waste_units (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  district VARCHAR(64) NOT NULL,
  subdistrict VARCHAR(64) NOT NULL,
  rw VARCHAR(8),
  rt VARCHAR(8),
  manager_user_id BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  facility_id BIGINT REFERENCES facilities(id) ON DELETE SET NULL,
  phone VARCHAR(32),
  service_schedule TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX waste_units_subdistrict_idx ON waste_units (subdistrict);
CREATE INDEX waste_units_manager_idx ON waste_units (manager_user_id);
CREATE INDEX waste_units_active_idx ON waste_units (is_active);

COMMENT ON TABLE waste_units IS 'Unit pengelola sampah tingkat RT/RW. Menjadi batas isolasi data pengelola.';
COMMENT ON COLUMN waste_units.facility_id IS 'Tautan opsional ke fasilitas BSU/BSI/TPS3R sebagai off taker atau referensi.';

CREATE TABLE nasabah_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES admin_users(id) ON DELETE CASCADE,
  unit_id BIGINT REFERENCES waste_units(id) ON DELETE SET NULL,
  address TEXT,
  district VARCHAR(64),
  subdistrict VARCHAR(64),
  rw VARCHAR(8),
  rt VARCHAR(8),
  balance BIGINT NOT NULL DEFAULT 0,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  verified_at TIMESTAMPTZ,
  verified_by BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT nasabah_profiles_balance_check CHECK (balance >= 0),
  CONSTRAINT nasabah_profiles_status_check CHECK (status IN ('pending', 'active', 'suspended'))
);

CREATE INDEX nasabah_profiles_unit_idx ON nasabah_profiles (unit_id);
CREATE INDEX nasabah_profiles_status_idx ON nasabah_profiles (status);

COMMENT ON COLUMN nasabah_profiles.balance IS 'Saldo tabungan sampah dalam rupiah. Ledger menjadi sumber kebenaran.';

CREATE TABLE bank_accounts (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  bank_name VARCHAR(64) NOT NULL,
  account_number VARCHAR(32) NOT NULL,
  account_holder VARCHAR(128) NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX bank_accounts_user_idx ON bank_accounts (user_id);
CREATE UNIQUE INDEX bank_accounts_primary_idx ON bank_accounts (user_id) WHERE is_primary;

CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id BIGINT REFERENCES admin_users(id) ON DELETE SET NULL,
  action VARCHAR(64) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(64),
  details JSONB,
  ip VARCHAR(64),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_actor_idx ON audit_logs (actor_user_id);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id);
CREATE INDEX audit_logs_created_idx ON audit_logs (created_at DESC);
