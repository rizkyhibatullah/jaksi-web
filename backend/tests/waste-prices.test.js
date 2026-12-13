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

function nikFrom(offset = 0) {
  return String((NIK_BASE + offset) % 1_000_000_000_000).padStart(16, '0');
}

function phoneFrom(offset = 0) {
  return `08${String((PHONE_BASE + offset) % 10_000_000_000).padStart(10, '0')}`;
}

test('harga acuan global, riwayat versi, dan snapshot setoran', async (t) => {
  const stamp = Date.now();
  const adminPassword = 'admin-password-123';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 4);
  const createdUserIds = [];
  const createdUnitIds = [];
  const createdPriceIds = [];

  const admin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'super_admin') RETURNING id, email`,
      [`waste-price-admin-${stamp}@example.test`, adminPasswordHash, 'Admin Harga'],
    )
  ).rows[0];
  createdUserIds.push(admin.id);

  const wasteClass = (
    await pool.query(
      'SELECT id, class_code, display_name FROM waste_classes ORDER BY id DESC LIMIT 1',
    )
  ).rows[0];
  assert.ok(wasteClass);

  const adminAgent = request.agent(app);
  const managerAgent = request.agent(app);
  const nasabahAgent = request.agent(app);

  let unit;
  let manager;
  let nasabah;
  let firstPriceId;
  let secondPriceId;

  try {
    await t.test('menyiapkan unit, pengelola, dan nasabah', async () => {
      await adminAgent
        .post('/api/v1/auth/login')
        .send({ identifier: admin.email, password: adminPassword })
        .expect(200);

      const unitResponse = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          code: `PRICE-${stamp}`,
          name: 'Unit Harga Uji',
          district: 'Jakarta Barat',
          subdistrict: 'Kelurahan Uji',
          rw: '09',
          rt: '03',
        })
        .expect(201);
      unit = unitResponse.body.data.unit;
      createdUnitIds.push(unit.id);

      const managerResponse = await adminAgent
        .post('/api/v1/admin/users/managers')
        .send({
          display_name: 'Pengelola Harga',
          phone: phoneFrom(1),
          unit_id: unit.id,
          temporary_password: 'TempPass123',
        })
        .expect(201);
      manager = managerResponse.body.data.user;
      createdUserIds.push(manager.id);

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
          display_name: 'Nasabah Harga',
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

    await t.test('matriks admin menampilkan harga yang belum diatur', async () => {
      const response = await adminAgent
        .get('/api/v1/admin/waste-prices?date=2026-10-01')
        .expect(200);

      const row = response.body.data.prices.find(
        (price) =>
          Number(price.waste_class_id) === Number(wasteClass.id) &&
          price.condition === 'contaminated',
      );
      assert.ok(row);
      assert.equal(row.price, null);
      assert.equal(row.price_reference_id, null);
    });

    await t.test('admin membuat versi harga, notifikasi pengelola dan nasabah, berita publik, dan menolak tanggal duplikat', async () => {
      const first = await adminAgent
        .post('/api/v1/admin/waste-prices')
        .send({
          waste_class_id: wasteClass.id,
          condition: 'contaminated',
          price: 1500,
          effective_from: '2020-01-01',
          notes: 'Harga awal',
        })
        .expect(201);
      firstPriceId = first.body.data.price.price_reference_id;
      createdPriceIds.push(firstPriceId);
      assert.equal(first.body.data.price.price, 1500);
      assert.equal(first.body.data.price.effective_from, '2020-01-01');

      const initialNotifications = await managerAgent
        .get('/api/v1/notifications')
        .expect(200);
      assert.equal(initialNotifications.body.meta.total, 0);

      const duplicate = await adminAgent
        .post('/api/v1/admin/waste-prices')
        .send({
          waste_class_id: wasteClass.id,
          condition: 'contaminated',
          price: 1600,
          effective_from: '2020-01-01',
        })
        .expect(409);
      assert.equal(duplicate.body.error.code, 'CONFLICT');

      const second = await adminAgent
        .post('/api/v1/admin/waste-prices')
        .send({
          waste_class_id: wasteClass.id,
          condition: 'contaminated',
          price: 2500,
          effective_from: '2026-11-01',
          notes: 'Penyesuaian',
        })
        .expect(201);
      secondPriceId = second.body.data.price.price_reference_id;
      assert.notEqual(secondPriceId, firstPriceId);
      createdPriceIds.push(secondPriceId);

      const managerNotifications = await managerAgent
        .get('/api/v1/notifications?limit=20')
        .expect(200);
      assert.equal(managerNotifications.body.meta.total, 1);
      const priceNotification = managerNotifications.body.data[0];
      assert.equal(priceNotification.type, 'waste_price_updated');
      assert.equal(priceNotification.title, 'Harga acuan diperbarui');
      assert.equal(priceNotification.reference_type, 'waste_price');
      assert.equal(Number(priceNotification.reference_id), Number(secondPriceId));
      assert.match(priceNotification.body, /Rp1\.500 menjadi Rp2\.500\/kg/);
      assert.match(priceNotification.body, /2026-11-01/);

      const nasabahNotifications = await nasabahAgent
        .get('/api/v1/notifications?limit=20')
        .expect(200);
      assert.equal(nasabahNotifications.body.meta.total, 1);
      const nasabahPriceNotification = nasabahNotifications.body.data[0];
      assert.equal(nasabahPriceNotification.type, 'waste_price_updated');
      assert.equal(nasabahPriceNotification.title, 'Harga acuan diperbarui');
      assert.equal(Number(nasabahPriceNotification.reference_id), Number(secondPriceId));
      assert.match(nasabahPriceNotification.body, /Rp1\.500 menjadi Rp2\.500\/kg/);
      assert.equal(nasabahPriceNotification.email_status, null);

      const news = await request(app)
        .get('/api/v1/waste-prices/news?limit=5')
        .expect(200);
      const newsItem = news.body.data.news.find(
        (row) => Number(row.price_reference_id) === Number(secondPriceId),
      );
      assert.ok(newsItem);
      assert.equal(newsItem.price, 2500);
      assert.equal(newsItem.previous_price, 1500);
      assert.equal(newsItem.change_amount, 1000);
      assert.equal(newsItem.change_percentage, 66.67);
      assert.equal(newsItem.effective_from, '2026-11-01');
      assert.equal(newsItem.previous_effective_from, '2020-01-01');

      const defaultNews = await request(app)
        .get('/api/v1/waste-prices/news')
        .expect(200);
      assert.ok(defaultNews.body.data.news.length > 1);
      const defaultNewsIds = defaultNews.body.data.news.map((row) =>
        Number(row.price_reference_id),
      );
      assert.ok(defaultNewsIds.includes(Number(firstPriceId)));
      assert.ok(defaultNewsIds.includes(Number(secondPriceId)));

      await request(app).get('/api/v1/waste-prices/news?limit=abc').expect(400);

      const history = await adminAgent
        .get(
          `/api/v1/admin/waste-prices/history?waste_class_id=${wasteClass.id}&condition=contaminated`,
        )
        .expect(200);
      assert.equal(history.body.data.history.length, 2);
      assert.equal(history.body.data.history[0].effective_from, '2026-11-01');
      assert.equal(history.body.data.history[0].effective_to, null);
      assert.equal(history.body.data.history[1].effective_from, '2020-01-01');
      assert.equal(history.body.data.history[1].effective_to, '2026-10-31');
      assert.equal(history.body.data.history[1].created_by_name, 'Admin Harga');

      const before = await adminAgent
        .get('/api/v1/admin/waste-prices?date=2026-10-15')
        .expect(200);
      const beforeRow = before.body.data.prices.find(
        (row) =>
          Number(row.waste_class_id) === Number(wasteClass.id) &&
          row.condition === 'contaminated',
      );
      assert.equal(beforeRow.price, 1500);

      const after = await adminAgent
        .get('/api/v1/admin/waste-prices?date=2026-11-15')
        .expect(200);
      const afterRow = after.body.data.prices.find(
        (row) =>
          Number(row.waste_class_id) === Number(wasteClass.id) &&
          row.condition === 'contaminated',
      );
      assert.equal(afterRow.price, 2500);
    });

    await t.test('pengelola hanya dapat membaca harga unitnya', async () => {
      const unitPrices = await managerAgent
        .get('/api/v1/unit/waste-prices?date=2026-10-15')
        .expect(200);
      const row = unitPrices.body.data.prices.find(
        (price) =>
          Number(price.waste_class_id) === Number(wasteClass.id) &&
          price.condition === 'contaminated',
      );
      assert.equal(row.price, 1500);

      await managerAgent
        .post('/api/v1/admin/waste-prices')
        .send({
          waste_class_id: wasteClass.id,
          condition: 'contaminated',
          price: 9999,
          effective_from: '2027-01-01',
        })
        .expect(403);

      await nasabahAgent.get('/api/v1/admin/waste-prices').expect(403);
    });

    await t.test('setoran memakai harga pada tanggal bisnis dan menyimpan snapshot', async () => {
      const response = await managerAgent
        .post('/api/v1/unit/deposits')
        .send({
          nasabah_user_id: nasabah.id,
          deposited_at: '2026-10-15T03:00:00.000Z',
          items: [
            { waste_class_id: wasteClass.id, condition: 'contaminated', weight_kg: 2 },
          ],
        })
        .expect(201);

      const deposit = response.body.data.deposit;
      assert.equal(deposit.total_amount, 3000);
      assert.equal(deposit.items[0].unit_price, 1500);
      assert.equal(deposit.items[0].price_effective_from, '2020-01-01');
      assert.equal(Number(deposit.items[0].price_reference_id), Number(firstPriceId));

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 3000);
    });

    await t.test('setoran tanpa harga acuan ditolak', async () => {
      const response = await managerAgent
        .post('/api/v1/unit/deposits')
        .send({
          nasabah_user_id: nasabah.id,
          items: [{ waste_class_id: wasteClass.id, condition: 'clean', weight_kg: 1 }],
        })
        .expect(409);
      assert.equal(response.body.error.code, 'PRICE_UNAVAILABLE');
      assert.ok(response.body.error.details.length >= 1);
    });

    await t.test('pratinjau CSV memakai harga master dan menolak harga yang berbeda', async () => {
      const validCsv = [
        'telepon,tanggal,material,kondisi,berat_kg,catatan',
        `${phoneFrom(2)},2026-10-15,${wasteClass.class_code},kotor,1,Impor harga`,
      ].join('\r\n');

      const valid = await managerAgent
        .post('/api/v1/unit/deposits/import/preview')
        .attach('file', Buffer.from(validCsv, 'utf8'), {
          filename: 'setoran.csv',
          contentType: 'text/csv',
        })
        .expect(200);
      assert.equal(valid.body.data.valid, true);
      assert.equal(valid.body.data.summary.total_amount, 1500);

      const mismatchCsv = [
        'telepon,tanggal,material,kondisi,berat_kg,harga_per_kg,catatan',
        `${phoneFrom(2)},2026-10-15,${wasteClass.class_code},kotor,1,9999,Impor harga`,
      ].join('\r\n');

      const mismatch = await managerAgent
        .post('/api/v1/unit/deposits/import/preview')
        .attach('file', Buffer.from(mismatchCsv, 'utf8'), {
          filename: 'setoran.csv',
          contentType: 'text/csv',
        })
        .expect(200);
      assert.equal(mismatch.body.data.valid, false);
      assert.match(JSON.stringify(mismatch.body.data.errors), /berbeda dengan harga acuan/);
    });

    await t.test('pembuatan harga tercatat di audit log', async () => {
      const response = await adminAgent
        .get('/api/v1/admin/audit?action=waste_price_created&limit=20')
        .expect(200);
      const entry = response.body.data.find(
        (row) => String(row.entity_id) === String(firstPriceId),
      );
      assert.ok(entry);
      assert.equal(entry.entity_type, 'waste_price');
      assert.match(JSON.stringify(entry.details), /2020-01-01/);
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
    if (createdPriceIds.length > 0) {
      await pool.query('DELETE FROM waste_price_references WHERE id = ANY($1::bigint[])', [
        createdPriceIds,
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
