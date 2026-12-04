-- Modul Pencegahan Kebakaran Jakarta Barat v3
-- Menambahkan atribut analisis hidran presisi, rekomendasi MCLP, dan view cakupan radius.

ALTER TABLE tb_risiko_kelurahan_rf
  ADD COLUMN IF NOT EXISTS skor_risiko_komposit DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS kelas_empiris_aktual VARCHAR(20),
  ADD COLUMN IF NOT EXISTS jumlah_hidran_presisi_terpetakan INT,
  ADD COLUMN IF NOT EXISTS titik_api_di_luar_radius_200m INT,
  ADD COLUMN IF NOT EXISTS rata_jarak_hidran_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS usulan_hidran_baru INT;

ALTER TABLE tb_hotspot_stdbscan
  ADD COLUMN IF NOT EXISTS jarak_hidran_terdekat_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS id_hidran_terdekat VARCHAR(25),
  ADD COLUMN IF NOT EXISTS status_jangkauan_hidran VARCHAR(35);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tb_risiko_kelurahan_rf_kelas_empiris_check'
  ) THEN
    ALTER TABLE tb_risiko_kelurahan_rf
      ADD CONSTRAINT tb_risiko_kelurahan_rf_kelas_empiris_check
      CHECK (kelas_empiris_aktual IS NULL OR kelas_empiris_aktual IN ('Tinggi', 'Sedang', 'Rendah'));
  END IF;
END $$;

CREATE SEQUENCE IF NOT EXISTS tb_titik_hidran_presisi_id_seq START WITH 142;

CREATE TABLE IF NOT EXISTS tb_titik_hidran_presisi (
  id_hidran VARCHAR(25) PRIMARY KEY,
  kecamatan VARCHAR(50) NOT NULL,
  kelurahan VARCHAR(50) NOT NULL,
  nama_lokasi TEXT NOT NULL,
  alamat TEXT,
  tipe_hidran VARCHAR(40),
  kategori_akses VARCHAR(30),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  geom GEOMETRY(Point, 4326) NOT NULL,
  kondisi VARCHAR(30) NOT NULL,
  sumber_data VARCHAR(160),
  tanggal_verifikasi DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tb_titik_hidran_presisi_latitude_check
    CHECK (latitude BETWEEN -6.26 AND -6.07),
  CONSTRAINT tb_titik_hidran_presisi_longitude_check
    CHECK (longitude BETWEEN 106.68 AND 106.84),
  CONSTRAINT tb_titik_hidran_presisi_kondisi_check
    CHECK (kondisi IN ('Aktif', 'Rusak', 'Perlu Verifikasi')),
  CONSTRAINT tb_titik_hidran_presisi_akses_check
    CHECK (kategori_akses IS NULL OR kategori_akses IN ('Umum', 'Kompleks/Privat', 'Perlu Cek')),
  CONSTRAINT tb_titik_hidran_presisi_tipe_check
    CHECK (tipe_hidran IS NULL OR tipe_hidran IN ('pillar', 'underground', 'wall', 'tidak_tercatat')),
  CONSTRAINT tb_titik_hidran_presisi_koordinat_unique UNIQUE (latitude, longitude)
);

COMMENT ON TABLE tb_titik_hidran_presisi IS 'Titik hidran presisi hasil verifikasi OSM/Street View. Sumber awal 141 titik; perubahan admin disimpan di tabel ini.';
COMMENT ON COLUMN tb_titik_hidran_presisi.tanggal_verifikasi IS 'Tanggal verifikasi terakhir. Diisi saat impor atau saat admin mengubah data.';

CREATE INDEX IF NOT EXISTS tb_titik_hidran_presisi_geom_gist
  ON tb_titik_hidran_presisi USING GIST (geom);
CREATE INDEX IF NOT EXISTS tb_titik_hidran_presisi_kecamatan_idx
  ON tb_titik_hidran_presisi (kecamatan);
CREATE INDEX IF NOT EXISTS tb_titik_hidran_presisi_kondisi_idx
  ON tb_titik_hidran_presisi (kondisi);
CREATE INDEX IF NOT EXISTS tb_titik_hidran_presisi_akses_idx
  ON tb_titik_hidran_presisi (kategori_akses);

CREATE TABLE IF NOT EXISTS tb_rekomendasi_hidran_baru (
  id_rekomendasi VARCHAR(25) PRIMARY KEY,
  peringkat_prioritas INT NOT NULL,
  kecamatan VARCHAR(50) NOT NULL,
  kelurahan VARCHAR(50) NOT NULL,
  alamat_referensi TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  geom GEOMETRY(Point, 4326) NOT NULL,
  titik_api_tercakup_200m INT NOT NULL DEFAULT 0,
  titik_api_tercakup_100m INT NOT NULL DEFAULT 0,
  jarak_hidran_eksisting_m DOUBLE PRECISION,
  klaster_st_dbscan VARCHAR(50),
  kelas_risiko_kelurahan VARCHAR(20),
  jumlah_hidran_rekap_2024 INT,
  skor_urgensi_mentah DOUBLE PRECISION,
  skor_urgensi_100 DOUBLE PRECISION,
  alasan_rekomendasi TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tb_rekomendasi_hidran_baru_latitude_check
    CHECK (latitude BETWEEN -6.26 AND -6.07),
  CONSTRAINT tb_rekomendasi_hidran_baru_longitude_check
    CHECK (longitude BETWEEN 106.68 AND 106.84),
  CONSTRAINT tb_rekomendasi_hidran_baru_prioritas_check
    CHECK (peringkat_prioritas > 0),
  CONSTRAINT tb_rekomendasi_hidran_baru_kelas_check
    CHECK (kelas_risiko_kelurahan IS NULL OR kelas_risiko_kelurahan IN ('Tinggi', 'Sedang', 'Rendah'))
);

COMMENT ON TABLE tb_rekomendasi_hidran_baru IS 'Usulan titik hidran baru hasil Greedy Spatial Coverage/MCLP radius 200 m.';

CREATE INDEX IF NOT EXISTS tb_rekomendasi_hidran_baru_geom_gist
  ON tb_rekomendasi_hidran_baru USING GIST (geom);
CREATE INDEX IF NOT EXISTS tb_rekomendasi_hidran_baru_kecamatan_idx
  ON tb_rekomendasi_hidran_baru (kecamatan);
CREATE INDEX IF NOT EXISTS tb_rekomendasi_hidran_baru_prioritas_idx
  ON tb_rekomendasi_hidran_baru (peringkat_prioritas);

CREATE INDEX IF NOT EXISTS tb_hotspot_stdbscan_jangkauan_idx
  ON tb_hotspot_stdbscan (status_jangkauan_hidran);
CREATE INDEX IF NOT EXISTS tb_hotspot_stdbscan_jarak_hidran_idx
  ON tb_hotspot_stdbscan (jarak_hidran_terdekat_m);

CREATE OR REPLACE VIEW vw_analisis_jarak_mitigasi_jakbar AS
SELECT
  r.id_risiko,
  r.kecamatan,
  r.kelurahan,
  r.kategori_kerawanan,
  r.probabilitas_risiko_tinggi,
  r.jumlah_hidran_2024,
  p.nama_bangunan AS pos_damkar_terdekat,
  p.koordinat_status AS pos_koordinat_status,
  ROUND(ST_DistanceSphere(r.geom, p.geom)::numeric, 1) AS jarak_ke_pos_meter,
  r.skor_risiko_komposit,
  r.jumlah_hidran_presisi_terpetakan,
  r.titik_api_di_luar_radius_200m,
  r.rata_jarak_hidran_m,
  r.usulan_hidran_baru
FROM tb_risiko_kelurahan_rf r
LEFT JOIN LATERAL (
  SELECT nama_bangunan, koordinat_status, geom
  FROM tb_pos_pemadam_aktif
  WHERE geom IS NOT NULL
  ORDER BY r.geom <-> geom
  LIMIT 1
) p ON TRUE;

COMMENT ON VIEW vw_analisis_jarak_mitigasi_jakbar IS 'Jarak garis lurus (meter) dari centroid kelurahan ke pos pemadam perkiraan terdekat. Bukan jarak tempuh.';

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
  END AS status_jangkauan_postgis
FROM tb_hotspot_stdbscan h
LEFT JOIN LATERAL (
  SELECT id_hidran, kategori_akses, geom
  FROM tb_titik_hidran_presisi
  WHERE LOWER(kondisi) NOT LIKE '%rusak%'
  ORDER BY h.geom <-> geom
  LIMIT 1
) hd ON TRUE;

COMMENT ON VIEW vw_cakupan_hidran_kejadian_jakbar IS 'Jarak dan status jangkauan setiap titik kebakaran ke hidran aktif terdekat. Hidran rusak dikecualikan.';
