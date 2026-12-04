import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/database/pool.js';
import { withLedgerMaintenance } from '../src/database/ledgerMaintenance.js';
import { calculatePoints } from '../src/services/points.service.js';

const app = createApp();
const NIK_BASE = randomInt(0, 1_000_000_000_000);
const PHONE_BASE = randomInt(0, 10_000_000_000);

const EFFECTIVE_FROM = '2040-01-01';
const DEPOSIT_DATE = '2040-02-01T03:00:00.000Z';

function nikFrom(offset = 0) {
  return String((NIK_BASE + offset) % 1_000_000_000_000).padStart(16, '0');
}

function phoneFrom(offset = 0) {
  return `08${String((PHONE_BASE + offset) % 10_000_000_000).padStart(10, '0')}`;
}

test('poin otomatis dari margin dan dasbor margin beli vs jual', async (t) => {
  const stamp = Date.now();
  const adminPassword = 'admin-password-123';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 4);
  const createdUserIds = [];
  const createdUnitIds = [];
  const createdBuyPriceIds = [];
  const createdSellPriceIds = [];

  const admin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'super_admin') RETURNING id, email`,
      [`margin-admin-${stamp}@example.test`, adminPasswordHash, 'Admin Margin'],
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

  try {
    await t.test('unit, pengelola, dan nasabah disiapkan', async () => {
      await adminAgent
        .post('/api/v1/auth/login')
        .send({ identifier: admin.email, password: adminPassword })
        .expect(200);

      const unitResponse = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          code: `MARGIN-${stamp}`,
          name: 'Unit Margin Uji',
          district: 'Jakarta Barat',
          subdistrict: 'Kelurahan Uji',
          rw: '11',
          rt: '04',
        })
        .expect(201);
      unit = unitResponse.body.data.unit;
      createdUnitIds.push(unit.id);

      const managerResponse = await adminAgent
        .post('/api/v1/admin/users/managers')
        .send({
          display_name: 'Pengelola Margin',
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
          display_name: 'Nasabah Margin',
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
    });

    await t.test('admin mencatat harga beli dan harga jual', async () => {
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
          notes: 'Harga jual offtaker',
        })
        .expect(201);
      createdSellPriceIds.push(sell.body.data.price.price_reference_id);
      assert.equal(sell.body.data.price.price, 3500);

      await adminAgent
        .post('/api/v1/admin/waste-sell-prices')
        .send({
          waste_class_id: wasteClass.id,
          condition: 'clean',
          price: 3600,
          effective_from: EFFECTIVE_FROM,
        })
        .expect(409);

      const matrix = await adminAgent
        .get('/api/v1/admin/waste-sell-prices?date=2040-01-15')
        .expect(200);
      const row = matrix.body.data.prices.find(
        (price) =>
          Number(price.waste_class_id) === Number(wasteClass.id) &&
          price.condition === 'clean',
      );
      assert.equal(row.price, 3500);

      const history = await adminAgent
        .get(
          `/api/v1/admin/waste-sell-prices/history?waste_class_id=${wasteClass.id}&condition=clean`,
        )
        .expect(200);
      assert.equal(history.body.data.history[0].price, 3500);
      assert.equal(history.body.data.history[0].effective_from, EFFECTIVE_FROM);
    });

    await t.test('setoran menyimpan margin dan poin otomatis', async () => {
      const response = await managerAgent
        .post('/api/v1/unit/deposits')
        .send({
          nasabah_user_id: nasabah.id,
          deposited_at: DEPOSIT_DATE,
          items: [
            { waste_class_id: wasteClass.id, condition: 'clean', weight_kg: 10 },
          ],
        })
        .expect(201);

      deposit = response.body.data.deposit;
      assert.equal(deposit.total_amount, 20000);
      assert.equal(deposit.total_sell_amount, 35000);
      assert.equal(deposit.total_margin, 15000);
      assert.equal(deposit.points_earned, 15);
      assert.equal(deposit.items[0].sell_price, 3500);
      assert.equal(deposit.items[0].margin_amount, 15000);
    });

    await t.test('ringkasan nasabah menampilkan poin dan margin', async () => {
      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      const points = dashboard.body.data.points;
      assert.equal(points.total, 15);
      assert.equal(points.margin_total, 15000);
      assert.equal(points.margin_deposit_count, 1);
      assert.match(points.rule, /Rp1\.000 /);
    });

    await t.test('dasbor margin admin dan pengelola menampilkan nilai terealisasi', async () => {
      const query = 'date=2040-02-15&date_from=2040-02-01&date_to=2040-02-28';
      const adminDashboard = await adminAgent
        .get(`/api/v1/admin/waste-price-margins?${query}`)
        .expect(200);
      const adminSummary = adminDashboard.body.data.summary;
      assert.equal(adminSummary.realized.deposit_count, 1);
      assert.equal(adminSummary.realized.buy_amount, 20000);
      assert.equal(adminSummary.realized.sell_amount, 35000);
      assert.equal(adminSummary.realized.margin_amount, 15000);
      assert.equal(adminSummary.realized.points, 15);

      const adminRow = adminDashboard.body.data.margins.find(
        (row) =>
          Number(row.waste_class_id) === Number(wasteClass.id) &&
          row.condition === 'clean',
      );
      assert.equal(adminRow.buy_price, 2000);
      assert.equal(adminRow.sell_price, 3500);
      assert.equal(adminRow.margin_per_kg, 1500);
      assert.equal(adminRow.margin_percentage, 75);
      assert.equal(adminRow.realized.margin_amount, 15000);

      const managerDashboard = await managerAgent
        .get(`/api/v1/unit/waste-price-margins?${query}`)
        .expect(200);
      assert.equal(managerDashboard.body.data.summary.realized.margin_amount, 15000);
      assert.equal(Number(managerDashboard.body.data.unit_id), Number(unit.id));
    });

    await t.test('pembatalan setoran menghapus margin dan poin dari ringkasan', async () => {
      await managerAgent
        .post(`/api/v1/unit/deposits/${deposit.id}/void`)
        .send({ reason: 'Salah input uji margin' })
        .expect(200);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.points.total, 0);
      assert.equal(dashboard.body.data.points.margin_total, null);

      const marginDashboard = await adminAgent
        .get('/api/v1/admin/waste-price-margins?date=2040-02-15&date_from=2040-02-01&date_to=2040-02-28')
        .expect(200);
      assert.equal(marginDashboard.body.data.summary.realized.deposit_count, 0);
      assert.equal(marginDashboard.body.data.summary.realized.margin_amount, null);
      assert.equal(marginDashboard.body.data.summary.realized.buy_amount, null);
    });

    await t.test('pembuatan harga jual tercatat di audit log', async () => {
      const response = await adminAgent
        .get('/api/v1/admin/audit?action=waste_sell_price_created&limit=20')
        .expect(200);
      const entry = response.body.data.find(
        (row) => String(row.entity_id) === String(createdSellPriceIds[0]),
      );
      assert.ok(entry);
      assert.equal(entry.entity_type, 'waste_sell_price');
    });
  } finally {
    const userArray = createdUserIds.filter(Boolean);
    if (userArray.length > 0) {
      await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::bigint[])', [userArray]);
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
      await pool.query('DELETE FROM waste_price_references WHERE id = ANY($1::bigint[])', [
        createdBuyPriceIds,
      ]);
    }
    if (userArray.length > 0) {
      await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [userArray]);
    }
    const unitArray = createdUnitIds.filter(Boolean);
    if (unitArray.length > 0) {
      await pool.query('DELETE FROM waste_units WHERE id = ANY($1::bigint[])', [unitArray]);
    }
  }
});

test('calculatePoints mengikuti aturan 1 poin per Rp1.000 margin', () => {
  assert.equal(calculatePoints(null), 0);
  assert.equal(calculatePoints(0), 0);
  assert.equal(calculatePoints(-500), 0);
  assert.equal(calculatePoints(999), 0);
  assert.equal(calculatePoints(1000), 1);
  assert.equal(calculatePoints(15_999), 15);
  assert.equal(calculatePoints(16_000), 16);
});
