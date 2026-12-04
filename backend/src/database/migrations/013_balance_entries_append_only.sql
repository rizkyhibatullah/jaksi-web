-- Ledger balance_entries bersifat append-only.
-- Koreksi saldo dilakukan dengan entri pembalik baru, bukan mengubah/menghapus
-- entri lama. Penghapusan hanya diizinkan untuk pemeliharaan eksplisit melalui
-- GUC lokal transaksi `pilahin.allow_ledger_maintenance = 'on'` (dipakai skrip
-- pembersihan data uji), dan TRUNCATE selalu ditolak.

CREATE OR REPLACE FUNCTION balance_entries_block_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('pilahin.allow_ledger_maintenance', true) = 'on' THEN
    RETURN NEW;
  END IF;

  -- FK created_by ON DELETE SET NULL menghasilkan UPDATE metadata; izinkan
  -- hanya perubahan created_by menjadi NULL tanpa menyentuh nilai finansial.
  IF NEW.created_by IS NULL
     AND OLD.created_by IS NOT NULL
     AND NEW.id = OLD.id
     AND NEW.user_id = OLD.user_id
     AND NEW.unit_id = OLD.unit_id
     AND NEW.entry_type = OLD.entry_type
     AND NEW.amount = OLD.amount
     AND NEW.balance_after = OLD.balance_after
     AND NEW.reference_type = OLD.reference_type
     AND NEW.reference_id = OLD.reference_id
     AND NEW.created_at = OLD.created_at
     AND NEW.description IS NOT DISTINCT FROM OLD.description THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'balance_entries bersifat append-only; UPDATE tidak diizinkan.'
    USING ERRCODE = '42501';
END;
$$;

CREATE OR REPLACE FUNCTION balance_entries_block_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('pilahin.allow_ledger_maintenance', true) = 'on' THEN
    RETURN OLD;
  END IF;

  RAISE EXCEPTION
    'balance_entries bersifat append-only; DELETE hanya melalui pemeliharaan eksplisit.'
    USING ERRCODE = '42501';
END;
$$;

CREATE OR REPLACE FUNCTION balance_entries_block_truncate()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('pilahin.allow_ledger_maintenance', true) = 'on' THEN
    RETURN NULL;
  END IF;

  RAISE EXCEPTION
    'balance_entries bersifat append-only; TRUNCATE hanya melalui pemeliharaan eksplisit.'
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS balance_entries_block_update_trg ON balance_entries;
CREATE TRIGGER balance_entries_block_update_trg
BEFORE UPDATE ON balance_entries
FOR EACH ROW EXECUTE FUNCTION balance_entries_block_update();

DROP TRIGGER IF EXISTS balance_entries_block_delete_trg ON balance_entries;
CREATE TRIGGER balance_entries_block_delete_trg
BEFORE DELETE ON balance_entries
FOR EACH ROW EXECUTE FUNCTION balance_entries_block_delete();

DROP TRIGGER IF EXISTS balance_entries_block_truncate_trg ON balance_entries;
CREATE TRIGGER balance_entries_block_truncate_trg
BEFORE TRUNCATE ON balance_entries
FOR EACH STATEMENT EXECUTE FUNCTION balance_entries_block_truncate();

COMMENT ON FUNCTION balance_entries_block_update() IS
  'Menolak UPDATE manual pada ledger; hanya metadata created_by yang boleh menjadi NULL.';
COMMENT ON FUNCTION balance_entries_block_delete() IS
  'Menolak DELETE manual pada ledger kecuali pemeliharaan eksplisit.';
COMMENT ON FUNCTION balance_entries_block_truncate() IS
  'Menolak TRUNCATE pada ledger kecuali pemeliharaan eksplisit.';
