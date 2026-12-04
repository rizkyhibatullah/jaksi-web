CREATE TABLE waste_classes (
  id BIGSERIAL PRIMARY KEY,
  class_code VARCHAR(64) NOT NULL UNIQUE,
  class_name VARCHAR(128) NOT NULL,
  display_name VARCHAR(128) NOT NULL,
  category VARCHAR(64) NOT NULL,
  sorting_instruction TEXT,
  handling_instruction TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE administrative_boundaries (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(64) NOT NULL,
  district VARCHAR(64) NOT NULL,
  administrative_level VARCHAR(32) NOT NULL,
  area_hectare DOUBLE PRECISION,
  geom GEOMETRY(MultiPolygon, 32748) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (name, district)
);

CREATE TABLE facilities (
  id BIGSERIAL PRIMARY KEY,
  facility_code VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  facility_type VARCHAR(16) NOT NULL,
  address TEXT,
  district VARCHAR(64),
  subdistrict VARCHAR(64),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  geom GEOMETRY(Point, 32748),
  operational_status VARCHAR(16) NOT NULL,
  price_data_status VARCHAR(16) NOT NULL,
  source_district VARCHAR(64),
  source_subdistrict VARCHAR(64),
  computed_district VARCHAR(64),
  computed_subdistrict VARCHAR(64),
  coordinate_status VARCHAR(24) NOT NULL,
  duplicate_coordinate_group SMALLINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT facilities_type_check CHECK (facility_type IN ('BSU', 'BSI', 'TPS3R')),
  CONSTRAINT facilities_operational_status_check CHECK (operational_status IN ('active', 'inactive')),
  CONSTRAINT facilities_price_status_check CHECK (price_data_status IN ('available', 'unavailable')),
  CONSTRAINT facilities_coordinate_status_check CHECK (coordinate_status IN ('inside_boundary', 'outside_boundary', 'missing')),
  CONSTRAINT facilities_latitude_check CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT facilities_longitude_check CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT facilities_geom_matches_coordinates CHECK ((geom IS NULL) = (latitude IS NULL))
);

CREATE TABLE material_mapping (
  id BIGSERIAL PRIMARY KEY,
  waste_class_id BIGINT REFERENCES waste_classes(id),
  material_name VARCHAR(128) NOT NULL UNIQUE,
  mapping_status VARCHAR(16) NOT NULL,
  verification_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT material_mapping_status_check CHECK (mapping_status IN ('verified', 'conditional', 'unmapped')),
  CONSTRAINT material_mapping_class_required CHECK (mapping_status = 'unmapped' OR waste_class_id IS NOT NULL)
);

CREATE TABLE facility_materials (
  id BIGSERIAL PRIMARY KEY,
  facility_id BIGINT NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  material_name VARCHAR(128) NOT NULL,
  waste_class_id BIGINT REFERENCES waste_classes(id),
  acceptance_status VARCHAR(16) NOT NULL,
  verification_status VARCHAR(16) NOT NULL,
  source TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (facility_id, material_name),
  CONSTRAINT facility_materials_acceptance_check CHECK (acceptance_status IN ('accepted', 'rejected', 'unknown')),
  CONSTRAINT facility_materials_verification_check CHECK (verification_status IN ('verified', 'unverified'))
);

CREATE TABLE facility_material_prices (
  id BIGSERIAL PRIMARY KEY,
  facility_id BIGINT REFERENCES facilities(id) ON DELETE SET NULL,
  facility_name_source VARCHAR(255),
  material_name VARCHAR(128) NOT NULL,
  waste_class_id BIGINT REFERENCES waste_classes(id),
  price NUMERIC(12, 2) NOT NULL,
  unit VARCHAR(32),
  source_type VARCHAR(32) NOT NULL,
  source_url TEXT,
  scraped_at TIMESTAMPTZ NOT NULL,
  verification_status VARCHAR(24) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT facility_material_prices_price_check CHECK (price > 0),
  CONSTRAINT facility_material_prices_source_type_check CHECK (source_type IN ('direct_facility', 'regional_reference_raw')),
  CONSTRAINT facility_material_prices_verification_check CHECK (verification_status IN ('verified', 'unverified_unit', 'unverified_conflict')),
  CONSTRAINT facility_material_prices_facility_required CHECK (source_type <> 'direct_facility' OR facility_id IS NOT NULL)
);

CREATE TABLE detection_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  image_path TEXT NOT NULL,
  detection_status VARCHAR(16) NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  CONSTRAINT detection_reports_status_check CHECK (detection_status IN ('pending', 'completed', 'failed')),
  CONSTRAINT detection_reports_latitude_check CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT detection_reports_longitude_check CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)
);

CREATE TABLE detection_items (
  id BIGSERIAL PRIMARY KEY,
  report_id UUID NOT NULL REFERENCES detection_reports(id) ON DELETE CASCADE,
  waste_class_id BIGINT NOT NULL REFERENCES waste_classes(id),
  confidence NUMERIC(5, 4) NOT NULL,
  x_min NUMERIC(10, 2) NOT NULL,
  y_min NUMERIC(10, 2) NOT NULL,
  x_max NUMERIC(10, 2) NOT NULL,
  y_max NUMERIC(10, 2) NOT NULL,
  actual_weight_kg NUMERIC(10, 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT detection_items_confidence_check CHECK (confidence BETWEEN 0 AND 1),
  CONSTRAINT detection_items_weight_check CHECK (actual_weight_kg IS NULL OR actual_weight_kg >= 0)
);

CREATE TABLE road_network (
  id BIGSERIAL PRIMARY KEY,
  osm_id VARCHAR(32) UNIQUE,
  osm_type VARCHAR(16),
  road_name VARCHAR(255),
  highway_type VARCHAR(64) NOT NULL,
  one_way VARCHAR(16),
  lanes VARCHAR(32),
  surface VARCHAR(64),
  maxspeed VARCHAR(32),
  geom GEOMETRY(LineString, 32748) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT road_network_one_way_check CHECK (one_way IS NULL OR one_way IN ('yes', 'no'))
);

COMMENT ON COLUMN facilities.coordinate_status IS 'inside_boundary/outside_boundary dihitung dari join spasial ke administrative_boundaries; missing berarti fasilitas tidak memiliki koordinat pada sumber.';
COMMENT ON COLUMN facilities.duplicate_coordinate_group IS 'Nomor kelompok untuk fasilitas yang berbagi koordinat identik hingga 6 desimal. NULL berarti koordinat unik.';
COMMENT ON COLUMN facility_material_prices.unit IS 'Satuan harga dari sumber. NULL berarti satuan belum terverifikasi.';
COMMENT ON COLUMN facility_material_prices.source_type IS 'direct_facility untuk harga langsung fasilitas ber-ID KLHK; regional_reference_raw untuk data scraping tanpa ID fasilitas.';
COMMENT ON COLUMN facility_material_prices.verification_status IS 'verified setelah admin memverifikasi satuan dan harga; unverified_unit jika satuan belum tersedia; unverified_conflict jika terdapat duplikat harga berbeda untuk fasilitas dan material yang sama.';
COMMENT ON COLUMN facility_materials.acceptance_status IS 'unknown berarti material tercatat pada daftar harga sumber tetapi penerimaan belum diverifikasi.';
