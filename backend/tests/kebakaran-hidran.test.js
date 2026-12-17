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
  const email = `hydrant-${role}-${stamp}@example.test`;
  const password = 'HydrantTest123';
  const passwordHash = await bcrypt.hash(password, 4);
  const { rows } = await pool.query(
    `INSERT INTO admin_users (email, password_hash, display_name, role)
     VALUES ($1, $2, 'Hydrant Test', $3) RETURNING id`,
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

async function cleanupHydrant(idHidran) {
  await pool.query(
    "DELETE FROM audit_logs WHERE entity_type = 'kebakaran_hidran' AND entity_id = $1",
    [idHidran],
  );
  await kebakaranPool.query('DELETE FROM tb_titik_hidran_presisi WHERE id_hidran = $1', [
    idHidran,
  ]);
  await kebakaranPool.query(`
    SELECT setval(
      'tb_titik_hidran_presisi_id_seq',
      GREATEST(
        (SELECT COALESCE(MAX(SUBSTRING(id_hidran FROM 'HDR-JB-([0-9]+)')::int), 0)
         FROM tb_titik_hidran_presisi),
        141
      ),
      true
    )
  `);
}

test('hidran presisi, rekomendasi, dan statistik grafik tersedia', async () => {
  const hidran = await request(app).get('/api/v1/kebakaran/hidran-presisi').expect(200);
  assert.equal(hidran.body.meta.total, 141);
  assert.equal(hidran.body.meta.ringkasan_kondisi.Aktif, 87);
  assert.equal(hidran.body.meta.ringkasan_kondisi.Rusak, 1);
  assert.equal(hidran.body.meta.ringkasan_kondisi['Perlu Verifikasi'], 53);
  assert.equal(hidran.body.meta.ringkasan_akses.Umum, 51);

  const rusak = await request(app)
    .get('/api/v1/kebakaran/hidran-presisi?kondisi=Rusak')
    .expect(200);
  assert.equal(rusak.body.meta.total, 1);
  assert.equal(rusak.body.data[0].id_hidran, 'HDR-JB-138');

  const umum = await request(app)
    .get('/api/v1/kebakaran/hidran-presisi?kategori_akses=Umum')
    .expect(200);
  assert.equal(umum.body.meta.total, 51);

  const geojson = await request(app)
    .get('/api/v1/kebakaran/hidran-presisi?format_geojson=true')
    .expect(200);
  assert.equal(geojson.body.data.type, 'FeatureCollection');
  assert.equal(geojson.body.data.features.length, 141);

  const rekomendasi = await request(app)
    .get('/api/v1/kebakaran/rekomendasi-hidran-baru?top_n=20')
    .expect(200);
  assert.equal(rekomendasi.body.meta.total, 20);
  assert.equal(rekomendasi.body.data[0].peringkat_prioritas, 1);
  assert.ok(
    rekomendasi.body.data.every(
      (row, index, rows) =>
        index === 0 || rows[index - 1].peringkat_prioritas <= row.peringkat_prioritas,
    ),
  );

  const topLima = await request(app)
    .get('/api/v1/kebakaran/rekomendasi-hidran-baru?top_n=5')
    .expect(200);
  assert.equal(topLima.body.meta.total, 5);
  assert.ok(
    rekomendasi.body.data.every(
      (row) =>
        row.nama_jalan_utama &&
        row.kelas_jalan_utama &&
        Number.isFinite(row.jarak_permukiman_ke_jalan_m) &&
        row.objek_vital_terdekat &&
        Number.isFinite(row.jarak_objek_vital_m) &&
        Number.isInteger(row.jumlah_objek_vital_300m),
    ),
  );
  assert.ok(rekomendasi.body.meta.metode.includes('road-snapped'));

  await request(app)
    .get('/api/v1/kebakaran/rekomendasi-hidran-baru?top_n=0')
    .expect(400);

  const statistik = await request(app).get('/api/v1/kebakaran/statistik-grafik').expect(200);
  assert.equal(statistik.body.data.cakupan_hidran.kejadian_aman_100m, 11);
  assert.equal(statistik.body.data.cakupan_hidran.kejadian_darurat_200m, 12);
  assert.equal(statistik.body.data.cakupan_hidran.kejadian_blind_spot_gt200m, 202);
  assert.equal(statistik.body.data.distribusi_hidran_presisi.per_kondisi.Aktif, 87);
  assert.equal(statistik.body.data.distribusi_hidran_presisi.per_akses.Umum, 51);
  assert.equal(statistik.body.data.top_10_kelurahan_blind_spot.length, 10);
  assert.ok(statistik.body.data.feature_importance);
  assert.ok(statistik.body.data.random_forest_3kelas_jakbar);
});

test('hanya admin dapat menambah dan memperbarui hidran presisi', async () => {
  const admin = await createUserAgent('super_admin');
  const nasabah = await createUserAgent('nasabah');
  const offset = (Date.now() % 50) / 10000;
  const payload = {
    kecamatan: 'CENGKARENG',
    kelurahan: 'KAPUK',
    nama_lokasi: `Hidran Uji Integrasi ${Date.now()}`,
    alamat: 'Jl. Uji Integrasi',
    tipe_hidran: 'pillar',
    kategori_akses: 'Umum',
    kondisi: 'Perlu Verifikasi',
    latitude: -6.08 + offset,
    longitude: 106.7 + offset,
    sumber_data: 'Uji Integrasi',
  };
  let createdId = null;

  try {
    await request(app)
      .post('/api/v1/kebakaran/hidran-presisi')
      .send(payload)
      .expect(401);

    await nasabah.agent
      .post('/api/v1/kebakaran/hidran-presisi')
      .send(payload)
      .expect(403);

    const created = await admin.agent
      .post('/api/v1/kebakaran/hidran-presisi')
      .send(payload)
      .expect(201);
    createdId = created.body.data.id_hidran;
    assert.match(createdId, /^HDR-JB-\d{3,}$/);
    assert.equal(created.body.data.kondisi, 'Perlu Verifikasi');
    assert.equal(created.body.data.kategori_akses, 'Umum');

    const duplicate = await admin.agent
      .post('/api/v1/kebakaran/hidran-presisi')
      .send(payload)
      .expect(409);
    assert.equal(duplicate.body.error.code, 'HYDRANT_DUPLICATE');

    const updated = await admin.agent
      .patch(`/api/v1/kebakaran/hidran-presisi/${createdId}`)
      .send({ kondisi: 'Rusak', kategori_akses: 'Kompleks/Privat' })
      .expect(200);
    assert.equal(updated.body.data.kondisi, 'Rusak');
    assert.equal(updated.body.data.kategori_akses, 'Kompleks/Privat');

    const missing = await admin.agent
      .patch('/api/v1/kebakaran/hidran-presisi/HDR-JB-999999')
      .send({ kondisi: 'Aktif' })
      .expect(404);
    assert.equal(missing.body.error.code, 'NOT_FOUND');

    await admin.agent
      .patch(`/api/v1/kebakaran/hidran-presisi/${createdId}`)
      .send({})
      .expect(400);

    await admin.agent
      .post('/api/v1/kebakaran/hidran-presisi')
      .send({ ...payload, latitude: -6.5 })
      .expect(400);

    const found = await request(app)
      .get(`/api/v1/kebakaran/hidran-presisi?search=${encodeURIComponent(createdId)}`)
      .expect(200);
    assert.equal(found.body.meta.total, 1);
    assert.equal(found.body.data[0].id_hidran, createdId);
  } finally {
    if (createdId) {
      await cleanupHydrant(createdId);
    }
    await cleanupUserAgent(admin.userId);
    await cleanupUserAgent(nasabah.userId);
  }
});

test.after(async () => {
  await kebakaranPool.end();
  await pool.end();
});
