/* ============================================================
   PILAHIN JAKARTA - Leaflet Map Helpers
   ============================================================ */

const MAP_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const MAP_ATTR = '&copy; OpenStreetMap contributors &middot; Data fasilitas: BSU KLHK & e-Bank Sampah Jakarta';

function markerIcon(type) {
  const label = type === 'BSU' ? 'U' : type === 'BSI' ? 'I' : type === 'TPS3R' ? 'T' : '?';
  return L.divIcon({
    className: '',
    html: `<div class="marker-pin ${type.toLowerCase().replace(/[^a-z0-9]/g,'')}"><span>${label}</span></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

function userIcon() {
  return L.divIcon({
    className: '',
    html: '<div class="marker-pin user"></div>',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function popupHTML(f) {
  const accepted = f.materials.slice(0, 4).map(m => {
    const c = findClass(m);
    return c ? `<span class="badge" style="font-size:10.5px;">${c.name}</span>` : '';
  }).join(' ');
  const more = f.materials.length > 4 ? `<span class="badge muted" style="font-size:10.5px;">+${f.materials.length - 4}</span>` : '';
  const statusBadge = f.status === 'Aktif'
    ? '<span class="badge pop-badge"><span class="dot"></span>Aktif</span>'
    : '<span class="badge warning pop-badge"><span class="dot"></span>Tutup Sementara</span>';

  return `
    <div class="pop-title">${f.name}</div>
    <div class="pop-row">${facilityTypeName(f.type)} &middot; ${f.district}</div>
    <div class="pop-row">${f.address}, ${f.subdistrict}</div>
    <div class="pop-row">Verifikasi: ${f.verified}</div>
    <div class="pop-row" style="margin-top:6px;"><strong>Material diterima:</strong></div>
    <div style="margin-top:4px; display:flex; flex-wrap:wrap; gap:4px;">${accepted}${more}</div>
    <div style="margin-top:8px;">${statusBadge}</div>
  `;
}

function initMap(elId, opts = {}) {
  const map = L.map(elId, { zoomControl: true, scrollWheelZoom: false }).setView(opts.center || JAKARTA_BARAT_CENTER, opts.zoom || 12);
  L.tileLayer(MAP_TILE_URL, { attribution: MAP_ATTR, maxZoom: 19 }).addTo(map);

  const facilities = opts.facilities || FACILITIES;
  const layer = L.layerGroup().addTo(map);

  facilities.forEach(f => {
    if (f.lat && f.lng) {
      L.marker([f.lat, f.lng], { icon: markerIcon(f.type) })
        .bindPopup(popupHTML(f), { minWidth: 220 })
        .addTo(layer);
    }
  });

  if (opts.showUser) {
    L.marker(USER_LOCATION, { icon: userIcon() })
      .bindPopup('<div class="pop-title">Lokasi Anda</div><div class="pop-row">Jl. Kebon Jeruk Raya</div>')
      .addTo(map);
  }

  if (opts.fitBounds && facilities.length) {
    const bounds = L.latLngBounds(facilities.map(f => [f.lat, f.lng]));
    if (opts.showUser) bounds.extend(USER_LOCATION);
    map.fitBounds(bounds, { padding: [40, 40] });
  }

  return map;
}

function haversine(a, b) {
  const R = 6371; // km
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const la1 = toRad(a[0]);
  const la2 = toRad(b[0]);
  const h = Math.sin(dLat/2)**2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng/2)**2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
