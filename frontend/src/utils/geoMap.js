function geometryRings(geometry) {
  if (geometry?.type === 'Polygon') {
    return geometry.coordinates;
  }
  if (geometry?.type === 'MultiPolygon') {
    return geometry.coordinates.flat();
  }
  return [];
}

function roundCoordinate(value) {
  return Math.round(value * 10) / 10;
}

export function createGeoProjection(features = [], points = [], options = {}) {
  const width = options.width ?? 640;
  const height = options.height ?? 440;
  const padding = options.padding ?? 24;

  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  function extend([lng, lat]) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
      return;
    }
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }

  features.forEach((feature) => {
    geometryRings(feature?.geometry).forEach((ring) => ring.forEach(extend));
  });
  if (!Number.isFinite(minLng)) {
    points.forEach(extend);
  }

  if (!Number.isFinite(minLng)) {
    return null;
  }

  const safeWidth = Math.max(width - padding * 2, 1);
  const safeHeight = Math.max(height - padding * 2, 1);
  const longitudeScale = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const spanX = Math.max((maxLng - minLng) * longitudeScale, 1e-6);
  const spanY = Math.max(maxLat - minLat, 1e-6);
  const scale = Math.min(safeWidth / spanX, safeHeight / spanY);
  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  function project([lng, lat]) {
    return [
      roundCoordinate(offsetX + (lng - minLng) * longitudeScale * scale),
      roundCoordinate(offsetY + (maxLat - lat) * scale),
    ];
  }

  return { width, height, project };
}

export function buildGeoPath(geometry, project) {
  return geometryRings(geometry)
    .filter((ring) => ring.length > 1)
    .map((ring) => `M${ring.map((coordinate) => project(coordinate).join(',')).join('L')}Z`)
    .join('');
}
