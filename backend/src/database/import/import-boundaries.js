import path from 'node:path';
import { env } from '../../config/env.js';
import { pool } from '../pool.js';
import { openGeoPackage, readGeometry } from '../lib/gpkg.js';
import { buildBatches, runStatements } from '../lib/batch.js';
import { normalizeDistrict, normalizeSubdistrict } from '../lib/normalize.js';

const LAYER = 'Batas Adm Jakbar';

async function main() {
  const db = openGeoPackage(path.join(env.dataGisDir, 'Batas Adm Jakbar.gpkg'));
  let rows;
  try {
    rows = db.prepare(`SELECT fid, wadmkd, wadmkc, luaswh, geom FROM "${LAYER}"`).all();
  } finally {
    db.close();
  }

  const records = rows.map((row) => {
    const geometry = readGeometry(row.geom);
    if (geometry.empty) {
      throw new Error(`Batas fid ${row.fid} memiliki geometri kosong.`);
    }
    if (geometry.srsId !== 32748) {
      throw new Error(`Batas fid ${row.fid} memiliki srs_id ${geometry.srsId}, bukan 32748.`);
    }
    return {
      name: normalizeSubdistrict(row.wadmkd),
      district: normalizeDistrict(row.wadmkc),
      level: 'kelurahan',
      area: row.luaswh,
      wkb: geometry.wkb,
    };
  });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE administrative_boundaries RESTART IDENTITY');
    const statements = buildBatches(
      'administrative_boundaries',
      [
        'name',
        'district',
        {
          column: 'administrative_level',
          params: (row) => [row.level],
          expr: ([placeholder]) => placeholder,
        },
        {
          column: 'area_hectare',
          params: (row) => [row.area],
          expr: ([placeholder]) => placeholder,
        },
        {
          column: 'geom',
          params: (row) => [row.wkb],
          expr: ([placeholder]) => `ST_GeomFromWKB(${placeholder}::bytea, 32748)`,
        },
      ],
      records,
    );
    await runStatements(client, statements);
    await client.query('COMMIT');
    console.log(`Batas administrasi diimpor: ${records.length} kelurahan.`);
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
