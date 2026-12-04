-- Notifikasi perubahan harga acuan global untuk pengelola unit aktif.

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
    'waste_price_updated'
  ));

COMMENT ON COLUMN notifications.type IS
  'Jenis peristiwa notifikasi, termasuk perubahan harga acuan global.';
