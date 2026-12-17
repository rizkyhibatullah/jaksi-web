import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../../config/env.js';
import { kebakaranPool } from './pool.js';
import { readCsvObjects } from '../lib/csv.js';
import { buildBatches, runStatements } from '../lib/batch.js';

const DATA_DIR = path.join(env.dataGisDir, 'kebakaran');

const POS_OFFSET_LAT = 0.0016;
const POS_OFFSET_LON_STEP = 0.0018;
const POS_OFFSET_LON_BASE = -0.0009;

function readJson(fileName, dataDir = DATA_DIR) {
  return JSON.parse(readFileSync(path.join(dataDir, fileName), 'utf8'));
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
      jarak_ke_jalan_raya_m: toNumber(row.jarak_ke_jalan_raya_m),
      jalan_raya_terdekat: String(row.jalan_raya_terdekat ?? '').trim() || null,
      akses_jalan_damkar: String(row.akses_jalan_damkar ?? '').trim() || null,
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
      kepadatan_penduduk_jiwa_km2: toNumber(row.kepadatan_penduduk_jiwa_km2),
      kategori_kepadatan: String(row.kategori_kepadatan ?? '').trim() || null,
      faktor_akses_jalan: toNumber(row.faktor_akses_jalan),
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

function buildPayload(dataDir = DATA_DIR) {
  const risiko = readJson('skema_risiko_kebakaran_standar_api.json', dataDir);
  const hotspot = readJson('hotspot_clusters_jakbar.geojson', dataDir);
  const evaluasi = readJson('ringkasan_evaluasi_dan_grafik.json', dataDir);
  const posRows = readCsvObjects(path.join(dataDir, 'pos_pemadam_aktif_jakbar_21_lokasi.csv'));
  const hidranRows = readCsvObjects(path.join(dataDir, 'rekap_hidran_jakbar_2024.csv'));
  const hidranPresisiRows = readCsvObjects(path.join(dataDir, 'titik_hidran_jakbar_presisi.csv'));
  const rekomendasiRows = readCsvObjects(path.join(dataDir, 'rekomendasi_titik_hidran_baru.csv'));
  const objekVitalRows = readCsvObjects(path.join(dataDir, 'objek_vital_jakbar.csv'));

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
  const hidranLayakDamkar = hidranPresisiRecords.filter((row) => {
    const rusak = row.kondisi.toLowerCase().includes('rusak');
    const privat = /privat|kompleks/i.test(row.kategori_akses ?? '');
    return !rusak && !privat;
  }).length;
  const hidranPrivat = hidranPresisiRecords.filter((row) =>
    /privat|kompleks/i.test(row.kategori_akses ?? ''),
  ).length;
  const hidranPerluCek = hidranPresisiRecords.filter(
    (row) => row.kategori_akses === 'Perlu Cek',
  ).length;
  const hidranTepiJalanRaya = hidranPresisiRecords.filter(
    (row) => row.akses_jalan_damkar === 'Tepi Jalan Raya',
  ).length;
  const hidranDalamGang = hidranPresisiRecords.filter(
    (row) => row.akses_jalan_damkar === 'Dalam Gang / Jalan Lingkungan',
  ).length;

  const stEval = evaluasi.st_dbscan ?? {};
  const rf3 = evaluasi.random_forest_3kelas_jakbar ?? {};
  const rfBin = evaluasi.random_forest_biner_tinggi_jakbar ?? {};
  const cakupan = evaluasi.cakupan_hidran ?? {};

  const metadata = [
    {
      kunci: 'versi_program',
      nilai: evaluasi.versi_program ?? '3.2.0',
      sumber: 'ringkasan_evaluasi_dan_grafik.json modul kebakaran Jakarta Barat v3.2',
    },
    {
      kunci: 'statistik_kejadian',
      nilai: {
        total_kejadian_jakbar_2025_2026: Math.max(226, hotspotRecords.length),
        titik_koordinat_valid_stdbscan: hotspotRecords.length,
        jumlah_klaster_hotspot: clusterCount,
        jumlah_noise: noiseCount,
        silhouette_coefficient: stEval.silhouette_coefficient ?? 0.5926,
      },
      sumber: 'Laporan ST-DBSCAN modul kebakaran Jakarta Barat v3.2',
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
      sumber: 'Laporan evaluasi Random Forest modul kebakaran Jakarta Barat v3.2',
    },
    {
      kunci: 'objek_vital_dan_road_snapping',
      nilai: evaluasi.objek_vital_dan_road_snapping ?? {},
      sumber: 'Ekstraksi objek vital OSM dan road-snapping usulan hidran modul kebakaran Jakarta Barat v3.2',
    },
    {
      kunci: 'bobot_kepadatan_penduduk',
      nilai: evaluasi.bobot_kepadatan_penduduk ?? {},
      sumber: 'Pembobotan kepadatan penduduk dan faktor akses jalan modul kebakaran Jakarta Barat v3.2',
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
        hidran_layak_damkar_dihitung: hidranLayakDamkar,
        hidran_privat_dikecualikan: hidranPrivat,
        hidran_akses_perlu_cek_dihitung: hidranPerluCek,
        hidran_tepi_jalan_raya: hidranTepiJalanRaya,
        hidran_dalam_gang_jalan_lingkungan: hidranDalamGang,
      },
      sumber: 'Rekap hidran 2024, hidran presisi OSM/Street View, usulan MCLP, objek vital OSM, dan inventaris pos pemadam',
    },
    {
      kunci: 'cakupan_radius_hidran',
      nilai: cakupan,
      sumber: 'Analisis radius hidran layak damkar 100 m dan 200 m modul kebakaran Jakarta Barat v3.2',
    },
    {
      kunci: 'evaluasi_grafik',
      nilai: evaluasi,
      sumber: 'ringkasan_evaluasi_dan_grafik.json modul kebakaran Jakarta Barat v3.2',
    },
    {
      kunci: 'provenance',
      nilai: {
        cakupan_wilayah: 'Kota Administrasi Jakarta Barat (8 Kecamatan, 56 Kelurahan)',
        periode_data: '2024 sampai 2026',
        catatan_koordinat_pos:
          'Koordinat pos pemadam adalah perkiraan berbasis centroid kelurahan, bukan lokasi asli dari sumber.',
        catatan_hidran_presisi:
          '141 titik hidran presisi berasal dari OSM dan verifikasi Street View; 103 layak damkar (tidak rusak dan bukan Kompleks/Privat), 37 hidran Kompleks/Privat dikecualikan, 53 titik masih perlu verifikasi, 1 titik rusak.',
        catatan_akses_jalan_hidran:
          '85 hidran berada di dalam gang/jalan lingkungan dan 56 hidran di tepi jalan raya; klasifikasi berasal dari road-snapping OSM.',
        catatan_objek_vital:
          `${objekVitalRecords.length} objek vital berasal dari OpenStreetMap (Overpass API); objek terdekat dipakai sebagai bobot usulan hidran.`,
        standar_radius_hidran_m: { zona_aman: 100, batas_darurat: 200 },
        aturan_hidran_dihitung:
          'Tidak rusak dan bukan Kompleks/Privat (Umum + Perlu Cek)',
        metode_rekomendasi:
          'Greedy Spatial Coverage / MCLP v3.2.0 radius 200 m dengan road-snapping, bobot objek vital, kepadatan penduduk, dan faktor akses jalan',
      },
      sumber: 'data-gis/kebakaran/README.md',
    },
  ];

  return {
    risikoRecords,
    hotspotRecords,
    hidranRecords,
    hidranPresisiRecords,
    rekomendasiRecords,
    objekVitalRecords,
    posRecords,
    metadata,
    summary: {
      clusterCount,
      noiseCount,
      totalHidran,
      hidranLayakDamkar,
      hidranPrivat,
      hidranPerluCek,
      hidranTepiJalanRaya,
      hidranDalamGang,
    },
  };
}

const RISIKO_COLUMNS = [
  'id_risiko',
  'kota_kabupaten',
  'kecamatan',
  'kelurahan',
  'latitude',
  'longitude',
  {
    column: 'geom',
    params: (row) => [row.longitude, row.latitude],
    expr: ([longitude, latitude]) => `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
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
];

const HOTSPOT_COLUMNS = [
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
    expr: ([longitude, latitude]) => `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
  },
];

const HIDRAN_REKAP_COLUMNS = ['periode_data', 'wilayah', 'kecamatan', 'kelurahan', 'jumlah_unit'];

const POS_COLUMNS = [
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
    params: (row) => (row.latitude === null ? [null, null] : [row.longitude, row.latitude]),
    expr: ([longitude, latitude]) =>
      longitude === null ? 'NULL' : `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
  },
  'koordinat_status',
];

const HIDRAN_COLUMNS = [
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
    expr: ([longitude, latitude]) => `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
  },
  'kondisi',
  'sumber_data',
  'tanggal_verifikasi',
  'jarak_ke_jalan_raya_m',
  'jalan_raya_terdekat',
  'akses_jalan_damkar',
];

const REKOMENDASI_COLUMNS = [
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
    expr: ([longitude, latitude]) => `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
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
  'kepadatan_penduduk_jiwa_km2',
  'kategori_kepadatan',
  'faktor_akses_jalan',
];

const OBJEK_VITAL_COLUMNS = [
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
    expr: ([longitude, latitude]) => `ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)`,
  },
  'sumber_data',
  'osm_id',
];

async function insertRows(client, table, columns, records) {
  await runStatements(client, buildBatches(table, columns, records));
}

async function insertRisikoRecords(client, records) {
  await insertRows(client, 'tb_risiko_kelurahan_rf', RISIKO_COLUMNS, records);
}

async function insertHotspotRecords(client, records) {
  await insertRows(client, 'tb_hotspot_stdbscan', HOTSPOT_COLUMNS, records);
}

async function insertHidranRekapRecords(client, records) {
  await insertRows(client, 'tb_rekap_hidran_2024', HIDRAN_REKAP_COLUMNS, records);
}

async function insertPosRecords(client, records) {
  await insertRows(client, 'tb_pos_pemadam_aktif', POS_COLUMNS, records);
}

async function insertHidranRecords(client, records) {
  await insertRows(client, 'tb_titik_hidran_presisi', HIDRAN_COLUMNS, records);
}

async function insertRekomendasiRecords(client, records) {
  await insertRows(client, 'tb_rekomendasi_hidran_baru', REKOMENDASI_COLUMNS, records);
}

async function insertObjekVitalRecords(client, records) {
  await insertRows(client, 'tb_objek_vital_jakbar', OBJEK_VITAL_COLUMNS, records);
}

async function upsertMetadata(client, metadata) {
  for (const row of metadata) {
    await client.query(
      `INSERT INTO tb_kebakaran_metadata (kunci, nilai, sumber)
       VALUES ($1, $2::jsonb, $3)
       ON CONFLICT (kunci) DO UPDATE
       SET nilai = EXCLUDED.nilai, sumber = EXCLUDED.sumber, updated_at = now()`,
      [row.kunci, JSON.stringify(row.nilai), row.sumber],
    );
  }
}

async function updateHidranRoadAccess(client, records) {
  let updated = 0;
  for (const row of records) {
    const result = await client.query(
      `UPDATE tb_titik_hidran_presisi
       SET jarak_ke_jalan_raya_m = $2,
           jalan_raya_terdekat = $3,
           akses_jalan_damkar = $4,
           updated_at = now()
       WHERE id_hidran = $1`,
      [row.id_hidran, row.jarak_ke_jalan_raya_m, row.jalan_raya_terdekat, row.akses_jalan_damkar],
    );
    updated += result.rowCount;
  }
  return updated;
}

async function replaceModelDerivedTables(client, payload) {
  await client.query('DELETE FROM tb_risiko_kelurahan_rf');
  await insertRisikoRecords(client, payload.risikoRecords);
  await client.query('DELETE FROM tb_hotspot_stdbscan');
  await insertHotspotRecords(client, payload.hotspotRecords);
  await client.query('DELETE FROM tb_rekomendasi_hidran_baru');
  await insertRekomendasiRecords(client, payload.rekomendasiRecords);
  await client.query('DELETE FROM tb_objek_vital_jakbar');
  await insertObjekVitalRecords(client, payload.objekVitalRecords);
}

async function markKejadianDimodelkan(client, ids) {
  if (!Array.isArray(ids) || ids.length === 0) {
    return 0;
  }
  const { rowCount } = await client.query(
    `UPDATE tb_kejadian_kebakaran_input
     SET sudah_dimodelkan = TRUE,
         dimodelkan_pada = now(),
         updated_at = now()
     WHERE id_kejadian = ANY($1::varchar[])
       AND sudah_dimodelkan = FALSE`,
    [ids],
  );
  return rowCount;
}

export async function refreshKebakaranModelOutputs({
  dataDir = DATA_DIR,
  modeledKejadianIds = [],
} = {}) {
  const payload = buildPayload(dataDir);
  const client = await kebakaranPool.connect();
  try {
    await client.query('BEGIN');
    await replaceModelDerivedTables(client, payload);
    const hidranDiperbarui = await updateHidranRoadAccess(client, payload.hidranPresisiRecords);
    await upsertMetadata(client, payload.metadata);
    const kejadianDitandai = await markKejadianDimodelkan(client, modeledKejadianIds);
    await client.query('COMMIT');
    return {
      ...payload.summary,
      hidranDiperbarui,
      kejadianDitandai,
      metadataDiperbarui: payload.metadata.length,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  const payload = buildPayload();
  const {
    risikoRecords,
    hotspotRecords,
    hidranRecords,
    hidranPresisiRecords,
    rekomendasiRecords,
    objekVitalRecords,
    posRecords,
    metadata,
    summary,
  } = payload;
  const { clusterCount, noiseCount, totalHidran } = summary;

  const client = await kebakaranPool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `TRUNCATE tb_kebakaran_metadata, tb_risiko_kelurahan_rf, tb_hotspot_stdbscan,
         tb_rekap_hidran_2024, tb_pos_pemadam_aktif, tb_titik_hidran_presisi,
         tb_rekomendasi_hidran_baru, tb_objek_vital_jakbar,
         tb_kejadian_kebakaran_input RESTART IDENTITY`,
    );

    await insertRisikoRecords(client, risikoRecords);

    await insertHotspotRecords(client, hotspotRecords);
    await insertHidranRekapRecords(client, hidranRecords);

    await insertPosRecords(client, posRecords);

    await insertHidranRecords(client, hidranPresisiRecords);
    await insertRekomendasiRecords(client, rekomendasiRecords);
    await insertObjekVitalRecords(client, objekVitalRecords);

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

    await upsertMetadata(client, metadata);

    await client.query('COMMIT');

    console.log('Data kebakaran diimpor:');
    console.log(`- ${risikoRecords.length} kelurahan risiko`);
    console.log(`- ${hotspotRecords.length} titik hotspot (${clusterCount} klaster, ${noiseCount} noise)`);
    console.log(`- ${hidranRecords.length} baris rekap hidran (${totalHidran} unit)`);
    console.log(`- ${hidranPresisiRecords.length} titik hidran presisi`);
    console.log(
      `- ${summary.hidranLayakDamkar} hidran layak damkar, ${summary.hidranPrivat} hidran Kompleks/Privat dikecualikan, ${summary.hidranPerluCek} perlu verifikasi`,
    );
    console.log(
      `- akses jalan: ${summary.hidranTepiJalanRaya} tepi jalan raya, ${summary.hidranDalamGang} dalam gang/jalan lingkungan`,
    );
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

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
