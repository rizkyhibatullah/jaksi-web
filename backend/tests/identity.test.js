import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/database/pool.js';

const app = createApp();
const NIK_BASE = randomInt(0, 1_000_000_000_000);
const PHONE_BASE = randomInt(0, 10_000_000_000);

function nikFrom(stamp, offset = 0) {
  return String((NIK_BASE + offset) % 1_000_000_000_000).padStart(16, '0');
}

function phoneFrom(stamp, offset = 0) {
  return `08${String((PHONE_BASE + offset) % 10_000_000_000).padStart(10, '0')}`;
}

test('alur identitas tiga tingkat, NIK terlindungi, dan isolasi unit', async (t) => {
  const stamp = Date.now();
  const password = 'admin-password-123';
  const passwordHash = await bcrypt.hash(password, 4);
  const createdUserIds = [];
  const createdUnitIds = [];

  const admin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'super_admin') RETURNING id, email`,
      [`identity-admin-${stamp}@example.test`, passwordHash, 'Admin Identitas'],
    )
  ).rows[0];
  createdUserIds.push(admin.id);

  const adminAgent = request.agent(app);
  const managerAgent = request.agent(app);
  const nasabahAgent = request.agent(app);

  let unitA;
  let unitB;
  let manager;
  let nasabahA;
  let nasabahB;

  try {
    await t.test('admin masuk dan membuat unit RT/RW', async () => {
      await adminAgent
        .post('/api/v1/auth/login')
        .send({ identifier: admin.email, password })
        .expect(200);

      const response = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          code: `TST-${stamp}-A`,
          name: 'Unit Uji A',
          district: 'Jakarta Barat',
          subdistrict: 'Kelurahan Uji',
          rw: '05',
          rt: '03',
        })
        .expect(201);

      unitA = response.body.data.unit;
      assert.equal(unitA.code, `TST-${stamp}-A`);
      assert.equal(unitA.is_active, true);
      createdUnitIds.push(unitA.id);

      const second = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          code: `TST-${stamp}-B`,
          name: 'Unit Uji B',
          district: 'Jakarta Barat',
          subdistrict: 'Kelurahan Uji',
          rw: '07',
          rt: '01',
        })
        .expect(201);
      unitB = second.body.data.unit;
      createdUnitIds.push(unitB.id);
    });

    await t.test('pengelola dibuat dengan password sementara dan wajib mengganti', async () => {
      const response = await adminAgent
        .post('/api/v1/admin/users/managers')
        .send({
          display_name: 'Pengelola Uji',
          phone: phoneFrom(stamp, 1),
          unit_id: unitA.id,
          temporary_password: 'TempPass123',
        })
        .expect(201);

      manager = response.body.data.user;
      createdUserIds.push(manager.id);
      assert.equal(manager.role, 'unit_manager');
      assert.equal(response.body.data.temporary_password, 'TempPass123');

      await managerAgent
        .post('/api/v1/auth/login')
        .send({ identifier: phoneFrom(stamp, 1), password: 'TempPass123' })
        .expect(200);

      const blocked = await managerAgent.get('/api/v1/unit/me').expect(403);
      assert.equal(blocked.body.error.code, 'PASSWORD_CHANGE_REQUIRED');

      await managerAgent
        .post('/api/v1/auth/change-password')
        .send({ current_password: 'TempPass123', new_password: 'ManagerPass123' })
        .expect(200);

      const unitResponse = await managerAgent.get('/api/v1/unit/me').expect(200);
      assert.equal(unitResponse.body.data.unit.id, unitA.id);
    });

    await t.test('warga mendaftar, status pending, dan NIK tidak terekspos', async () => {
      const nik = nikFrom(stamp, 2);
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          display_name: 'Nasabah Uji',
          nik,
          phone: phoneFrom(stamp, 2),
          password: 'NasabahPass123',
          unit_id: unitA.id,
          address: 'Jalan Uji 1',
        })
        .expect(201);

      nasabahA = response.body.data.user;
      createdUserIds.push(nasabahA.id);
      assert.equal(nasabahA.role, 'nasabah');
      assert.equal(nasabahA.nasabah.status, 'pending');
      assert.equal(nasabahA.nik_last4, nik.slice(-4));
      assert.equal(nasabahA.nik, undefined);

      const stored = (
        await pool.query(
          'SELECT nik_encrypted, nik_hash, nik_last4 FROM admin_users WHERE id = $1',
          [nasabahA.id],
        )
      ).rows[0];
      assert.equal(stored.nik_last4, nik.slice(-4));
      assert.equal(stored.nik_hash.length, 64);
      assert.equal(stored.nik_encrypted.includes(nik), false);

      await nasabahAgent
        .post('/api/v1/auth/login')
        .send({ identifier: phoneFrom(stamp, 2), password: 'NasabahPass123' })
        .expect(200);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.profile.status, 'pending');

      const blocked = await nasabahAgent.get('/api/v1/nasabah/bank-accounts').expect(403);
      assert.equal(blocked.body.error.code, 'NASABAH_NOT_ACTIVE');
    });

    await t.test('NIK duplikat ditolak', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          display_name: 'Nasabah Duplikat',
          nik: nikFrom(stamp, 2),
          phone: phoneFrom(stamp, 3),
          password: 'NasabahPass123',
        })
        .expect(409);
      assert.equal(response.body.error.code, 'CONFLICT');
    });

    await t.test('pengelola memverifikasi nasabah dan saldo dapat diakses', async () => {
      await managerAgent.post(`/api/v1/unit/nasabah/${nasabahA.id}/verify`).expect(200);

      const dashboard = await nasabahAgent.get('/api/v1/nasabah/me').expect(200);
      assert.equal(dashboard.body.data.profile.status, 'active');

      const account = await nasabahAgent
        .post('/api/v1/nasabah/bank-accounts')
        .send({
          bank_name: 'BCA',
          account_number: '1234567890',
          account_holder: 'Nasabah Uji',
        })
        .expect(201);
      assert.equal(account.body.data.is_primary, true);
    });

    await t.test('pengelola tidak dapat mengakses nasabah unit lain', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          display_name: 'Nasabah Unit B',
          nik: nikFrom(stamp, 4),
          phone: phoneFrom(stamp, 4),
          password: 'NasabahPass123',
          unit_id: unitB.id,
        })
        .expect(201);
      nasabahB = response.body.data.user;
      createdUserIds.push(nasabahB.id);

      const detail = await managerAgent
        .get(`/api/v1/unit/nasabah/${nasabahB.id}`)
        .expect(404);
      assert.equal(detail.body.error.code, 'NOT_FOUND');

      const crossCreate = await managerAgent
        .post('/api/v1/unit/nasabah')
        .send({
          display_name: 'Paksa Unit B',
          nik: nikFrom(stamp, 5),
          phone: phoneFrom(stamp, 5),
          unit_id: unitB.id,
        })
        .expect(403);
      assert.equal(crossCreate.body.error.code, 'FORBIDDEN');
    });
    await t.test('audit log hanya dapat diakses super admin', async () => {
      const denied = await managerAgent.get('/api/v1/admin/audit').expect(403);
      assert.equal(denied.body.error.code, 'FORBIDDEN');

      const response = await adminAgent.get('/api/v1/admin/audit?limit=5').expect(200);
      assert.ok(Array.isArray(response.body.data));
      assert.ok(response.body.meta.total >= 1);
    });
  } finally {
    await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [createdUserIds]);
    await pool.query('DELETE FROM waste_units WHERE id = ANY($1::bigint[])', [createdUnitIds]);
  }
});


