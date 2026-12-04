ALTER TABLE detection_reports
  ADD COLUMN annotated_image_path TEXT;

COMMENT ON COLUMN detection_reports.image_path IS 'Path file gambar asli yang diunggah pengguna.';
COMMENT ON COLUMN detection_reports.annotated_image_path IS 'Path file gambar hasil anotasi bounding box dari layanan AI.';
