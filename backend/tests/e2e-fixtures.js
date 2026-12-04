import { writeFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { pool } from '../src/database/pool.js';

const email = (process.env.TEST_ADMIN_EMAIL ?? '').trim();
const password = process.env.TEST_ADMIN_PASSWORD ?? '';
const statePath = process.env.TEST_STATE_PATH;

if (!email || !password || !statePath) {
  console.error('TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD, dan TEST_STATE_PATH wajib diisi.');
  process.exitCode = 1;
} else {
  const stamp = Date.now();
  const client = await pool.connect();
  try {
    const passwordHash = await bcrypt.hash(password, 4);
    const admin = (
      await client.query(
        `INSERT INTO admin_users (email, password_hash, display_name)
         VALUES ($1, $2, $3) RETURNING id`,
        [email, passwordHash, 'Admin E2E'],
      )
    ).rows[0];

    const facility = (
      await client.query(
        `INSERT INTO facilities
           (facility_code, name, facility_type, operational_status, price_data_status, coordinate_status)
         VALUES ($1, $2, 'BSU', 'active', 'unavailable', 'missing')
         RETURNING id`,
        [`E2E-${stamp}`, `Fasilitas E2E ${stamp}`],
      )
    ).rows[0];

    const materialName = `Material E2E ${stamp}`;
    const material = (
      await client.query(
        `INSERT INTO facility_materials
           (facility_id, material_name, waste_class_id, acceptance_status, verification_status, source)
         VALUES ($1, $2, 11, 'unknown', 'unverified', 'pengujian e2e')
         RETURNING id`,
        [facility.id, materialName],
      )
    ).rows[0];

    const price = (
      await client.query(
        `INSERT INTO facility_material_prices
           (facility_id, material_name, waste_class_id, price, unit, source_type, scraped_at, verification_status)
         VALUES ($1, $2, 11, 1000, NULL, 'direct_facility', now(), 'unverified_unit')
         RETURNING id`,
        [facility.id, materialName],
      )
    ).rows[0];

    const mapping = (
      await client.query(
        `INSERT INTO material_mapping (waste_class_id, material_name, mapping_status, verification_notes)
         VALUES (NULL, $1, 'unmapped', 'Catatan E2E')
         RETURNING id`,
        [materialName],
      )
    ).rows[0];

    const priceClass = (
      await client.query(
        'SELECT id, display_name, class_code FROM waste_classes ORDER BY id DESC LIMIT 1',
      )
    ).rows[0];

    await writeFile(
      statePath,
      JSON.stringify({
        email,
        password,
        adminId: admin.id,
        facilityId: facility.id,
        materialId: material.id,
        priceId: price.id,
        mappingId: mapping.id,
        facilityName: `Fasilitas E2E ${stamp}`,
        materialName,
        priceClass,
      }),
      'utf8',
    );
  } catch (error) {
    console.error(`Fixture E2E gagal: ${error.message}`);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}