import { pool } from '../database/pool.js';

function geometryExpression(column, simplifyPlaceholder) {
  return `ST_AsGeoJSON(
    ST_Transform(
      CASE WHEN ${simplifyPlaceholder}::float8 > 0
        THEN ST_SimplifyPreserveTopology(${column}, ${simplifyPlaceholder}::float8)
        ELSE ${column}
      END,
      4326
    ),
    7
  )::jsonb`;
}

export async function listRegions() {
  const { rows } = await pool.query(
    `SELECT district, name
     FROM administrative_boundaries
     WHERE administrative_level = 'kelurahan'
     ORDER BY district, name`,
  );
  return rows;
}

export async function boundariesGeoJson(simplify) {
  const { rows } = await pool.query(
    `SELECT jsonb_build_object(
       'type', 'FeatureCollection',
       'features', COALESCE(jsonb_agg(feature), '[]'::jsonb)
     ) AS geojson
     FROM (
       SELECT jsonb_build_object(
         'type', 'Feature',
         'properties', jsonb_build_object(
           'name', b.name,
           'district', b.district,
           'level', b.administrative_level,
           'area_hectare', b.area_hectare
         ),
         'geometry', ${geometryExpression('b.geom', '$1')}
       ) AS feature
       FROM administrative_boundaries b
     ) features`,
    [simplify],
  );
  return rows[0].geojson;
}

export async function facilitiesGeoJson({ facilityType, district }) {
  const { rows } = await pool.query(
    `SELECT jsonb_build_object(
       'type', 'FeatureCollection',
       'features', COALESCE(jsonb_agg(feature), '[]'::jsonb)
     ) AS geojson
     FROM (
       SELECT jsonb_build_object(
         'type', 'Feature',
         'properties', jsonb_build_object(
           'id', f.id,
           'facility_code', f.facility_code,
           'name', f.name,
           'facility_type', f.facility_type,
           'district', f.district,
           'subdistrict', f.subdistrict,
           'operational_status', f.operational_status,
           'price_data_status', f.price_data_status,
           'coordinate_status', f.coordinate_status,
           'material_count', m.material_count,
           'verified_material_count', m.verified_material_count,
           'price_count', pr.price_count,
           'verified_price_count', pr.verified_price_count,
           'materials', COALESCE((
             SELECT jsonb_agg(material.material_name ORDER BY material.material_name)
             FROM (
               SELECT DISTINCT fm.material_name
               FROM facility_materials fm
               WHERE fm.facility_id = f.id
             ) material
           ), '[]'::jsonb)
         ),
         'geometry', ST_AsGeoJSON(ST_Transform(f.geom, 4326), 7)::jsonb
       ) AS feature
       FROM facilities f
       LEFT JOIN LATERAL (
         SELECT count(*)::int AS material_count,
                count(*) FILTER (WHERE fm.verification_status = 'verified')::int AS verified_material_count
         FROM facility_materials fm
         WHERE fm.facility_id = f.id
       ) m ON true
       LEFT JOIN LATERAL (
         SELECT count(*)::int AS price_count,
                count(*) FILTER (WHERE p.verification_status = 'verified')::int AS verified_price_count
         FROM facility_material_prices p
         WHERE p.facility_id = f.id
       ) pr ON true
       WHERE f.geom IS NOT NULL
         AND ($1::text IS NULL OR f.facility_type = $1)
         AND ($2::text IS NULL OR f.district = $2)
     ) features`,
    [facilityType ?? null, district ?? null],
  );
  return rows[0].geojson;
}

export async function roadsGeoJson({ minLng, minLat, maxLng, maxLat, limit, simplify }) {
  const { rows } = await pool.query(
    `SELECT jsonb_build_object(
       'type', 'FeatureCollection',
       'features', COALESCE(jsonb_agg(feature), '[]'::jsonb)
     ) AS geojson
     FROM (
       SELECT jsonb_build_object(
         'type', 'Feature',
         'properties', jsonb_build_object(
           'osm_id', r.osm_id,
           'road_name', r.road_name,
           'highway_type', r.highway_type,
           'one_way', r.one_way
         ),
         'geometry', ${geometryExpression('r.geom', '$6')}
       ) AS feature
       FROM road_network r
       WHERE ST_Intersects(
         r.geom,
         ST_Transform(ST_MakeEnvelope($1, $2, $3, $4, 4326), 32748)
       )
       LIMIT $5
     ) features`,
    [minLng, minLat, maxLng, maxLat, limit, simplify],
  );
  return rows[0].geojson;
}
