import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/database/pool.js';
import { withLedgerMaintenance } from '../src/database/ledgerMaintenance.js';

const app = createApp();
const NIK_BASE = randomInt(0, 1_000_000_000_000);
const PHONE_BASE = randomInt(0, 10_000_000_000);

const EFFECTIVE_FROM = '2035-01-01';
const DEPOSIT_DATE = '2035-02-01T03:00:00.000Z';

function nikFrom(offset = 0) {
  return String((NIK_BASE + offset) % 1_000_000_000_000).padStart(16, '0');
}

function phoneFrom(offset = 0) {
  return `08${String((PHONE_BASE + offset) % 10_000_000_000).padStart(10, '0')}`;
}

async function createDeposit(managerAgent, nasabahId, wasteClassId, depositedAt) {
  const response = await managerAgent
    .post('/api/v1/unit/deposits')
    .send({
      nasabah_user_id: nasabahId,
      deposited_at: depositedAt,
      items: [{ waste_class_id: wasteClassId, condition: 'clean', weight_kg: 10 }],
    })
    .expect(201);
  return response.body.data.deposit;
}

test('konversi poin ke saldo, persetujuan, penolakan, dan snapshot rate', async (t) => {
  const stamp = Date.now();
  const adminPassword = 'admin-password-123';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 4);
  const createdUserIds = [];
  const createdUnitIds = [];
  const createdBuyPriceIds = [];
  const createdSellPriceIds = [];

  const originalSettings = (
    await pool.query('SELECT * FROM point_conversion_settings WHERE id = 1')
  ).rows[0];

  const admin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'super_admin') RETURNING id, email`,
      [`conversion-admin-${stamp}@example.test`, adminPasswordHash, 'Admin Konversi'],
    )
  ).rows[0];
  createdUserIds.push(admin.id);

  const wasteClass = (
    await pool.query(
      'SELECT id, class_code, display_name FROM waste_classes ORDER BY id LIMIT 1',
    )
  ).rows[0];
  assert.ok(wasteClass);

  const adminAgent = request.agent(app);
  const managerAgent = request.agent(app);
  const nasabahAgent = request.agent(app);

  let unit;
  let nasabah;
  let deposit;
  let pendingConversion;
  let fulfilledConversion;
  let snapshotConversion;

  try {
    await t.test('menyiapkan unit, pengelola, nasabah, harga, dan poin', async () => {
      await adminAgent
        .post('/api/v1/auth/login')
        .send({ identifier: admin.email, password: adminPassword })
        .expect(200);

      const unitResponse = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          code: `CONVERT-${stamp}`,
          name: 'Unit Konversi Uji',
          district: 'Jakarta Barat',
          subdistrict: 'Kelurahan Uji',
          rw: '12',
          rt: '06',
        })
        .expect(201);
      unit = unitResponse.body.data.unit;
      createdUnitIds.push(unit.id);

      const managerResponse = await adminAgent
        .post('/api/v1/admin/users/managers')
        .send({
          display_name: 'Pengelola Konversi',
          phone: phoneFrom(1),
          unit_id: unit.id,
          temporary_password: 'TempPass123',
        })
        .expect(201);
      createdUserIds.push(managerResponse.body.data.user.id);

      await managerAgent
        .post('/api/v1/auth/login')
        .send({ identifier: phoneFrom(1), password: 'TempPass123' })
        .expect(200);
      await managerAgent
        .post('/api/v1/auth/change-password')
        .send({ current_password: 'TempPass123', new_password: 'ManagerPass123' })
        .expect(200);

      const nasabahResponse = await request(app)
        .post('/api/v1/auth/register')
        .send({
          display_name: 'Nasabah Konversi',
          nik: nikFrom(2),
          phone: phoneFrom(2),
          password: 'NasabahPass123',
          unit_id: unit.id,
        })
        .expect(201);
      nasabah = nasabahResponse.body.data.user;
      createdUserIds.push(nasabah.id);

      await managerAgent.post(`/api/v1/unit/nasabah/${nasabah.id}/verify`).expect(200);
      await nasabahAgent
        .post('/api/v1/auth/login')
        .send({ identifier: phoneFrom(2), password: 'NasabahPass123' })
        .expect(200);

      const buy = await pool.query(
        `INSERT INTO waste_price_references
           (waste_class_id, condition, unit, price, effective_from, created_by)
         VALUES ($1, 'clean', 'kg', 2000, $2::date, $3)
         RETURNING id`,
        [wasteClass.id, EFFECTIVE_FROM, admin.id],
      );
      createdBuyPriceIds.push(buy.rows[0].id);

      const sell = await adminAgent
        .post('/api/v1/admin/waste-sell-prices')
        .send({
          waste_class_id: wasteClass.id,
          condition: 'clean',
          price: 3500,
          effective_from: EFFECTIVE_FROM,
        })
        .expect(201);
      createdSellPriceIds.push(sell.body.data.price.price_reference_id);

      deposit = await createDeposit(managerAgent, nasabah.id, wasteClass.id, DEPOSIT_DATE);
      assert.equal(deposit.points_earned, 15);
    });

    await t.test('pengaturan awal nonaktif dan validasi pengaturan', async () => {
      const settings = await adminAgent
        .get('/api/v1/admin/points/conversion-settings')
        .expect(200);
      assert.equal(settings.body.data.settings.is_enabled, false);

      const points = await nasabahAgent.get('/api/v1/nasabah/points').expect(200);
      assert.equal(points.body.data.points.available, 15);
      assert.equal(points.body.data.conversion.enabled, false);

      const missingRate = await adminAgent
        .patch('/api/v1/admin/points/conversion-settings')
        .send({ is_enabled: true })
        .expect(400);
      assert.equal(missingRate.body.error.code, 'VALIDATION_ERROR');

      const invalidRange = await adminAgent
        .patch('/api/v1/admin/points/conversion-settings')
        .send({ min_points: 10, max_points_per_request: 5 })
        .expect(400);
      assert.equal(invalidRange.body.error.code, 'VALIDATION_ERROR');

      const updated = await adminAgent
        .patch('/api/v1/admin/points/conversion-settings')
        .send({
          is_enabled: true,
          rupiah_per_point: 50,
          min_points: 5,
          max_points_per_request: 20,
        })
        .expect(200);
      assert.equal(updated.body.data.settings.is_enabled, true);
      assert.equal(updated.body.data.settings.rupiah_per_point, 50);
      assert.equal(updated.body.data.settings.min_points, 5);
      assert.equal(updated.body.data.settings.max_points_per_request, 20);
    });

    await t.test('validasi jumlah poin konversi', async () => {
      const belowMinimum = await nasabahAgent
        .post('/api/v1/nasabah/points/conversions')
        .send({ points: 4 })
        .expect(400);
      assert.equal(belowMinimum.body.error.code, 'VALIDATION_ERROR');

      const aboveMaximum = await nasabahAgent
        .post('/api/v1/nasabah/points/conversions')
        .send({ points: 21 })
        .expect(400);
      assert.equal(aboveMaximum.body.error.code, 'VALIDATION_ERROR');

      await adminAgent
        .patch('/api/v1/admin/points/conversion-settings')
        .send({ max_points_per_request: 100 })
        .expect(200);

      const insufficient = await nasabahAgent
        .post('/api/v1/nasabah/points/conversions')
        .send({ points: 16 })
        .expect(409);
      assert.equal(insufficient.body.error.code, 'INSUFFICIENT_POINTS');
      assert.deepEqual(insufficient.body.error.details, { available: 15, required: 16 });
    });

    await t.test('pengajuan menahan poin dan saldo belum berubah', async () => {
      const response = await nasabahAgent
        .post('/api/v1/nasabah/points/conversions')
        .send({ points: 10, note: 'Tambah saldo' })
        .expect(201);
      pendingConversion = response.body.data.conversion;
      assert.equal(pendingConversion.status, 'pending');
      assert.equal(pendingConversion.points_spent, 10);
      assert.equal(pendingConversion.rupiah_per_point, 50);
      assert.equal(pendingConversion.cash_amount, 500);
      assert.equal(pendingConversion.note, 'Tambah saldo');
      assert.equal(response.body.data.points.available, 5);
      assert.equal(response.body.data.points.spent, 10);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.points.total, 5);
      assert.equal(Number(dashboard.body.data.profile.balance), 20000);

      const voided = await managerAgent
        .post(`/api/v1/unit/deposits/${deposit.id}/void`)
        .send({ reason: 'Poin konversi masih tertahan' })
        .expect(409);
      assert.equal(voided.body.error.code, 'POINTS_IN_USE');
      assert.deepEqual(voided.body.error.details, { available: 5, deposit_points: 15 });

      const history = await nasabahAgent
        .get('/api/v1/nasabah/points/conversions?page=1&limit=10')
        .expect(200);
      assert.equal(history.body.meta.total, 1);
      assert.equal(history.body.data[0].status, 'pending');
    });

    await t.test('admin menolak konversi dan mengembalikan poin', async () => {
      const list = await adminAgent
        .get('/api/v1/admin/points/conversions?status=pending&page=1&limit=10')
        .expect(200);
      assert.equal(list.body.meta.summary.pending, 1);
      assert.equal(list.body.meta.summary.fulfilled_cash_amount, 0);

      const rejected = await adminAgent
        .patch(`/api/v1/admin/points/conversions/${pendingConversion.id}`)
        .send({ status: 'rejected', admin_note: 'Ditolak untuk uji' })
        .expect(200);
      assert.equal(rejected.body.data.conversion.status, 'rejected');
      assert.equal(rejected.body.data.conversion.admin_note, 'Ditolak untuk uji');

      const points = await nasabahAgent.get('/api/v1/nasabah/points').expect(200);
      assert.equal(points.body.data.points.available, 15);
      assert.equal(points.body.data.points.spent, 0);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 20000);
    });

    await t.test('admin menyetujui konversi dan saldo bertambah lewat ledger', async () => {
      const response = await nasabahAgent
        .post('/api/v1/nasabah/points/conversions')
        .send({ points: 10 })
        .expect(201);
      fulfilledConversion = response.body.data.conversion;

      const approved = await adminAgent
        .patch(`/api/v1/admin/points/conversions/${fulfilledConversion.id}`)
        .send({ status: 'fulfilled', admin_note: 'Saldo ditambahkan' })
        .expect(200);
      assert.equal(approved.body.data.conversion.status, 'fulfilled');
      assert.equal(approved.body.data.conversion.processed_by, Number(admin.id));
      assert.ok(approved.body.data.conversion.balance_entry_id);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 20500);
      assert.equal(dashboard.body.data.points.total, 5);
      assert.equal(dashboard.body.data.points.spent, 10);

      const ledger = await pool.query(
        `SELECT entry_type, reference_type, reference_id, amount
         FROM balance_entries
         WHERE user_id = $1 AND entry_type = 'point_conversion'`,
        [nasabah.id],
      );
      assert.equal(ledger.rows.length, 1);
      assert.equal(ledger.rows[0].reference_type, 'point_conversion');
      assert.equal(Number(ledger.rows[0].reference_id), Number(fulfilledConversion.id));
      assert.equal(Number(ledger.rows[0].amount), 500);

      const secondProcess = await adminAgent
        .patch(`/api/v1/admin/points/conversions/${fulfilledConversion.id}`)
        .send({ status: 'rejected' })
        .expect(409);
      assert.equal(secondProcess.body.error.code, 'INVALID_STATE');

      const voided = await managerAgent
        .post(`/api/v1/unit/deposits/${deposit.id}/void`)
        .send({ reason: 'Poin konversi sudah dipakai' })
        .expect(409);
      assert.equal(voided.body.error.code, 'POINTS_IN_USE');
    });

    await t.test('rate baru tidak mengubah pengajuan yang sudah dibuat', async () => {
      const atFifty = await nasabahAgent
        .post('/api/v1/nasabah/points/conversions')
        .send({ points: 5 })
        .expect(201);
      snapshotConversion = atFifty.body.data.conversion;
      assert.equal(snapshotConversion.rupiah_per_point, 50);
      assert.equal(snapshotConversion.cash_amount, 250);

      const updated = await adminAgent
        .patch('/api/v1/admin/points/conversion-settings')
        .send({ rupiah_per_point: 200 })
        .expect(200);
      assert.equal(updated.body.data.settings.rupiah_per_point, 200);

      const list = await adminAgent
        .get('/api/v1/admin/points/conversions?status=pending&page=1&limit=10')
        .expect(200);
      const pending = list.body.data.find(
        (row) => Number(row.id) === Number(snapshotConversion.id),
      );
      assert.equal(pending.rupiah_per_point, 50);
      assert.equal(pending.cash_amount, 250);

      await adminAgent
        .patch(`/api/v1/admin/points/conversions/${snapshotConversion.id}`)
        .send({ status: 'rejected' })
        .expect(200);

      const disabled = await adminAgent
        .patch('/api/v1/admin/points/conversion-settings')
        .send({ is_enabled: false })
        .expect(200);
      assert.equal(disabled.body.data.settings.is_enabled, false);

      const blocked = await nasabahAgent
        .post('/api/v1/nasabah/points/conversions')
        .send({ points: 5 })
        .expect(409);
      assert.equal(blocked.body.error.code, 'CONVERSION_DISABLED');
    });

    await t.test('notifikasi dan audit konversi tercatat', async () => {
      const notifications = await pool.query(
        `SELECT type FROM notifications
         WHERE user_id = $1 AND type LIKE 'point_conversion_%'
         ORDER BY id`,
        [nasabah.id],
      );
      assert.deepEqual(
        notifications.rows.map((row) => row.type),
        [
          'point_conversion_requested',
          'point_conversion_rejected',
          'point_conversion_requested',
          'point_conversion_fulfilled',
          'point_conversion_requested',
          'point_conversion_rejected',
        ],
      );

      const outbox = await pool.query(
        `SELECT count(*)::int AS total
         FROM notification_email_outbox o
         JOIN notifications n ON n.id = o.notification_id
         WHERE n.user_id = $1 AND n.type LIKE 'point_conversion_%'`,
        [nasabah.id],
      );
      assert.equal(outbox.rows[0].total, 0);

      const audit = await adminAgent
        .get('/api/v1/admin/audit?action=point_conversion_fulfilled&limit=50')
        .expect(200);
      assert.ok(
        audit.body.data.some(
          (entry) =>
            entry.entity_type === 'point_conversion' &&
            Number(entry.entity_id) === Number(fulfilledConversion.id),
        ),
      );
    });
  } finally {
    const userArray = createdUserIds.filter(Boolean);
    if (userArray.length > 0) {
      await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::bigint[])', [userArray]);
      await pool.query(
        'DELETE FROM point_conversions WHERE nasabah_user_id = ANY($1::bigint[])',
        [userArray],
      );
      await pool.query(
        'DELETE FROM reward_redemptions WHERE nasabah_user_id = ANY($1::bigint[])',
        [userArray],
      );
      await withLedgerMaintenance((client) =>
        client.query('DELETE FROM balance_entries WHERE user_id = ANY($1::bigint[])', [
          userArray,
        ]),
      );
      await pool.query('DELETE FROM waste_deposits WHERE nasabah_user_id = ANY($1::bigint[])', [
        userArray,
      ]);
    }
    if (createdSellPriceIds.length > 0) {
      await pool.query(
        'DELETE FROM waste_sell_price_references WHERE id = ANY($1::bigint[])',
        [createdSellPriceIds],
      );
    }
    if (createdBuyPriceIds.length > 0) {
      await pool.query(
        'DELETE FROM waste_price_references WHERE id = ANY($1::bigint[])',
        [createdBuyPriceIds],
      );
    }
    if (userArray.length > 0) {
      await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [userArray]);
    }
    const unitArray = createdUnitIds.filter(Boolean);
    if (unitArray.length > 0) {
      await pool.query('DELETE FROM waste_units WHERE id = ANY($1::bigint[])', [unitArray]);
    }
    if (originalSettings) {
      await pool.query(
        `UPDATE point_conversion_settings
         SET is_enabled = $1,
             rupiah_per_point = $2,
             min_points = $3,
             max_points_per_request = $4,
             updated_by = $5,
             updated_at = $6
         WHERE id = 1`,
        [
          originalSettings.is_enabled,
          originalSettings.rupiah_per_point,
          originalSettings.min_points,
          originalSettings.max_points_per_request,
          originalSettings.updated_by,
          originalSettings.updated_at,
        ],
      );
    }
  }
});
