-- Preferensi email notifikasi per pengguna. Default aktif agar perilaku lama
-- tidak berubah; pengguna dapat mematikan pengiriman email tanpa kehilangan
-- notifikasi in-app.

ALTER TABLE admin_users
  ADD COLUMN IF NOT EXISTS email_notifications_enabled BOOLEAN NOT NULL DEFAULT true;

COMMENT ON COLUMN admin_users.email_notifications_enabled IS
  'Bila false, notifikasi in-app tetap dibuat tetapi tidak dimasukkan ke antrean email.';
