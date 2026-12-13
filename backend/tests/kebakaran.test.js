import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { kebakaranPool } from '../src/database/kebakaran/pool.js';

const app = createApp();

test('ringkasan eksekutif mengembalikan agregat database kebakaran', async () => {
  const response = await request(app).get('/api/v1/kebakaran/ringkasan-eksekutif').expect(200);
  const { data } = response.body;

  assert.equal(data.ringkasan.total_kelurahan, 56);
  assert.equal(data.ringkasan.total_hotspot, 225);
  assert.equal(data.ringkasan.hotspot_klaster, 130);
  assert.equal(data.ringkasan.hotspot_noise, 95);
  assert.equal(data.ringkasan.total_pos_pemadam, 21);
  assert.equal(data.ringkasan.total_hidran_unit, 91);
  assert.equal(data.ringkasan.total_hidran_presisi, 141);
  assert.equal(data.ringkasan.hidran_presisi_aktif, 87);
  assert.equal(data.ringkasan.hidran_presisi_rusak, 1);
  assert.equal(data.ringkasan.hidran_presisi_perlu_verifikasi, 53);
  assert.equal(data.ringkasan.total_usulan_hidran_baru, 20);
  assert.equal(data.ringkasan.total_objek_vital, 497);
  assert.equal(data.ringkasan.total_blind_spot_200m, 200);
  assert.equal(data.objek_vital_dan_road_snapping.total_objek_vital, 497);
  assert.equal(data.objek_vital_dan_road_snapping.usulan_mencakup_objek_vital_300m, 11);
  assert.equal(data.infrastruktur_mitigasi.total_objek_vital_terpetakan, 497);
  assert.equal(data.ringkasan.distribusi_kategori.Tinggi, 20);
  assert.equal(data.ringkasan.distribusi_kategori.Sedang, 12);
  assert.equal(data.ringkasan.distribusi_kategori.Rendah, 24);
  assert.equal(data.ringkasan.distribusi_kategori.Tinggi + data.ringkasan.distribusi_kategori.Sedang + data.ringkasan.distribusi_kategori.Rendah, 56);
  assert.equal(data.cakupan_radius_hidran.kejadian_aman_100m, 12);
  assert.equal(data.cakupan_radius_hidran.kejadian_darurat_200m, 13);
  assert.equal(data.cakupan_radius_hidran.kejadian_blind_spot_gt200m, 200);
  assert.equal(data.kecamatan.length, 8);
  assert.equal(data.metadata.statistik_kejadian.nilai.jumlah_klaster_hotspot, 4);
});

test('risiko kelurahan dapat difilter kategori dan kecamatan', async () => {
  const all = await request(app).get('/api/v1/kebakaran/risiko-kelurahan').expect(200);
  assert.equal(all.body.meta.total, 56);
  assert.equal(all.body.data.length, 56);
  assert.ok(Number.isFinite(all.body.data[0].skor_risiko_komposit));
  assert.ok('kelas_empiris_aktual' in all.body.data[0]);
  assert.ok('titik_api_di_luar_radius_200m' in all.body.data[0]);

  const tinggi = await request(app)
    .get('/api/v1/kebakaran/risiko-kelurahan?kategori=Tinggi')
    .expect(200);
  assert.ok(tinggi.body.data.length > 0);
  assert.ok(tinggi.body.data.every((row) => row.kategori_kerawanan === 'Tinggi'));

  const cengkareng = await request(app)
    .get('/api/v1/kebakaran/risiko-kelurahan?kecamatan=cengkareng')
    .expect(200);
  assert.ok(cengkareng.body.data.length > 0);
  assert.ok(cengkareng.body.data.every((row) => row.kecamatan === 'CENGKARENG'));

  await request(app).get('/api/v1/kebakaran/risiko-kelurahan?kategori=Ekstrem').expect(400);
});

test('hotspot dapat difilter hanya klaster aktif', async () => {
  const all = await request(app).get('/api/v1/kebakaran/hotspot-stdbscan').expect(200);
  assert.equal(all.body.meta.total, 225);
  assert.equal(all.body.meta.jumlah_klaster, 4);
  assert.equal(all.body.meta.jumlah_titik_klaster, 130);
  assert.equal(all.body.meta.jumlah_noise, 95);

  const aktif = await request(app)
    .get('/api/v1/kebakaran/hotspot-stdbscan?hanya_klaster_aktif=true')
    .expect(200);
  assert.equal(aktif.body.meta.total, 130);
  assert.equal(aktif.body.meta.jumlah_klaster, 4);
  assert.equal(aktif.body.meta.jumlah_titik_klaster, 130);
  assert.equal(aktif.body.meta.jumlah_noise, 0);
  assert.ok(aktif.body.data.every((row) => row.cluster_id !== -1));

  const klasterSatu = await request(app)
    .get('/api/v1/kebakaran/hotspot-stdbscan?cluster_id=1')
    .expect(200);
  assert.equal(klasterSatu.body.meta.total, 65);
  assert.equal(klasterSatu.body.meta.jumlah_klaster, 1);
  assert.equal(klasterSatu.body.meta.jumlah_titik_klaster, 65);
  assert.ok(klasterSatu.body.data.every((row) => row.cluster_id === 1));

  const blindSpot = await request(app)
    .get('/api/v1/kebakaran/hotspot-stdbscan?hanya_blind_spot=true')
    .expect(200);
  assert.equal(blindSpot.body.meta.total, 200);
  assert.ok(
    blindSpot.body.data.every(
      (row) => row.jarak_hidran_terdekat_m === null || row.jarak_hidran_terdekat_m > 200,
    ),
  );
  assert.ok('status_jangkauan_hidran' in blindSpot.body.data[0]);
});

test('pos pemadam dan hidran mengembalikan data hasil import', async () => {
  const pos = await request(app).get('/api/v1/kebakaran/pos-pemadam').expect(200);
  assert.equal(pos.body.meta.total, 21);
  assert.ok(pos.body.data.every((row) => row.koordinat_status === 'approx_centroid'));
  assert.ok(pos.body.data.every((row) => Number.isFinite(row.latitude)));

  const hidran = await request(app).get('/api/v1/kebakaran/hidran').expect(200);
  assert.equal(hidran.body.meta.total, 34);
  assert.equal(
    hidran.body.data.reduce((sum, row) => sum + row.jumlah_unit, 0),
    91,
  );
});

test('objek vital dapat difilter dan dikembalikan sebagai GeoJSON', async () => {
  const all = await request(app).get('/api/v1/kebakaran/objek-vital').expect(200);
  assert.equal(all.body.meta.total, 497);
  assert.equal(all.body.meta.ringkasan_kategori['Gedung Pemerintahan'], 477);
  assert.equal(all.body.meta.ringkasan_kategori['Cagar Budaya / Bersejarah'], 20);
  assert.equal(all.body.data.length, 497);
  assert.ok(all.body.data.every((row) => Number.isFinite(row.latitude)));
  assert.ok(all.body.data.every((row) => row.id_objek && row.nama_objek));

  const cagarBudaya = await request(app)
    .get('/api/v1/kebakaran/objek-vital?kategori_objek=cagar%20budaya')
    .expect(200);
  assert.equal(cagarBudaya.body.meta.total, 20);
  assert.ok(
    cagarBudaya.body.data.every((row) => row.kategori_objek === 'Cagar Budaya / Bersejarah'),
  );

  const tambora = await request(app)
    .get('/api/v1/kebakaran/objek-vital?kecamatan=tambora')
    .expect(200);
  assert.equal(tambora.body.meta.total, 91);
  assert.ok(tambora.body.data.every((row) => row.kecamatan === 'TAMBORA'));

  const geojson = await request(app)
    .get('/api/v1/kebakaran/objek-vital?format_geojson=true')
    .expect(200);
  assert.equal(geojson.body.data.type, 'FeatureCollection');
  assert.equal(geojson.body.data.features.length, 497);
});

test('analisis jarak mitigasi mengembalikan jarak garis lurus', async () => {
  const response = await request(app)
    .get('/api/v1/kebakaran/analisis-jarak-mitigasi')
    .expect(200);
  assert.equal(response.body.meta.total, 56);
  assert.ok(response.body.data.every((row) => Number.isFinite(row.jarak_ke_pos_meter)));
  assert.ok(response.body.data.every((row) => row.pos_koordinat_status === 'approx_centroid'));
  assert.ok('titik_api_di_luar_radius_200m' in response.body.data[0]);
  assert.ok('usulan_hidran_baru' in response.body.data[0]);
});

test.after(async () => {
  await kebakaranPool.end();
});
