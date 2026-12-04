import path from 'node:path';
import { env } from '../../config/env.js';
import { pool } from '../pool.js';
import { readCsvObjects } from '../lib/csv.js';
import { buildBatches, runStatements } from '../lib/batch.js';

const CSV_FILE = 'Detail_Harga_Material_Final.csv';
const SOURCE_LABEL = 'Detail_Harga_Material_Final.csv';

function clean(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function main() {
  const rows = readCsvObjects(path.join(env.dataGisDir, CSV_FILE));
  const client = await pool.connect();

  try {
    const { rows: facilityRows } = await client.query('SELECT id, facility_code FROM facilities');
    const facilityIdByCode = new Map(facilityRows.map((row) => [row.facility_code, row.id]));

    const { rows: mappingRows } = await client.query('SELECT material_name, waste_class_id FROM material_mapping');
    const classIdByMaterial = new Map(mappingRows.map((row) => [row.material_name, row.waste_class_id]));

    const records = rows.map((row) => {
      const facilityCode = clean(row.id_fasilitas_klhk);
      let facilityId = null;
      if (facilityCode !== null) {
        facilityId = facilityIdByCode.get(facilityCode);
        if (facilityId === undefined) {
          throw new Error(`Fasilitas ${facilityCode} pada CSV tidak ditemukan di tabel facilities.`);
        }
      }

      const materialName = clean(row.material_website);
      const price = Number(row.harga_nominal);
      if (materialName === null) {
        throw new Error('Baris CSV tanpa nama material.');
      }
      if (!Number.isFinite(price) || price <= 0) {
        throw new Error(`Harga tidak valid untuk material ${materialName}: ${row.harga_nominal}`);
      }

      const scrapedAt = new Date(`${row.tanggal_scraping.trim().replace(' ', 'T')}+07:00`);
      if (Number.isNaN(scrapedAt.getTime())) {
        throw new Error(`Tanggal scraping tidak valid: ${row.tanggal_scraping}`);
      }

      return {
        facility_id: facilityId ?? null,
        facility_name_source: clean(row.nama_fasilitas),
        material_name: materialName,
        waste_class_id: classIdByMaterial.get(materialName) ?? null,
        price,
        unit: clean(row.satuan),
        source_type: facilityId ? 'direct_facility' : 'regional_reference_raw',
        source_url: clean(row.url_sumber),
        scraped_at: scrapedAt,
      };
    });

    const groups = new Map();
    for (const record of records) {
      const key = `${record.facility_id ?? `name:${record.facility_name_source.toLowerCase()}`}|${record.material_name}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(record);
    }
    for (const items of groups.values()) {
      const distinctPrices = new Set(items.map((item) => item.price));
      const hasConflict = items.length > 1 && distinctPrices.size > 1;
      for (const item of items) {
        item.verification_status = hasConflict ? 'unverified_conflict' : 'unverified_unit';
      }
    }

    await client.query('BEGIN');
    await client.query('TRUNCATE facility_material_prices, facility_materials RESTART IDENTITY');

    const priceStatements = buildBatches(
      'facility_material_prices',
      [
        'facility_id',
        'facility_name_source',
        'material_name',
        'waste_class_id',
        'price',
        'unit',
        'source_type',
        'source_url',
        'scraped_at',
        'verification_status',
      ],
      records,
    );
    await runStatements(client, priceStatements);

    const materialPairs = new Map();
    for (const record of records) {
      if (record.facility_id === null) {
        continue;
      }
      const key = `${record.facility_id}|${record.material_name}`;
      if (!materialPairs.has(key)) {
        materialPairs.set(key, {
          facility_id: record.facility_id,
          material_name: record.material_name,
          waste_class_id: record.waste_class_id,
          source: SOURCE_LABEL,
        });
      }
    }

    const materialStatements = buildBatches(
      'facility_materials',
      [
        'facility_id',
        'material_name',
        'waste_class_id',
        {
          column: 'acceptance_status',
          params: () => ['unknown'],
          expr: ([placeholder]) => placeholder,
        },
        {
          column: 'verification_status',
          params: () => ['unverified'],
          expr: ([placeholder]) => placeholder,
        },
        'source',
      ],
      [...materialPairs.values()],
    );
    await runStatements(client, materialStatements);

    await client.query('COMMIT');

    const { rows: summary } = await client.query(`
      SELECT verification_status, count(*)::int AS total
      FROM facility_material_prices
      GROUP BY verification_status
      ORDER BY verification_status
    `);
    console.log(`Harga diimpor: ${records.length} baris, ${materialPairs.size} relasi fasilitas-material.`);
    for (const item of summary) {
      console.log(`  ${item.verification_status}: ${item.total}`);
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
