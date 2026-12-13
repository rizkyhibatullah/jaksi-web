import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/database/pool.js';

const app = createApp();

test('wilayah referensi, kode unit, dan kanonisasi wilayah', async (t) => {
  const stamp = Date.now();
  const password = 'admin-password-123';
  const passwordHash = await bcrypt.hash(password, 4);
  const createdUnitIds = [];
  const createdUserIds = [];
  const createdFacilityIds = [];

  const admin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name, role)
       VALUES ($1, $2, $3, 'super_admin') RETURNING id, email`,
      [`unit-admin-${stamp}@example.test`, passwordHash, 'Admin Unit'],
    )
  ).rows[0];

  const adminAgent = request.agent(app);

  try {
    await adminAgent
      .post('/api/v1/auth/login')
      .send({ identifier: admin.email, password })
      .expect(200);

    const regionResponse = await request(app).get('/api/v1/gis/regions').expect(200);
    const regions = regionResponse.body.data;
    const region = regions[0] ?? null;

    await t.test('GET /gis/regions mengembalikan kecamatan dan kelurahan terkelompok', async () => {
      assert.ok(Array.isArray(regions));
      const districts = new Set();
      for (const item of regions) {
        assert.equal(typeof item.district, 'string');
        assert.ok(Array.isArray(item.subdistricts));
        assert.ok(item.subdistricts.length > 0);
        districts.add(item.district);
      }
      assert.equal(districts.size, regions.length);
    });

    await t.test('nama wilayah unit dikanonisasi saat cocok dengan batas administrasi', async () => {
      if (!region) {
        return;
      }
      const response = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          name: 'Unit Kanonik',
          district: region.district.toLowerCase(),
          subdistrict: region.subdistricts[0].toLowerCase(),
          rw: '01',
          rt: '01',
        })
        .expect(201);
      const unit = response.body.data.unit;
      createdUnitIds.push(unit.id);
      assert.equal(unit.district, region.district);
      assert.equal(unit.subdistrict, region.subdistricts[0]);
    });

    await t.test('registrasi nasabah menyimpan wilayah kanonik', async () => {
      if (!region) {
        return;
      }
      const nik = String(stamp % 1_000_000_000_000).padStart(16, '0');
      const phone = `08${String(stamp % 10_000_000_000).padStart(10, '0')}`;
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send({
          display_name: 'Nasabah Kanonik',
          nik,
          phone,
          password: 'NasabahPass123',
          district: region.district.toLowerCase(),
          subdistrict: region.subdistricts[0].toLowerCase(),
        })
        .expect(201);
      const userId = response.body.data.user.id;
      createdUserIds.push(userId);

      const { rows } = await pool.query(
        'SELECT district, subdistrict FROM nasabah_profiles WHERE user_id = $1',
        [userId],
      );
      assert.equal(rows[0].district, region.district);
      assert.equal(rows[0].subdistrict, region.subdistricts[0]);
    });

    await t.test('fasilitas baru menyimpan wilayah kanonik', async () => {
      if (!region) {
        return;
      }
      const response = await adminAgent
        .post('/api/v1/admin/facilities')
        .send({
          facility_code: `TSTF-${stamp.toString(36)}`,
          name: 'Fasilitas Kanonik',
          facility_type: 'BSU',
          district: region.district.toLowerCase(),
          subdistrict: region.subdistricts[0].toLowerCase(),
        })
        .expect(201);
      const facility = response.body.data;
      createdFacilityIds.push(facility.id);
      assert.equal(facility.district, region.district);
      assert.equal(facility.subdistrict, region.subdistricts[0]);
    });

    const subdistrict = `Uji ${stamp.toString(36)}`;
    const expectedCode = `${subdistrict.toUpperCase().replace(/\s+/g, '-')}-RW05-RT03`;

    await t.test('kode unit dibuat otomatis dari kelurahan, RW, dan RT', async () => {
      const response = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          name: 'Unit Otomatis A',
          district: 'Jakarta Barat',
          subdistrict,
          rw: '05',
          rt: '03',
        })
        .expect(201);
      const unit = response.body.data.unit;
      createdUnitIds.push(unit.id);
      assert.equal(unit.code, expectedCode);
      assert.equal(unit.district, 'Jakarta Barat');
      assert.equal(unit.subdistrict, subdistrict);
    });

    await t.test('kode otomatis duplikat diberi akhiran angka', async () => {
      const response = await adminAgent
        .post('/api/v1/admin/units')
        .send({
          name: 'Unit Otomatis B',
          district: 'Jakarta Barat',
          subdistrict,
          rw: '05',
          rt: '03',
        })
        .expect(201);
      const unit = response.body.data.unit;
      createdUnitIds.push(unit.id);
      assert.equal(unit.code, `${expectedCode}-2`);
    });
  } finally {
    await pool.query('DELETE FROM facilities WHERE id = ANY($1::bigint[])', [
      createdFacilityIds,
    ]);
    await pool.query('DELETE FROM waste_units WHERE id = ANY($1::bigint[])', [createdUnitIds]);
    await pool.query('DELETE FROM admin_users WHERE id = ANY($1::bigint[])', [createdUserIds]);
    await pool.query('DELETE FROM admin_users WHERE id = $1', [admin.id]);
  }
});
