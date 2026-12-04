import { pool } from '../database/pool.js';

const CLASS_COLUMNS = `
  id, class_code, class_name, display_name, category, sorting_instruction, handling_instruction
`;

export async function findAll() {
  const { rows } = await pool.query(`SELECT ${CLASS_COLUMNS} FROM waste_classes ORDER BY id`);
  return rows;
}

export async function findById(id) {
  const { rows } = await pool.query(`SELECT ${CLASS_COLUMNS} FROM waste_classes WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function findByIds(ids, client = pool) {
  if (ids.length === 0) {
    return [];
  }
  const { rows } = await client.query(
    `SELECT ${CLASS_COLUMNS} FROM waste_classes WHERE id = ANY($1::bigint[]) ORDER BY id`,
    [ids],
  );
  return rows;
}

export async function findIdsByCodes(classCodes) {
  if (classCodes.length === 0) {
    return [];
  }
  const { rows } = await pool.query(
    'SELECT id, class_code FROM waste_classes WHERE class_code = ANY($1::text[])',
    [classCodes],
  );
  return rows;
}

export async function findByCodesOrNames(terms) {
  if (terms.length === 0) {
    return [];
  }
  const normalized = [...new Set(terms.map((term) => term.trim().toLowerCase()))];
  const { rows } = await pool.query(
    `SELECT ${CLASS_COLUMNS}
     FROM waste_classes
     WHERE lower(class_code) = ANY($1::text[]) OR lower(display_name) = ANY($1::text[])
     ORDER BY id`,
    [normalized],
  );
  return rows;
}

export async function findAllMappings() {
  const { rows } = await pool.query(`
    SELECT waste_class_id, material_name, mapping_status
    FROM material_mapping
    ORDER BY material_name
  `);
  return rows;
}
