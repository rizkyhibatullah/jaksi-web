import { pool } from '../database/pool.js';

const REPORT_COLUMNS = `
  r.id, r.image_path, r.annotated_image_path, r.detection_status,
  r.detected_at, r.latitude, r.longitude
`;

export async function createReport({ id, imagePath, annotatedImagePath, detectionStatus, items }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO detection_reports (id, image_path, annotated_image_path, detection_status)
       VALUES ($1, $2, $3, $4)`,
      [id, imagePath, annotatedImagePath, detectionStatus],
    );
    for (const item of items) {
      await client.query(
        `INSERT INTO detection_items
           (report_id, waste_class_id, confidence, x_min, y_min, x_max, y_max)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          id,
          item.wasteClassId,
          item.confidence,
          item.xMin,
          item.yMin,
          item.xMax,
          item.yMax,
        ],
      );
    }
    await client.query('COMMIT');
    return id;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT ${REPORT_COLUMNS} FROM detection_reports r WHERE r.id = $1`,
    [id],
  );
  if (rows.length === 0) {
    return null;
  }
  const items = await pool.query(
    `SELECT di.id, di.waste_class_id, di.confidence,
            di.x_min, di.y_min, di.x_max, di.y_max, di.actual_weight_kg,
            wc.class_code, wc.display_name, wc.category,
            wc.sorting_instruction, wc.handling_instruction
     FROM detection_items di
     JOIN waste_classes wc ON wc.id = di.waste_class_id
     WHERE di.report_id = $1
     ORDER BY di.id`,
    [id],
  );
  return { ...rows[0], items: items.rows };
}

export async function findPaths(id) {
  const { rows } = await pool.query(
    'SELECT image_path, annotated_image_path FROM detection_reports WHERE id = $1',
    [id],
  );
  return rows[0] ?? null;
}

export async function updateItemWeights(reportId, entries) {
  if (entries.length === 0) {
    return 0;
  }
  const itemIds = entries.map((entry) => entry.itemId);
  const weights = entries.map((entry) => entry.actualWeightKg);
  const { rowCount } = await pool.query(
    `UPDATE detection_items AS di
     SET actual_weight_kg = data.weight
     FROM unnest($1::bigint[], $2::numeric[]) AS data(item_id, weight)
     WHERE di.id = data.item_id AND di.report_id = $3`,
    [itemIds, weights, reportId],
  );
  return rowCount;
}
