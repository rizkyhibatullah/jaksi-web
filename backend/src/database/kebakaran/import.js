import { readFileSync } from 'node:fs';
import path from 'node:path';
import { env } from '../../config/env.js';
import { kebakaranPool } from './pool.js';
import { readCsvObjects } from '../lib/csv.js';
import { buildBatches, runStatements } from '../lib/batch.js';

const DATA_DIR = path.join(env.dataGisDir, 'kebakaran');

const POS_OFFSET_LAT = 0.0016;
const POS_OFFSET_LON_STEP = 0.0018;
const POS_OFFSET_LON_BASE = -0.0009;

function readJson(fileName) {
  return JSON.parse(readFileSync(path.join(DATA_DIR, fileName), 'utf8'));
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toInt(value) {
  const parsed = toNumber(value);
  return parsed === null ? null : Math.trunc(parsed);
}

function titleCase(value) {
  return String(value)
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function wilayahKey(kecamatan, kelurahan) {
  return `${String(kecamatan).trim().toUpperCase()}|${String(kelurahan).trim().toUpperCase()}`;
}

function buildPosRecords(rows, centroidByWilayah) {
  const counter = new Map();
  return rows.map((row) => {
    const kecamatan = String(row.kecamatan ?? '').trim().toUpperCase();
    const kelurahan = String(row.kelurahan ?? '').trim().toUpperCase();
    const centroid = centroidByWilayah.get(wilayahKey(kecamatan, kelurahan));
    const order = counter.get(kelurahan) ?? 0;
    counter.set(kelurahan, order + 1);

    let latitude = null;
    let longitude = null;
    let status = 'missing';
    if (centroid) {
      latitude = centroid.latitude + POS_OFFSET_LAT;
      longitude = centroid.longitude + order * POS_OFFSET_LON_STEP + POS_OFFSET_LON_BASE;
      status = 'approx_centroid';
    }

    const namaBangunan = String(row.nama_bangunan ?? '').trim();
    return {
      periode_data: toInt(row.periode_data),
      kode_pos_damkar: row.kode || null,
      wilayah: row.wilayah || null,
      nama_sektor: row.nama_sektor || null,
      kecamatan,
      kelurahan,
      nama_bangunan:
        namaBangunan.toUpperCase() === 'BELUM TERSEDIA'
          ? `Pos Pemadam ${titleCase(kelurahan)}`
          : namaBangunan || null,
      peruntukan: row.peruntukan || null,
      status_jaga: row.status || null,
      alamat_lengkap: row.alamat_lengkap || null,
      latitude,
      longitude,
      koordinat_status: status,
    };
  });
}

function buildHidranPresisiRecords(rows) {
  return rows.map((row) => {
    const latitude = toNumber(row.latitude);
    const longitude = toNumber(row.longitude);
    if (latitude === null || longitude === null) {
      throw new Error(`Koordinat hidran ${row.id_hidran} tidak valid.`);
    }
    return {
      id_hidran: String(row.id_hidran ?? '').trim(),
      kecamatan: String(row.kecamatan ?? '').trim().toUpperCase(),
      kelurahan: String(row.kelurahan ?? '').trim().toUpperCase(),
      nama_lokasi: String(row.nama_lokasi ?? '').trim(),
      alamat: String(row.alamat ?? '').trim() || null,
      tipe_hidran: String(row.tipe_hidran ?? '').trim() || null,
      kategori_akses: String(row.kategori_akses ?? '').trim() || null,
      latitude,
      longitude,
      kondisi: String(row.kondisi ?? '').trim(),
      sumber_data: String(row.sumber_data ?? '').trim() || null,
      tanggal_verifikasi: String(row.tanggal_verifikasi ?? '').trim() || null,
    };
  });
}

function buildRekomendasiRecords(rows) {
  return rows.map((row) => {
    const latitude = toNumber(row.latitude);
    const longitude = toNumber(row.longitude);
    if (latitude === null || longitude === null) {
      throw new Error(`Koordinat rekomendasi ${row.id_rekomendasi} tidak valid.`);
    }
    const peringkat = toInt(row.peringkat_prioritas);
    if (peringkat === null) {
      throw new Error(`Peringkat rekomendasi ${row.id_rekomendasi} tidak valid.`);
    }
    return {
      id_rekomendasi: String(row.id_rekomendasi ?? '').trim(),
      peringkat_prioritas: peringkat,
      kecamatan: String(row.kecamatan ?? '').trim().toUpperCase(),
      kelurahan: String(row.kelurahan ?? '').trim().toUpperCase(),
      alamat_referensi: String(row.alamat_referensi ?? '').trim() || null,
      latitude,
      longitude,
      latitude_pusat_permukiman: toNumber(row.latitude_pusat_permukiman),
      longitude_pusat_permukiman: toNumber(row.longitude_pusat_permukiman),
      nama_jalan_utama: String(row.nama_jalan_utama ?? '').trim() || null,
      kelas_jalan_utama: String(row.kelas_jalan_utama ?? '').trim() || null,
      jarak_permukiman_ke_jalan_m: toNumber(row.jarak_permukiman_ke_jalan_m),
      objek_vital_terdekat: String(row.objek_vital_terdekat ?? '').trim() || null,
      kategori_objek_vital_terdekat:
        String(row.kategori_objek_vital_terdekat ?? '').trim() || null,
      jarak_objek_vital_m: toNumber(row.jarak_objek_vital_m),
      jumlah_objek_vital_300m: toInt(row.jumlah_objek_vital_300m),
      titik_api_tercakup_200m: toInt(row.titik_api_tercakup_200m) ?? 0,
      titik_api_tercakup_100m: toInt(row.titik_api_tercakup_100m) ?? 0,
      jarak_hidran_eksisting_m: toNumber(row.jarak_hidran_eksisting_m),
      klaster_st_dbscan: String(row.klaster_st_dbscan ?? '').trim() || null,
      kelas_risiko_kelurahan: String(row.kelas_risiko_kelurahan ?? '').trim() || null,
      jumlah_hidran_rekap_2024: toInt(row.jumlah_hidran_rekap_2024),
      skor_urgensi_mentah: toNumber(row.skor_urgensi_mentah),
      skor_urgensi_100: toNumber(row.skor_urgensi_100),
      alasan_rekomendasi: String(row.alasan_rekomendasi ?? '').trim() || null,
    };
  });
}

function buildObjekVitalRecords(rows) {
  return rows.map((row) => {
    const latitude = toNumber(row.latitude);
    const longitude = toNumber(row.longitude);
    if (latitude === null || longitude === null) {
      throw new Error(`Koordinat objek vital ${row.id_objek} tidak valid.`);
    }
    const idObjek = String(row.id_objek ?? '').trim();
    if (!idObjek) {
      throw new Error('Objek vital tanpa id_objek ditemukan.');
    }
    return {
      id_objek: idObjek,
      kecamatan: String(row.kecamatan ?? '').trim().toUpperCase(),
      kelurahan: String(row.kelurahan ?? '').trim().toUpperCase(),
      nama_objek: String(row.nama_objek ?? '').trim(),
      kategori_objek: String(row.kategori_objek ?? '').trim(),
      subkategori_osm: String(row.subkategori_osm ?? '').trim() || null,
      alamat: String(row.alamat ?? '').trim() || null,
      latitude,
      longitude,
      sumber_data: String(row.sumber_data ?? '').trim() || null,
      osm_id: String(row.osm_id ?? '').trim() || null,
    };
  });
}

async function main() {
  const risiko = readJson('skema_risiko_kebakaran_standar_api.json');
  const hotspot = readJson('hotspot_clusters_jakbar.geojson');
  const evaluasi = readJson('ringkasan_evaluasi_dan_grafik.json');
  const posRows = readCsvObjects(path.join(DATA_DIR, 'pos_pemadam_aktif_jakbar_21_lokasi.csv'));
  const hidranRows = readCsvObjects(path.join(DATA_DIR, 'rekap_hidran_jakbar_2024.csv'));
  const hidranPresisiRows = readCsvObjects(path.join(DATA_DIR, 'titik_hidran_jakbar_presisi.csv'));
  const rekomendasiRows = readCsvObjects(path.join(DATA_DIR, 'rekomendasi_titik_hidran_baru.csv'));
  const objekVitalRows = readCsvObjects(path.join(DATA_DIR, 'objek_vital_jakbar.csv'));

  const centroidByWilayah = new Map();
  const risikoRecords = risiko.map((item) => {
    const kecamatan = String(item.wilayah.kecamatan).trim().toUpperCase();
    const kelurahan = String(item.wilayah.kelurahan).trim().toUpperCase();
    const latitude = Number(item.koordinat.latitude);
    const longitude = Number(item.koordinat.longitude);
    centroidByWilayah.set(wilayahKey(kecamatan, kelurahan), { latitude, longitude });

    return {
      id_risiko: item.id,
      kota_kabupaten: item.wilayah.kota_kabupaten,
      kecamatan,
      kelurahan,
      latitude,
      longitude,
      periode_data: item.waktu ?? null,
      probabilitas_risiko_tinggi: toNumber(item.skor.probabilitas_risiko_tinggi),
      skor_risiko_komposit: toNumber(item.skor.skor_risiko_komposit),
      kategori_kerawanan: item.skor.kategori_kerawanan,
      kelas_empiris_aktual: item.skor.kelas_empiris_aktual ?? null,
      frekuensi_kebakaran_2025_2026: toInt(item.skor.frekuensi_kebakaran_2025_2026),
      kasus_korsleting_listrik: toInt(item.skor.kasus_korsleting_listrik),
      jumlah_hidran_2024: toInt(item.skor.jumlah_hidran_2024),
      jumlah_hidran_presisi_terpetakan: toInt(item.skor.jumlah_hidran_presisi_terpetakan),
      titik_api_di_luar_radius_200m: toInt(item.skor.titik_api_di_luar_radius_200m),
      rata_jarak_hidran_m: toNumber(item.skor.rata_jarak_hidran_m),
      usulan_hidran_baru: toInt(item.skor.usulan_hidran_baru),
      rekomendasi_pencegahan: JSON.stringify(item.rekomendasi_pencegahan ?? []),
      status_validasi: item.status_validasi ?? null,
      batasan_operasional: item.batasan ?? null,
    };
  });

  const hotspotRecords = hotspot.features.map((feature) => {
    const [longitude, latitude] = feature.geometry.coordinates;
    const properties = feature.properties;
    return {
      id_kejadian: properties.id_kejadian,
      periode_data: toInt(properties.periode_data),
      bulan: toInt(properties.bulan),
      kecamatan: properties.kecamatan || null,
      kelurahan: properties.kelurahan || null,
      alamat: properties.alamat || null,
      penyebab_bencana: properties.penyebab_bencana || null,
      cluster_id: toInt(properties.cluster_id),
      status_klaster: properties.status_klaster || null,
      jarak_hidran_terdekat_m: toNumber(properties.jarak_hidran_terdekat_m),
      id_hidran_terdekat: properties.id_hidran_terdekat || null,
      status_jangkauan_hidran: properties.status_jangkauan_hidran || null,
      latitude,
      longitude,
    };
  });

  const hidranRecords = hidranRows.map((row) => ({
    periode_data: toInt(row.periode_data),
    wilayah: row.wilayah || null,
    kecamatan: String(row.kecamatan ?? '').trim().toUpperCase(),
    kelurahan: String(row.kelurahan ?? '').trim().toUpperCase(),
    jumlah_unit: toInt(row.jumlah) ?? 0,
  }));

  const hidranPresisiRecords = buildHidranPresisiRecords(hidranPresisiRows);
  const rekomendasiRecords = buildRekomendasiRecords(rekomendasiRows);
  const objekVitalRecords = buildObjekVitalRecords(objekVitalRows);
  const posRecords = buildPosRecords(posRows, centroidByWilayah);

  const totalHidran = hidranRecords.reduce((sum, row) => sum + row.jumlah_unit, 0);
  const clusterCount = new Set(
    hotspotRecords.filter((row) => row.cluster_id !== -1).map((row) => row.cluster_id),
  ).size;
  const noiseCount = hotspotRecords.filter((row) => row.cluster_id === -1).length;
  const hidranPresisiRusak = hidranPresisiRecords.filter((row) =>
    row.kondisi.toLowerCase().includes('rusak'),
  ).length;
  const hidranPresisiAktif = hidranPresisiRecords.filter((row) => row.kondisi === 'Aktif').length;
  const hidranPresisiPerluVerifikasi = hidranPresisiRecords.filter(
    (row) => row.kondisi === 'Perlu Verifikasi',
  ).length;

  const stEval = evaluasi.st_dbscan ?? {};
  const rf3 = evaluasi.random_forest_3kelas_jakbar ?? {};
  const rfBin = evaluasi.random_forest_biner_tinggi_jakbar ?? {};
  const cakupan = evaluasi.cakupan_hidran ?? {};

  const metadata = [
    {
      kunci: 'statistik_kejadian',
      nilai: {
        total_kejadian_jakbar_2025_2026: 226,
        titik_koordinat_valid_stdbscan: hotspotRecords.length,
        jumlah_klaster_hotspot: clusterCount,
        jumlah_noise: noiseCount,
        silhouette_coefficient: stEval.silhouette_coefficient ?? 0.5926,
      },
      sumber: 'Laporan ST-DBSCAN modul kebakaran Jakarta Barat v3.1',
    },
    {
      kunci: 'evaluasi_random_forest',
      nilai: {
        roc_auc: rf3.roc_auc_ovr_weighted ?? 0.7289,
        f1_score: rf3.f1_weighted ?? 0.4914,
        precision: rf3.precision_weighted ?? 0.535,
        recall: rf3.recall_weighted ?? 0.5,
        weighted_cohens_kappa: rf3.weighted_kappa ?? 0.4828,
        biner_risiko_tinggi: {
          roc_auc: rfBin.roc_auc ?? 0.7603,
          f1_score: rfBin.f1_weighted ?? 0.7381,
          precision: rfBin.precision_weighted ?? null,
          recall: rfBin.recall_weighted ?? null,
        },
        metodologi: '5-Fold Stratified CV Pipeline Bebas Target Leakage',
      },
      sumber: 'Laporan evaluasi Random Forest modul kebakaran Jakarta Barat v3.1',
    },
    {
      kunci: 'objek_vital_dan_road_snapping',
      nilai: evaluasi.objek_vital_dan_road_snapping ?? {},
      sumber: 'Ekstraksi objek vital OSM dan road-snapping usulan hidran modul kebakaran Jakarta Barat v3.1',
    },
    {
      kunci: 'infrastruktur_mitigasi',
      nilai: {
        total_hidran_2024: totalHidran,
        total_hidran_presisi_terpetakan: hidranPresisiRecords.length,
        hidran_presisi_aktif: hidranPresisiAktif,
        hidran_presisi_rusak: hidranPresisiRusak,
        hidran_presisi_belum_verifikasi: hidranPresisiPerluVerifikasi,
        usulan_hidran_baru_mclp: rekomendasiRecords.length,
        pos_pemadam_aktif: posRecords.length,
        total_objek_vital_terpetakan: objekVitalRecords.length,
      },
      sumber: 'Rekap hidran 2024, hidran presisi OSM/Street View, usulan MCLP, objek vital OSM, dan inventaris pos pemadam',
    },
    {
      kunci: 'cakupan_radius_hidran',
      nilai: cakupan,
      sumber: 'Analisis radius hidran aktif 100 m dan 200 m modul kebakaran Jakarta Barat v3.1',
    },
    {
      kunci: 'evaluasi_grafik',
      nilai: evaluasi,
      sumber: 'ringkasan_evaluasi_dan_grafik.json modul kebakaran Jakarta Barat v3.1',
    },
    {
      kunci: 'provenance',
      nilai: {
        cakupan_wilayah: 'Kota Administrasi Jakarta Barat (8 Kecamatan, 56 Kelurahan)',
        periode_data: '2024 sampai 2026',
        catatan_koordinat_pos:
          'Koordinat pos pemadam adalah perkiraan berbasis centroid kelurahan, bukan lokasi asli dari sumber.',
        catatan_hidran_presisi:
          '141 titik hidran presisi berasal dari OSM dan verifikasi Street View; 53 titik masih perlu verifikasi, 1 titik rusak.',
        catatan_objek_vital:
          `${objekVitalRecords.length} objek vital berasal dari OpenStreetMap (Overpass API); objek terdekat dipakai sebagai bobot usulan hidran.`,
        standar_radius_hidran_m: { zona_aman: 100, batas_darurat: 200 },
        metode_rekomendasi:
          'Greedy Spatial Coverage / MCLP v3.1.0 radius 200 m dengan road-snapping dan bobot objek vital',
      },
      sumber: 'data-gis/kebakaran/README.md',
    },
  ];

  const client = await kebakaranPool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `TRUNCATE tb_kebakaran_metadata, tb_risiko_kelurahan_rf, tb_hotspot_stdbscan,
         tb_rekap_hidran_2024, tb_pos_pemadam_aktif, tb_titik_hidran_presisi,
         tb_rekomendasi_hidran_baru, tb_objek_vital_jakbar RESTART IDENTITY`,
    );

    await runStatements(
      client,
      buildBatches(
        'tb_risiko_kelurahan_rf',
        [
          'id_risiko',
          'kota_kabupaten',
          'kecamatan',
          'kelurahan',
          'latitude',
          'longitude',
          {
            column: 'geom',
            params: (row) => [row.longitude, row.latitude],
            expr: ([longitude, latitude]) =>
              `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
          },
          'periode_data',
          'probabilitas_risiko_tinggi',
          'skor_risiko_komposit',
          'kategori_kerawanan',
          'kelas_empiris_aktual',
          'frekuensi_kebakaran_2025_2026',
          'kasus_korsleting_listrik',
          'jumlah_hidran_2024',
          'jumlah_hidran_presisi_terpetakan',
          'titik_api_di_luar_radius_200m',
          'rata_jarak_hidran_m',
          'usulan_hidran_baru',
          {
            column: 'rekomendasi_pencegahan',
            params: (row) => [row.rekomendasi_pencegahan],
            expr: ([value]) => `${value}::jsonb`,
          },
          'status_validasi',
          'batasan_operasional',
        ],
        risikoRecords,
      ),
    );

    await runStatements(
      client,
      buildBatches(
        'tb_hotspot_stdbscan',
        [
          'id_kejadian',
          'periode_data',
          'bulan',
          'kecamatan',
          'kelurahan',
          'alamat',
          'penyebab_bencana',
          'cluster_id',
          'status_klaster',
          'jarak_hidran_terdekat_m',
          'id_hidran_terdekat',
          'status_jangkauan_hidran',
          'latitude',
          'longitude',
          {
            column: 'geom',
            params: (row) => [row.longitude, row.latitude],
            expr: ([longitude, latitude]) =>
              `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
          },
        ],
        hotspotRecords,
      ),
    );

    await runStatements(
      client,
      buildBatches(
        'tb_rekap_hidran_2024',
        ['periode_data', 'wilayah', 'kecamatan', 'kelurahan', 'jumlah_unit'],
        hidranRecords,
      ),
    );

    await runStatements(
      client,
      buildBatches(
        'tb_pos_pemadam_aktif',
        [
          'periode_data',
          'kode_pos_damkar',
          'wilayah',
          'nama_sektor',
          'kecamatan',
          'kelurahan',
          'nama_bangunan',
          'peruntukan',
          'status_jaga',
          'alamat_lengkap',
          {
            column: 'latitude_perkiraan',
            params: (row) => [row.latitude],
            expr: ([latitude]) => latitude,
          },
          {
            column: 'longitude_perkiraan',
            params: (row) => [row.longitude],
            expr: ([longitude]) => longitude,
          },
          {
            column: 'geom',
            params: (row) =>
              row.latitude === null ? [null, null] : [row.longitude, row.latitude],
            expr: ([longitude, latitude]) =>
              longitude === null
                ? 'NULL'
                : `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
          },
          'koordinat_status',
        ],
        posRecords,
      ),
    );

    await runStatements(
      client,
      buildBatches(
        'tb_titik_hidran_presisi',
        [
          'id_hidran',
          'kecamatan',
          'kelurahan',
          'nama_lokasi',
          'alamat',
          'tipe_hidran',
          'kategori_akses',
          'latitude',
          'longitude',
          {
            column: 'geom',
            params: (row) => [row.longitude, row.latitude],
            expr: ([longitude, latitude]) =>
              `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
          },
          'kondisi',
          'sumber_data',
          'tanggal_verifikasi',
        ],
        hidranPresisiRecords,
      ),
    );

    await runStatements(
      client,
      buildBatches(
        'tb_rekomendasi_hidran_baru',
        [
          'id_rekomendasi',
          'peringkat_prioritas',
          'kecamatan',
          'kelurahan',
          'alamat_referensi',
          'latitude',
          'longitude',
          {
            column: 'geom',
            params: (row) => [row.longitude, row.latitude],
            expr: ([longitude, latitude]) =>
              `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
          },
          'titik_api_tercakup_200m',
          'titik_api_tercakup_100m',
          'jarak_hidran_eksisting_m',
          'klaster_st_dbscan',
          'kelas_risiko_kelurahan',
          'jumlah_hidran_rekap_2024',
          'skor_urgensi_mentah',
          'skor_urgensi_100',
          'alasan_rekomendasi',
          'latitude_pusat_permukiman',
          'longitude_pusat_permukiman',
          'nama_jalan_utama',
          'kelas_jalan_utama',
          'jarak_permukiman_ke_jalan_m',
          'objek_vital_terdekat',
          'kategori_objek_vital_terdekat',
          'jarak_objek_vital_m',
          'jumlah_objek_vital_300m',
        ],
        rekomendasiRecords,
      ),
    );

    await runStatements(
      client,
      buildBatches(
        'tb_objek_vital_jakbar',
        [
          'id_objek',
          'kecamatan',
          'kelurahan',
          'nama_objek',
          'kategori_objek',
          'subkategori_osm',
          'alamat',
          'latitude',
          'longitude',
          {
            column: 'geom',
            params: (row) => [row.longitude, row.latitude],
            expr: ([longitude, latitude]) =>
              `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
          },
          'sumber_data',
          'osm_id',
        ],
        objekVitalRecords,
      ),
    );

    await client.query(`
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

    await runStatements(
      client,
      buildBatches(
        'tb_kebakaran_metadata',
        [
          'kunci',
          {
            column: 'nilai',
            params: (row) => [JSON.stringify(row.nilai)],
            expr: ([value]) => `${value}::jsonb`,
          },
          'sumber',
        ],
        metadata,
      ),
    );

    await client.query('COMMIT');

    console.log('Data kebakaran diimpor:');
    console.log(`- ${risikoRecords.length} kelurahan risiko`);
    console.log(`- ${hotspotRecords.length} titik hotspot (${clusterCount} klaster, ${noiseCount} noise)`);
    console.log(`- ${hidranRecords.length} baris rekap hidran (${totalHidran} unit)`);
    console.log(`- ${hidranPresisiRecords.length} titik hidran presisi`);
    console.log(`- ${rekomendasiRecords.length} usulan hidran baru (road-snapped)`);
    console.log(`- ${objekVitalRecords.length} objek vital`);
    console.log(`- ${posRecords.length} pos pemadam aktif`);
    const approx = posRecords.filter((row) => row.koordinat_status === 'approx_centroid').length;
    console.log(`- ${approx} pos memakai koordinat perkiraan, ${posRecords.length - approx} tanpa koordinat`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await kebakaranPool.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
