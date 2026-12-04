import { pool } from './pool.js';

const CHECKS = [
  {
    name: 'Jumlah fasilitas',
    sql: 'SELECT count(*)::int AS value FROM facilities',
    expected: 526,
  },
  {
    name: 'Fasilitas tanpa koordinat',
    sql: "SELECT count(*)::int AS value FROM facilities WHERE coordinate_status = 'missing'",
    expected: 116,
  },
  {
    name: 'Fasilitas di dalam batas',
    sql: "SELECT count(*)::int AS value FROM facilities WHERE coordinate_status = 'inside_boundary'",
    expected: 376,
  },
  {
    name: 'Fasilitas di luar batas',
    sql: "SELECT count(*)::int AS value FROM facilities WHERE coordinate_status = 'outside_boundary'",
    expected: 34,
  },
  {
    name: 'Fasilitas dengan harga tersedia',
    sql: "SELECT count(*)::int AS value FROM facilities WHERE price_data_status = 'available'",
    expected: 96,
  },
  {
    name: 'Fasilitas tanpa harga',
    sql: "SELECT count(*)::int AS value FROM facilities WHERE price_data_status = 'unavailable'",
    expected: 430,
  },
  {
    name: 'Batas administrasi',
    sql: 'SELECT count(*)::int AS value FROM administrative_boundaries',
    expected: 56,
  },
  {
    name: 'Segmen jalan',
    sql: 'SELECT count(*)::int AS value FROM road_network',
    expected: 40611,
  },
  {
    name: 'Baris harga',
    sql: 'SELECT count(*)::int AS value FROM facility_material_prices',
    expected: 2183,
  },
  {
    name: 'Harga langsung fasilitas',
    sql: "SELECT count(*)::int AS value FROM facility_material_prices WHERE source_type = 'direct_facility'",
    expected: 1391,
  },
  {
    name: 'Harga referensi tanpa ID fasilitas',
    sql: "SELECT count(*)::int AS value FROM facility_material_prices WHERE source_type = 'regional_reference_raw'",
    expected: 792,
  },
  {
    name: 'Harga dengan duplikat berkonflik',
    sql: "SELECT count(*)::int AS value FROM facility_material_prices WHERE verification_status = 'unverified_conflict'",
  },
  {
    name: 'Kelas sampah',
    sql: 'SELECT count(*)::int AS value FROM waste_classes',
    expected: 15,
  },
  {
    name: 'Mapping material',
    sql: 'SELECT count(*)::int AS value FROM material_mapping',
    expected: 76,
  },
  {
    name: 'Material terpetakan verified',
    sql: "SELECT count(*)::int AS value FROM material_mapping WHERE mapping_status = 'verified'",
  },
  {
    name: 'Material terpetakan conditional',
    sql: "SELECT count(*)::int AS value FROM material_mapping WHERE mapping_status = 'conditional'",
  },
  {
    name: 'Material belum terpetakan',
    sql: "SELECT count(*)::int AS value FROM material_mapping WHERE mapping_status = 'unmapped'",
  },
  {
    name: 'Relasi fasilitas-material',
    sql: 'SELECT count(*)::int AS value FROM facility_materials',
  },
  {
    name: 'Kode fasilitas duplikat',
    sql: 'SELECT count(*)::int AS value FROM (SELECT facility_code FROM facilities GROUP BY facility_code HAVING count(*) > 1) dup',
    expected: 0,
  },
  {
    name: 'Koordinat fasilitas tidak sesuai atribut',
    sql: `SELECT count(*)::int AS value FROM facilities
          WHERE geom IS NOT NULL
            AND (abs(ST_Y(ST_Transform(geom, 4326)) - latitude) > 0.000001
                 OR abs(ST_X(ST_Transform(geom, 4326)) - longitude) > 0.000001)`,
    expected: 0,
  },
  {
    name: 'SRID fasilitas selain 32748',
    sql: 'SELECT count(*)::int AS value FROM facilities WHERE geom IS NOT NULL AND ST_SRID(geom) <> 32748',
    expected: 0,
  },
  {
    name: 'SRID batas selain 32748',
    sql: 'SELECT count(*)::int AS value FROM administrative_boundaries WHERE ST_SRID(geom) <> 32748',
    expected: 0,
  },
  {
    name: 'SRID jalan selain 32748',
    sql: 'SELECT count(*)::int AS value FROM road_network WHERE ST_SRID(geom) <> 32748',
    expected: 0,
  },
  {
    name: 'Harga tanpa fasilitas pada source_type direct_facility',
    sql: "SELECT count(*)::int AS value FROM facility_material_prices WHERE source_type = 'direct_facility' AND facility_id IS NULL",
    expected: 0,
  },
  {
    name: 'Atribut kecamatan berbeda dari join spasial',
    sql: 'SELECT count(*)::int AS value FROM facilities WHERE geom IS NOT NULL AND district IS NOT NULL AND computed_district IS DISTINCT FROM district',
  },
  {
    name: 'Atribut kelurahan berbeda dari join spasial',
    sql: 'SELECT count(*)::int AS value FROM facilities WHERE geom IS NOT NULL AND subdistrict IS NOT NULL AND computed_subdistrict IS DISTINCT FROM subdistrict',
  },
];

async function main() {
  const client = await pool.connect();
  let failures = 0;
  try {
    for (const check of CHECKS) {
      const { rows } = await client.query(check.sql);
      const value = rows[0].value;
      if (check.expected === undefined) {
        console.log(`INFO  ${check.name}: ${value}`);
        continue;
      }
      const passed = value === check.expected;
      if (!passed) {
        failures += 1;
      }
      console.log(`${passed ? 'OK   ' : 'GAGAL'} ${check.name}: ${value} (harapan ${check.expected})`);
    }

    const { rows: extents } = await client.query(`
      SELECT 'batas' AS layer, ST_Extent(geom)::text AS extent FROM administrative_boundaries
      UNION ALL
      SELECT 'jalan', ST_Extent(geom)::text FROM road_network
      UNION ALL
      SELECT 'fasilitas', ST_Extent(geom)::text FROM facilities
    `);
    for (const item of extents) {
      console.log(`INFO  Extent ${item.layer}: ${item.extent}`);
    }

    const { rows: boundaries } = await client.query(`
      SELECT district, count(*)::int AS total
      FROM administrative_boundaries
      GROUP BY district
      ORDER BY district
    `);
    console.log('INFO  Kelurahan per kecamatan:');
    for (const item of boundaries) {
      console.log(`  ${item.district}: ${item.total}`);
    }

    if (failures > 0) {
      throw new Error(`${failures} pemeriksaan gagal.`);
    }
    console.log('Semua pemeriksaan sesuai harapan audit.');
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
