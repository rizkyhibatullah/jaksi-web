import { kebakaranPool } from '../database/kebakaran/pool.js';

function buildFilter(conditions) {
  return conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
}

function countMap(rows) {
  return Object.fromEntries(rows.map((row) => [row.label, row.jumlah]));
}

const HIDRAN_SELECT = `
  SELECT id_hidran, kecamatan, kelurahan, nama_lokasi, alamat, tipe_hidran,
         kategori_akses, latitude, longitude, kondisi, sumber_data,
         tanggal_verifikasi::text AS tanggal_verifikasi,
         jarak_ke_jalan_raya_m, jalan_raya_terdekat, akses_jalan_damkar,
         created_at, updated_at
  FROM tb_titik_hidran_presisi
`;

const REKOMENDASI_SELECT = `
  SELECT id_rekomendasi, peringkat_prioritas, kecamatan, kelurahan,
         alamat_referensi, latitude, longitude, titik_api_tercakup_200m,
         titik_api_tercakup_100m, jarak_hidran_eksisting_m, klaster_st_dbscan,
         kelas_risiko_kelurahan, jumlah_hidran_rekap_2024, skor_urgensi_mentah,
         skor_urgensi_100, alasan_rekomendasi, latitude_pusat_permukiman,
         longitude_pusat_permukiman, nama_jalan_utama, kelas_jalan_utama,
         jarak_permukiman_ke_jalan_m, objek_vital_terdekat,
         kategori_objek_vital_terdekat, jarak_objek_vital_m, jumlah_objek_vital_300m,
         kepadatan_penduduk_jiwa_km2, kategori_kepadatan, faktor_akses_jalan
  FROM tb_rekomendasi_hidran_baru
`;

const OBJEK_VITAL_SELECT = `
  SELECT id_objek, kecamatan, kelurahan, nama_objek, kategori_objek,
         subkategori_osm, alamat, latitude, longitude, sumber_data, osm_id
  FROM tb_objek_vital_jakbar
`;

export async function getMetadata() {
  const { rows } = await kebakaranPool.query(
    `SELECT kunci, nilai, sumber, updated_at
     FROM tb_kebakaran_metadata
     ORDER BY kunci`,
  );
  return rows;
}

export async function getCakupanHidran() {
  const { rows } = await kebakaranPool.query(
    `SELECT
       count(*)::int AS total,
       count(*) FILTER (WHERE status_jangkauan_postgis = 'Zona Aman (<=100m)')::int AS aman,
       count(*) FILTER (WHERE status_jangkauan_postgis = 'Batas Darurat (100-200m)')::int AS darurat,
       count(*) FILTER (WHERE status_jangkauan_postgis = 'Di Luar Jangkauan (>200m)')::int AS blind_spot,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY jarak_postgis_meter) AS median_jarak
     FROM vw_cakupan_hidran_kejadian_jakbar`,
  );
  return rows[0];
}

export async function getHidranPresisiCounts() {
  const { rows } = await kebakaranPool.query(
    `SELECT
       count(*)::int AS total,
       count(*) FILTER (WHERE kondisi = 'Aktif')::int AS aktif,
       count(*) FILTER (WHERE kondisi = 'Rusak')::int AS rusak,
       count(*) FILTER (WHERE kondisi = 'Perlu Verifikasi')::int AS perlu_verifikasi,
       count(*) FILTER (
         WHERE LOWER(COALESCE(kondisi, '')) NOT LIKE '%rusak%'
           AND LOWER(COALESCE(kategori_akses, '')) NOT LIKE '%privat%'
           AND LOWER(COALESCE(kategori_akses, '')) NOT LIKE '%kompleks%'
       )::int AS layak_damkar,
       count(*) FILTER (
         WHERE LOWER(COALESCE(kategori_akses, '')) LIKE '%privat%'
            OR LOWER(COALESCE(kategori_akses, '')) LIKE '%kompleks%'
       )::int AS privat,
       count(*) FILTER (WHERE kategori_akses = 'Perlu Cek')::int AS perlu_cek,
       count(*) FILTER (WHERE akses_jalan_damkar = 'Tepi Jalan Raya')::int AS tepi_jalan_raya,
       count(*) FILTER (
         WHERE akses_jalan_damkar = 'Dalam Gang / Jalan Lingkungan'
       )::int AS dalam_gang
     FROM tb_titik_hidran_presisi`,
  );
  return rows[0];
}

export async function getRingkasan() {
  const [
    kategori,
    hotspot,
    pos,
    hidran,
    hidranPresisi,
    rekomendasi,
    cakupan,
    kecamatan,
    objekVital,
  ] = await Promise.all([
      kebakaranPool.query(
        `SELECT kategori_kerawanan, count(*)::int AS jumlah
         FROM tb_risiko_kelurahan_rf
         GROUP BY kategori_kerawanan`,
      ),
      kebakaranPool.query(
        `SELECT
           count(*)::int AS total,
           count(*) FILTER (WHERE cluster_id <> -1)::int AS klaster,
           count(*) FILTER (WHERE cluster_id = -1)::int AS noise,
           count(DISTINCT cluster_id) FILTER (WHERE cluster_id <> -1)::int AS jumlah_klaster,
           count(*) FILTER (
             WHERE jarak_hidran_terdekat_m IS NULL OR jarak_hidran_terdekat_m > 200
           )::int AS blind_spot
         FROM tb_hotspot_stdbscan`,
      ),
      kebakaranPool.query(
        `SELECT
           count(*)::int AS total,
           count(*) FILTER (WHERE koordinat_status = 'approx_centroid')::int AS approx_centroid,
           count(*) FILTER (WHERE koordinat_status = 'missing')::int AS missing
         FROM tb_pos_pemadam_aktif`,
      ),
      kebakaranPool.query(
        `SELECT COALESCE(sum(jumlah_unit), 0)::int AS total_unit
         FROM tb_rekap_hidran_2024`,
      ),
      getHidranPresisiCounts(),
      kebakaranPool.query('SELECT count(*)::int AS total FROM tb_rekomendasi_hidran_baru'),
      getCakupanHidran(),
      kebakaranPool.query(
        `SELECT
           kecamatan,
           count(*)::int AS jumlah_kelurahan,
           count(*) FILTER (WHERE kategori_kerawanan = 'Tinggi')::int AS risiko_tinggi,
           count(*) FILTER (WHERE kategori_kerawanan = 'Sedang')::int AS risiko_sedang,
           count(*) FILTER (WHERE kategori_kerawanan = 'Rendah')::int AS risiko_rendah,
           COALESCE(sum(jumlah_hidran_2024), 0)::int AS hidran_2024,
           COALESCE(sum(jumlah_hidran_presisi_terpetakan), 0)::int AS hidran_presisi,
           COALESCE(sum(titik_api_di_luar_radius_200m), 0)::int AS blind_spot,
           COALESCE(sum(usulan_hidran_baru), 0)::int AS usulan_hidran
         FROM tb_risiko_kelurahan_rf
         GROUP BY kecamatan
         ORDER BY kecamatan`,
      ),
      kebakaranPool.query(
        `SELECT
           count(*)::int AS total,
           count(*) FILTER (WHERE kategori_objek = 'Gedung Pemerintahan')::int AS pemerintahan,
           count(*) FILTER (WHERE kategori_objek = 'Cagar Budaya / Bersejarah')::int AS cagar_budaya
         FROM tb_objek_vital_jakbar`,
      ),
    ]);

  return {
    kategori: kategori.rows,
    hotspot: hotspot.rows[0],
    pos: pos.rows[0],
    hidran: hidran.rows[0],
    hidranPresisi,
    rekomendasi: rekomendasi.rows[0],
    cakupan,
    kecamatan: kecamatan.rows,
    objekVital: objekVital.rows[0],
  };
}

export async function findRisikoKelurahan({ kecamatan, kategori }) {
  const conditions = [];
  const params = [];
  if (kecamatan) {
    params.push(kecamatan);
    conditions.push(`kecamatan = $${params.length}`);
  }
  if (kategori) {
    params.push(kategori);
    conditions.push(`kategori_kerawanan = $${params.length}`);
  }

  const { rows } = await kebakaranPool.query(
    `SELECT
       id_risiko, kota_kabupaten, kecamatan, kelurahan, latitude, longitude,
       periode_data, probabilitas_risiko_tinggi, skor_risiko_komposit,
       kategori_kerawanan, kelas_empiris_aktual, frekuensi_kebakaran_2025_2026,
       kasus_korsleting_listrik, jumlah_hidran_2024,
       jumlah_hidran_presisi_terpetakan, titik_api_di_luar_radius_200m,
       rata_jarak_hidran_m, usulan_hidran_baru, rekomendasi_pencegahan,
       status_validasi, batasan_operasional
     FROM tb_risiko_kelurahan_rf
     ${buildFilter(conditions)}
     ORDER BY probabilitas_risiko_tinggi DESC, kelurahan`,
    params,
  );
  return rows;
}

export async function findHotspot({ kecamatan, kelurahan, clusterId, hanyaKlasterAktif, hanyaBlindSpot }) {
  const conditions = [];
  const params = [];
  if (kecamatan) {
    params.push(kecamatan);
    conditions.push(`kecamatan = $${params.length}`);
  }
  if (kelurahan) {
    params.push(kelurahan);
    conditions.push(`kelurahan = $${params.length}`);
  }
  if (clusterId !== undefined && clusterId !== null) {
    params.push(clusterId);
    conditions.push(`cluster_id = $${params.length}`);
  }
  if (hanyaKlasterAktif) {
    conditions.push('cluster_id <> -1');
  }
  if (hanyaBlindSpot) {
    conditions.push('(jarak_hidran_terdekat_m IS NULL OR jarak_hidran_terdekat_m > 200)');
  }

  const { rows } = await kebakaranPool.query(
    `SELECT
       id_kejadian, periode_data, bulan, kecamatan, kelurahan, alamat,
       penyebab_bencana, cluster_id, status_klaster, jarak_hidran_terdekat_m,
       id_hidran_terdekat, status_jangkauan_hidran, latitude, longitude
     FROM tb_hotspot_stdbscan
     ${buildFilter(conditions)}
     ORDER BY periode_data, bulan, id_kejadian`,
    params,
  );
  return rows;
}

export async function findPosPemadam({ kecamatan }) {
  const conditions = [];
  const params = [];
  if (kecamatan) {
    params.push(kecamatan);
    conditions.push(`kecamatan = $${params.length}`);
  }

  const { rows } = await kebakaranPool.query(
    `SELECT
       id_pos, periode_data, kode_pos_damkar, wilayah, nama_sektor,
       kecamatan, kelurahan, nama_bangunan, peruntukan, status_jaga,
       alamat_lengkap, latitude_perkiraan AS latitude,
       longitude_perkiraan AS longitude, koordinat_status
     FROM tb_pos_pemadam_aktif
     ${buildFilter(conditions)}
     ORDER BY kecamatan, kelurahan, id_pos`,
    params,
  );
  return rows;
}

export async function findHidran({ kecamatan }) {
  const conditions = [];
  const params = [];
  if (kecamatan) {
    params.push(kecamatan);
    conditions.push(`kecamatan = $${params.length}`);
  }

  const { rows } = await kebakaranPool.query(
    `SELECT id_hidran, periode_data, wilayah, kecamatan, kelurahan, jumlah_unit
     FROM tb_rekap_hidran_2024
     ${buildFilter(conditions)}
     ORDER BY kecamatan, kelurahan`,
    params,
  );
  return rows;
}

export async function findHidranPresisi({ kecamatan, kondisi, kategoriAkses, search }) {
  const conditions = [];
  const params = [];
  if (kecamatan) {
    params.push(kecamatan);
    conditions.push(`kecamatan = $${params.length}`);
  }
  if (kondisi) {
    params.push(kondisi);
    conditions.push(`kondisi = $${params.length}`);
  }
  if (kategoriAkses) {
    params.push(kategoriAkses);
    conditions.push(`kategori_akses = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(id_hidran ILIKE $${params.length} OR nama_lokasi ILIKE $${params.length} OR alamat ILIKE $${params.length} OR kelurahan ILIKE $${params.length})`,
    );
  }

  const { rows } = await kebakaranPool.query(
    `${HIDRAN_SELECT}
     ${buildFilter(conditions)}
     ORDER BY kecamatan, kelurahan, id_hidran`,
    params,
  );
  return rows;
}

export async function findHidranPresisiById(idHidran, client = kebakaranPool) {
  const { rows } = await client.query(`${HIDRAN_SELECT} WHERE id_hidran = $1`, [idHidran]);
  return rows[0] ?? null;
}

export async function findNearbyHidran({ latitude, longitude, radiusMeters = 15, excludeId = null }, client = kebakaranPool) {
  const { rows } = await client.query(
    `SELECT id_hidran, nama_lokasi,
            ROUND(ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography)::numeric, 1) AS jarak_meter
     FROM tb_titik_hidran_presisi
     WHERE ST_DWithin(
       geom::geography,
       ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
       $3
     )
       AND ($4::text IS NULL OR id_hidran <> $4)
     ORDER BY jarak_meter
     LIMIT 1`,
    [longitude, latitude, radiusMeters, excludeId],
  );
  return rows[0] ?? null;
}

export async function nextHidranId(client = kebakaranPool) {
  const { rows } = await client.query(
    `SELECT 'HDR-JB-' || lpad(nextval('tb_titik_hidran_presisi_id_seq')::text, 3, '0') AS id_hidran`,
  );
  return rows[0].id_hidran;
}

export async function insertHidranPresisi(payload, client = kebakaranPool) {
  const { rows } = await client.query(
    `INSERT INTO tb_titik_hidran_presisi (
       id_hidran, kecamatan, kelurahan, nama_lokasi, alamat, tipe_hidran,
       kategori_akses, latitude, longitude, geom, kondisi, sumber_data, tanggal_verifikasi
     ) VALUES (
       $1, $2, $3, $4, $5, $6, $7, $8, $9,
       ST_SetSRID(ST_MakePoint($9, $8), 4326),
       $10, $11, CURRENT_DATE
     )
     RETURNING id_hidran, kecamatan, kelurahan, nama_lokasi, alamat, tipe_hidran,
               kategori_akses, latitude, longitude, kondisi, sumber_data,
               tanggal_verifikasi::text AS tanggal_verifikasi, created_at, updated_at`,
    [
      payload.idHidran,
      payload.kecamatan,
      payload.kelurahan,
      payload.namaLokasi,
      payload.alamat,
      payload.tipeHidran,
      payload.kategoriAkses,
      payload.latitude,
      payload.longitude,
      payload.kondisi,
      payload.sumberData,
    ],
  );
  return rows[0];
}

export async function updateHidranPresisi(idHidran, payload, client = kebakaranPool) {
  const assignments = [];
  const params = [];
  const fields = [
    ['kondisi', payload.kondisi],
    ['kategori_akses', payload.kategoriAkses],
    ['nama_lokasi', payload.namaLokasi],
    ['alamat', payload.alamat],
  ];
  for (const [column, value] of fields) {
    if (value !== undefined) {
      params.push(value);
      assignments.push(`${column} = $${params.length}`);
    }
  }
  params.push(idHidran);
  const idPlaceholder = `$${params.length}`;

  const { rows } = await client.query(
    `UPDATE tb_titik_hidran_presisi
     SET ${assignments.join(', ')}, tanggal_verifikasi = CURRENT_DATE, updated_at = now()
     WHERE id_hidran = ${idPlaceholder}
     RETURNING id_hidran, kecamatan, kelurahan, nama_lokasi, alamat, tipe_hidran,
               kategori_akses, latitude, longitude, kondisi, sumber_data,
               tanggal_verifikasi::text AS tanggal_verifikasi, created_at, updated_at`,
    params,
  );
  return rows[0] ?? null;
}

export async function findRekomendasiHidran({ kecamatan, topN = 20 }) {
  const conditions = [];
  const params = [];
  if (kecamatan) {
    params.push(kecamatan);
    conditions.push(`kecamatan = $${params.length}`);
  }
  params.push(topN);
  const limitPlaceholder = `$${params.length}`;

  const { rows } = await kebakaranPool.query(
    `${REKOMENDASI_SELECT}
     ${buildFilter(conditions)}
     ORDER BY peringkat_prioritas, id_rekomendasi
     LIMIT ${limitPlaceholder}`,
    params,
  );
  return rows;
}

export async function findObjekVital({ kecamatan, kategoriObjek }) {
  const conditions = [];
  const params = [];
  if (kecamatan) {
    params.push(kecamatan);
    conditions.push(`kecamatan = $${params.length}`);
  }
  if (kategoriObjek) {
    params.push(`%${kategoriObjek}%`);
    conditions.push(`kategori_objek ILIKE $${params.length}`);
  }

  const { rows } = await kebakaranPool.query(
    `${OBJEK_VITAL_SELECT}
     ${buildFilter(conditions)}
     ORDER BY kecamatan, kelurahan, nama_objek`,
    params,
  );
  return rows;
}

export async function getDistribusiObjekVital() {
  const [total, kategori, kecamatan] = await Promise.all([
    kebakaranPool.query('SELECT count(*)::int AS total FROM tb_objek_vital_jakbar'),
    kebakaranPool.query(
      `SELECT kategori_objek AS label, count(*)::int AS jumlah
       FROM tb_objek_vital_jakbar
       GROUP BY kategori_objek
       ORDER BY kategori_objek`,
    ),
    kebakaranPool.query(
      `SELECT kecamatan AS label, count(*)::int AS jumlah
       FROM tb_objek_vital_jakbar
       GROUP BY kecamatan
       ORDER BY kecamatan`,
    ),
  ]);
  return {
    total: total.rows[0].total,
    per_kategori: countMap(kategori.rows),
    per_kecamatan: countMap(kecamatan.rows),
  };
}

export async function getDistribusiHidranPresisi() {
  const [kondisi, akses, aksesJalan] = await Promise.all([
    kebakaranPool.query(
      `SELECT kondisi AS label, count(*)::int AS jumlah
       FROM tb_titik_hidran_presisi
       GROUP BY kondisi
       ORDER BY kondisi`,
    ),
    kebakaranPool.query(
      `SELECT COALESCE(kategori_akses, 'Tidak tercatat') AS label, count(*)::int AS jumlah
       FROM tb_titik_hidran_presisi
       GROUP BY kategori_akses
       ORDER BY label`,
    ),
    kebakaranPool.query(
      `SELECT COALESCE(akses_jalan_damkar, 'Belum Dihitung') AS label, count(*)::int AS jumlah
       FROM tb_titik_hidran_presisi
       GROUP BY akses_jalan_damkar
       ORDER BY label`,
    ),
  ]);
  return { kondisi: kondisi.rows, akses: akses.rows, akses_jalan: aksesJalan.rows };
}

export async function getTopBlindSpot(limit = 10) {
  const { rows } = await kebakaranPool.query(
    `SELECT kecamatan, kelurahan, frekuensi_kebakaran_2025_2026,
            jumlah_hidran_2024, titik_api_di_luar_radius_200m, usulan_hidran_baru
     FROM tb_risiko_kelurahan_rf
     ORDER BY titik_api_di_luar_radius_200m DESC,
              frekuensi_kebakaran_2025_2026 DESC,
              kelurahan
     LIMIT $1`,
    [limit],
  );
  return rows;
}

export async function findAnalisisJarak({ kecamatan }) {
  const conditions = [];
  const params = [];
  if (kecamatan) {
    params.push(kecamatan);
    conditions.push(`kecamatan = $${params.length}`);
  }

  const { rows } = await kebakaranPool.query(
    `SELECT
       id_risiko, kecamatan, kelurahan, kategori_kerawanan,
       probabilitas_risiko_tinggi::float8 AS probabilitas_risiko_tinggi,
       skor_risiko_komposit::float8 AS skor_risiko_komposit,
       jumlah_hidran_2024, jumlah_hidran_presisi_terpetakan,
       titik_api_di_luar_radius_200m, rata_jarak_hidran_m, usulan_hidran_baru,
       pos_damkar_terdekat, pos_koordinat_status,
       jarak_ke_pos_meter::float8 AS jarak_ke_pos_meter
     FROM vw_analisis_jarak_mitigasi_jakbar
     ${buildFilter(conditions)}
     ORDER BY jarak_ke_pos_meter DESC NULLS LAST, kecamatan, kelurahan`,
    params,
  );
  return rows;
}

export async function findNearbyDuplicateKejadian(
  { latitude, longitude, periodeData, radiusMeters = 10 },
  client = kebakaranPool,
) {
  const { rows } = await client.query(
    `SELECT id_kejadian, 'hotspot' AS sumber
     FROM tb_hotspot_stdbscan
     WHERE periode_data = $3
       AND ST_DWithin(
         geom::geography,
         ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
         $4
       )
     UNION ALL
     SELECT id_kejadian, 'input' AS sumber
     FROM tb_kejadian_kebakaran_input
     WHERE periode_data = $3
       AND ST_DWithin(
         ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography,
         ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
         $4
       )
     LIMIT 1`,
    [longitude, latitude, periodeData, radiusMeters],
  );
  return rows[0] ?? null;
}

export async function findNearestLayakHidran(
  { latitude, longitude },
  client = kebakaranPool,
) {
  const { rows } = await client.query(
    `SELECT id_hidran,
            ROUND(
              ST_Distance(
                geom::geography,
                ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
              )::numeric,
              1
            )::float8 AS jarak_meter
     FROM tb_titik_hidran_presisi
     WHERE LOWER(COALESCE(kondisi, '')) NOT LIKE '%rusak%'
       AND LOWER(COALESCE(kategori_akses, '')) NOT LIKE '%privat%'
       AND LOWER(COALESCE(kategori_akses, '')) NOT LIKE '%kompleks%'
     ORDER BY geom <-> ST_SetSRID(ST_MakePoint($1, $2), 4326)
     LIMIT 1`,
    [longitude, latitude],
  );
  return rows[0] ?? null;
}

export async function nextHotspotId(client = kebakaranPool) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('kebakaran_hotspot_id'))");
  const { rows } = await client.query(
    `SELECT COALESCE(
       MAX(SUBSTRING(id_kejadian FROM 'HOTSPOT-JB-([0-9]+)')::int),
       0
     ) AS max_id
     FROM tb_hotspot_stdbscan
     WHERE id_kejadian ~ '^HOTSPOT-JB-[0-9]+$'`,
  );
  const next = Number(rows[0].max_id) + 1;
  return `HOTSPOT-JB-${String(next).padStart(3, '0')}`;
}

export async function nextKejadianInputId(client = kebakaranPool) {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('kebakaran_kejadian_input_id'))");
  const { rows } = await client.query(
    `SELECT COALESCE(
       MAX(SUBSTRING(id_kejadian FROM 'KEJADIAN-JB-([0-9]+)')::int),
       0
     ) AS max_id
     FROM tb_kejadian_kebakaran_input
     WHERE id_kejadian ~ '^KEJADIAN-JB-[0-9]+$'`,
  );
  const next = Number(rows[0].max_id) + 1;
  return `KEJADIAN-JB-${String(next).padStart(3, '0')}`;
}

export async function insertHotspotKejadian(payload, client = kebakaranPool) {
  const { rows } = await client.query(
    `INSERT INTO tb_hotspot_stdbscan (
       id_kejadian, periode_data, bulan, kecamatan, kelurahan, alamat,
       penyebab_bencana, cluster_id, status_klaster, jarak_hidran_terdekat_m,
       id_hidran_terdekat, status_jangkauan_hidran, latitude, longitude, geom
     ) VALUES (
       $1, $2, $3, $4, $5, $6,
       $7, -1, $8, $9,
       $10, $11, $12, $13,
       ST_SetSRID(ST_MakePoint($13, $12), 4326)
     )
     RETURNING id_kejadian, periode_data, bulan, kecamatan, kelurahan, alamat,
               penyebab_bencana, cluster_id, status_klaster, jarak_hidran_terdekat_m,
               id_hidran_terdekat, status_jangkauan_hidran, latitude, longitude,
               created_at`,
    [
      payload.idKejadian,
      payload.periodeData,
      payload.bulan,
      payload.kecamatan,
      payload.kelurahan,
      payload.alamat,
      payload.penyebabBencana,
      payload.statusKlaster,
      payload.jarakHidranMeter,
      payload.idHidranTerdekat,
      payload.statusJangkauan,
      payload.latitude,
      payload.longitude,
    ],
  );
  return rows[0];
}

export async function insertKejadianInput(payload, client = kebakaranPool) {
  const { rows } = await client.query(
    `INSERT INTO tb_kejadian_kebakaran_input (
       id_kejadian, tanggal_kejadian, periode_data, triwulan, bulan, tahun, wilayah,
       kecamatan, kelurahan, alamat, latitude, longitude, penyebab_bencana,
       jumlah_sarana_yang_rusak, jumlah_korban_meninggal, jumlah_korban_luka,
       jumlah_pengungsi, jumlah_nilai_kerugian, rusak_rumah_tinggal,
       rusak_semi_permanen, rusak_gedung, rusak_gudang, rusak_kios_ruko,
       rusak_lainnya, pelapor, created_by_user_id, created_by_name
     ) VALUES (
       $1, $2, $3, $4, $5, $6, $7,
       $8, $9, $10, $11, $12, $13,
       $14, $15, $16,
       $17, $18, $19,
       $20, $21, $22, $23,
       $24, $25, $26, $27
     )
     RETURNING id_kejadian, tanggal_kejadian::text AS tanggal_kejadian, periode_data,
               triwulan, bulan, tahun, wilayah, kecamatan, kelurahan, alamat,
               latitude, longitude, penyebab_bencana, jumlah_sarana_yang_rusak,
               jumlah_korban_meninggal, jumlah_korban_luka, jumlah_pengungsi,
               jumlah_nilai_kerugian, rusak_rumah_tinggal, rusak_semi_permanen,
               rusak_gedung, rusak_gudang, rusak_kios_ruko, rusak_lainnya,
               pelapor, sudah_dimodelkan, created_at, updated_at`,
    [
      payload.idKejadian,
      payload.tanggalKejadian,
      payload.periodeData,
      payload.triwulan,
      payload.bulan,
      payload.tahun,
      payload.wilayah,
      payload.kecamatan,
      payload.kelurahan,
      payload.alamat,
      payload.latitude,
      payload.longitude,
      payload.penyebabBencana,
      payload.jumlahSaranaYangRusak,
      payload.jumlahKorbanMeninggal,
      payload.jumlahKorbanLuka,
      payload.jumlahPengungsi,
      payload.jumlahNilaiKerugian,
      payload.rusakRumahTinggal,
      payload.rusakSemiPermanen,
      payload.rusakGedung,
      payload.rusakGudang,
      payload.rusakKiosRuko,
      payload.rusakLainnya,
      payload.pelapor,
      payload.createdByUserId,
      payload.createdByName,
    ],
  );
  return rows[0];
}

export async function countHotspot(client = kebakaranPool) {
  const { rows } = await client.query('SELECT count(*)::int AS total FROM tb_hotspot_stdbscan');
  return rows[0].total;
}

export async function countKejadianBelumDimodelkan(client = kebakaranPool) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS total
     FROM tb_kejadian_kebakaran_input
     WHERE sudah_dimodelkan = FALSE`,
  );
  return rows[0].total;
}

export async function findKejadianInputBelumDimodelkan(client = kebakaranPool) {
  const { rows } = await client.query(
    `SELECT id_kejadian, tanggal_kejadian::text AS tanggal_kejadian, periode_data,
            triwulan, bulan, tahun, wilayah, kecamatan, kelurahan, alamat,
            latitude, longitude, penyebab_bencana, jumlah_sarana_yang_rusak,
            jumlah_korban_meninggal, jumlah_korban_luka, jumlah_pengungsi,
            jumlah_nilai_kerugian, rusak_rumah_tinggal, rusak_semi_permanen,
            rusak_gedung, rusak_gudang, rusak_kios_ruko, rusak_lainnya,
            pelapor, created_at
     FROM tb_kejadian_kebakaran_input
     WHERE sudah_dimodelkan = FALSE
     ORDER BY created_at, id_kejadian`,
  );
  return rows;
}

export async function upsertMetadataEntry({ kunci, nilai, sumber }, client = kebakaranPool) {
  await client.query(
    `INSERT INTO tb_kebakaran_metadata (kunci, nilai, sumber)
     VALUES ($1, $2::jsonb, $3)
     ON CONFLICT (kunci) DO UPDATE
     SET nilai = EXCLUDED.nilai, sumber = EXCLUDED.sumber, updated_at = now()`,
    [kunci, JSON.stringify(nilai), sumber],
  );
}
