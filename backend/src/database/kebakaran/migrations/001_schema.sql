-- Modul Pencegahan Kebakaran Jakarta Barat
-- Data precomputed dari modul kebakaran: risiko kelurahan (Random Forest),
-- hotspot ST-DBSCAN, rekap hidran, dan pos pemadam aktif.

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE tb_kebakaran_metadata (
  kunci VARCHAR(64) PRIMARY KEY,
  nilai JSONB NOT NULL,
  sumber TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE tb_kebakaran_metadata IS 'Metrik evaluasi dan provenance modul kebakaran. Nilai berasal dari laporan sumber, bukan dihitung ulang saat runtime.';

CREATE TABLE tb_risiko_kelurahan_rf (
  id_risiko VARCHAR(20) PRIMARY KEY,
  kota_kabupaten VARCHAR(50) NOT NULL,
  kecamatan VARCHAR(50) NOT NULL,
  kelurahan VARCHAR(50) NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  geom GEOMETRY(Point, 4326) NOT NULL,
  periode_data VARCHAR(15),
  probabilitas_risiko_tinggi DOUBLE PRECISION,
  kategori_kerawanan VARCHAR(10) NOT NULL,
  frekuensi_kebakaran_2025_2026 INT,
  kasus_korsleting_listrik INT,
  jumlah_hidran_2024 INT,
  rekomendasi_pencegahan JSONB NOT NULL DEFAULT '[]'::jsonb,
  status_validasi TEXT,
  batasan_operasional TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tb_risiko_kelurahan_rf_kategori_check
    CHECK (kategori_kerawanan IN ('Tinggi', 'Sedang', 'Rendah')),
  CONSTRAINT tb_risiko_kelurahan_rf_latitude_check
    CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT tb_risiko_kelurahan_rf_longitude_check
    CHECK (longitude BETWEEN -180 AND 180),
  CONSTRAINT tb_risiko_kelurahan_rf_wilayah_unique UNIQUE (kecamatan, kelurahan)
);

COMMENT ON COLUMN tb_risiko_kelurahan_rf.rekomendasi_pencegahan IS 'Daftar rekomendasi pencegahan pra-kejadian dari hasil pemodelan Risk Random Forest.';

CREATE TABLE tb_hotspot_stdbscan (
  id_kejadian VARCHAR(25) PRIMARY KEY,
  periode_data INT,
  bulan INT,
  kecamatan VARCHAR(50),
  kelurahan VARCHAR(50),
  alamat TEXT,
  penyebab_bencana TEXT,
  cluster_id INT NOT NULL,
  status_klaster VARCHAR(30),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  geom GEOMETRY(Point, 4326) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tb_hotspot_stdbscan_latitude_check CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT tb_hotspot_stdbscan_longitude_check CHECK (longitude BETWEEN -180 AND 180)
);

COMMENT ON COLUMN tb_hotspot_stdbscan.cluster_id IS 'ID klaster ST-DBSCAN. Nilai -1 menandai titik noise atau kejadian acak.';

CREATE TABLE tb_rekap_hidran_2024 (
  id_hidran SERIAL PRIMARY KEY,
  periode_data INT NOT NULL,
  wilayah VARCHAR(50),
  kecamatan VARCHAR(50) NOT NULL,
  kelurahan VARCHAR(50) NOT NULL,
  jumlah_unit INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tb_rekap_hidran_2024_jumlah_check CHECK (jumlah_unit >= 0),
  CONSTRAINT tb_rekap_hidran_2024_wilayah_unique UNIQUE (kecamatan, kelurahan)
);

CREATE TABLE tb_pos_pemadam_aktif (
  id_pos SERIAL PRIMARY KEY,
  periode_data INT,
  kode_pos_damkar VARCHAR(20),
  wilayah VARCHAR(50),
  nama_sektor VARCHAR(100),
  kecamatan VARCHAR(50) NOT NULL,
  kelurahan VARCHAR(50) NOT NULL,
  nama_bangunan VARCHAR(120),
  peruntukan VARCHAR(50),
  status_jaga VARCHAR(30),
  alamat_lengkap TEXT,
  latitude_perkiraan DOUBLE PRECISION,
  longitude_perkiraan DOUBLE PRECISION,
  geom GEOMETRY(Point, 4326),
  koordinat_status VARCHAR(24) NOT NULL DEFAULT 'missing',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tb_pos_pemadam_aktif_koordinat_status_check
    CHECK (koordinat_status IN ('approx_centroid', 'missing')),
  CONSTRAINT tb_pos_pemadam_aktif_latitude_check
    CHECK (latitude_perkiraan IS NULL OR latitude_perkiraan BETWEEN -90 AND 90),
  CONSTRAINT tb_pos_pemadam_aktif_longitude_check
    CHECK (longitude_perkiraan IS NULL OR longitude_perkiraan BETWEEN -180 AND 180),
  CONSTRAINT tb_pos_pemadam_aktif_geom_check
    CHECK ((geom IS NULL) = (latitude_perkiraan IS NULL))
);

COMMENT ON COLUMN tb_pos_pemadam_aktif.latitude_perkiraan IS 'Lokasi perkiraan dari centroid kelurahan ditambah offset. Bukan koordinat asli pos.';
COMMENT ON COLUMN tb_pos_pemadam_aktif.koordinat_status IS 'approx_centroid bila titik berasal dari centroid kelurahan; missing bila tidak ada dasar koordinat.';

CREATE INDEX tb_risiko_kelurahan_rf_geom_gist ON tb_risiko_kelurahan_rf USING GIST (geom);
CREATE INDEX tb_risiko_kelurahan_rf_kategori_idx ON tb_risiko_kelurahan_rf (kategori_kerawanan);
CREATE INDEX tb_risiko_kelurahan_rf_kecamatan_idx ON tb_risiko_kelurahan_rf (kecamatan);

CREATE INDEX tb_hotspot_stdbscan_geom_gist ON tb_hotspot_stdbscan USING GIST (geom);
CREATE INDEX tb_hotspot_stdbscan_cluster_idx ON tb_hotspot_stdbscan (cluster_id);
CREATE INDEX tb_hotspot_stdbscan_kecamatan_idx ON tb_hotspot_stdbscan (kecamatan);

CREATE INDEX tb_pos_pemadam_aktif_geom_gist ON tb_pos_pemadam_aktif USING GIST (geom);
CREATE INDEX tb_pos_pemadam_aktif_kecamatan_idx ON tb_pos_pemadam_aktif (kecamatan);
CREATE INDEX tb_pos_pemadam_aktif_kelurahan_idx ON tb_pos_pemadam_aktif (kelurahan);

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
  ROUND(ST_DistanceSphere(r.geom, p.geom)::numeric, 1) AS jarak_ke_pos_meter
FROM tb_risiko_kelurahan_rf r
LEFT JOIN LATERAL (
  SELECT nama_bangunan, koordinat_status, geom
  FROM tb_pos_pemadam_aktif
  WHERE geom IS NOT NULL
  ORDER BY r.geom <-> geom
  LIMIT 1
) p ON TRUE;

COMMENT ON VIEW vw_analisis_jarak_mitigasi_jakbar IS 'Jarak garis lurus (meter) dari centroid kelurahan ke pos pemadam perkiraan terdekat. Bukan jarak tempuh.';
