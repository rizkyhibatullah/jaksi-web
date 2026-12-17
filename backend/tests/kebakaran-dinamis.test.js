import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/database/pool.js';
import { kebakaranPool } from '../src/database/kebakaran/pool.js';

const app = createApp();

async function createUserAgent(role = 'super_admin') {
  const stamp = `${Date.now()}-${randomUUID()}`;
  const email = `kejadian-${role}-${stamp}@example.test`;
  const password = 'KejadianTest123';
  const passwordHash = await bcrypt.hash(password, 4);
  const { rows } = await pool.query(
    `INSERT INTO admin_users (email, password_hash, display_name, role)
     VALUES ($1, $2, 'Kejadian Test', $3) RETURNING id`,
    [email, passwordHash, role],
  );
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/login').send({ identifier: email, password }).expect(200);
  return { agent, userId: rows[0].id, email };
}

async function cleanupUserAgent(userId) {
  await pool.query('DELETE FROM admin_sessions WHERE admin_user_id = $1', [userId]);
  await pool.query('DELETE FROM admin_users WHERE id = $1', [userId]);
}

async function cleanupKejadian(idHotspot, idInput) {
  if (idHotspot) {
    await pool.query(
      "DELETE FROM audit_logs WHERE entity_type = 'kebakaran_kejadian' AND entity_id = $1",
      [idHotspot],
    );
    await kebakaranPool.query('DELETE FROM tb_hotspot_stdbscan WHERE id_kejadian = $1', [
      idHotspot,
    ]);
  }
  if (idInput) {
    await kebakaranPool.query('DELETE FROM tb_kejadian_kebakaran_input WHERE id_kejadian = $1', [
      idInput,
    ]);
  }
}

test('akses-saya, batas wilayah, dan status pemodelan tersedia sesuai peran', async () => {
  const publik = await request(app).get('/api/v1/kebakaran/akses-saya').expect(200);
  assert.equal(publik.body.data.terautentikasi, false);
  assert.equal(publik.body.data.user, null);
  assert.equal(publik.body.data.hak_akses.boleh_input_kejadian, false);

  const batas = await request(app).get('/api/v1/kebakaran/batas-wilayah').expect(200);
  assert.ok(batas.body.data.type);

  await request(app).get('/api/v1/kebakaran/admin/status-pemodelan').expect(401);

  const admin = await createUserAgent('super_admin');
  const nasabah = await createUserAgent('nasabah');
  try {
    const sesi = await admin.agent.get('/api/v1/kebakaran/akses-saya').expect(200);
    assert.equal(sesi.body.data.terautentikasi, true);
    assert.equal(sesi.body.data.user.role, 'super_admin');
    assert.equal(sesi.body.data.hak_akses.boleh_input_kejadian, true);
    assert.equal(sesi.body.data.hak_akses.boleh_pemodelan_ulang, true);

    await nasabah.agent.get('/api/v1/kebakaran/admin/status-pemodelan').expect(403);

    const status = await admin.agent.get('/api/v1/kebakaran/admin/status-pemodelan').expect(200);
    assert.equal(typeof status.body.data.sedang_berjalan, 'boolean');
    assert.equal(typeof status.body.data.kejadian_baru_belum_dimodelkan, 'number');
  } finally {
    await cleanupUserAgent(admin.userId);
    await cleanupUserAgent(nasabah.userId);
  }
});

test('input kejadian kebakaran menolak non-admin, duplikat, dan membersihkan data uji', async () => {
  const admin = await createUserAgent('super_admin');
  const nasabah = await createUserAgent('nasabah');
  const stamp = Date.now();
  const payload = {
    tanggal_kejadian: '2030-01-15',
    kecamatan: 'Kembangan',
    kelurahan: 'Kembangan Utara',
    alamat: `Jl. Uji Dinamis ${stamp}`,
    penyebab_bencana: 'Korsleting Listrik',
    latitude: -6.19,
    longitude: 106.74,
    rusak_rumah_tinggal: 1,
    jumlah_korban_luka: 1,
    jumlah_nilai_kerugian: 500000,
  };
  let idHotspot = null;
  let idInput = null;

  try {
    await request(app).post('/api/v1/kebakaran/kejadian-kebakaran').send(payload).expect(401);
    await nasabah.agent
      .post('/api/v1/kebakaran/kejadian-kebakaran')
      .send(payload)
      .expect(403);

    await admin.agent
      .post('/api/v1/kebakaran/kejadian-kebakaran')
      .send({ ...payload, latitude: -6.5 })
      .expect(400);

    const created = await admin.agent
      .post('/api/v1/kebakaran/kejadian-kebakaran')
      .send(payload)
      .expect(201);

    const result = created.body.data;
    idHotspot = result.data.id_kejadian;
    idInput = result.data.id_input;
    assert.match(idHotspot, /^HOTSPOT-JB-\d{3,}$/);
    assert.match(idInput, /^KEJADIAN-JB-\d{3,}$/);
    assert.equal(result.data.periode_data, 203001);
    assert.equal(result.data.penyebab_bencana, 'KORSLETING LISTRIK');
    assert.ok(result.data.jarak_hidran_terdekat_m > 0);
    assert.ok(result.total_kejadian_sekarang >= 226);
    assert.ok(result.kejadian_baru_belum_dimodelkan >= 1);

    const duplicate = await admin.agent
      .post('/api/v1/kebakaran/kejadian-kebakaran')
      .send(payload)
      .expect(409);
    assert.equal(duplicate.body.error.code, 'KEJADIAN_DUPLICATE');

    const inputRow = await kebakaranPool.query(
      'SELECT sudah_dimodelkan FROM tb_kejadian_kebakaran_input WHERE id_kejadian = $1',
      [idInput],
    );
    assert.equal(inputRow.rows[0].sudah_dimodelkan, false);
  } finally {
    await cleanupKejadian(idHotspot, idInput);
    await cleanupUserAgent(admin.userId);
    await cleanupUserAgent(nasabah.userId);
  }
});

test.after(async () => {
  await kebakaranPool.end();
  await pool.end();
});
