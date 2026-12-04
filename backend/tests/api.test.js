import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { pool } from '../src/database/pool.js';

const app = createApp();

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const AI_RESPONSE = {
  detected_count: 1,
  image_width: 1,
  image_height: 1,
  items: [
    {
      class_code: 'pet_bottle',
      confidence: 0.9,
      needs_review: false,
      bbox: { x_min: 1, y_min: 2, x_max: 30, y_max: 40 },
    },
  ],
  thresholds: { confidence: 0.25, review: 0.5 },
  annotated_image_base64: TINY_PNG.toString('base64'),
};

async function cleanupDetection(reportId) {
  const { rows } = await pool.query(
    'SELECT image_path, annotated_image_path FROM detection_reports WHERE id = $1',
    [reportId],
  );
  for (const row of rows) {
    for (const filePath of [row.image_path, row.annotated_image_path]) {
      if (!filePath) {
        continue;
      }
      try {
        await unlink(filePath);
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }
    }
  }
  await pool.query('DELETE FROM detection_reports WHERE id = $1', [reportId]);
}

async function firstPricedClass() {
  const { rows } = await pool.query(
    `SELECT waste_class_id
     FROM facility_material_prices
     WHERE waste_class_id IS NOT NULL
     GROUP BY waste_class_id
     ORDER BY count(*) DESC
     LIMIT 1`,
  );
  return rows[0].waste_class_id;
}

async function nonConflictingFacilityPrice() {
  const { rows } = await pool.query(
    `SELECT facility_id, waste_class_id
     FROM facility_material_prices
     WHERE facility_id IS NOT NULL AND waste_class_id IS NOT NULL
     GROUP BY facility_id, waste_class_id
     HAVING count(DISTINCT price) = 1
     LIMIT 1`,
  );
  return rows[0];
}

let priceFixtureCounter = 0;

async function createPriceFixture({ unit, verificationStatus, price = 1000, wasteClassId = 11 }) {
  priceFixtureCounter += 1;
  const stamp = `${Date.now()}-${priceFixtureCounter}`;
  const materialName = `Material Estimasi Uji ${stamp}`;

  const facility = (
    await pool.query(
      `INSERT INTO facilities
         (facility_code, name, facility_type, operational_status, price_data_status, coordinate_status)
       VALUES ($1, $2, 'BSU', 'active', 'available', 'missing')
       RETURNING id`,
      [`TEST-EST-${stamp}`, `Fasilitas Estimasi Uji ${stamp}`],
    )
  ).rows[0];

  const priceRow = (
    await pool.query(
      `INSERT INTO facility_material_prices
         (facility_id, material_name, waste_class_id, price, unit, source_type, scraped_at, verification_status)
       VALUES ($1, $2, $3, $4, $5, 'direct_facility', now(), $6)
       RETURNING id`,
      [facility.id, materialName, wasteClassId, price, unit, verificationStatus],
    )
  ).rows[0];

  return {
    facilityId: facility.id,
    materialName,
    cleanup: async () => {
      await pool.query('DELETE FROM facility_material_prices WHERE id = $1', [priceRow.id]);
      await pool.query('DELETE FROM facilities WHERE id = $1', [facility.id]);
    },
  };
}

async function ambiguousFacilityClassMaterial() {
  const { rows } = await pool.query(
    `WITH ambiguous AS (
       SELECT waste_class_id, facility_id
       FROM facility_material_prices
       WHERE facility_id IS NOT NULL AND waste_class_id IS NOT NULL
       GROUP BY waste_class_id, facility_id
       HAVING count(DISTINCT material_name) > 1 AND count(DISTINCT price) > 1
     ),
     single_price_material AS (
       SELECT waste_class_id, facility_id, material_name
       FROM facility_material_prices
       WHERE facility_id IS NOT NULL AND waste_class_id IS NOT NULL
       GROUP BY waste_class_id, facility_id, material_name
       HAVING count(DISTINCT price) = 1
     )
     SELECT a.waste_class_id, a.facility_id, s.material_name
     FROM ambiguous a
     JOIN single_price_material s
       ON s.waste_class_id = a.waste_class_id AND s.facility_id = a.facility_id
     LIMIT 1`,
  );
  return rows[0];
}

async function verifiedPriceOutsideCheapestCandidates() {
  const { rows } = await pool.query(
    `WITH ranked AS (
       SELECT p.waste_class_id, p.facility_id, p.verification_status,
              row_number() OVER (
                PARTITION BY p.waste_class_id
                ORDER BY p.price, p.facility_id
              ) AS price_rank,
              count(*) FILTER (WHERE p.verification_status = 'verified') OVER (
                PARTITION BY p.waste_class_id
              ) AS verified_count
       FROM facility_material_prices p
       WHERE p.waste_class_id IS NOT NULL AND p.facility_id IS NOT NULL
     )
     SELECT waste_class_id, facility_id
     FROM ranked
     WHERE verification_status = 'verified'
       AND price_rank > 20
       AND verified_count <= 20
     LIMIT 1`,
  );
  return rows[0];
}

test.after(async () => {
  await pool.end();
});

test('health mengembalikan status database', async () => {
  const response = await request(app).get('/api/v1/health').expect(200);
  assert.equal(response.body.data.status, 'ok');
  assert.equal(response.body.data.database, 'ok');
  assert.equal(typeof response.body.data.uptime_seconds, 'number');
});

test('health live dan ready memisahkan liveness dari kesiapan database', async () => {
  const live = await request(app).get('/api/v1/health/live').expect(200);
  assert.equal(live.body.data.status, 'ok');
  assert.equal(typeof live.body.data.uptime_seconds, 'number');
  assert.equal(live.body.data.database, undefined);

  const ready = await request(app).get('/api/v1/health/ready').expect(200);
  assert.equal(ready.body.data.status, 'ok');
  assert.equal(ready.body.data.database, 'ok');
  assert.equal(typeof ready.body.data.database_latency_ms, 'number');
  assert.equal(typeof ready.body.data.email_configured, 'boolean');
});

test('daftar kelas sampah berisi 15 kelas dengan mapping material', async () => {
  const response = await request(app).get('/api/v1/waste-classes').expect(200);
  assert.equal(response.body.data.length, 15);
  const petBottle = response.body.data.find((item) => item.class_code === 'pet_bottle');
  assert.ok(petBottle);
  assert.ok(Array.isArray(petBottle.materials));
  assert.ok(petBottle.materials.length > 0);
});

test('detail kelas sampah tidak ditemukan mengembalikan 404', async () => {
  const response = await request(app).get('/api/v1/waste-classes/9999').expect(404);
  assert.equal(response.body.error.code, 'NOT_FOUND');
});

test('daftar fasilitas memakai pagination default', async () => {
  const response = await request(app).get('/api/v1/facilities').expect(200);
  assert.equal(response.body.meta.total, 526);
  assert.equal(response.body.meta.limit, 50);
  assert.equal(response.body.data.length, 50);
});

test('query tersanitasi dipakai konsisten oleh controller', async () => {
  const response = await request(app).get('/api/v1/facilities?limit=5&offset=0').expect(200);
  assert.equal(response.body.meta.limit, 5);
  assert.equal(response.body.meta.offset, 0);
  assert.equal(response.body.data.length, 5);

  const boundaries = await request(app).get('/api/v1/gis/boundaries?simplify=10').expect(200);
  assert.equal(boundaries.body.data.type, 'FeatureCollection');
});

test('verified_only string "false" tidak mengaktifkan filter', async () => {
  const wasteClassId = await firstPricedClass();
  const response = await request(app)
    .get('/api/v1/recommendations/facilities')
    .query({
      latitude: -6.168,
      longitude: 106.758,
      waste_class_id: wasteClassId,
      radius: 5000,
      verified_only: 'false',
    })
    .expect(200);
  assert.equal(response.body.meta.verified_only, false);
});

test('filter jenis fasilitas TPS3R mengembalikan 59 fasilitas', async () => {
  const response = await request(app).get('/api/v1/facilities?facility_type=TPS3R').expect(200);
  assert.equal(response.body.meta.total, 59);
  assert.ok(response.body.data.every((item) => item.facility_type === 'TPS3R'));
});

test('filter material pada daftar fasilitas', async () => {
  const response = await request(app).get('/api/v1/facilities?material=Kardus&limit=200').expect(200);
  assert.ok(response.body.meta.total > 0);
});

test('pencarian nama fasilitas', async () => {
  const response = await request(app).get('/api/v1/facilities?search=Bank%20Sampah').expect(200);
  assert.ok(response.body.meta.total > 0);
});

test('jenis fasilitas tidak valid mengembalikan 400', async () => {
  const response = await request(app).get('/api/v1/facilities?facility_type=XXX').expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('detail fasilitas tidak ditemukan mengembalikan 404', async () => {
  const response = await request(app).get('/api/v1/facilities/999999').expect(404);
  assert.equal(response.body.error.code, 'NOT_FOUND');
});

test('material dan harga fasilitas dapat diambil', async () => {
  const priced = await nonConflictingFacilityPrice();
  const materials = await request(app).get(`/api/v1/facilities/${priced.facility_id}/materials`).expect(200);
  assert.ok(materials.body.data.length > 0);
  const prices = await request(app).get(`/api/v1/facilities/${priced.facility_id}/prices`).expect(200);
  assert.ok(prices.body.data.length > 0);
  assert.equal(prices.body.data[0].unit, null);
});

test('estimasi berat nol ditolak', async () => {
  const wasteClassId = await firstPricedClass();
  const response = await request(app)
    .post('/api/v1/estimations')
    .send({ waste_class_id: wasteClassId, actual_weight_kg: 0 })
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('estimasi berat negatif ditolak', async () => {
  const wasteClassId = await firstPricedClass();
  const response = await request(app)
    .post('/api/v1/estimations')
    .send({ waste_class_id: wasteClassId, actual_weight_kg: -1 })
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('estimasi tanpa waste_class_id ditolak', async () => {
  const response = await request(app)
    .post('/api/v1/estimations')
    .send({ actual_weight_kg: 2 })
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('estimasi kelas tidak ditemukan mengembalikan 404', async () => {
  const response = await request(app)
    .post('/api/v1/estimations')
    .send({ waste_class_id: 9999, actual_weight_kg: 2 })
    .expect(404);
  assert.equal(response.body.error.code, 'NOT_FOUND');
});

test('estimasi tanpa fasilitas meminta pemilihan harga', async () => {
  const wasteClassId = await firstPricedClass();
  const response = await request(app)
    .post('/api/v1/estimations')
    .send({ waste_class_id: wasteClassId, actual_weight_kg: 2.5 })
    .expect(200);
  assert.equal(response.body.data.estimation_status, 'price_selection_required');
  assert.equal(response.body.data.estimated_value, null);
  assert.ok(response.body.data.price_options.length > 0);
});

test('kandidat estimasi memuat harga terverifikasi di luar 20 harga termurah', async (t) => {
  const target = await verifiedPriceOutsideCheapestCandidates();
  if (!target) {
    t.skip('Tidak ada harga terverifikasi di luar 20 harga termurah pada dataset uji.');
    return;
  }

  const response = await request(app)
    .post('/api/v1/estimations')
    .send({ waste_class_id: Number(target.waste_class_id), actual_weight_kg: 1 })
    .expect(200);

  const options = response.body.data.price_options;
  assert.equal(options[0].verification_status, 'verified');
  assert.ok(
    options.some((option) => String(option.facility_id) === String(target.facility_id)),
    'harga terverifikasi harus muncul pada opsi',
  );
});

test('estimasi memfilter harga berdasarkan material', async (t) => {
  const target = await ambiguousFacilityClassMaterial();
  if (!target) {
    t.skip('Tidak ada fasilitas dengan beberapa material dan harga berbeda pada dataset uji.');
    return;
  }

  const ambiguous = await request(app)
    .post('/api/v1/estimations')
    .send({
      waste_class_id: Number(target.waste_class_id),
      actual_weight_kg: 1,
      facility_id: Number(target.facility_id),
    })
    .expect(200);
  assert.equal(ambiguous.body.data.estimation_status, 'price_conflict');

  const filtered = await request(app)
    .post('/api/v1/estimations')
    .send({
      waste_class_id: Number(target.waste_class_id),
      actual_weight_kg: 1,
      facility_id: Number(target.facility_id),
      material_name: target.material_name,
    })
    .expect(200);
  assert.ok(
    filtered.body.data.price_options.every(
      (option) => option.material_name === target.material_name,
    ),
  );
  assert.notEqual(filtered.body.data.estimation_status, 'price_conflict');
});

test('estimasi memblokir harga yang belum terverifikasi', async () => {
  const fixture = await createPriceFixture({
    unit: 'kg',
    verificationStatus: 'unverified_unit',
    price: 1500,
  });

  try {
    const response = await request(app)
      .post('/api/v1/estimations')
      .send({
        waste_class_id: 11,
        actual_weight_kg: 2.5,
        facility_id: fixture.facilityId,
        material_name: fixture.materialName,
      })
      .expect(200);

    assert.equal(response.body.data.estimation_status, 'price_unverified');
    assert.equal(response.body.data.estimated_value, null);
    assert.equal(response.body.data.price_reference, 1500);
    assert.equal(response.body.data.unit, 'kg');
    assert.ok(response.body.data.notes.some((note) => note.includes('belum diverifikasi')));
  } finally {
    await fixture.cleanup();
  }
});

test('estimasi dengan satuan kosong pada harga terverifikasi tidak menghitung nilai', async () => {
  const fixture = await createPriceFixture({
    unit: null,
    verificationStatus: 'verified',
    price: 1000,
  });

  try {
    const response = await request(app)
      .post('/api/v1/estimations')
      .send({
        waste_class_id: 11,
        actual_weight_kg: 2.5,
        facility_id: fixture.facilityId,
        material_name: fixture.materialName,
      })
      .expect(200);

    assert.equal(response.body.data.estimation_status, 'unit_unverified');
    assert.equal(response.body.data.estimated_value, null);
    assert.equal(response.body.data.price_reference, 1000);
    assert.equal(response.body.data.unit, null);
  } finally {
    await fixture.cleanup();
  }
});

test('estimasi dengan harga terverifikasi dan satuan berat menghitung nilai', async () => {
  const fixture = await createPriceFixture({
    unit: 'kg',
    verificationStatus: 'verified',
    price: 1500,
  });

  try {
    const response = await request(app)
      .post('/api/v1/estimations')
      .send({
        waste_class_id: 11,
        actual_weight_kg: 2.5,
        facility_id: fixture.facilityId,
        material_name: fixture.materialName,
      })
      .expect(200);

    assert.equal(response.body.data.estimation_status, 'computed');
    assert.equal(response.body.data.estimated_value, 3750);
    assert.equal(response.body.data.unit, 'kg');
  } finally {
    await fixture.cleanup();
  }
});

test('rekomendasi fasilitas terurut berdasarkan jarak', async () => {
  const wasteClassId = await firstPricedClass();
  const response = await request(app)
    .get('/api/v1/recommendations/facilities')
    .query({ latitude: -6.168, longitude: 106.758, waste_class_id: wasteClassId, radius: 20000, limit: 10 })
    .expect(200);
  assert.ok(response.body.data.length > 0);
  assert.equal(response.body.meta.distance_note, 'Jarak berupa garis lurus, bukan jarak tempuh.');
  const distances = response.body.data.map((item) => item.distance_m);
  const sorted = [...distances].sort((a, b) => a - b);
  assert.deepEqual(distances, sorted);
  assert.ok(response.body.data[0].materials.length > 0);
});

test('rekomendasi tanpa filter material ditolak', async () => {
  const response = await request(app)
    .get('/api/v1/recommendations/facilities')
    .query({ latitude: -6.168, longitude: 106.758 })
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('rekomendasi dengan latitude tidak valid ditolak', async () => {
  const response = await request(app)
    .get('/api/v1/recommendations/facilities')
    .query({ latitude: -100, longitude: 106.758, material: 'Kardus' })
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('rekomendasi menandai status material dan menyaring yang terverifikasi', async () => {
  const stamp = Date.now();
  const materialName = `Material Rekomendasi ${stamp}`;
  const latitude = -6.2;
  const longitude = 106.8;

  const insertFacility = async (suffix, facilityLatitude) => {
    const { rows } = await pool.query(
      `INSERT INTO facilities
         (facility_code, name, facility_type, latitude, longitude, geom,
          operational_status, price_data_status, coordinate_status)
       VALUES ($1, $2, 'BSU', $3, $4,
               ST_Transform(ST_SetSRID(ST_MakePoint($4, $3), 4326), 32748),
               'active', 'unavailable', 'inside_boundary')
       RETURNING id`,
      [
        `TEST-REC-${stamp}-${suffix}`,
        `Fasilitas Rekomendasi ${stamp} ${suffix}`,
        facilityLatitude,
        longitude,
      ],
    );
    return rows[0];
  };

  const unknownFacility = await insertFacility('UNKNOWN', latitude);
  const verifiedFacility = await insertFacility('VERIFIED', latitude - 0.01);
  const rejectedFacility = await insertFacility('REJECTED', latitude + 0.001);

  try {
    await pool.query(
      `INSERT INTO facility_materials
         (facility_id, material_name, waste_class_id, acceptance_status, verification_status, source)
       VALUES
         ($1, $4, 11, 'unknown', 'unverified', 'pengujian'),
         ($2, $4, 11, 'accepted', 'verified', 'pengujian'),
         ($3, $4, 11, 'rejected', 'unverified', 'pengujian')`,
      [unknownFacility.id, verifiedFacility.id, rejectedFacility.id, materialName],
    );

    const defaultResponse = await request(app)
      .get('/api/v1/recommendations/facilities')
      .query({ latitude, longitude, material: materialName, radius: 5000, limit: 100 })
      .expect(200);

    assert.equal(defaultResponse.body.data.length, 2);
    assert.equal(defaultResponse.body.data[0].id, verifiedFacility.id);
    assert.ok(!defaultResponse.body.data.some((item) => item.id === rejectedFacility.id));

    const unknownResult = defaultResponse.body.data.find((item) => item.id === unknownFacility.id);
    assert.equal(unknownResult.has_verified_material, false);
    assert.equal(unknownResult.materials[0].acceptance_status, 'unknown');
    assert.equal(unknownResult.materials[0].verification_status, 'unverified');

    const verifiedResult = defaultResponse.body.data.find((item) => item.id === verifiedFacility.id);
    assert.equal(verifiedResult.has_verified_material, true);
    assert.equal(verifiedResult.materials[0].acceptance_status, 'accepted');
    assert.equal(verifiedResult.materials[0].verification_status, 'verified');
    assert.equal(defaultResponse.body.meta.verified_only, false);
    assert.ok(defaultResponse.body.meta.verification_note);

    const filteredResponse = await request(app)
      .get('/api/v1/recommendations/facilities')
      .query({
        latitude,
        longitude,
        material: materialName,
        radius: 5000,
        limit: 100,
        verified_only: 'true',
      })
      .expect(200);

    assert.deepEqual(
      filteredResponse.body.data.map((item) => item.id),
      [verifiedFacility.id],
    );
    assert.equal(filteredResponse.body.meta.verified_only, true);
  } finally {
    await pool.query('DELETE FROM facilities WHERE id = ANY($1::bigint[])', [
      [unknownFacility.id, verifiedFacility.id, rejectedFacility.id],
    ]);
  }
});

test('rekomendasi dengan verified_only tidak valid ditolak', async () => {
  const response = await request(app)
    .get('/api/v1/recommendations/facilities')
    .query({ latitude: -6.168, longitude: 106.758, material: 'Kardus', verified_only: 'mungkin' })
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('batas administrasi GeoJSON berisi 56 kelurahan dalam WGS84', async () => {
  const response = await request(app).get('/api/v1/gis/boundaries').expect(200);
  const collection = response.body.data;
  assert.equal(collection.type, 'FeatureCollection');
  assert.equal(collection.features.length, 56);
  const geometry = collection.features[0].geometry;
  const ring = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.coordinates[0][0];
  const [lng, lat] = ring[0];
  assert.ok(lng > 100 && lng < 110);
  assert.ok(lat > -10 && lat < 0);
});

test('titik fasilitas GeoJSON hanya memuat fasilitas berkoordinat', async () => {
  const response = await request(app).get('/api/v1/gis/facilities').expect(200);
  assert.equal(response.body.data.features.length, 410);
  assert.ok(response.body.data.features.every((feature) => feature.geometry.type === 'Point'));
  assert.ok(response.body.data.features.every((feature) => Array.isArray(feature.properties.materials)));

  const { rows } = await pool.query(
    `SELECT f.id, fm.material_name
     FROM facilities f
     JOIN facility_materials fm ON fm.facility_id = f.id
     WHERE f.geom IS NOT NULL
     ORDER BY f.id, fm.material_name
     LIMIT 1`,
  );
  const feature = response.body.data.features.find((item) => String(item.properties.id) === String(rows[0].id));
  assert.ok(feature);
  assert.ok(feature.properties.materials.includes(rows[0].material_name));
});

test('GeoJSON fasilitas memuat ringkasan verifikasi data', async () => {
  const response = await request(app).get('/api/v1/gis/facilities').expect(200);
  const { rows } = await pool.query(
    `SELECT f.id,
       (SELECT count(*)::int FROM facility_materials fm WHERE fm.facility_id = f.id) AS material_count,
       (SELECT count(*)::int FROM facility_materials fm
        WHERE fm.facility_id = f.id AND fm.verification_status = 'verified') AS verified_material_count,
       (SELECT count(*)::int FROM facility_material_prices p WHERE p.facility_id = f.id) AS price_count,
       (SELECT count(*)::int FROM facility_material_prices p
        WHERE p.facility_id = f.id AND p.verification_status = 'verified') AS verified_price_count
     FROM facilities f
     WHERE f.geom IS NOT NULL
     ORDER BY f.id
     LIMIT 1`,
  );
  const feature = response.body.data.features.find(
    (item) => String(item.properties.id) === String(rows[0].id),
  );
  assert.ok(feature);
  assert.equal(feature.properties.material_count, rows[0].material_count);
  assert.equal(feature.properties.verified_material_count, rows[0].verified_material_count);
  assert.equal(feature.properties.price_count, rows[0].price_count);
  assert.equal(feature.properties.verified_price_count, rows[0].verified_price_count);
});

test('jaringan jalan membutuhkan bbox', async () => {
  const response = await request(app).get('/api/v1/gis/roads').expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('jaringan jalan dalam bbox kecil mengembalikan fitur', async () => {
  const response = await request(app)
    .get('/api/v1/gis/roads')
    .query({ min_lng: 106.72, min_lat: -6.2, max_lng: 106.75, max_lat: -6.17, limit: 50 })
    .expect(200);
  const collection = response.body.data;
  assert.equal(collection.type, 'FeatureCollection');
  assert.ok(collection.features.length > 0);
  assert.ok(collection.features.length <= 50);
});

test('estimasi dengan body JSON tidak valid ditolak', async () => {
  const response = await request(app)
    .post('/api/v1/estimations')
    .set('Content-Type', 'application/json')
    .send('{"waste_class_id":')
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('deteksi tanpa file ditolak', async () => {
  const response = await request(app).post('/api/v1/detections').expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('deteksi menolak tipe file tidak didukung', async () => {
  const response = await request(app)
    .post('/api/v1/detections')
    .attach('image', Buffer.from('bukan gambar'), {
      filename: 'catatan.txt',
      contentType: 'text/plain',
    })
    .expect(415);
  assert.equal(response.body.error.code, 'UNSUPPORTED_IMAGE_TYPE');
});

test('deteksi menolak file dengan isi bukan gambar', async () => {
  const response = await request(app)
    .post('/api/v1/detections')
    .attach('image', Buffer.from('bukan gambar'), {
      filename: 'palsu.jpg',
      contentType: 'image/jpeg',
    })
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('deteksi gagal dengan jelas saat layanan AI tidak tersedia', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError('fetch failed');
  };
  try {
    const response = await request(app)
      .post('/api/v1/detections')
      .attach('image', TINY_PNG, { filename: 'sampah.png', contentType: 'image/png' })
      .expect(503);
    assert.equal(response.body.error.code, 'AI_SERVICE_UNAVAILABLE');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('deteksi menyimpan hasil dan dapat diambil kembali', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify(AI_RESPONSE), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  let reportId;
  try {
    const response = await request(app)
      .post('/api/v1/detections')
      .attach('image', TINY_PNG, { filename: 'sampah.png', contentType: 'image/png' })
      .expect(201);
    reportId = response.body.data.id;
    assert.equal(response.body.data.detected_count, 1);
    assert.equal(response.body.data.items[0].class_code, 'pet_bottle');
    assert.equal(response.body.data.items[0].needs_review, false);
    assert.equal(response.body.data.items[0].actual_weight_kg, null);
    assert.ok(response.body.data.items[0].sorting_instruction);
  } finally {
    globalThis.fetch = originalFetch;
  }

  try {
    const detail = await request(app).get(`/api/v1/detections/${reportId}`).expect(200);
    assert.equal(detail.body.data.detected_count, 1);
    assert.equal(detail.body.data.image_url, `/api/v1/detections/${reportId}/image`);

    const image = await request(app).get(`/api/v1/detections/${reportId}/image`).expect(200);
    assert.match(image.headers['content-type'], /image\/png/);

    const annotated = await request(app)
      .get(`/api/v1/detections/${reportId}/annotated-image`)
      .expect(200);
    assert.match(annotated.headers['content-type'], /image\/jpeg/);
  } finally {
    await cleanupDetection(reportId);
  }
});

test('estimasi deteksi menyimpan berat aktual dan mengembalikan status per objek', async () => {
  const fixture = await createPriceFixture({
    unit: 'kg',
    verificationStatus: 'unverified_unit',
    price: 1000,
  });
  const aiResponse = {
    ...AI_RESPONSE,
    items: [{ ...AI_RESPONSE.items[0], class_code: 'pet_bottle' }],
  };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify(aiResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  let reportId;
  try {
    const created = await request(app)
      .post('/api/v1/detections')
      .attach('image', TINY_PNG, { filename: 'sampah.png', contentType: 'image/png' })
      .expect(201);
    reportId = created.body.data.id;
    const itemId = created.body.data.items[0].id;

    const response = await request(app)
      .post(`/api/v1/detections/${reportId}/estimations`)
      .send({
        items: [
          {
            item_id: itemId,
            actual_weight_kg: 2.5,
            facility_id: fixture.facilityId,
            material_name: fixture.materialName,
          },
        ],
      })
      .expect(200);

    assert.equal(response.body.data.detection_id, reportId);
    assert.equal(response.body.data.items.length, 1);
    assert.equal(response.body.data.items[0].actual_weight_kg, 2.5);
    assert.equal(response.body.data.items[0].estimation.estimation_status, 'price_unverified');
    assert.equal(response.body.data.items[0].estimation.estimated_value, null);
    assert.equal(response.body.data.total_estimated_value, null);
    assert.equal(response.body.data.computed_count, 0);
    assert.equal(response.body.data.pending_count, 1);
    assert.equal(response.body.data.is_partial, false);

    const detail = await request(app).get(`/api/v1/detections/${reportId}`).expect(200);
    assert.equal(detail.body.data.items[0].actual_weight_kg, 2.5);

    const missingItem = await request(app)
      .post(`/api/v1/detections/${reportId}/estimations`)
      .send({ items: [{ item_id: 999999999, actual_weight_kg: 1 }] })
      .expect(404);
    assert.equal(missingItem.body.error.code, 'NOT_FOUND');
  } finally {
    globalThis.fetch = originalFetch;
    if (reportId) {
      await cleanupDetection(reportId);
    }
    await fixture.cleanup();
  }
});

test('estimasi deteksi menolak berat tidak valid dan item kosong', async () => {
  const response = await request(app)
    .post('/api/v1/detections/00000000-0000-4000-8000-000000000000/estimations')
    .send({ items: [{ item_id: 1, actual_weight_kg: 0 }] })
    .expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');

  const empty = await request(app)
    .post('/api/v1/detections/00000000-0000-4000-8000-000000000000/estimations')
    .send({ items: [] })
    .expect(400);
  assert.equal(empty.body.error.code, 'VALIDATION_ERROR');
});

test('detail deteksi tidak ditemukan mengembalikan 404', async () => {
  const response = await request(app)
    .get('/api/v1/detections/00000000-0000-4000-8000-000000000000')
    .expect(404);
  assert.equal(response.body.error.code, 'NOT_FOUND');
});

test('id deteksi bukan UUID ditolak', async () => {
  const response = await request(app).get('/api/v1/detections/bukan-uuid').expect(400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('ringkasan statistik memuat angka nyata', async () => {
  const response = await request(app).get('/api/v1/stats/overview').expect(200);
  const data = response.body.data;
  assert.equal(data.facilities.total, 526);
  assert.equal(data.facilities.by_type.BSU + data.facilities.by_type.BSI + data.facilities.by_type.TPS3R, 526);
  assert.equal(data.facilities.with_coordinates, 410);
  assert.equal(data.waste_classes.total, 15);
  assert.equal(data.prices.total, 2183);
  assert.ok(Number.isInteger(data.prices.verified) && data.prices.verified >= 0);
  assert.equal(data.prices.verified + data.prices.unverified, data.prices.total);
  assert.equal(data.boundaries.total, 56);
  assert.equal(data.roads.total, 40611);
});

test('ringkasan dashboard memuat agregat tipe, kecamatan, dan kesiapan data', async () => {
  const response = await request(app).get('/api/v1/stats/dashboard').expect(200);
  const data = response.body.data;

  assert.equal(data.facilities.total, 526);
  assert.equal(data.facilities.with_coordinates, 410);
  assert.equal(data.facilities.without_coordinates, data.facilities.total - data.facilities.with_coordinates);
  assert.ok(Number.isInteger(data.facilities.with_prices) && data.facilities.with_prices >= 0);

  const typeTotal =
    data.facilities.by_type.BSU + data.facilities.by_type.BSI + data.facilities.by_type.TPS3R;
  assert.equal(typeTotal, data.facilities.total);
  assert.equal(
    data.facilities.by_type_with_coordinates.BSU +
      data.facilities.by_type_with_coordinates.BSI +
      data.facilities.by_type_with_coordinates.TPS3R,
    data.facilities.with_coordinates,
  );

  assert.ok(Array.isArray(data.facilities.by_district));
  const districtTotal = data.facilities.by_district.reduce((sum, row) => sum + row.total, 0);
  assert.equal(districtTotal, data.facilities.total);
  assert.ok(data.facilities.by_district.some((row) => row.name === 'Belum terisi'));

  assert.equal(data.prices.verified + data.prices.unverified, data.prices.total);
  assert.equal(data.materials.accepted + data.materials.unknown, data.materials.total);
  assert.equal(data.waste_classes.total, 15);
});

test('alur autentikasi dan verifikasi administrator', async (t) => {
  const stamp = Date.now();
  const email = `admin-test-${stamp}@example.test`;
  const password = 'test-password-123';
  const passwordHash = await bcrypt.hash(password, 4);

  const admin = (
    await pool.query(
      `INSERT INTO admin_users (email, password_hash, display_name)
       VALUES ($1, $2, $3) RETURNING id, email`,
      [email, passwordHash, 'Admin Pengujian'],
    )
  ).rows[0];

  const facility = (
    await pool.query(
      `INSERT INTO facilities
         (facility_code, name, facility_type, operational_status, price_data_status, coordinate_status)
       VALUES ($1, $2, 'BSU', 'active', 'unavailable', 'missing')
       RETURNING id`,
      [`TEST-ADMIN-${stamp}`, 'Fasilitas Uji Admin'],
    )
  ).rows[0];

  const material = (
    await pool.query(
      `INSERT INTO facility_materials
         (facility_id, material_name, waste_class_id, acceptance_status, verification_status, source)
       VALUES ($1, $2, 11, 'unknown', 'unverified', 'pengujian')
       RETURNING id`,
      [facility.id, 'Material Uji Admin'],
    )
  ).rows[0];

  const price = (
    await pool.query(
      `INSERT INTO facility_material_prices
         (facility_id, material_name, waste_class_id, price, unit, source_type, scraped_at, verification_status)
       VALUES ($1, $2, 11, 1000, NULL, 'direct_facility', now(), 'unverified_unit')
       RETURNING id`,
      [facility.id, 'Material Uji Admin'],
    )
  ).rows[0];

  const mapping = (
    await pool.query(
      `INSERT INTO material_mapping (waste_class_id, material_name, mapping_status, verification_notes)
       VALUES (NULL, $1, 'unmapped', NULL)
       RETURNING id`,
      ['Material Uji Admin'],
    )
  ).rows[0];

  const originalInstructions = (
    await pool.query(
      'SELECT sorting_instruction, handling_instruction FROM waste_classes WHERE id = 1',
    )
  ).rows[0];

  const agent = request.agent(app);
  const base = '/api/v1/admin';
  let crudFacilityId = null;

  try {
    await t.test('me tanpa sesi ditolak', async () => {
      const response = await request(app).get(`${base}/auth/me`).expect(401);
      assert.equal(response.body.error.code, 'AUTH_REQUIRED');
    });

    await t.test('login dengan password salah ditolak', async () => {
      const response = await request(app)
        .post(`${base}/auth/login`)
        .send({ email, password: 'password-salah-123' })
        .expect(401);
      assert.equal(response.body.error.code, 'AUTH_INVALID');
    });

    await t.test('login berhasil menggunakan cookie httpOnly', async () => {
      const response = await agent
        .post(`${base}/auth/login`)
        .send({ email, password })
        .expect(200);
      assert.equal(response.body.data.admin.email, email);
      assert.ok(response.body.data.expires_at);
      const cookie = response.headers['set-cookie'][0];
      assert.match(cookie, /HttpOnly/i);
      assert.match(cookie, /SameSite=Lax/i);
      assert.match(cookie, /Path=\//);
      assert.doesNotMatch(cookie, /Max-Age/i);
      assert.doesNotMatch(cookie, /Expires=/i);
    });

    await t.test('sesi idle ditolak setelah melewati batas', async () => {
      const sessionId = randomUUID();
      const token = jwt.sign({ sub: String(admin.id), jti: sessionId }, env.jwtSecret, {
        expiresIn: 60 * 60,
        algorithm: 'HS256',
      });

      await pool.query(
        `INSERT INTO admin_sessions (id, admin_user_id, expires_at, last_seen_at)
         VALUES ($1, $2, now() + interval '1 hour', now() - ($3::int * interval '1 minute'))`,
        [sessionId, admin.id, env.sessionIdleMinutes + 1],
      );

      try {
        const response = await request(app)
          .get(`${base}/auth/me`)
          .set('Cookie', [`${env.authCookieName}=${token}`])
          .expect(401);
        assert.equal(response.body.error.code, 'AUTH_REQUIRED');
      } finally {
        await pool.query('DELETE FROM admin_sessions WHERE id = $1', [sessionId]);
      }
    });

    await t.test('me mengembalikan admin yang sedang masuk', async () => {
      const response = await agent.get(`${base}/auth/me`).expect(200);
      assert.equal(response.body.data.admin.email, email);
      assert.equal(response.body.data.admin.display_name, 'Admin Pengujian');
    });

    await t.test('perubahan data tanpa sesi ditolak', async () => {
      const response = await request(app)
        .patch(`${base}/facilities/${facility.id}`)
        .send({ operational_status: 'inactive' })
        .expect(401);
      assert.equal(response.body.error.code, 'AUTH_REQUIRED');
    });

    await t.test('status operasional fasilitas dapat diperbarui', async () => {
      const response = await agent
        .patch(`${base}/facilities/${facility.id}`)
        .send({ operational_status: 'inactive' })
        .expect(200);
      assert.equal(response.body.data.operational_status, 'inactive');

      const { rows } = await pool.query('SELECT operational_status FROM facilities WHERE id = $1', [
        facility.id,
      ]);
      assert.equal(rows[0].operational_status, 'inactive');
    });

    await t.test('verifikasi material tanpa status penerimaan ditolak', async () => {
      const response = await agent
        .patch(`${base}/facilities/${facility.id}/materials/${material.id}`)
        .send({ verification_status: 'verified' })
        .expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      assert.equal(response.body.error.details[0].field, 'acceptance_status');
    });

    await t.test('material dapat diverifikasi setelah penerimaan ditetapkan', async () => {
      const response = await agent
        .patch(`${base}/facilities/${facility.id}/materials/${material.id}`)
        .send({ acceptance_status: 'accepted', verification_status: 'verified' })
        .expect(200);
      assert.equal(response.body.data.acceptance_status, 'accepted');
      assert.equal(response.body.data.verification_status, 'verified');
      assert.ok(response.body.data.verified_at);

      const { rows } = await pool.query(
        'SELECT verified_at FROM facility_materials WHERE id = $1',
        [material.id],
      );
      assert.ok(rows[0].verified_at);
    });

    await t.test('verifikasi harga tanpa satuan ditolak', async () => {
      const response = await agent
        .patch(`${base}/prices/${price.id}`)
        .send({ verification_status: 'verified' })
        .expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      assert.equal(response.body.error.details[0].field, 'unit');
    });

    await t.test('harga dapat diverifikasi dengan satuan berat', async () => {
      const response = await agent
        .patch(`${base}/prices/${price.id}`)
        .send({ unit: 'kg', verification_status: 'verified' })
        .expect(200);
      assert.equal(response.body.data.unit, 'kg');
      assert.equal(response.body.data.verification_status, 'verified');
    });

    await t.test('perubahan satuan menurunkan status verifikasi harga', async () => {
      const response = await agent
        .patch(`${base}/prices/${price.id}`)
        .send({ unit: 'pcs' })
        .expect(200);
      assert.equal(response.body.data.unit, 'pcs');
      assert.equal(response.body.data.verification_status, 'unverified_unit');
    });

    await t.test('harga yang tidak ada mengembalikan 404', async () => {
      const response = await agent
        .patch(`${base}/prices/999999999`)
        .send({ verification_status: 'verified' })
        .expect(404);
      assert.equal(response.body.error.code, 'NOT_FOUND');
    });

    await t.test('daftar pemetaan material dapat diambil', async () => {
      const response = await agent.get(`${base}/material-mappings`).expect(200);
      const row = response.body.data.find((item) => item.id === String(mapping.id));
      assert.ok(row);
      assert.equal(row.material_name, 'Material Uji Admin');
      assert.equal(row.mapping_status, 'unmapped');
      assert.equal(row.waste_class_id, null);
    });

    await t.test('pemetaan material diperbarui dan disinkronkan ke fasilitas', async () => {
      const response = await agent
        .patch(`${base}/material-mappings/${mapping.id}`)
        .send({
          waste_class_id: 1,
          mapping_status: 'verified',
          verification_notes: 'Dipetakan saat pengujian',
        })
        .expect(200);
      assert.equal(response.body.data.waste_class_id, '1');
      assert.equal(response.body.data.mapping_status, 'verified');
      assert.equal(response.body.data.verification_notes, 'Dipetakan saat pengujian');

      const materialRow = await pool.query(
        'SELECT waste_class_id FROM facility_materials WHERE id = $1',
        [material.id],
      );
      assert.equal(materialRow.rows[0].waste_class_id, '1');
      const priceRow = await pool.query(
        'SELECT waste_class_id FROM facility_material_prices WHERE id = $1',
        [price.id],
      );
      assert.equal(priceRow.rows[0].waste_class_id, '1');
    });

    await t.test('pemetaan terverifikasi tanpa kelas ditolak', async () => {
      const response = await agent
        .patch(`${base}/material-mappings/${mapping.id}`)
        .send({ waste_class_id: null, mapping_status: 'verified' })
        .expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
      assert.equal(response.body.error.details[0].field, 'waste_class_id');
    });

    await t.test('pemetaan unmapped melepas kelas dari fasilitas', async () => {
      const response = await agent
        .patch(`${base}/material-mappings/${mapping.id}`)
        .send({ mapping_status: 'unmapped' })
        .expect(200);
      assert.equal(response.body.data.waste_class_id, null);
      assert.equal(response.body.data.mapping_status, 'unmapped');

      const materialRow = await pool.query(
        'SELECT waste_class_id FROM facility_materials WHERE id = $1',
        [material.id],
      );
      assert.equal(materialRow.rows[0].waste_class_id, null);
    });

    await t.test('instruksi pemilahan dan penanganan dapat diperbarui', async () => {
      const response = await agent
        .patch(`${base}/waste-classes/1`)
        .send({
          sorting_instruction: 'Instruksi pemilahan pengujian.',
          handling_instruction: 'Instruksi penanganan pengujian.',
        })
        .expect(200);
      assert.equal(response.body.data.sorting_instruction, 'Instruksi pemilahan pengujian.');
      assert.equal(response.body.data.handling_instruction, 'Instruksi penanganan pengujian.');

      const detail = await request(app).get('/api/v1/waste-classes/1').expect(200);
      assert.equal(detail.body.data.sorting_instruction, 'Instruksi pemilahan pengujian.');
    });

    await t.test('instruksi pemilahan dan penanganan dapat dihapus', async () => {
      const response = await agent
        .patch(`${base}/waste-classes/1`)
        .send({ sorting_instruction: null, handling_instruction: null })
        .expect(200);
      assert.equal(response.body.data.sorting_instruction, null);
      assert.equal(response.body.data.handling_instruction, null);
    });

await t.test('kelas sampah tidak ditemukan mengembalikan 404', async () => {
      const response = await agent
        .patch(`${base}/waste-classes/999999`)
        .send({ sorting_instruction: 'Uji' })
        .expect(404);
      assert.equal(response.body.error.code, 'NOT_FOUND');
    });

    await t.test('fasilitas dapat dibuat, diperbarui, dan dinonaktifkan', async () => {
      const created = await agent
        .post(`${base}/facilities`)
        .send({
          facility_code: `TEST-CRUD-${stamp}`,
          name: 'Fasilitas CRUD Uji',
          facility_type: 'BSU',
          address: 'Jalan Uji 1',
          district: 'Kecamatan Uji',
          subdistrict: 'Kelurahan Uji',
          latitude: -6.2,
          longitude: 106.8,
        })
        .expect(201);

      crudFacilityId = created.body.data.id;
      assert.equal(created.body.data.facility_code, `TEST-CRUD-${stamp}`);
      assert.equal(created.body.data.operational_status, 'active');
      assert.equal(created.body.data.coordinate_status, 'inside_boundary');

      const detail = await agent.get(`${base}/facilities/${crudFacilityId}`).expect(200);
      assert.equal(detail.body.data.name, 'Fasilitas CRUD Uji');

      const updated = await agent
        .patch(`${base}/facilities/${crudFacilityId}`)
        .send({
          name: 'Fasilitas CRUD Diperbarui',
          address: null,
          latitude: null,
          longitude: null,
        })
        .expect(200);
      assert.equal(updated.body.data.name, 'Fasilitas CRUD Diperbarui');
      assert.equal(updated.body.data.address, null);
      assert.equal(updated.body.data.latitude, null);
      assert.equal(updated.body.data.coordinate_status, 'missing');

      const deactivated = await agent
        .post(`${base}/facilities/${crudFacilityId}/deactivate`)
        .expect(200);
      assert.equal(deactivated.body.data.operational_status, 'inactive');
    });

    await t.test('kode fasilitas duplikat ditolak', async () => {
      const response = await agent
        .post(`${base}/facilities`)
        .send({
          facility_code: `TEST-CRUD-${stamp}`,
          name: 'Fasilitas Duplikat',
          facility_type: 'BSU',
        })
        .expect(409);
      assert.equal(response.body.error.code, 'CONFLICT');
    });

    await t.test('koordinat tidak lengkap ditolak', async () => {
      const response = await agent
        .patch(`${base}/facilities/${crudFacilityId}`)
        .send({ latitude: -6.2 })
        .expect(400);
      assert.equal(response.body.error.code, 'VALIDATION_ERROR');
    });

    await t.test('logout mencabut sesi', async () => {
      await agent.post(`${base}/auth/logout`).expect(204);
      const response = await agent.get(`${base}/auth/me`).expect(401);
      assert.equal(response.body.error.code, 'AUTH_REQUIRED');

      const { rows } = await pool.query(
        `SELECT count(*)::int AS total FROM admin_sessions
         WHERE admin_user_id = $1 AND revoked_at IS NOT NULL`,
        [admin.id],
      );
      assert.equal(rows[0].total, 1);
    });
  } finally {
    await pool.query(
      'UPDATE waste_classes SET sorting_instruction = $1, handling_instruction = $2 WHERE id = 1',
      [originalInstructions.sorting_instruction, originalInstructions.handling_instruction],
    );
    await pool.query('DELETE FROM material_mapping WHERE id = $1', [mapping.id]);
    await pool.query('DELETE FROM facility_material_prices WHERE id = $1', [price.id]);
    await pool.query('DELETE FROM facilities WHERE id = $1', [facility.id]);
    if (crudFacilityId !== null) {
      await pool.query('DELETE FROM facilities WHERE id = $1', [crudFacilityId]);
    }
    await pool.query('DELETE FROM admin_users WHERE id = $1', [admin.id]);
  }
});

test('fasilitas nonaktif tidak muncul pada rekomendasi', async () => {
  const stamp = Date.now();
  const facility = (
    await pool.query(
      `INSERT INTO facilities
         (facility_code, name, facility_type, latitude, longitude, geom,
          operational_status, price_data_status, coordinate_status)
       VALUES ($1, $2, 'BSU', -6.168, 106.758,
               ST_Transform(ST_SetSRID(ST_MakePoint(106.758, -6.168), 4326), 32748),
               'active', 'unavailable', 'inside_boundary')
       RETURNING id`,
      [`TEST-STATUS-${stamp}`, `Fasilitas Status ${stamp}`],
    )
  ).rows[0];

  try {
    await pool.query(
      `INSERT INTO facility_materials
         (facility_id, material_name, waste_class_id, acceptance_status, verification_status, source)
       VALUES ($1, $2, 11, 'accepted', 'verified', 'pengujian')`,
      [facility.id, `Material Status ${stamp}`],
    );

    const activeResponse = await request(app)
      .get('/api/v1/recommendations/facilities')
      .query({ latitude: -6.168, longitude: 106.758, waste_class_id: 11, radius: 1000, limit: 100 })
      .expect(200);
    assert.ok(activeResponse.body.data.some((item) => item.id === facility.id));

    await pool.query("UPDATE facilities SET operational_status = 'inactive' WHERE id = $1", [
      facility.id,
    ]);

    const inactiveResponse = await request(app)
      .get('/api/v1/recommendations/facilities')
      .query({ latitude: -6.168, longitude: 106.758, waste_class_id: 11, radius: 1000, limit: 100 })
      .expect(200);
    assert.ok(!inactiveResponse.body.data.some((item) => item.id === facility.id));
  } finally {
    await pool.query('DELETE FROM facilities WHERE id = $1', [facility.id]);
  }
});

test('endpoint tidak dikenal mengembalikan 404 JSON', async () => {
  const response = await request(app).get('/api/v1/tidak-ada').expect(404);
  assert.equal(response.body.error.code, 'NOT_FOUND');
});
