import path from 'node:path';
import { env } from '../../config/env.js';
import { pool } from '../pool.js';
import { openGeoPackage, readGeometry } from '../lib/gpkg.js';
import { buildBatches, runStatements } from '../lib/batch.js';

const LAYER = 'jaringan jalan jakbar';

function clean(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function main() {
  const db = openGeoPackage(path.join(env.dataGisDir, 'jaringan jalan jakbar.gpkg'));
  let rows;
  try {
    rows = db
      .prepare(
        `SELECT osm_id, osm_type, name, highway, oneway, lanes, surface, maxspeed, geom FROM "${LAYER}"`,
      )
      .all();
  } finally {
    db.close();
  }

  const records = rows.map((row) => {
    const geometry = readGeometry(row.geom);
    if (geometry.empty) {
      throw new Error(`Jalan osm_id ${row.osm_id} memiliki geometri kosong.`);
    }
    if (geometry.srsId !== 32748) {
      throw new Error(`Jalan osm_id ${row.osm_id} memiliki srs_id ${geometry.srsId}, bukan 32748.`);
    }
    return {
      osm_id: clean(row.osm_id),
      osm_type: clean(row.osm_type),
      road_name: clean(row.name),
      highway_type: clean(row.highway),
      one_way: clean(row.oneway),
      lanes: clean(row.lanes),
      surface: clean(row.surface),
      maxspeed: clean(row.maxspeed),
      wkb: geometry.wkb,
    };
  });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE road_network RESTART IDENTITY');
    const statements = buildBatches(
      'road_network',
      [
        'osm_id',
        'osm_type',
        'road_name',
        'highway_type',
        'one_way',
        'lanes',
        'surface',
        'maxspeed',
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
    console.log(`Jaringan jalan diimpor: ${records.length} segmen.`);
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
