import { env } from '../../config/env.js';
import { kebakaranPool } from './pool.js';

const EXPECTED = {
  risiko: 56,
  risikoTinggi: 20,
  risikoSedang: 12,
  risikoRendah: 24,
  hotspot: 225,
  noise: 95,
  blindSpot: 202,
  aman: 11,
  darurat: 12,
  hidran: 34,
  hidranUnit: 91,
  hidranPresisi: 141,
  hidranPresisiAktif: 87,
  hidranPresisiPerluVerifikasi: 53,
  hidranPresisiRusak: 1,
  hidranLayakDamkar: 103,
  hidranPrivat: 37,
  hidranPerluCek: 53,
  hidranTepiJalanRaya: 56,
  hidranDalamGang: 85,
  rekomendasi: 20,
  pos: 21,
  objekVital: 166,
  objekVitalPemerintahan: 146,
  objekVitalCagarBudaya: 20,
  metadataKeys: 9,
};

async function count(query, params = []) {
  const { rows } = await kebakaranPool.query(query, params);
  return Number(Object.values(rows[0])[0]);
}

async function main() {
  console.log(`Verifikasi database kebakaran: ${env.kebakaranDbName}`);

  const checks = [];
  checks.push(['Kelurahan risiko', await count('SELECT count(*) FROM tb_risiko_kelurahan_rf'), EXPECTED.risiko]);
  checks.push([
    'Risiko tinggi',
    await count("SELECT count(*) FROM tb_risiko_kelurahan_rf WHERE kategori_kerawanan = 'Tinggi'"),
    EXPECTED.risikoTinggi,
  ]);
  checks.push([
    'Risiko sedang',
    await count("SELECT count(*) FROM tb_risiko_kelurahan_rf WHERE kategori_kerawanan = 'Sedang'"),
    EXPECTED.risikoSedang,
  ]);
  checks.push([
    'Risiko rendah',
    await count("SELECT count(*) FROM tb_risiko_kelurahan_rf WHERE kategori_kerawanan = 'Rendah'"),
    EXPECTED.risikoRendah,
  ]);
  checks.push(['Titik hotspot', await count('SELECT count(*) FROM tb_hotspot_stdbscan'), EXPECTED.hotspot]);
  checks.push([
    'Klaster hotspot',
    await count('SELECT count(DISTINCT cluster_id) FROM tb_hotspot_stdbscan WHERE cluster_id <> -1'),
    4,
  ]);
  checks.push([
    'Noise hotspot',
    await count('SELECT count(*) FROM tb_hotspot_stdbscan WHERE cluster_id = -1'),
    EXPECTED.noise,
  ]);
  checks.push([
    'Blind spot >200m',
    await count(
      "SELECT count(*) FROM tb_hotspot_stdbscan WHERE jarak_hidran_terdekat_m > 200 OR jarak_hidran_terdekat_m IS NULL",
    ),
    EXPECTED.blindSpot,
  ]);
  checks.push([
    'Hotspot zona aman <=100m',
    await count(
      'SELECT count(*) FROM tb_hotspot_stdbscan WHERE jarak_hidran_terdekat_m IS NOT NULL AND jarak_hidran_terdekat_m <= 100',
    ),
    EXPECTED.aman,
  ]);
  checks.push([
    'Hotspot batas darurat 100-200m',
    await count(
      'SELECT count(*) FROM tb_hotspot_stdbscan WHERE jarak_hidran_terdekat_m > 100 AND jarak_hidran_terdekat_m <= 200',
    ),
    EXPECTED.darurat,
  ]);
  checks.push(['Baris rekap hidran', await count('SELECT count(*) FROM tb_rekap_hidran_2024'), EXPECTED.hidran]);
  checks.push([
    'Total unit hidran',
    await count('SELECT COALESCE(sum(jumlah_unit), 0)::int FROM tb_rekap_hidran_2024'),
    EXPECTED.hidranUnit,
  ]);
  checks.push([
    'Hidran presisi',
    await count('SELECT count(*) FROM tb_titik_hidran_presisi'),
    EXPECTED.hidranPresisi,
  ]);
  checks.push([
    'Hidran presisi aktif',
    await count("SELECT count(*) FROM tb_titik_hidran_presisi WHERE kondisi = 'Aktif'"),
    EXPECTED.hidranPresisiAktif,
  ]);
  checks.push([
    'Hidran presisi perlu verifikasi',
    await count("SELECT count(*) FROM tb_titik_hidran_presisi WHERE kondisi = 'Perlu Verifikasi'"),
    EXPECTED.hidranPresisiPerluVerifikasi,
  ]);
  checks.push([
    'Hidran presisi rusak',
    await count("SELECT count(*) FROM tb_titik_hidran_presisi WHERE kondisi = 'Rusak'"),
    EXPECTED.hidranPresisiRusak,
  ]);
  checks.push([
    'Hidran layak damkar',
    await count(
      `SELECT count(*) FROM tb_titik_hidran_presisi
       WHERE LOWER(COALESCE(kondisi, '')) NOT LIKE '%rusak%'
         AND LOWER(COALESCE(kategori_akses, '')) NOT LIKE '%privat%'
         AND LOWER(COALESCE(kategori_akses, '')) NOT LIKE '%kompleks%'`,
    ),
    EXPECTED.hidranLayakDamkar,
  ]);
  checks.push([
    'Hidran privat/kompleks dikecualikan',
    await count(
      `SELECT count(*) FROM tb_titik_hidran_presisi
       WHERE LOWER(COALESCE(kategori_akses, '')) LIKE '%privat%'
          OR LOWER(COALESCE(kategori_akses, '')) LIKE '%kompleks%'`,
    ),
    EXPECTED.hidranPrivat,
  ]);
  checks.push([
    'Hidran presisi perlu cek akses',
    await count("SELECT count(*) FROM tb_titik_hidran_presisi WHERE kategori_akses = 'Perlu Cek'"),
    EXPECTED.hidranPerluCek,
  ]);
  checks.push([
    'Hidran tepi jalan raya',
    await count(
      "SELECT count(*) FROM tb_titik_hidran_presisi WHERE akses_jalan_damkar = 'Tepi Jalan Raya'",
    ),
    EXPECTED.hidranTepiJalanRaya,
  ]);
  checks.push([
    'Hidran dalam gang/jalan lingkungan',
    await count(
      `SELECT count(*) FROM tb_titik_hidran_presisi
       WHERE akses_jalan_damkar = 'Dalam Gang / Jalan Lingkungan'`,
    ),
    EXPECTED.hidranDalamGang,
  ]);
  checks.push([
    'Hidran tanpa atribut akses jalan',
    await count(
      `SELECT count(*) FROM tb_titik_hidran_presisi
       WHERE jarak_ke_jalan_raya_m IS NULL
          OR jalan_raya_terdekat IS NULL
          OR akses_jalan_damkar IS NULL`,
    ),
    0,
  ]);
  checks.push([
    'Rekomendasi hidran baru',
    await count('SELECT count(*) FROM tb_rekomendasi_hidran_baru'),
    EXPECTED.rekomendasi,
  ]);
  checks.push([
    'Rekomendasi tanpa atribut road-snapping',
    await count(
      `SELECT count(*) FROM tb_rekomendasi_hidran_baru
       WHERE latitude_pusat_permukiman IS NULL
          OR longitude_pusat_permukiman IS NULL
          OR nama_jalan_utama IS NULL
          OR kelas_jalan_utama IS NULL
          OR jarak_permukiman_ke_jalan_m IS NULL
          OR objek_vital_terdekat IS NULL
          OR kategori_objek_vital_terdekat IS NULL
          OR jarak_objek_vital_m IS NULL
          OR jumlah_objek_vital_300m IS NULL`,
    ),
    0,
  ]);
  checks.push([
    'Rekomendasi tanpa atribut kepadatan/akses',
    await count(
      `SELECT count(*) FROM tb_rekomendasi_hidran_baru
       WHERE kepadatan_penduduk_jiwa_km2 IS NULL
          OR kategori_kepadatan IS NULL
          OR faktor_akses_jalan IS NULL`,
    ),
    0,
  ]);
  checks.push([
    'Metadata kebakaran',
    await count("SELECT count(*) FROM tb_kebakaran_metadata WHERE kunci <> 'pemodelan_terakhir'"),
    EXPECTED.metadataKeys,
  ]);
  checks.push([
    'Metadata bobot kepadatan penduduk',
    await count(
      "SELECT count(*) FROM tb_kebakaran_metadata WHERE kunci = 'bobot_kepadatan_penduduk'",
    ),
    1,
  ]);
  checks.push([
    'Objek vital',
    await count('SELECT count(*) FROM tb_objek_vital_jakbar'),
    EXPECTED.objekVital,
  ]);
  checks.push([
    'Objek vital gedung pemerintahan',
    await count(
      "SELECT count(*) FROM tb_objek_vital_jakbar WHERE kategori_objek = 'Gedung Pemerintahan'",
    ),
    EXPECTED.objekVitalPemerintahan,
  ]);
  checks.push([
    'Objek vital cagar budaya',
    await count(
      "SELECT count(*) FROM tb_objek_vital_jakbar WHERE kategori_objek = 'Cagar Budaya / Bersejarah'",
    ),
    EXPECTED.objekVitalCagarBudaya,
  ]);
  checks.push(['Pos pemadam', await count('SELECT count(*) FROM tb_pos_pemadam_aktif'), EXPECTED.pos]);
  checks.push([
    'Pos dengan koordinat perkiraan',
    await count("SELECT count(*) FROM tb_pos_pemadam_aktif WHERE koordinat_status = 'approx_centroid'"),
    EXPECTED.pos,
  ]);
  checks.push([
    'Pos tanpa koordinat',
    await count("SELECT count(*) FROM tb_pos_pemadam_aktif WHERE koordinat_status = 'missing'"),
    0,
  ]);
  checks.push([
    'Baris view jarak mitigasi',
    await count('SELECT count(*) FROM vw_analisis_jarak_mitigasi_jakbar'),
    EXPECTED.risiko,
  ]);
  checks.push([
    'Baris view cakupan hidran',
    await count('SELECT count(*) FROM vw_cakupan_hidran_kejadian_jakbar'),
    EXPECTED.hotspot,
  ]);
  checks.push([
    'View cakupan hanya hidran layak damkar',
    await count(
      `SELECT count(*) FROM vw_cakupan_hidran_kejadian_jakbar
       WHERE LOWER(COALESCE(hidran_kondisi, '')) LIKE '%rusak%'
          OR LOWER(COALESCE(kategori_akses, '')) LIKE '%privat%'
          OR LOWER(COALESCE(kategori_akses, '')) LIKE '%kompleks%'`,
    ),
    0,
  ]);
  checks.push([
    'ID wilayah duplikat',
    await count(
      `SELECT count(*) FROM (
         SELECT kecamatan, kelurahan FROM tb_risiko_kelurahan_rf
         GROUP BY kecamatan, kelurahan HAVING count(*) > 1
       ) duplicate`,
    ),
    0,
  ]);
  checks.push([
    'Peringkat rekomendasi duplikat',
    await count(
      `SELECT count(*) FROM (
         SELECT peringkat_prioritas FROM tb_rekomendasi_hidran_baru
         GROUP BY peringkat_prioritas HAVING count(*) > 1
       ) duplicate`,
    ),
    0,
  ]);
  checks.push([
    'Geometri kosong',
    await count(
      `SELECT
         (SELECT count(*) FROM tb_risiko_kelurahan_rf WHERE geom IS NULL OR ST_IsEmpty(geom))
       + (SELECT count(*) FROM tb_hotspot_stdbscan WHERE geom IS NULL OR ST_IsEmpty(geom))
       + (SELECT count(*) FROM tb_pos_pemadam_aktif WHERE geom IS NOT NULL AND ST_IsEmpty(geom))
       + (SELECT count(*) FROM tb_titik_hidran_presisi WHERE geom IS NULL OR ST_IsEmpty(geom))
       + (SELECT count(*) FROM tb_rekomendasi_hidran_baru WHERE geom IS NULL OR ST_IsEmpty(geom))
       + (SELECT count(*) FROM tb_objek_vital_jakbar WHERE geom IS NULL OR ST_IsEmpty(geom))`,
    ),
    0,
  ]);

  let failed = 0;
  for (const [label, actual, expected] of checks) {
    const ok = actual === expected;
    if (!ok) {
      failed += 1;
    }
    console.log(`${ok ? 'OK ' : 'GAGAL'} ${label}: ${actual}${ok ? '' : ` (diharapkan ${expected})`}`);
  }

  await kebakaranPool.end();

  if (failed > 0) {
    throw new Error(`${failed} pemeriksaan gagal.`);
  }
  console.log('Seluruh pemeriksaan database kebakaran lulus.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
