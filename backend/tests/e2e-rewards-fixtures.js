import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import { pool } from '../src/database/pool.js';

const statePath = process.env.TEST_STATE_PATH;

if (!statePath) {
  console.error('TEST_STATE_PATH wajib diisi.');
  process.exitCode = 1;
} else {
  const stamp = Date.now();
  const client = await pool.connect();

  try {
    const managerPassword = 'ManagerPass123';
    const nasabahPassword = 'NasabahPass123';
    const moduleAdminPassword = 'ModuleAdminPass123';
    const managerPasswordHash = await bcrypt.hash(managerPassword, 4);
    const nasabahPasswordHash = await bcrypt.hash(nasabahPassword, 4);
    const moduleAdminPasswordHash = await bcrypt.hash(moduleAdminPassword, 4);

    const manager = (
      await client.query(
        `INSERT INTO admin_users
           (email, password_hash, display_name, role, phone, is_active, must_change_password)
         VALUES ($1, $2, $3, 'unit_manager', $4, true, false)
         RETURNING id, email, phone`,
        [
          `e2e-reward-manager-${stamp}@example.test`,
          managerPasswordHash,
          'Pengelola Reward E2E',
          `08${String(stamp).slice(-10)}`,
        ],
      )
    ).rows[0];

    const nasabahPhone = `08${String(Number(String(stamp).slice(-8)) + 1).padStart(10, '0')}`;
    const nasabah = (
      await client.query(
        `INSERT INTO admin_users
           (email, password_hash, display_name, role, phone, nik_hash, nik_last4,
            is_active, must_change_password, created_by)
         VALUES ($1, $2, $3, 'nasabah', $4, $5, '5678', true, false, $6)
         RETURNING id, email, phone`,
        [
          `e2e-reward-nasabah-${stamp}@example.test`,
          nasabahPasswordHash,
          'Nasabah Reward E2E',
          nasabahPhone,
          randomBytes(32).toString('hex'),
          manager.id,
        ],
      )
    ).rows[0];

    const moduleAdmin = (
      await client.query(
        `INSERT INTO admin_users
           (email, password_hash, display_name, role, is_active, must_change_password)
         VALUES ($1, $2, $3, 'module_admin', true, false)
         RETURNING id, email`,
        [
          `e2e-reward-admin-${stamp}@example.test`,
          moduleAdminPasswordHash,
          'Module Admin Reward E2E',
        ],
      )
    ).rows[0];

    const unit = (
      await client.query(
        `INSERT INTO waste_units
           (code, name, district, subdistrict, rw, rt, manager_user_id)
         VALUES ($1, $2, 'Jakarta Barat', 'Kelurahan Uji E2E', '08', '03', $3)
         RETURNING id, code, name`,
        [`E2E-RWD-${stamp}`, `Unit Reward E2E ${stamp}`, manager.id],
      )
    ).rows[0];

    await client.query(
      `INSERT INTO nasabah_profiles
         (user_id, unit_id, address, district, subdistrict, rw, rt, status, verified_by, verified_at)
       VALUES ($1, $2, 'Jalan Reward E2E', 'Jakarta Barat', 'Kelurahan Uji E2E', '08', '03',
               'active', $3, now())`,
      [nasabah.id, unit.id, manager.id],
    );

    const wasteClass = (
      await client.query(
        'SELECT id, display_name, class_code FROM waste_classes ORDER BY id DESC LIMIT 1',
      )
    ).rows[0];

    const buyPrice = await client.query(
      `INSERT INTO waste_price_references
         (waste_class_id, condition, unit, price, effective_from, created_by)
       VALUES ($1, 'contaminated', 'kg', 2000, '2026-01-01', $2)
       ON CONFLICT (waste_class_id, condition, effective_from)
       DO UPDATE SET price = EXCLUDED.price, created_by = EXCLUDED.created_by
       RETURNING id`,
      [wasteClass.id, manager.id],
    );

    const sellPrice = await client.query(
      `INSERT INTO waste_sell_price_references
         (waste_class_id, condition, unit, price, effective_from, notes, created_by)
       VALUES ($1, 'contaminated', 'kg', 3500, '2026-01-01', 'Harga jual E2E', $2)
       ON CONFLICT (waste_class_id, condition, effective_from)
       DO UPDATE SET price = EXCLUDED.price, notes = EXCLUDED.notes
       RETURNING id`,
      [wasteClass.id, manager.id],
    );

    const conversionSettings = (
      await client.query('SELECT * FROM point_conversion_settings WHERE id = 1')
    ).rows[0];

    await writeFile(
      statePath,
      JSON.stringify({
        manager: { ...manager, password: managerPassword },
        nasabah: { ...nasabah, password: nasabahPassword },
        moduleAdmin: { ...moduleAdmin, password: moduleAdminPassword },
        unit,
        wasteClass,
        buyPriceReferenceId: buyPrice.rows[0].id,
        sellPriceReferenceId: sellPrice.rows[0].id,
        originalConversionSettings: conversionSettings ?? null,
      }),
      'utf8',
    );
  } catch (error) {
    console.error(`Fixture reward E2E gagal: ${error.message}`);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
