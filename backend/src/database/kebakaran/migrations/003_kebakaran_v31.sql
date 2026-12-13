-- Modul Pencegahan Kebakaran Jakarta Barat v3.1
-- Menambahkan atribut road-snapping rekomendasi hidran dan tabel objek vital.

ALTER TABLE tb_rekomendasi_hidran_baru
  ADD COLUMN IF NOT EXISTS latitude_pusat_permukiman DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude_pusat_permukiman DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS nama_jalan_utama VARCHAR(150),
  ADD COLUMN IF NOT EXISTS kelas_jalan_utama VARCHAR(30),
  ADD COLUMN IF NOT EXISTS jarak_permukiman_ke_jalan_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS objek_vital_terdekat TEXT,
  ADD COLUMN IF NOT EXISTS kategori_objek_vital_terdekat VARCHAR(50),
  ADD COLUMN IF NOT EXISTS jarak_objek_vital_m DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS jumlah_objek_vital_300m INT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'tb_rekomendasi_hidran_baru_permukiman_latitude_check'
  ) THEN
    ALTER TABLE tb_rekomendasi_hidran_baru
      ADD CONSTRAINT tb_rekomendasi_hidran_baru_permukiman_latitude_check
      CHECK (latitude_pusat_permukiman IS NULL OR latitude_pusat_permukiman BETWEEN -6.26 AND -6.07),
      ADD CONSTRAINT tb_rekomendasi_hidran_baru_permukiman_longitude_check
      CHECK (longitude_pusat_permukiman IS NULL OR longitude_pusat_permukiman BETWEEN 106.68 AND 106.84),
      ADD CONSTRAINT tb_rekomendasi_hidran_baru_jarak_permukiman_check
      CHECK (jarak_permukiman_ke_jalan_m IS NULL OR jarak_permukiman_ke_jalan_m >= 0),
      ADD CONSTRAINT tb_rekomendasi_hidran_baru_jarak_objek_vital_check
      CHECK (jarak_objek_vital_m IS NULL OR jarak_objek_vital_m >= 0),
      ADD CONSTRAINT tb_rekomendasi_hidran_baru_jumlah_objek_vital_check
      CHECK (jumlah_objek_vital_300m IS NULL OR jumlah_objek_vital_300m >= 0);
  END IF;
END $$;

COMMENT ON COLUMN tb_rekomendasi_hidran_baru.latitude_pusat_permukiman IS 'Latitude pusat permukiman sebelum titik usulan di-snap ke jalan utama terdekat.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.longitude_pusat_permukiman IS 'Longitude pusat permukiman sebelum titik usulan di-snap ke jalan utama terdekat.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.nama_jalan_utama IS 'Nama jalan utama terdekat tempat titik usulan di-snap.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.kelas_jalan_utama IS 'Kelas jalan OSM dari simpul jalan terdekat (contoh: primary, secondary, residential).';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.jarak_permukiman_ke_jalan_m IS 'Jarak garis lurus pusat permukiman ke titik snap jalan utama, dalam meter.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.objek_vital_terdekat IS 'Nama objek vital terdekat dari dataset objek vital Jakarta Barat.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.kategori_objek_vital_terdekat IS 'Kategori objek vital terdekat.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.jarak_objek_vital_m IS 'Jarak garis lurus usulan hidran ke objek vital terdekat, dalam meter.';
COMMENT ON COLUMN tb_rekomendasi_hidran_baru.jumlah_objek_vital_300m IS 'Jumlah objek vital dalam radius 300 m dari titik usulan.';

CREATE TABLE IF NOT EXISTS tb_objek_vital_jakbar (
  id_objek VARCHAR(20) PRIMARY KEY,
  kecamatan VARCHAR(50) NOT NULL,
  kelurahan VARCHAR(50) NOT NULL,
  nama_objek TEXT NOT NULL,
  kategori_objek VARCHAR(50) NOT NULL,
  subkategori_osm VARCHAR(100),
  alamat TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  geom GEOMETRY(Point, 4326) NOT NULL,
  sumber_data VARCHAR(160),
  osm_id VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tb_objek_vital_jakbar_latitude_check
    CHECK (latitude BETWEEN -6.26 AND -6.07),
  CONSTRAINT tb_objek_vital_jakbar_longitude_check
    CHECK (longitude BETWEEN 106.68 AND 106.84)
);

COMMENT ON TABLE tb_objek_vital_jakbar IS 'Objek vital Jakarta Barat hasil ekstraksi OpenStreetMap (Overpass API) untuk pembobotan usulan hidran v3.1.';

CREATE INDEX IF NOT EXISTS tb_objek_vital_jakbar_geom_gist
  ON tb_objek_vital_jakbar USING GIST (geom);
CREATE INDEX IF NOT EXISTS tb_objek_vital_jakbar_kecamatan_idx
  ON tb_objek_vital_jakbar (kecamatan);
CREATE INDEX IF NOT EXISTS tb_objek_vital_jakbar_kelurahan_idx
  ON tb_objek_vital_jakbar (kelurahan);
CREATE INDEX IF NOT EXISTS tb_objek_vital_jakbar_kategori_idx
  ON tb_objek_vital_jakbar (kategori_objek);
