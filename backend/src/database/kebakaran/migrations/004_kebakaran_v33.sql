-- Modul Pencegahan Kebakaran Jakarta Barat v3.3
-- Menambahkan atribut akses jalan hidran, atribut kepadatan rekomendasi,
-- tabel input kejadian dinamis, dan memperbarui aturan cakupan hidran layak damkar.

ALTER TABLE tb_titik_hidran_presisi
  ADD COLUMN IF NOT EXISTS jarak_ke_jalan_raya_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS jalan_raya_terdekat VARCHAR(150),
  ADD COLUMN IF NOT EXISTS akses_jalan_damkar VARCHAR(40);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tb_titik_hidran_presisi_jarak_jalan_check'
  ) THEN
    ALTER TABLE tb_titik_hidran_presisi
      ADD CONSTRAINT tb_titik_hidran_presisi_jarak_jalan_check
      CHECK (jarak_ke_jalan_raya_m IS NULL OR jarak_ke_jalan_raya_m >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tb_titik_hidran_presisi_akses_jalan_check'
  ) THEN
    ALTER TABLE tb_titik_hidran_presisi
      ADD CONSTRAINT tb_titik_hidran_presisi_akses_jalan_check
      CHECK (
        akses_jalan_damkar IS NULL
        OR akses_jalan_damkar IN ('Tepi Jalan Raya', 'Dalam Gang / Jalan Lingkungan')
      );
  END IF;
END $$;

COMMENT ON COLUMN tb_titik_hidran_presisi.jarak_ke_jalan_raya_m IS 'Jarak garis lurus titik hidran ke jalan raya terdekat, dalam meter.';
COMMENT ON COLUMN tb_titik_hidran_presisi.jalan_raya_terdekat IS 'Nama jalan raya terdekat hasil road-snapping hidran.';
COMMENT ON COLUMN tb_titik_hidran_presisi.akses_jalan_damkar IS 'Klasifikasi akses mobil damkar: Tepi Jalan Raya atau Dalam Gang / Jalan Lingkungan.';

CREATE INDEX IF NOT EXISTS tb_titik_hidran_presisi_akses_jalan_idx
  ON tb_titik_hidran_presisi (akses_jalan_damkar);

ALTER TABLE tb_rekomendasi_hidran_baru
  ADD COLUMN IF NOT EXISTS kepadatan_penduduk_jiwa_km2 DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS kategori_kepadatan VARCHAR(20),
  ADD COLUMN IF NOT EXISTS faktor_akses_jalan DOUBLE PRECISION;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tb_rekomendasi_hidran_baru_kepadatan_check'
  ) THEN
    ALTER TABLE tb_rekomendasi_hidran_baru
      ADD CONSTRAINT tb_rekomendasi_hidran_baru_kepadatan_check
      CHECK (kepadatan_penduduk_jiwa_km2 IS NULL OR kepadatan_penduduk_jiwa_km2 >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tb_rekomendasi_hidran_baru_kategori_kepadatan_check'
  ) THEN
    ALTER TABLE tb_rekomendasi_hidran_baru
      ADD CONSTRAINT tb_rekomendasi_hidran_baru_kategori_kepadatan_check
      CHECK (
        kategori_kepadatan IS NULL
        OR kategori_kepadatan IN ('Sangat Padat', 'Padat', 'Sedang', 'Rendah', 'Sedang/Rendah')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tb_rekomendasi_hidran_baru_faktor_akses_check'
  ) THEN
    ALTER TABLE tb_rekomendasi_hidran_baru
      ADD CONSTRAINT tb_rekomendasi_hidran_baru_faktor_akses_check
      CHECK (faktor_akses_jalan IS NULL OR faktor_akses_jalan BETWEEN 0 AND 1);
  END IF;
END $$;

COMMENT ON COLUMN tb_rekomendasi_hidran_baru.kepadatan_penduduk_jiwa_km2 IS 'Kepadatan penduduk kelurahan pada titik usulan, jiwa per km persegi.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.kategori_kepadatan IS 'Kategori kepadatan penduduk yang dipakai sebagai bobot usulan hidran.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.faktor_akses_jalan IS 'Faktor koreksi akses jalan hasil road-snapping (0-1).';

CREATE INDEX IF NOT EXISTS tb_rekomendasi_hidran_baru_kepadatan_idx
  ON tb_rekomendasi_hidran_baru (kategori_kepadatan);

CREATE TABLE IF NOT EXISTS tb_kejadian_kebakaran_input (
  id_kejadian VARCHAR(25) PRIMARY KEY,
  tanggal_kejadian DATE NOT NULL,
  periode_data INT NOT NULL,
  triwulan SMALLINT NOT NULL,
  bulan SMALLINT NOT NULL,
  tahun SMALLINT NOT NULL,
  wilayah VARCHAR(50) NOT NULL DEFAULT 'JAKARTA BARAT',
  kecamatan VARCHAR(50) NOT NULL,
  kelurahan VARCHAR(50) NOT NULL,
  alamat TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  penyebab_bencana VARCHAR(120) NOT NULL,
  jumlah_sarana_yang_rusak TEXT,
  jumlah_korban_meninggal INT NOT NULL DEFAULT 0,
  jumlah_korban_luka INT NOT NULL DEFAULT 0,
  jumlah_pengungsi INT NOT NULL DEFAULT 0,
  jumlah_nilai_kerugian BIGINT NOT NULL DEFAULT 0,
  rusak_rumah_tinggal INT NOT NULL DEFAULT 0,
  rusak_semi_permanen INT NOT NULL DEFAULT 0,
  rusak_gedung INT NOT NULL DEFAULT 0,
  rusak_gudang INT NOT NULL DEFAULT 0,
  rusak_kios_ruko INT NOT NULL DEFAULT 0,
  rusak_lainnya INT NOT NULL DEFAULT 0,
  pelapor VARCHAR(160),
  sudah_dimodelkan BOOLEAN NOT NULL DEFAULT FALSE,
  dimodelkan_pada TIMESTAMPTZ,
  created_by_user_id INT,
  created_by_name VARCHAR(160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tb_kejadian_kebakaran_input_latitude_check
    CHECK (latitude BETWEEN -6.26 AND -6.07),
  CONSTRAINT tb_kejadian_kebakaran_input_longitude_check
    CHECK (longitude BETWEEN 106.68 AND 106.84),
  CONSTRAINT tb_kejadian_kebakaran_input_bulan_check
    CHECK (bulan BETWEEN 1 AND 12),
  CONSTRAINT tb_kejadian_kebakaran_input_triwulan_check
    CHECK (triwulan BETWEEN 1 AND 4),
  CONSTRAINT tb_kejadian_kebakaran_input_nilai_check
    CHECK (
      jumlah_korban_meninggal >= 0
      AND jumlah_korban_luka >= 0
      AND jumlah_pengungsi >= 0
      AND jumlah_nilai_kerugian >= 0
      AND rusak_rumah_tinggal >= 0
      AND rusak_semi_permanen >= 0
      AND rusak_gedung >= 0
      AND rusak_gudang >= 0
      AND rusak_kios_ruko >= 0
      AND rusak_lainnya >= 0
    )
);

COMMENT ON TABLE tb_kejadian_kebakaran_input IS 'Kejadian kebakaran input dinamis Admin/Petugas. Disimpan di PostGIS sebagai sumber data tahan lama; diekspor ke dataset pemodelan sebelum pemodelan ulang.';

CREATE INDEX IF NOT EXISTS tb_kejadian_kebakaran_input_periode_idx
  ON tb_kejadian_kebakaran_input (periode_data);
CREATE INDEX IF NOT EXISTS tb_kejadian_kebakaran_input_belum_dimodelkan_idx
  ON tb_kejadian_kebakaran_input (sudah_dimodelkan);
CREATE INDEX IF NOT EXISTS tb_kejadian_kebakaran_input_created_idx
  ON tb_kejadian_kebakaran_input (created_at DESC);

CREATE OR REPLACE VIEW vw_cakupan_hidran_kejadian_jakbar AS
SELECT
  h.id_kejadian,
  h.kecamatan,
  h.kelurahan,
  h.status_klaster,
  hd.id_hidran AS id_hidran_aktif_terdekat,
  hd.kategori_akses,
  ROUND(ST_DistanceSphere(h.geom, hd.geom)::numeric, 1) AS jarak_postgis_meter,
  CASE
    WHEN hd.geom IS NULL THEN 'Di Luar Jangkauan (>200m)'
    WHEN ST_DistanceSphere(h.geom, hd.geom) <= 100 THEN 'Zona Aman (<=100m)'
    WHEN ST_DistanceSphere(h.geom, hd.geom) <= 200 THEN 'Batas Darurat (100-200m)'
    ELSE 'Di Luar Jangkauan (>200m)'
  END AS status_jangkauan_postgis,
  hd.kondisi AS hidran_kondisi
FROM tb_hotspot_stdbscan h
LEFT JOIN LATERAL (
  SELECT id_hidran, kategori_akses, kondisi, geom
  FROM tb_titik_hidran_presisi
  WHERE LOWER(kondisi) NOT LIKE '%rusak%'
    AND LOWER(COALESCE(kategori_akses, '')) NOT LIKE '%privat%'
    AND LOWER(COALESCE(kategori_akses, '')) NOT LIKE '%kompleks%'
  ORDER BY h.geom <-> geom
  LIMIT 1
) hd ON TRUE;

COMMENT ON VIEW vw_cakupan_hidran_kejadian_jakbar IS 'Jarak dan status jangkauan setiap titik kebakaran ke hidran layak damkar terdekat. Hidran rusak dan hidran Kompleks/Privat dikecualikan; hidran Perlu Cek tetap dihitung.';
