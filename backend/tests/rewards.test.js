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

const EFFECTIVE_FROM = '2041-01-01';
const DEPOSIT_A_DATE = '2041-02-01T03:00:00.000Z';
const DEPOSIT_B_DATE = '2041-02-02T03:00:00.000Z';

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

test('katalog reward, penukaran poin, persetujuan, dan pengembalian stok', async (t) => {
  const stamp = Date.now();
  const adminPassword = 'admin-password-123';
  const adminPasswordHash = await bcrypt.hash(adminPassword, 4);
  const createdUserIds = [];
  const createdUnitIds = [];
  const createdRewardIds = [];
  const createdBuyPriceIds = [];
  const createdSellPriceIds = [];

  const admin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'super_admin') RETURNING id, email`,
      [`reward-admin-${stamp}@example.test`, adminPasswordHash, 'Admin Reward'],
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
  let mainReward;
  let inactiveReward;
  let outOfStockReward;
  let depositA;
  let depositB;
  let rejectedRedemption;
  let fulfilledRedemption;

  try {
    await t.test('menyiapkan unit, pengelola, nasabah, dan harga', async () => {
      await adminAgent
        .post('/api/v1/auth/login')
        .send({ identifier: admin.email, password: adminPassword })
        .expect(200);

      const unitResponse = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          code: `REWARD-${stamp}`,
          name: 'Unit Reward Uji',
          district: 'Jakarta Barat',
          subdistrict: 'Kelurahan Uji',
          rw: '12',
          rt: '05',
        })
        .expect(201);
      unit = unitResponse.body.data.unit;
      createdUnitIds.push(unit.id);

      const managerResponse = await adminAgent
        .post('/api/v1/admin/users/managers')
        .send({
          display_name: 'Pengelola Reward',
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
          display_name: 'Nasabah Reward',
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
    });

    await t.test('setoran menghasilkan poin awal', async () => {
      depositA = await createDeposit(managerAgent, nasabah.id, wasteClass.id, DEPOSIT_A_DATE);
      assert.equal(depositA.points_earned, 15);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.points.total, 15);
      assert.equal(dashboard.body.data.points.earned, 15);
      assert.equal(dashboard.body.data.points.spent, 0);
    });

    await t.test('admin membuat katalog reward', async () => {
      const main = await adminAgent
        .post('/api/v1/admin/rewards')
        .send({
          name: `Tumbler ${stamp}`,
          description: 'Tumbler stainless uji',
          points_cost: 10,
          stock: 2,
        })
        .expect(201);
      mainReward = main.body.data.reward;
      createdRewardIds.push(mainReward.id);
      assert.equal(mainReward.points_cost, 10);
      assert.equal(mainReward.stock, 2);
      assert.equal(mainReward.is_active, true);

      const inactive = await adminAgent
        .post('/api/v1/admin/rewards')
        .send({
          name: `Nonaktif ${stamp}`,
          points_cost: 1,
          stock: 1,
          is_active: false,
        })
        .expect(201);
      inactiveReward = inactive.body.data.reward;
      createdRewardIds.push(inactiveReward.id);
      assert.equal(inactiveReward.is_active, false);

      const outOfStock = await adminAgent
        .post('/api/v1/admin/rewards')
        .send({
          name: `Habis ${stamp}`,
          points_cost: 1,
          stock: 0,
        })
        .expect(201);
      outOfStockReward = outOfStock.body.data.reward;
      createdRewardIds.push(outOfStockReward.id);
      assert.equal(outOfStockReward.stock, 0);

      const duplicate = await adminAgent
        .post('/api/v1/admin/rewards')
        .send({
          name: `  Tumbler ${stamp}  `,
          points_cost: 5,
          stock: 1,
        })
        .expect(409);
      assert.equal(duplicate.body.error.code, 'CONFLICT');

      const catalog = await adminAgent.get('/api/v1/admin/rewards').expect(200);
      assert.equal(catalog.body.data.summary.total, 3);
      assert.equal(catalog.body.data.summary.active, 2);
      assert.equal(catalog.body.data.summary.out_of_stock, 1);
    });

    await t.test('katalog nasabah menyembunyikan reward nonaktif', async () => {
      const response = await nasabahAgent.get('/api/v1/nasabah/rewards').expect(200);
      assert.equal(response.body.data.points.available, 15);
      assert.equal(response.body.data.rewards.length, 2);

      const active = response.body.data.rewards.find(
        (reward) => Number(reward.id) === Number(mainReward.id),
      );
      assert.equal(active.can_redeem, true);
      assert.equal(active.in_stock, true);

      const hidden = response.body.data.rewards.find(
        (reward) => Number(reward.id) === Number(inactiveReward.id),
      );
      assert.equal(hidden, undefined);

      const empty = response.body.data.rewards.find(
        (reward) => Number(reward.id) === Number(outOfStockReward.id),
      );
      assert.equal(empty.can_redeem, false);
      assert.equal(empty.in_stock, false);
    });

    await t.test('penukaran menolak reward nonaktif dan stok habis', async () => {
      const inactive = await nasabahAgent
        .post(`/api/v1/nasabah/rewards/${inactiveReward.id}/redeem`)
        .send({})
        .expect(409);
      assert.equal(inactive.body.error.code, 'REWARD_INACTIVE');

      const empty = await nasabahAgent
        .post(`/api/v1/nasabah/rewards/${outOfStockReward.id}/redeem`)
        .send({})
        .expect(409);
      assert.equal(empty.body.error.code, 'OUT_OF_STOCK');
    });

    await t.test('penukaran memotong poin tersedia dan stok', async () => {
      const response = await nasabahAgent
        .post(`/api/v1/nasabah/rewards/${mainReward.id}/redeem`)
        .send({ note: 'Ambil di kantor unit' })
        .expect(201);
      const redemption = response.body.data.redemption;
      assert.equal(redemption.status, 'pending');
      assert.equal(redemption.points_spent, 10);
      assert.equal(redemption.note, 'Ambil di kantor unit');
      assert.equal(response.body.data.points.available, 5);
      assert.equal(response.body.data.points.spent, 10);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.points.total, 5);
      assert.equal(dashboard.body.data.points.earned, 15);
      assert.equal(dashboard.body.data.points.spent, 10);

      const catalog = await adminAgent.get('/api/v1/admin/rewards').expect(200);
      const reward = catalog.body.data.rewards.find(
        (row) => Number(row.id) === Number(mainReward.id),
      );
      assert.equal(reward.stock, 1);

      const history = await nasabahAgent
        .get('/api/v1/nasabah/rewards/redemptions?page=1&limit=10')
        .expect(200);
      assert.equal(history.body.meta.total, 1);
      assert.equal(history.body.data[0].status, 'pending');
    });

    await t.test('poin kurang dan setoran terkait tidak dapat dibatalkan', async () => {
      const insufficient = await nasabahAgent
        .post(`/api/v1/nasabah/rewards/${mainReward.id}/redeem`)
        .send({})
        .expect(409);
      assert.equal(insufficient.body.error.code, 'INSUFFICIENT_POINTS');
      assert.deepEqual(insufficient.body.error.details, {
        available: 5,
        required: 10,
      });

      const voided = await managerAgent
        .post(`/api/v1/unit/deposits/${depositA.id}/void`)
        .send({ reason: 'Uji poin sedang dipakai' })
        .expect(409);
      assert.equal(voided.body.error.code, 'POINTS_IN_USE');
      assert.deepEqual(voided.body.error.details, {
        available: 5,
        deposit_points: 15,
      });
    });

    await t.test('admin menolak penukaran dan mengembalikan stok', async () => {
      const list = await adminAgent
        .get('/api/v1/admin/rewards/redemptions?status=pending&page=1&limit=10')
        .expect(200);
      assert.equal(list.body.meta.total, 1);
      rejectedRedemption = list.body.data[0];

      const response = await adminAgent
        .patch(`/api/v1/admin/rewards/redemptions/${rejectedRedemption.id}`)
        .send({ status: 'rejected', admin_note: 'Stok rusak' })
        .expect(200);
      assert.equal(response.body.data.redemption.status, 'rejected');
      assert.equal(response.body.data.redemption.admin_note, 'Stok rusak');

      const catalog = await adminAgent.get('/api/v1/admin/rewards').expect(200);
      const reward = catalog.body.data.rewards.find(
        (row) => Number(row.id) === Number(mainReward.id),
      );
      assert.equal(reward.stock, 2);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.points.total, 15);
      assert.equal(dashboard.body.data.points.spent, 0);
    });

    await t.test('setoran dapat dibatalkan setelah poin dikembalikan', async () => {
      await managerAgent
        .post(`/api/v1/unit/deposits/${depositA.id}/void`)
        .send({ reason: 'Poin sudah dikembalikan' })
        .expect(200);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.points.total, 0);
      assert.equal(dashboard.body.data.points.earned, 0);
      assert.equal(dashboard.body.data.points.spent, 0);
    });

    await t.test('admin menyetujui penukaran tanpa mengubah saldo', async () => {
      depositB = await createDeposit(managerAgent, nasabah.id, wasteClass.id, DEPOSIT_B_DATE);
      assert.equal(depositB.points_earned, 15);

      const redeem = await nasabahAgent
        .post(`/api/v1/nasabah/rewards/${mainReward.id}/redeem`)
        .send({})
        .expect(201);
      fulfilledRedemption = redeem.body.data.redemption;

      const list = await adminAgent
        .get('/api/v1/admin/rewards/redemptions?status=pending&page=1&limit=10')
        .expect(200);
      assert.ok(
        list.body.data.some(
          (row) => Number(row.id) === Number(fulfilledRedemption.id),
        ),
      );

      const response = await adminAgent
        .patch(`/api/v1/admin/rewards/redemptions/${fulfilledRedemption.id}`)
        .send({ status: 'fulfilled', admin_note: 'Siap diambil' })
        .expect(200);
      assert.equal(response.body.data.redemption.status, 'fulfilled');
      assert.equal(response.body.data.redemption.processed_by, Number(admin.id));

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.points.total, 5);
      assert.equal(dashboard.body.data.points.earned, 15);
      assert.equal(dashboard.body.data.points.spent, 10);
      assert.equal(Number(dashboard.body.data.profile.balance), 20000);

      const catalog = await adminAgent.get('/api/v1/admin/rewards').expect(200);
      const reward = catalog.body.data.rewards.find(
        (row) => Number(row.id) === Number(mainReward.id),
      );
      assert.equal(reward.stock, 1);

      const secondProcess = await adminAgent
        .patch(`/api/v1/admin/rewards/redemptions/${fulfilledRedemption.id}`)
        .send({ status: 'rejected' })
        .expect(409);
      assert.equal(secondProcess.body.error.code, 'INVALID_STATE');
    });

    await t.test('penukaran yang disetujui tetap menahan poin setoran', async () => {
      const voided = await managerAgent
        .post(`/api/v1/unit/deposits/${depositB.id}/void`)
        .send({ reason: 'Poin sudah dipakai' })
        .expect(409);
      assert.equal(voided.body.error.code, 'POINTS_IN_USE');
      assert.deepEqual(voided.body.error.details, {
        available: 5,
        deposit_points: 15,
      });
    });

    await t.test('update reward, notifikasi in-app, dan audit tercatat', async () => {
      const updated = await adminAgent
        .patch(`/api/v1/admin/rewards/${inactiveReward.id}`)
        .send({ stock: 7, is_active: true })
        .expect(200);
      assert.equal(updated.body.data.reward.stock, 7);
      assert.equal(updated.body.data.reward.is_active, true);

      const notifications = await pool.query(
        `SELECT type FROM notifications
         WHERE user_id = $1 AND type LIKE 'reward_%'
         ORDER BY id`,
        [nasabah.id],
      );
      assert.deepEqual(
        notifications.rows.map((row) => row.type),
        ['reward_redeemed', 'reward_rejected', 'reward_redeemed', 'reward_fulfilled'],
      );

      const outbox = await pool.query(
        `SELECT count(*)::int AS total
         FROM notification_email_outbox o
         JOIN notifications n ON n.id = o.notification_id
         WHERE n.user_id = $1 AND n.type LIKE 'reward_%'`,
        [nasabah.id],
      );
      assert.equal(outbox.rows[0].total, 0);

      const audit = await adminAgent
        .get('/api/v1/admin/audit?action=reward_fulfilled&limit=50')
        .expect(200);
      assert.ok(
        audit.body.data.some(
          (entry) =>
            entry.entity_type === 'reward_redemption' &&
            Number(entry.entity_id) === Number(fulfilledRedemption.id),
        ),
      );
    });
  } finally {
    const userArray = createdUserIds.filter(Boolean);
    if (userArray.length > 0) {
      await pool.query('DELETE FROM notifications WHERE user_id = ANY($1::bigint[])', [userArray]);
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
    const rewardArray = createdRewardIds.filter(Boolean);
    if (rewardArray.length > 0) {
      await pool.query('DELETE FROM rewards WHERE id = ANY($1::bigint[])', [rewardArray]);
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
  }
});
