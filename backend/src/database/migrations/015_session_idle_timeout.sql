-- Idle timeout sesi pengguna: sesi ditolak bila tidak dipakai melebihi
-- SESSION_IDLE_MINUTES. Sesi yang sudah ada diisi now() agar tidak langsung
-- dianggap idle setelah migrasi diterapkan.

ALTER TABLE admin_sessions
  ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now();

COMMENT ON COLUMN admin_sessions.last_seen_at IS
  'Waktu terakhir sesi dipakai; sesi ditolak bila lebih lama dari SESSION_IDLE_MINUTES.';
