import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/database/pool.js';

const app = createApp();
const PHONE_BASE = randomInt(0, 10_000_000_000);

function phoneFrom(stamp, offset = 0) {
  return `08${String((PHONE_BASE + offset) % 10_000_000_000).padStart(10, '0')}`;
}

test('pembuatan akun admin hanya oleh super admin', async (t) => {
  const stamp = Date.now();
  const password = 'admin-password-123';
  const passwordHash = await bcrypt.hash(password, 4);
  const createdUserIds = [];

  const superAdmin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'super_admin') RETURNING id, email`,
      [`admin-users-super-${stamp}@example.com`, passwordHash, 'Super Admin Uji'],
    )
  ).rows[0];
  createdUserIds.push(superAdmin.id);

  const superAgent = request.agent(app);
  const moduleAgent = request.agent(app);
  const managerAgent = request.agent(app);

  try {
    await superAgent
      .post('/api/v1/auth/login')
      .send({ identifier: superAdmin.email, password })
      .expect(200);

    let moduleAdmin;

    await t.test('super admin membuat module_admin dengan password sementara', async () => {
      const response = await superAgent
        .post('/api/v1/admin/users/admins')
        .send({
          display_name: 'Admin Modul Uji',
          email: `admin-users-module-${stamp}@example.com`,
          phone: phoneFrom(stamp, 1),
          role: 'module_admin',
          temporary_password: 'TempAdmin123',
        })
        .expect(201);

      moduleAdmin = response.body.data.user;
      createdUserIds.push(moduleAdmin.id);
      assert.equal(moduleAdmin.role, 'module_admin');
      assert.equal(moduleAdmin.display_name, 'Admin Modul Uji');
      assert.equal(moduleAdmin.must_change_password, true);
      assert.equal(response.body.data.temporary_password, 'TempAdmin123');

      const audit = await pool.query(
        `SELECT action, details FROM audit_logs
         WHERE entity_type = 'user' AND entity_id = $1 AND action = 'admin_created'`,
        [String(moduleAdmin.id)],
      );
      assert.equal(audit.rows.length, 1);
      assert.equal(audit.rows[0].details.role, 'module_admin');
    });

    await t.test('role default module_admin saat role tidak dikirim', async () => {
      const response = await superAgent
        .post('/api/v1/admin/users/admins')
        .send({
          display_name: 'Admin Default Uji',
          email: `admin-users-default-${stamp}@example.com`,
        })
        .expect(201);
      createdUserIds.push(response.body.data.user.id);
      assert.equal(response.body.data.user.role, 'module_admin');
      assert.ok(response.body.data.temporary_password.length >= 8);
    });

    await t.test('super admin dapat membuat super_admin lain', async () => {
      const response = await superAgent
        .post('/api/v1/admin/users/admins')
        .send({
          display_name: 'Super Admin Kedua',
          email: `admin-users-super2-${stamp}@example.com`,
          role: 'super_admin',
        })
        .expect(201);
      createdUserIds.push(response.body.data.user.id);
      assert.equal(response.body.data.user.role, 'super_admin');
    });

    await t.test('email duplikat ditolak 409', async () => {
      const response = await superAgent
        .post('/api/v1/admin/users/admins')
        .send({
          display_name: 'Duplikat',
          email: `admin-users-module-${stamp}@example.com`,
        })
        .expect(409);
      assert.equal(response.body.error.code, 'CONFLICT');
    });

    await t.test('role di luar admin ditolak 400', async () => {
      const response = await superAgent
        .post('/api/v1/admin/users/admins')
        .send({
          display_name: 'Role Salah',
          email: `admin-users-bad-${stamp}@example.com`,
          role: 'unit_manager',
        })
        .expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    });

    await t.test('email wajib diisi', async () => {
      const response = await superAgent
        .post('/api/v1/admin/users/admins')
        .send({ display_name: 'Tanpa Email' })
        .expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    });

    await t.test('admin baru wajib ganti password lalu tidak dapat membuat admin', async () => {
      await moduleAgent
        .post('/api/v1/auth/login')
        .send({ identifier: moduleAdmin.email, password: 'TempAdmin123' })
        .expect(200);

      const blocked = await moduleAgent.get('/api/v1/admin/users').expect(403);
      assert.equal(blocked.body.error.code, 'PASSWORD_CHANGE_REQUIRED');

      await moduleAgent
        .post('/api/v1/auth/change-password')
        .send({ current_password: 'TempAdmin123', new_password: 'ModulePass123' })
        .expect(200);

      const denied = await moduleAgent
        .post('/api/v1/admin/users/admins')
        .send({
          display_name: 'Tidak Boleh',
          email: `admin-users-denied-${stamp}@example.com`,
        })
        .expect(403);
      assert.equal(denied.body.error.code, 'FORBIDDEN');

      const list = await moduleAgent.get('/api/v1/admin/users?limit=5').expect(200);
      assert.ok(Array.isArray(list.body.data));
    });

    await t.test('tamu dan pengelola unit ditolak', async () => {
      const guest = await request(app)
        .post('/api/v1/admin/users/admins')
        .send({
          display_name: 'Tamu',
          email: `admin-users-guest-${stamp}@example.com`,
        })
        .expect(401);
      assert.equal(guest.body.error.code, 'AUTH_REQUIRED');

      const manager = (
        await pool.query(
          `INSERT INTO admin_users (email, password_hash, display_name, role, must_change_password)
           VALUES ($1, $2, $3, 'unit_manager', false) RETURNING id, email`,
          [`admin-users-manager-${stamp}@example.com`, passwordHash, 'Pengelola Uji'],
        )
      ).rows[0];
      createdUserIds.push(manager.id);

      await managerAgent
        .post('/api/v1/auth/login')
        .send({ identifier: manager.email, password })
        .expect(200);

      const denied = await managerAgent
        .post('/api/v1/admin/users/admins')
        .send({
          display_name: 'Pengelola Nakal',
          email: `admin-users-manager-denied-${stamp}@example.com`,
        })
        .expect(403);
      assert.equal(denied.body.error.code, 'FORBIDDEN');
    });
  } finally {
    await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [createdUserIds]);
  }
});
