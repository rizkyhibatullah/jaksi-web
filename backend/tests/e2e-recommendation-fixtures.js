import { writeFile } from 'node:fs/promises';
import { pool } from '../src/database/pool.js';

const statePath = process.env.TEST_STATE_PATH;

if (!statePath) {
  console.error('TEST_STATE_PATH wajib diisi.');
  process.exitCode = 1;
} else {
  const stamp = Date.now();
  const latitude = -5.8;
  const longitude = 106.5;
  const materialName = `Material Rekomendasi E2E ${stamp}`;
  const client = await pool.connect();

  try {
    const insertFacility = async (suffix, facilityLatitude, acceptanceStatus, verificationStatus) => {
      const facility = (
        await client.query(
          `INSERT INTO facilities
             (facility_code, name, facility_type, latitude, longitude, geom,
              operational_status, price_data_status, coordinate_status)
           VALUES ($1, $2, 'BSU', $3, $4,
                   ST_Transform(ST_SetSRID(ST_MakePoint($4, $3), 4326), 32748),
                   'active', 'unavailable', 'inside_boundary')
           RETURNING id`,
          [
            `E2E-R-${stamp}-${suffix.slice(0, 3).toUpperCase()}`,
            `Fasilitas Rekomendasi ${suffix} ${stamp}`,
            facilityLatitude,
            longitude,
          ],
        )
      ).rows[0];

      await client.query(
        `INSERT INTO facility_materials
           (facility_id, material_name, waste_class_id, acceptance_status, verification_status, source)
         VALUES ($1, $2, 11, $3, $4, 'pengujian e2e')`,
        [facility.id, materialName, acceptanceStatus, verificationStatus],
      );

      return facility;
    };

    const unknownFacility = await insertFacility('Belum Terverifikasi', latitude, 'unknown', 'unverified');
    const verifiedFacility = await insertFacility(
      'Terverifikasi',
      latitude - 0.002,
      'accepted',
      'verified',
    );
    const rejectedFacility = await insertFacility('Ditolak', latitude + 0.001, 'rejected', 'unverified');

    await writeFile(
      statePath,
      JSON.stringify({
        latitude,
        longitude,
        wasteClassId: 11,
        unknownFacilityId: unknownFacility.id,
        verifiedFacilityId: verifiedFacility.id,
        rejectedFacilityId: rejectedFacility.id,
        unknownFacilityName: `Fasilitas Rekomendasi Belum Terverifikasi ${stamp}`,
        verifiedFacilityName: `Fasilitas Rekomendasi Terverifikasi ${stamp}`,
        rejectedFacilityName: `Fasilitas Rekomendasi Ditolak ${stamp}`,
      }),
      'utf8',
    );
  } catch (error) {
    console.error(`Fixture rekomendasi E2E gagal: ${error.message}`);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}
