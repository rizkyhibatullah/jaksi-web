-- Konsistensi saldo: trigger menjadi jaring pengaman di luar service transaksi.
-- Ledger balance_entries tetap sumber kebenaran; nasabah_profiles.balance harus
-- selalu sama dengan balance_after pada entri terakhir.

CREATE OR REPLACE FUNCTION balance_entries_validate_insert()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  current_balance BIGINT;
BEGIN
  SELECT np.balance INTO current_balance
  FROM nasabah_profiles np
  WHERE np.user_id = NEW.user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profil nasabah % tidak ditemukan untuk entri saldo.', NEW.user_id
      USING ERRCODE = '23503';
  END IF;

  IF NEW.balance_after <> current_balance + NEW.amount THEN
    RAISE EXCEPTION
      'balance_after % tidak konsisten: saldo % + amount % = %.',
      NEW.balance_after, current_balance, NEW.amount, current_balance + NEW.amount
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS balance_entries_validate_insert_trg ON balance_entries;
CREATE TRIGGER balance_entries_validate_insert_trg
BEFORE INSERT ON balance_entries
FOR EACH ROW EXECUTE FUNCTION balance_entries_validate_insert();

CREATE OR REPLACE FUNCTION balance_entries_sync_profile()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE nasabah_profiles
  SET balance = NEW.balance_after,
      updated_at = now()
  WHERE user_id = NEW.user_id
    AND balance <> NEW.balance_after;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS balance_entries_sync_profile_trg ON balance_entries;
CREATE TRIGGER balance_entries_sync_profile_trg
AFTER INSERT ON balance_entries
FOR EACH ROW EXECUTE FUNCTION balance_entries_sync_profile();

CREATE OR REPLACE FUNCTION nasabah_profiles_validate_balance_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  latest_balance BIGINT;
BEGIN
  IF NEW.balance IS NOT DISTINCT FROM OLD.balance THEN
    RETURN NEW;
  END IF;

  SELECT be.balance_after INTO latest_balance
  FROM balance_entries be
  WHERE be.user_id = NEW.user_id
  ORDER BY be.id DESC
  LIMIT 1;

  IF FOUND THEN
    IF NEW.balance <> latest_balance THEN
      RAISE EXCEPTION
        'Saldo nasabah % (%) berbeda dari saldo ledger terakhir (%).',
        NEW.user_id, NEW.balance, latest_balance
        USING ERRCODE = '23514';
    END IF;
  ELSIF NEW.balance <> 0 THEN
    RAISE EXCEPTION
      'Saldo nasabah % tidak dapat diubah menjadi % tanpa entri ledger.',
      NEW.user_id, NEW.balance
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS nasabah_profiles_validate_balance_trg ON nasabah_profiles;
CREATE TRIGGER nasabah_profiles_validate_balance_trg
BEFORE UPDATE ON nasabah_profiles
FOR EACH ROW EXECUTE FUNCTION nasabah_profiles_validate_balance_update();

COMMENT ON FUNCTION balance_entries_validate_insert() IS
  'Memastikan balance_after = saldo saat ini + amount sebelum entri ledger disimpan.';
COMMENT ON FUNCTION balance_entries_sync_profile() IS
  'Menyelaraskan nasabah_profiles.balance dengan balance_after entri ledger terbaru.';
COMMENT ON FUNCTION nasabah_profiles_validate_balance_update() IS
  'Menolak perubahan saldo manual yang tidak sesuai entri ledger terakhir.';
