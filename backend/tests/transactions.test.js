import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/database/pool.js';
import { withLedgerMaintenance } from '../src/database/ledgerMaintenance.js';
import { removeWithdrawalProof } from '../src/utils/fileStorage.js';

const app = createApp();
const NIK_BASE = randomInt(0, 1_000_000_000_000);
const PHONE_BASE = randomInt(0, 10_000_000_000);

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64',
);

function nikFrom(stamp, offset = 0) {
  return String((NIK_BASE + offset) % 1_000_000_000_000).padStart(16, '0');
}

function phoneFrom(stamp, offset = 0) {
  return `08${String((PHONE_BASE + offset) % 10_000_000_000).padStart(10, '0')}`;
}

test('alur setoran, saldo, dan pencairan manual', async (t) => {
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
      [`transaction-admin-${stamp}@example.test`, adminPasswordHash, 'Admin Transaksi'],
    )
  ).rows[0];
  createdUserIds.push(admin.id);

  const classes = (
    await pool.query('SELECT id, display_name, class_code FROM waste_classes ORDER BY id LIMIT 2')
  ).rows;
  assert.equal(classes.length, 2);

  const priceFixtures = [
    [classes[0].id, 'clean', '2020-01-01', 2000],
    [classes[0].id, 'clean', '2026-11-01', 5000],
    [classes[0].id, 'clean', '2026-11-25', 2000],
    [classes[1].id, 'mixed', '2020-01-01', 1000],
    [classes[1].id, 'mixed', '2026-11-01', 3000],
    [classes[1].id, 'mixed', '2026-11-25', 1000],
  ];
  for (const [wasteClassId, condition, effectiveFrom, price] of priceFixtures) {
    const { rows } = await pool.query(
      `INSERT INTO waste_price_references
         (waste_class_id, condition, unit, price, effective_from, created_by)
       VALUES ($1, $2, 'kg', $3, $4::date, $5)
       ON CONFLICT (waste_class_id, condition, effective_from)
       DO UPDATE SET price = EXCLUDED.price, created_by = EXCLUDED.created_by
       RETURNING id`,
      [wasteClassId, condition, price, effectiveFrom, admin.id],
    );
    createdPriceIds.push(rows[0].id);
  }

  const adminAgent = request.agent(app);
  const managerAAgent = request.agent(app);
  const managerBAgent = request.agent(app);
  const nasabahAgent = request.agent(app);

  let unitA;
  let unitB;
  let managerA;
  let managerB;
  let nasabahA;
  let nasabahB;
  let deposit;

  try {
    await t.test('menyiapkan admin, unit, pengelola, dan nasabah', async () => {
      await adminAgent
        .post('/api/v1/auth/login')
        .send({ identifier: admin.email, password: adminPassword })
        .expect(200);

      const unitAResponse = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          code: `TX-${stamp}-A`,
          name: 'Unit Transaksi A',
          district: 'Jakarta Barat',
          subdistrict: 'Kelurahan Uji',
          rw: '05',
          rt: '02',
        })
        .expect(201);
      unitA = unitAResponse.body.data.unit;
      createdUnitIds.push(unitA.id);

      const unitBResponse = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          code: `TX-${stamp}-B`,
          name: 'Unit Transaksi B',
          district: 'Jakarta Barat',
          subdistrict: 'Kelurahan Uji',
          rw: '07',
          rt: '01',
        })
        .expect(201);
      unitB = unitBResponse.body.data.unit;
      createdUnitIds.push(unitB.id);

      const managerAResponse = await adminAgent
        .post('/api/v1/admin/users/managers')
        .send({
          display_name: 'Pengelola A',
          phone: phoneFrom(stamp, 1),
          unit_id: unitA.id,
          temporary_password: 'TempPass123',
        })
        .expect(201);
      managerA = managerAResponse.body.data.user;
      createdUserIds.push(managerA.id);

      const managerBResponse = await adminAgent
        .post('/api/v1/admin/users/managers')
        .send({
          display_name: 'Pengelola B',
          phone: phoneFrom(stamp, 6),
          unit_id: unitB.id,
          temporary_password: 'TempPass123',
        })
        .expect(201);
      managerB = managerBResponse.body.data.user;
      createdUserIds.push(managerB.id);

      for (const [agent, phone] of [
        [managerAAgent, phoneFrom(stamp, 1)],
        [managerBAgent, phoneFrom(stamp, 6)],
      ]) {
        await agent
          .post('/api/v1/auth/login')
          .send({ identifier: phone, password: 'TempPass123' })
          .expect(200);
        await agent
          .post('/api/v1/auth/change-password')
          .send({ current_password: 'TempPass123', new_password: 'ManagerPass123' })
          .expect(200);
      }

      const nasabahAResponse = await request(app)
        .post('/api/v1/auth/register')
        .send({
          display_name: 'Nasabah A',
          nik: nikFrom(stamp, 2),
          phone: phoneFrom(stamp, 2),
          password: 'NasabahPass123',
          unit_id: unitA.id,
        })
        .expect(201);
      nasabahA = nasabahAResponse.body.data.user;
      createdUserIds.push(nasabahA.id);

      const nasabahBResponse = await request(app)
        .post('/api/v1/auth/register')
        .send({
          display_name: 'Nasabah B',
          nik: nikFrom(stamp, 3),
          phone: phoneFrom(stamp, 3),
          password: 'NasabahPass123',
          unit_id: unitB.id,
        })
        .expect(201);
      nasabahB = nasabahBResponse.body.data.user;
      createdUserIds.push(nasabahB.id);

      await managerAAgent.post(`/api/v1/unit/nasabah/${nasabahA.id}/verify`).expect(200);
      await managerBAgent.post(`/api/v1/unit/nasabah/${nasabahB.id}/verify`).expect(200);

      await nasabahAgent
        .post('/api/v1/auth/login')
        .send({ identifier: phoneFrom(stamp, 2), password: 'NasabahPass123' })
        .expect(200);
    });

    await t.test('pengelola mencatat setoran dan saldo bertambah', async () => {
      const response = await managerAAgent
        .post('/api/v1/unit/deposits')
        .send({
          nasabah_user_id: nasabahA.id,
          note: 'Setoran uji',
          items: [
            { waste_class_id: classes[0].id, condition: 'clean', weight_kg: 2.5 },
            { waste_class_id: classes[1].id, condition: 'mixed', weight_kg: 1 },
          ],
        })
        .expect(201);

      deposit = response.body.data.deposit;
      assert.equal(deposit.total_amount, 6000);
      assert.equal(deposit.total_weight_kg, 3.5);
      assert.equal(deposit.item_count, 2);
      assert.equal(deposit.items.length, 2);
      assert.equal(deposit.items[0].material_name, classes[0].display_name);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 6000);
      assert.equal(dashboard.body.data.level.current.key, 'bronze');
      assert.equal(dashboard.body.data.level.total_amount, 6000);
      assert.equal(dashboard.body.data.level.deposit_count, 1);
      assert.equal(dashboard.body.data.level.next.key, 'silver');
      assert.equal(dashboard.body.data.level.remaining_amount, 994000);

      const growth = await nasabahAgent
        .get('/api/v1/nasabah/growth?months=12')
        .expect(200);
      assert.equal(growth.body.data.months, 12);
      assert.equal(growth.body.data.series.length, 12);
      const currentMonth = growth.body.data.series.at(-1);
      assert.equal(currentMonth.total_amount, 6000);
      assert.equal(currentMonth.total_weight_kg, 3.5);
      assert.equal(currentMonth.deposit_count, 1);

      const history = await nasabahAgent.get('/api/v1/nasabah/deposits').expect(200);
      assert.equal(history.body.meta.total, 1);
      assert.equal(history.body.data[0].id, deposit.id);
      assert.equal(history.body.data[0].items.length, 2);
      assert.equal(history.body.data[0].items[0].weight_kg, 2.5);
    });

    await t.test('isolasi unit menolak setoran lintas unit', async () => {
      await managerAAgent
        .post('/api/v1/unit/deposits')
        .send({
          nasabah_user_id: nasabahB.id,
          items: [
            { waste_class_id: classes[0].id, condition: 'clean', weight_kg: 1, unit_price: 1000 },
          ],
        })
        .expect(404);

      const otherDetail = await managerBAgent
        .get(`/api/v1/unit/deposits/${deposit.id}`)
        .expect(404);
      assert.equal(otherDetail.body.error.code, 'NOT_FOUND');
    });

    await t.test('nasabah mengajukan pencairan dan saldo tertahan', async () => {
      await nasabahAgent
        .post('/api/v1/nasabah/bank-accounts')
        .send({
          bank_name: 'BCA',
          account_number: '1234567890',
          account_holder: 'Nasabah A',
        })
        .expect(201);

      const response = await nasabahAgent
        .post('/api/v1/nasabah/withdrawals')
        .send({ amount: 2000, note: 'Pencairan uji' })
        .expect(201);
      assert.equal(response.body.data.withdrawal.status, 'pending');
      assert.equal(response.body.data.withdrawal.amount, 2000);
      assert.equal(response.body.data.withdrawal.proof_available, false);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 4000);

      const duplicate = await nasabahAgent
        .post('/api/v1/nasabah/withdrawals')
        .send({ amount: 1000 })
        .expect(409);
      assert.equal(duplicate.body.error.code, 'CONFLICT');

      const otherUnit = await managerBAgent.get('/api/v1/unit/withdrawals').expect(200);
      assert.equal(otherUnit.body.meta.total, 0);
    });

    await t.test('pengelola membayar dengan bukti transfer dan bukti terlindungi', async () => {
      const pending = await managerAAgent.get('/api/v1/unit/withdrawals').expect(200);
      assert.equal(pending.body.meta.total, 1);
      const withdrawalId = pending.body.data[0].id;

      const paid = await managerAAgent
        .post(`/api/v1/unit/withdrawals/${withdrawalId}/pay`)
        .attach('proof', PNG_1X1, { filename: 'bukti.png', contentType: 'image/png' })
        .expect(200);
      assert.equal(paid.body.data.withdrawal.status, 'paid');
      assert.equal(paid.body.data.withdrawal.proof_available, true);

      const proof = await nasabahAgent
        .get(`/api/v1/nasabah/withdrawals/${withdrawalId}/proof`)
        .expect(200);
      assert.match(proof.headers['content-type'], /image\/png/);

      await managerBAgent
        .get(`/api/v1/unit/withdrawals/${withdrawalId}/proof`)
        .expect(404);
    });

    await t.test('penolakan pencairan mengembalikan saldo dan ledger konsisten', async () => {
      const response = await nasabahAgent
        .post('/api/v1/nasabah/withdrawals')
        .send({ amount: 1000 })
        .expect(201);
      const withdrawalId = response.body.data.withdrawal.id;

      const rejected = await managerAAgent
        .post(`/api/v1/unit/withdrawals/${withdrawalId}/reject`)
        .send({ reason: 'Rekening tujuan tidak valid' })
        .expect(200);
      assert.equal(rejected.body.data.withdrawal.status, 'rejected');

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 4000);

      const ledger = await nasabahAgent.get('/api/v1/nasabah/ledger').expect(200);
      assert.equal(ledger.body.meta.total, 4);
      assert.equal(ledger.body.data[0].balance_after, 4000);
      const total = ledger.body.data.reduce((sum, entry) => sum + entry.amount, 0);
      assert.equal(total, 4000);
    });

    await t.test('pembatalan setoran mengembalikan saldo dan mencegah saldo negatif', async () => {
      const insufficient = await managerAAgent
        .post(`/api/v1/unit/deposits/${deposit.id}/void`)
        .send({ reason: 'Koreksi setoran awal' })
        .expect(409);
      assert.equal(insufficient.body.error.code, 'INVALID_STATE');

      const created = await managerAAgent
        .post('/api/v1/unit/deposits')
        .send({
          nasabah_user_id: nasabahA.id,
          note: 'Setoran akan dibatalkan',
          items: [
            { waste_class_id: classes[0].id, condition: 'clean', weight_kg: 1 },
          ],
        })
        .expect(201);
      const voidableDeposit = created.body.data.deposit;

      const voided = await managerAAgent
        .post(`/api/v1/unit/deposits/${voidableDeposit.id}/void`)
        .send({ reason: 'Salah input berat' })
        .expect(200);
      assert.equal(voided.body.data.deposit.status, 'voided');
      assert.equal(voided.body.data.deposit.void_reason, 'Salah input berat');
      assert.ok(voided.body.data.deposit.voided_at);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 4000);
      assert.equal(dashboard.body.data.level.total_amount, 6000);
      assert.equal(dashboard.body.data.level.deposit_count, 1);

      const ledger = await nasabahAgent.get('/api/v1/nasabah/ledger?limit=20').expect(200);
      assert.equal(ledger.body.data[0].entry_type, 'deposit_reversal');
      assert.equal(ledger.body.data[0].amount, -2000);
      assert.equal(ledger.body.data[0].balance_after, 4000);
      const total = ledger.body.data.reduce((sum, entry) => sum + entry.amount, 0);
      assert.equal(total, 4000);

      await managerAAgent
        .post(`/api/v1/unit/deposits/${voidableDeposit.id}/void`)
        .send({ reason: 'Percobaan kedua' })
        .expect(409);

      await managerBAgent
        .post(`/api/v1/unit/deposits/${voidableDeposit.id}/void`)
        .send({ reason: 'Unit lain' })
        .expect(404);
    });

    await t.test('laporan unit dan ekspor CSV menghormati filter tanggal', async () => {
      const report = await managerAAgent.get('/api/v1/unit/reports/summary').expect(200);
      assert.equal(report.body.data.summary.deposit_count, 1);
      assert.equal(report.body.data.summary.deposit_amount, 6000);
      assert.equal(report.body.data.summary.voided_deposit_count, 1);
      assert.equal(report.body.data.summary.voided_deposit_amount, 2000);
      assert.equal(report.body.data.summary.paid_withdrawal_count, 1);
      assert.equal(report.body.data.summary.paid_withdrawal_amount, 2000);
      assert.equal(report.body.data.summary.rejected_withdrawal_count, 1);
      assert.equal(report.body.data.summary.nasabah_count, 1);
      assert.equal(report.body.data.summary.total_balance, 4000);
      assert.equal(report.body.data.nasabah[0].display_name, 'Nasabah A');
      assert.equal(report.body.data.nasabah[0].balance, 4000);

      const emptyRange = await managerAAgent
        .get('/api/v1/unit/reports/summary?date_from=2099-01-01')
        .expect(200);
      assert.equal(emptyRange.body.data.summary.deposit_count, 0);
      assert.equal(emptyRange.body.data.summary.paid_withdrawal_count, 0);

      const depositCsv = await managerAAgent
        .get('/api/v1/unit/reports/export?type=deposits')
        .expect(200);
      assert.match(depositCsv.headers['content-type'], /text\/csv/);
      assert.match(depositCsv.text, /Tanggal,Nasabah,Telepon,Status/);
      assert.match(depositCsv.text, /Nasabah A/);
      assert.match(depositCsv.text, /Berlaku/);
      assert.match(depositCsv.text, /Dibatalkan/);
      assert.equal(depositCsv.text.includes('Nasabah B'), false);

      const withdrawalCsv = await managerAAgent
        .get('/api/v1/unit/reports/export?type=withdrawals')
        .expect(200);
      assert.match(withdrawalCsv.text, /BCA/);
      assert.match(withdrawalCsv.text, /Dibayar/);
      assert.match(withdrawalCsv.text, /Ditolak/);

      const nasabahCsv = await managerAAgent
        .get('/api/v1/unit/reports/export?type=nasabah')
        .expect(200);
      assert.match(nasabahCsv.text, /Nasabah A/);
      assert.match(nasabahCsv.text, /4000/);

      await managerAAgent
        .get('/api/v1/unit/reports/export?type=invalid')
        .expect(400);

      const otherUnit = await managerBAgent
        .get('/api/v1/unit/reports/export?type=deposits')
        .expect(200);
      assert.equal(otherUnit.text.includes('Nasabah A'), false);
    });

    await t.test('notifikasi in-app tercatat dan dapat ditandai dibaca', async () => {
      const nasabahNotifications = await nasabahAgent
        .get('/api/v1/notifications?limit=20')
        .expect(200);
      assert.equal(nasabahNotifications.body.meta.total, 5);
      assert.equal(nasabahNotifications.body.meta.unread, 5);
      assert.equal(nasabahNotifications.body.data[0].type, 'deposit_voided');
      const types = nasabahNotifications.body.data.map((row) => row.type).sort();
      assert.deepEqual(types, [
        'deposit_created',
        'deposit_created',
        'deposit_voided',
        'withdrawal_paid',
        'withdrawal_rejected',
      ]);

      const managerNotifications = await managerAAgent
        .get('/api/v1/notifications')
        .expect(200);
      const managerTransactionNotifications = managerNotifications.body.data.filter(
        (row) => row.type !== 'waste_price_updated',
      );
      assert.equal(managerTransactionNotifications.length, 2);
      assert.equal(managerTransactionNotifications[0].type, 'withdrawal_requested');

      const otherManager = await managerBAgent.get('/api/v1/notifications').expect(200);
      const otherManagerTransactionNotifications = otherManager.body.data.filter(
        (row) => row.type !== 'waste_price_updated',
      );
      assert.equal(otherManagerTransactionNotifications.length, 0);

      const notificationId = nasabahNotifications.body.data[0].id;
      await managerBAgent
        .patch(`/api/v1/notifications/${notificationId}/read`)
        .expect(404);

      const read = await nasabahAgent
        .patch(`/api/v1/notifications/${notificationId}/read`)
        .expect(200);
      assert.ok(read.body.data.notification.read_at);

      const unread = await nasabahAgent
        .get('/api/v1/notifications?unread_only=true')
        .expect(200);
      assert.equal(unread.body.meta.unread, 4);
      assert.equal(unread.body.meta.total, 4);

      const allRead = await nasabahAgent
        .post('/api/v1/notifications/read-all')
        .expect(200);
      assert.equal(allRead.body.data.unread, 0);

      const afterAll = await nasabahAgent.get('/api/v1/notifications').expect(200);
      assert.equal(afterAll.body.meta.unread, 0);
    });

    await t.test('super admin dapat mengawasi transaksi lintas unit dan audit', async () => {
      const summary = await adminAgent
        .get(`/api/v1/admin/transactions/summary?unit_id=${unitA.id}`)
        .expect(200);
      assert.equal(summary.body.data.summary.scope, 'unit');
      assert.equal(summary.body.data.summary.deposit_count, 1);
      assert.equal(summary.body.data.summary.deposit_amount, 6000);
      assert.equal(summary.body.data.summary.voided_deposit_count, 1);
      assert.equal(summary.body.data.summary.paid_withdrawal_count, 1);
      assert.equal(summary.body.data.summary.total_balance, 4000);
      assert.equal(summary.body.data.summary.unit_count, 1);
      assert.equal(String(summary.body.data.units[0].id), String(unitA.id));

      const allSummary = await adminAgent
        .get('/api/v1/admin/transactions/summary')
        .expect(200);
      assert.equal(allSummary.body.data.summary.scope, 'all');
      assert.ok(allSummary.body.data.summary.unit_count >= 1);

      const deposits = await adminAgent
        .get(`/api/v1/admin/transactions/deposits?unit_id=${unitA.id}`)
        .expect(200);
      assert.equal(deposits.body.meta.total, 2);
      assert.equal(deposits.body.data[0].unit_id, unitA.id);

      const depositDetail = await adminAgent
        .get(`/api/v1/admin/transactions/deposits/${deposit.id}`)
        .expect(200);
      assert.equal(depositDetail.body.data.deposit.id, deposit.id);
      assert.equal(depositDetail.body.data.deposit.items.length, 2);

      const withdrawals = await adminAgent
        .get(`/api/v1/admin/transactions/withdrawals?unit_id=${unitA.id}`)
        .expect(200);
      assert.equal(withdrawals.body.meta.total, 2);
      const paidWithdrawal = withdrawals.body.data.find((row) => row.status === 'paid');
      assert.ok(paidWithdrawal);

      const paidWithdrawals = await adminAgent
        .get(`/api/v1/admin/transactions/withdrawals?unit_id=${unitA.id}&status=paid`)
        .expect(200);
      assert.equal(paidWithdrawals.body.meta.total, 1);

      const proof = await adminAgent
        .get(`/api/v1/admin/transactions/withdrawals/${paidWithdrawal.id}/proof`)
        .expect(200);
      assert.match(proof.headers['content-type'], /image\/png/);

      const audit = await adminAgent
        .get('/api/v1/admin/audit?action=deposit_voided&limit=5')
        .expect(200);
      assert.ok(audit.body.meta.total >= 1);
      assert.equal(audit.body.data[0].action, 'deposit_voided');

      await managerAAgent.get('/api/v1/admin/transactions/summary').expect(403);
    });

    await t.test('ekspor CSV pengawasan lintas unit dan filter tanggal audit', async () => {
      const depositCsv = await adminAgent
        .get(`/api/v1/admin/transactions/export?type=deposits&unit_id=${unitA.id}`)
        .expect(200);
      assert.match(depositCsv.headers['content-type'], /text\/csv/);
      assert.match(depositCsv.headers['content-disposition'], /pengawasan-setoran/);
      assert.match(depositCsv.text, /Tanggal,Unit,Kode Unit,Nasabah/);
      assert.match(depositCsv.text, /Unit Transaksi A/);
      assert.match(depositCsv.text, /Nasabah A/);
      assert.match(depositCsv.text, /Berlaku/);
      assert.match(depositCsv.text, /Dibatalkan/);
      assert.equal(depositCsv.text.includes('Nasabah B'), false);

      const withdrawalCsv = await adminAgent
        .get(`/api/v1/admin/transactions/export?type=withdrawals&unit_id=${unitA.id}`)
        .expect(200);
      assert.match(withdrawalCsv.text, /Bank,Nomor Rekening/);
      assert.match(withdrawalCsv.text, /BCA/);
      assert.match(withdrawalCsv.text, /Dibayar/);
      assert.match(withdrawalCsv.text, /Ditolak/);
      assert.match(withdrawalCsv.text, /Bukti Transfer/);

      const summaryCsv = await adminAgent
        .get(`/api/v1/admin/transactions/export?type=summary&unit_id=${unitA.id}`)
        .expect(200);
      assert.match(summaryCsv.text, /Unit,Kode Unit,Kecamatan/);
      assert.match(summaryCsv.text, /Unit Transaksi A/);
      assert.match(summaryCsv.text, /4000/);

      await adminAgent
        .get('/api/v1/admin/transactions/export?type=invalid')
        .expect(400);

      const auditFromPast = await adminAgent
        .get('/api/v1/admin/audit?action=deposit_voided&date_from=2000-01-01')
        .expect(200);
      assert.ok(auditFromPast.body.meta.total >= 1);

      const auditFuture = await adminAgent
        .get('/api/v1/admin/audit?date_from=2099-01-01')
        .expect(200);
      assert.equal(auditFuture.body.meta.total, 0);

      await adminAgent.get('/api/v1/admin/audit?date_from=bukan-tanggal').expect(400);
      await adminAgent
        .get('/api/v1/admin/audit?date_from=2099-01-01&date_to=2000-01-01')
        .expect(400);

      const auditCsv = await adminAgent
        .get('/api/v1/admin/audit/export?action=deposit_voided')
        .expect(200);
      assert.match(auditCsv.headers['content-type'], /text\/csv/);
      assert.match(auditCsv.headers['content-disposition'], /audit-log-/);
      assert.match(
        auditCsv.text,
        /Waktu,Pelaku,Aksi,Tipe Entitas,ID Entitas,Detail,IP,User Agent/,
      );
      assert.match(auditCsv.text, /deposit_voided/);
      assert.match(auditCsv.text, /Pengelola A/);
      assert.equal(auditCsv.text.includes('deposit_created'), false);

      const emptyAuditCsv = await adminAgent
        .get('/api/v1/admin/audit/export?date_from=2099-01-01')
        .expect(200);
      assert.match(emptyAuditCsv.text, /Waktu,Pelaku,Aksi/);
      assert.equal(emptyAuditCsv.text.includes('deposit_voided'), false);

      await managerAAgent.get('/api/v1/admin/audit/export').expect(403);
      await adminAgent
        .get('/api/v1/admin/audit/export?date_from=2099-01-01&date_to=2000-01-01')
        .expect(400);
      await adminAgent.get('/api/v1/admin/audit/export?date_from=bukan-tanggal').expect(400);
    });

    await t.test('pencairan melebihi saldo ditolak', async () => {
      const response = await nasabahAgent
        .post('/api/v1/nasabah/withdrawals')
        .send({ amount: 999999 })
        .expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    });

    await t.test('koreksi pencairan dibayar mengembalikan saldo dan tercatat di ledger', async () => {
      const paidList = await managerAAgent
        .get('/api/v1/unit/withdrawals?status=paid')
        .expect(200);
      assert.equal(paidList.body.meta.total, 1);
      const paidWithdrawal = paidList.body.data[0];

      const invalidReason = await managerAAgent
        .post(`/api/v1/unit/withdrawals/${paidWithdrawal.id}/reverse`)
        .send({ reason: 'x' })
        .expect(400);
      assert.equal(invalidReason.body.error.code, 'VALIDATION_ERROR');

      await managerBAgent
        .post(`/api/v1/unit/withdrawals/${paidWithdrawal.id}/reverse`)
        .send({ reason: 'Unit lain mencoba koreksi' })
        .expect(404);

      const reversed = await managerAAgent
        .post(`/api/v1/unit/withdrawals/${paidWithdrawal.id}/reverse`)
        .send({ reason: 'Transfer gagal di bank' })
        .expect(200);
      assert.equal(reversed.body.data.withdrawal.status, 'reversed');
      assert.equal(reversed.body.data.withdrawal.reversal_reason, 'Transfer gagal di bank');
      assert.ok(reversed.body.data.withdrawal.reversed_at);
      assert.equal(reversed.body.data.withdrawal.reversed_by_name, 'Pengelola A');
      assert.equal(reversed.body.data.withdrawal.proof_available, true);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 6000);

      const ledger = await nasabahAgent.get('/api/v1/nasabah/ledger?limit=20').expect(200);
      assert.equal(ledger.body.data[0].entry_type, 'withdrawal_reversal');
      assert.equal(ledger.body.data[0].amount, 2000);
      assert.equal(ledger.body.data[0].balance_after, 6000);
      const total = ledger.body.data.reduce((sum, entry) => sum + entry.amount, 0);
      assert.equal(total, 6000);

      const repeat = await managerAAgent
        .post(`/api/v1/unit/withdrawals/${paidWithdrawal.id}/reverse`)
        .send({ reason: 'Percobaan kedua' })
        .expect(409);
      assert.equal(repeat.body.error.code, 'INVALID_STATE');

      const report = await managerAAgent.get('/api/v1/unit/reports/summary').expect(200);
      assert.equal(report.body.data.summary.paid_withdrawal_count, 0);
      assert.equal(report.body.data.summary.reversed_withdrawal_count, 1);
      assert.equal(report.body.data.summary.reversed_withdrawal_amount, 2000);
      assert.equal(report.body.data.summary.total_balance, 6000);

      const audit = await adminAgent
        .get('/api/v1/admin/audit?action=withdrawal_reversed&limit=5')
        .expect(200);
      assert.ok(audit.body.meta.total >= 1);

      const notifications = await nasabahAgent
        .get('/api/v1/notifications?limit=20')
        .expect(200);
      const types = notifications.body.data.map((row) => row.type);
      assert.ok(types.includes('withdrawal_reversed'));
    });

    await t.test('impor setoran massal CSV membuat setoran multi-item', async () => {
      const csv = [
        'telepon,tanggal,material,kondisi,berat_kg,harga_per_kg,catatan',
        `${phoneFrom(stamp, 2)},2026-11-20,${classes[0].class_code},bersih,2,5000,Impor massal`,
        `${phoneFrom(stamp, 2)},2026-11-20,${classes[1].class_code},campur,1,3000,Impor massal`,
      ].join('\r\n');

      const response = await managerAAgent
        .post('/api/v1/unit/deposits/import')
        .attach('file', Buffer.from(`\ufeff${csv}\r\n`, 'utf8'), {
          filename: 'setoran.csv',
          contentType: 'text/csv',
        })
        .expect(201);

      assert.equal(response.body.data.imported_deposits, 1);
      assert.equal(response.body.data.imported_items, 2);
      assert.equal(response.body.data.total_amount, 13000);
      assert.equal(response.body.data.total_weight_kg, 3);
      assert.equal(response.body.data.deposits[0].item_count, 2);
      assert.equal(response.body.data.deposits[0].note, 'Impor massal');

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 19000);
    });

    await t.test('pratinjau impor setoran massal CSV tidak menulis data', async () => {
      const csv = [
        'telepon,tanggal,material,kondisi,berat_kg,harga_per_kg,catatan',
        `${phoneFrom(stamp, 2)},2026-11-23,${classes[0].class_code},bersih,2,5000,Pratinjau massal`,
        `${phoneFrom(stamp, 2)},2026-11-23,${classes[1].class_code},campur,1,3000,Pratinjau massal`,
      ].join('\r\n');

      const before = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      const beforeBalance = Number(before.body.data.profile.balance);

      const response = await managerAAgent
        .post('/api/v1/unit/deposits/import/preview')
        .attach('file', Buffer.from(`\ufeff${csv}\r\n`, 'utf8'), {
          filename: 'setoran.csv',
          contentType: 'text/csv',
        })
        .expect(200);

      assert.equal(response.body.data.valid, true);
      assert.equal(response.body.data.summary.deposit_count, 1);
      assert.equal(response.body.data.summary.item_count, 2);
      assert.equal(response.body.data.summary.total_amount, 13000);
      assert.equal(response.body.data.summary.total_weight_kg, 3);
      assert.equal(response.body.data.summary.nasabah_count, 1);
      assert.equal(response.body.data.deposits[0].nasabah_phone, phoneFrom(stamp, 2));
      assert.equal(response.body.data.deposits[0].items[0].waste_class_code, classes[0].class_code);

      const after = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(after.body.data.profile.balance), beforeBalance);

      const deposits = await managerAAgent.get('/api/v1/unit/deposits?limit=50').expect(200);
      assert.equal(deposits.body.data.some((row) => row.note === 'Pratinjau massal'), false);
    });

    await t.test('pratinjau impor setoran massal CSV menampilkan error baris', async () => {
      const csv = [
        'telepon,tanggal,material,kondisi,berat_kg,harga_per_kg,catatan',
        `${phoneFrom(stamp, 2)},2026-11-24,${classes[0].class_code},bersih,1,5000,Pratinjau valid`,
        `${phoneFrom(stamp, 2)},2026-11-24,Material-Tidak-Ada,bersih,1,5000,Pratinjau gagal`,
      ].join('\r\n');

      const response = await managerAAgent
        .post('/api/v1/unit/deposits/import/preview')
        .attach('file', Buffer.from(csv, 'utf8'), {
          filename: 'setoran.csv',
          contentType: 'text/csv',
        })
        .expect(200);

      assert.equal(response.body.data.valid, false);
      assert.equal(response.body.data.summary.deposit_count, 1);
      assert.equal(response.body.data.summary.item_count, 1);
      assert.match(JSON.stringify(response.body.data.errors), /Material-Tidak-Ada/);

      const deposits = await managerAAgent.get('/api/v1/unit/deposits?limit=50').expect(200);
      assert.equal(deposits.body.data.some((row) => row.note === 'Pratinjau valid'), false);
      assert.equal(deposits.body.data.some((row) => row.note === 'Pratinjau gagal'), false);
    });

    await t.test('pratinjau impor setoran massal mewajibkan berkas', async () => {
      await managerAAgent.post('/api/v1/unit/deposits/import/preview').expect(400);
    });

    await t.test('impor setoran massal menolak baris tidak valid secara atomik', async () => {
      const csv = [
        'telepon,tanggal,material,kondisi,berat_kg,harga_per_kg,catatan',
        `${phoneFrom(stamp, 2)},2026-11-21,${classes[0].class_code},bersih,1,5000,Impor gagal`,
        `${phoneFrom(stamp, 2)},2026-11-21,Material-Tidak-Ada,bersih,1,5000,Impor gagal`,
      ].join('\r\n');

      const response = await managerAAgent
        .post('/api/v1/unit/deposits/import')
        .attach('file', Buffer.from(csv, 'utf8'), {
          filename: 'setoran.csv',
          contentType: 'text/csv',
        })
        .expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      assert.match(JSON.stringify(response.body.error.details), /Material-Tidak-Ada/);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(Number(dashboard.body.data.profile.balance), 19000);

      const failedRows = await managerAAgent
        .get('/api/v1/unit/deposits?limit=50')
        .expect(200);
      assert.equal(failedRows.body.data.some((row) => row.note === 'Impor gagal'), false);
    });

    await t.test('impor setoran massal menghormati isolasi unit dan berkas wajib', async () => {
      const crossUnitCsv = [
        'telepon,tanggal,material,kondisi,berat_kg,harga_per_kg,catatan',
        `${phoneFrom(stamp, 3)},2026-11-22,${classes[0].class_code},bersih,1,5000,Lintas unit`,
      ].join('\r\n');

      const crossUnit = await managerAAgent
        .post('/api/v1/unit/deposits/import')
        .attach('file', Buffer.from(crossUnitCsv, 'utf8'), {
          filename: 'setoran.csv',
          contentType: 'text/csv',
        })
        .expect(400);
      assert.equal(crossUnit.body.error.code, 'VALIDATION_ERROR');

      await managerAAgent.post('/api/v1/unit/deposits/import').expect(400);

      await managerAAgent
        .post('/api/v1/unit/deposits/import')
        .attach('file', Buffer.from([0x00, 0x01, 0x02]), {
          filename: 'setoran.csv',
          contentType: 'text/csv',
        })
        .expect(415);
    });
  } finally {
    const userArray = createdUserIds.filter(Boolean);
    if (userArray.length > 0) {
      const proofRows = await pool.query(
        'SELECT proof_path FROM withdrawals WHERE nasabah_user_id = ANY($1::bigint[])',
        [userArray],
      );
      for (const row of proofRows.rows) {
        await removeWithdrawalProof(row.proof_path);
      }
      await withLedgerMaintenance((client) =>
        client.query('DELETE FROM balance_entries WHERE user_id = ANY($1::bigint[])', [
          userArray,
        ]),
      );
      await pool.query('DELETE FROM withdrawals WHERE nasabah_user_id = ANY($1::bigint[])', [
        userArray,
      ]);
      await pool.query('DELETE FROM waste_deposits WHERE nasabah_user_id = ANY($1::bigint[])', [
        userArray,
      ]);
      if (createdPriceIds.length > 0) {
        await pool.query('DELETE FROM waste_price_references WHERE id = ANY($1::bigint[])', [
          createdPriceIds,
        ]);
      }
      await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [userArray]);
    }
    const unitArray = createdUnitIds.filter(Boolean);
    if (unitArray.length > 0) {
      await pool.query('DELETE FROM waste_units WHERE id = ANY($1::bigint[])', [unitArray]);
    }
  }
});





