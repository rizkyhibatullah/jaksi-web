import path from 'node:path';
import { env } from '../../config/env.js';
import { pool } from '../pool.js';
import { openGeoPackage } from '../lib/gpkg.js';
import { buildBatches, runStatements } from '../lib/batch.js';
import { normalizeDistrict, normalizeSubdistrict } from '../lib/normalize.js';

const LAYER = 'Fasilitas Pengolahan';

function clean(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function main() {
  const db = openGeoPackage(path.join(env.dataGisDir, 'Fasilitas Pengolahan.gpkg'));
  let rows;
  try {
    rows = db.prepare(`SELECT * FROM "${LAYER}"`).all();
  } finally {
    db.close();
  }

  // Geometri pada file ini tersimpan dalam derajat WGS84 meskipun header menyatakan srs_id 32748.
  // Koordinat diambil dari atribut lat/lng yang identik dengan blob, lalu ditransformasi eksplisit dari 4326.
  const records = rows.map((row) => ({
    facility_code: clean(row.id_fasilitas_klhk),
    name: clean(row.nama),
    facility_type: clean(row.jenis_klhk_std),
    address: clean(row.alamat),
    district: normalizeDistrict(row.kecamatan),
    subdistrict: normalizeSubdistrict(row.kelurahan),
    latitude: row.lat,
    longitude: row.lng,
    source_district: clean(row.kecamatan),
    source_subdistrict: clean(row.kelurahan),
    operational_status: clean(row.status) === 'A' ? 'active' : 'inactive',
    price_data_status: clean(row.status_data_harga) === 'Tersedia (Harga Langsung)' ? 'available' : 'unavailable',
    coordinate_status: row.lat === null || row.lng === null ? 'missing' : 'outside_boundary',
  }));

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Jangan TRUNCATE ... CASCADE: cascade menjalar ke waste_units lalu
    // balance_entries yang bersifat append-only dan menolak TRUNCATE.
    await client.query('DELETE FROM facilities');
    const statements = buildBatches(
      'facilities',
      [
        'facility_code',
        'name',
        'facility_type',
        'address',
        'district',
        'subdistrict',
        'latitude',
        'longitude',
        {
          column: 'geom',
          params: (row) => [row.longitude, row.latitude, row.longitude, row.latitude],
          expr: ([lngCheck, latCheck, lngPoint, latPoint]) =>
            `CASE WHEN ${lngCheck}::double precision IS NULL OR ${latCheck}::double precision IS NULL THEN NULL ELSE ST_Transform(ST_SetSRID(ST_MakePoint(${lngPoint}, ${latPoint}), 4326), 32748) END`,
        },
        'operational_status',
        'price_data_status',
        'source_district',
        'source_subdistrict',
        'coordinate_status',
      ],
      records,
    );
    await runStatements(client, statements);

    await client.query(`
      UPDATE facilities f
      SET computed_district = b.district,
          computed_subdistrict = b.name,
          coordinate_status = CASE WHEN b.id IS NULL THEN 'outside_boundary' ELSE 'inside_boundary' END
      FROM facilities src
      LEFT JOIN LATERAL (
        SELECT ab.id, ab.name, ab.district
        FROM administrative_boundaries ab
        WHERE ST_Covers(ab.geom, src.geom)
        ORDER BY ab.id
        LIMIT 1
      ) b ON true
      WHERE f.id = src.id AND src.geom IS NOT NULL
    `);

    await client.query(`
      UPDATE facilities f
      SET duplicate_coordinate_group = g.group_no::smallint
      FROM (
        SELECT id,
               dense_rank() OVER (ORDER BY round(latitude::numeric, 6), round(longitude::numeric, 6)) AS group_no,
               count(*) OVER (PARTITION BY round(latitude::numeric, 6), round(longitude::numeric, 6)) AS group_size
        FROM facilities
        WHERE latitude IS NOT NULL AND longitude IS NOT NULL
      ) g
      WHERE f.id = g.id AND g.group_size > 1
    `);

    await client.query('COMMIT');

    const { rows: summary } = await client.query(`
      SELECT coordinate_status, count(*)::int AS total
      FROM facilities
      GROUP BY coordinate_status
      ORDER BY coordinate_status
    `);
    console.log(`Fasilitas diimpor: ${records.length}`);
    for (const item of summary) {
      console.log(`  ${item.coordinate_status}: ${item.total}`);
    }
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
