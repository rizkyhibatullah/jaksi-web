<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import L from 'leaflet';
import { escapeHtml, formatPercent, riskCategoryTone } from '../../utils/format.js';
import { TILE_ATTRIBUTION, TILE_MAX_ZOOM, TILE_URL } from '../../utils/mapTiles.js';

const props = defineProps({
  center: { type: Array, default: () => [-6.1683, 106.7587] },
  zoom: { type: Number, default: 11 },
  heightClass: { type: String, default: 'h-[560px]' },
  boundaries: { type: Object, default: null },
  risiko: { type: Array, default: () => [] },
  hotspots: { type: Array, default: () => [] },
  pos: { type: Array, default: () => [] },
  hidranPresisi: { type: Array, default: () => [] },
  rekomendasiHidran: { type: Array, default: () => [] },
  objekVital: { type: Array, default: () => [] },
  showBoundaries: { type: Boolean, default: true },
  showHotspots: { type: Boolean, default: true },
  showPos: { type: Boolean, default: true },
  showHidran: { type: Boolean, default: true },
  showRekomendasi: { type: Boolean, default: true },
  showObjekVital: { type: Boolean, default: false },
  showRadius: { type: Boolean, default: false },
  selectedId: { type: String, default: null },
  selectedHidranId: { type: String, default: null },
  selectedRekomendasiId: { type: String, default: null },
});

const emit = defineEmits(['select', 'select-hidran', 'select-rekomendasi']);

const container = ref(null);

let map = null;
let boundaryLayer = null;
let hotspotLayer = null;
let riskLayer = null;
let posLayer = null;
let hidranLayer = null;
let rekomendasiLayer = null;
let objekVitalLayer = null;
let radiusLayer = null;
let resizeObserver = null;
let hasFitted = false;

const riskMarkers = new Map();
const hidranMarkers = new Map();
const rekomendasiMarkers = new Map();

const RISK_COLORS = {
  Tinggi: '#a44235',
  Sedang: '#b1792d',
  Rendah: '#3f7a52',
};

function riskColor(category) {
  return RISK_COLORS[category] ?? RISK_COLORS.Rendah;
}

function riskRadius(category) {
  if (category === 'Tinggi') {
    return 10;
  }
  if (category === 'Sedang') {
    return 8;
  }
  return 6;
}

function validPoint(row) {
  const latitude = Number(row.latitude);
  const longitude = Number(row.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? [latitude, longitude] : null;
}

function renderBoundaries() {
  if (!map) {
    return;
  }
  if (boundaryLayer) {
    boundaryLayer.remove();
    boundaryLayer = null;
  }
  if (!props.boundaries) {
    return;
  }
  boundaryLayer = L.geoJSON(props.boundaries, {
    style: {
      color: '#422AFB',
      weight: 1,
      opacity: 0.5,
      fillColor: '#7551FF',
      fillOpacity: 0.03,
    },
    onEachFeature(feature, layer) {
      if (feature.properties?.name) {
        layer.bindTooltip(feature.properties.name, { sticky: true });
      }
    },
  });
  if (props.showBoundaries) {
    boundaryLayer.addTo(map);
  }
}

function hotspotPopup(row) {
  const cluster =
    row.cluster_id === -1 ? 'Noise (bukan klaster)' : `Klaster ${row.cluster_id}`;
  const location = [row.kelurahan, row.kecamatan].filter(Boolean).join(', ');
  return `
    <div class="pop-title">${escapeHtml(row.id_kejadian ?? 'Titik hotspot')}</div>
    <div class="pop-row">${escapeHtml(row.penyebab_bencana ?? 'Penyebab belum tersedia')}</div>
    ${location ? `<div class="pop-row">${escapeHtml(location)}</div>` : ''}
    ${row.alamat ? `<div class="pop-row">${escapeHtml(row.alamat)}</div>` : ''}
    <div class="pop-row">${escapeHtml(cluster)}</div>
  `;
}

function renderHotspots() {
  if (!map) {
    return;
  }
  if (hotspotLayer) {
    hotspotLayer.remove();
    hotspotLayer = null;
  }
  if (!props.showHotspots || props.hotspots.length === 0) {
    return;
  }

  hotspotLayer = L.layerGroup().addTo(map);
  for (const row of props.hotspots) {
    const point = validPoint(row);
    if (!point) {
      continue;
    }
    L.circleMarker(point, {
      radius: 3.5,
      color: '#a44235',
      weight: 1,
      fillColor: '#a44235',
      fillOpacity: 0.35,
    })
      .bindPopup(hotspotPopup(row))
      .addTo(hotspotLayer);
  }
}

function risikoPopup(row) {
  return `
    <div class="pop-title">${escapeHtml(row.kelurahan)}</div>
    <div class="pop-row">${escapeHtml(row.kecamatan)}</div>
    <div class="pop-row">Kategori: ${escapeHtml(row.kategori_kerawanan)}</div>
    <div class="pop-row">Probabilitas risiko tinggi: ${formatPercent(row.probabilitas_risiko_tinggi)}</div>
    <div class="pop-row">Frekuensi 2025-2026: ${escapeHtml(row.frekuensi_kebakaran_2025_2026 ?? '-')}</div>
    <div class="pop-row">Hidran 2024: ${escapeHtml(row.jumlah_hidran_2024 ?? '-')}</div>
    <div class="pop-row">Klik untuk melihat rekomendasi pencegahan.</div>
  `;
}

function selectedStyle(id, row) {
  if (id === props.selectedId) {
    return { weight: 3, color: '#111827' };
  }
  return { weight: 1.5, color: riskColor(row.kategori_kerawanan) };
}

function renderRisiko() {
  if (!map) {
    return;
  }
  if (riskLayer) {
    riskLayer.remove();
  }
  riskLayer = L.layerGroup().addTo(map);
  riskMarkers.clear();

  for (const row of props.risiko) {
    const point = validPoint(row);
    if (!point) {
      continue;
    }
    const marker = L.circleMarker(point, {
      radius: riskRadius(row.kategori_kerawanan),
      ...selectedStyle(row.id_risiko, row),
      fillColor: riskColor(row.kategori_kerawanan),
      fillOpacity: 0.4,
    });
    marker.bindPopup(risikoPopup(row));
    marker.on('click', () => emit('select', row.id_risiko));
    marker.addTo(riskLayer);
    riskMarkers.set(row.id_risiko, marker);
  }

  if (!hasFitted && props.risiko.length > 0) {
    fitToRisiko();
    hasFitted = true;
  }
}

function posPopup(row) {
  return `
    <div class="pop-title">${escapeHtml(row.nama_bangunan ?? 'Pos pemadam')}</div>
    <div class="pop-row">${escapeHtml([row.kelurahan, row.kecamatan].filter(Boolean).join(', '))}</div>
    ${row.status_jaga ? `<div class="pop-row">Status: ${escapeHtml(row.status_jaga)}</div>` : ''}
    ${row.alamat_lengkap ? `<div class="pop-row">${escapeHtml(row.alamat_lengkap)}</div>` : ''}
    <div class="pop-row">Koordinat perkiraan dari centroid kelurahan.</div>
  `;
}

function renderPos() {
  if (!map) {
    return;
  }
  if (posLayer) {
    posLayer.remove();
    posLayer = null;
  }
  if (!props.showPos || props.pos.length === 0) {
    return;
  }

  posLayer = L.layerGroup().addTo(map);
  for (const row of props.pos) {
    const point = validPoint(row);
    if (!point) {
      continue;
    }
    L.marker(point, {
      icon: L.divIcon({
        className: 'border-0 bg-transparent',
        html: '<div style="width:24px;height:24px;border-radius:50%;background:#a44235;border:2px solid #fff;box-shadow:0 1px 4px rgba(15,23,42,.35);display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700">P</div>',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        popupAnchor: [0, -12],
      }),
    })
      .bindPopup(posPopup(row))
      .addTo(posLayer);
  }
}

function hydrantColor(row) {
  const kondisi = String(row.kondisi ?? '').toLowerCase();
  if (kondisi.includes('rusak')) {
    return '#a44235';
  }
  if (kondisi.includes('perlu')) {
    return '#b1792d';
  }
  if (String(row.kategori_akses ?? '').includes('Kompleks')) {
    return '#2563eb';
  }
  return '#3f7a52';
}

function hidranPopup(row) {
  return `
    <div class="pop-title">${escapeHtml(row.id_hidran ?? 'Hidran')}</div>
    <div class="pop-row">${escapeHtml(row.nama_lokasi ?? 'Nama lokasi belum tersedia')}</div>
    <div class="pop-row">${escapeHtml([row.kelurahan, row.kecamatan].filter(Boolean).join(', '))}</div>
    <div class="pop-row">Kondisi: ${escapeHtml(row.kondisi ?? '-')}</div>
    <div class="pop-row">Akses: ${escapeHtml(row.kategori_akses ?? '-')}</div>
    ${row.akses_jalan_damkar ? `<div class="pop-row">Akses mobil damkar: ${escapeHtml(row.akses_jalan_damkar)}</div>` : ''}
    ${row.jalan_raya_terdekat ? `<div class="pop-row">Jalan terdekat: ${escapeHtml(row.jalan_raya_terdekat)} (${escapeHtml(row.jarak_ke_jalan_raya_m ?? '-')} m)</div>` : ''}
    ${row.sumber_data ? `<div class="pop-row">Sumber: ${escapeHtml(row.sumber_data)}</div>` : ''}
    ${row.tanggal_verifikasi ? `<div class="pop-row">Verifikasi: ${escapeHtml(row.tanggal_verifikasi)}</div>` : ''}
  `;
}

function renderHidran() {
  if (!map) {
    return;
  }
  if (hidranLayer) {
    hidranLayer.remove();
    hidranLayer = null;
  }
  hidranMarkers.clear();
  if (!props.showHidran || props.hidranPresisi.length === 0) {
    return;
  }

  hidranLayer = L.layerGroup().addTo(map);
  for (const row of props.hidranPresisi) {
    const point = validPoint(row);
    if (!point) {
      continue;
    }
    const isRusak = String(row.kondisi ?? '').toLowerCase().includes('rusak');
    const marker = L.circleMarker(point, {
      radius: isRusak ? 7.5 : 5.5,
      color: '#ffffff',
      weight: isRusak ? 2.2 : 1.2,
      fillColor: hydrantColor(row),
      fillOpacity: 0.95,
    });
    marker.bindPopup(hidranPopup(row));
    marker.on('click', () => emit('select-hidran', row.id_hidran));
    marker.addTo(hidranLayer);
    hidranMarkers.set(row.id_hidran, marker);
  }
}

function objekVitalColor(row) {
  return String(row.kategori_objek ?? '').toLowerCase().includes('cagar')
    ? '#b1792d'
    : '#2563eb';
}

function objekVitalPopup(row) {
  return `
    <div class="pop-title">${escapeHtml(row.nama_objek ?? 'Objek vital')}</div>
    <div class="pop-row">${escapeHtml(row.kategori_objek ?? '-')}</div>
    <div class="pop-row">${escapeHtml([row.kelurahan, row.kecamatan].filter(Boolean).join(', '))}</div>
    ${row.alamat ? `<div class="pop-row">${escapeHtml(row.alamat)}</div>` : ''}
    ${row.subkategori_osm ? `<div class="pop-row">OSM: ${escapeHtml(row.subkategori_osm)}</div>` : ''}
  `;
}

function renderObjekVital() {
  if (!map) {
    return;
  }
  if (objekVitalLayer) {
    objekVitalLayer.remove();
    objekVitalLayer = null;
  }
  if (!props.showObjekVital || props.objekVital.length === 0) {
    return;
  }

  objekVitalLayer = L.layerGroup().addTo(map);
  for (const row of props.objekVital) {
    const point = validPoint(row);
    if (!point) {
      continue;
    }
    const color = objekVitalColor(row);
    L.marker(point, {
      icon: L.divIcon({
        className: 'border-0 bg-transparent',
        html: `<div style="width:14px;height:14px;border-radius:3px;background:${color};border:2px solid #ffffff;box-shadow:0 1px 4px rgba(15,23,42,.35)"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
        popupAnchor: [0, -7],
      }),
    })
      .bindPopup(objekVitalPopup(row))
      .addTo(objekVitalLayer);
  }
}

function rekomendasiIcon(rank) {
  return L.divIcon({
    className: 'border-0 bg-transparent',
    html: `<div style="width:20px;height:20px;background:#7c3aed;border:2px solid #ffffff;transform:rotate(45deg);display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(15,23,42,.35)"><span style="transform:rotate(-45deg);color:#ffffff;font-size:9px;font-weight:800">${escapeHtml(rank)}</span></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -10],
  });
}

function rekomendasiPopup(row) {
  return `
    <div class="pop-title">Usulan #${escapeHtml(row.peringkat_prioritas)} (${escapeHtml(row.id_rekomendasi)})</div>
    <div class="pop-row">${escapeHtml([row.kelurahan, row.kecamatan].filter(Boolean).join(', '))}</div>
    <div class="pop-row">Menutup ${escapeHtml(row.titik_api_tercakup_200m ?? 0)} titik api dalam radius 200 m</div>
    <div class="pop-row">Jarak hidran eksisting: ${escapeHtml(row.jarak_hidran_eksisting_m ?? '-')} m</div>
    <div class="pop-row">Skor urgensi: ${escapeHtml(row.skor_urgensi_100 ?? '-')}/100</div>
    ${row.nama_jalan_utama ? `<div class="pop-row">Snap jalan: ${escapeHtml(row.nama_jalan_utama)} (${escapeHtml(row.kelas_jalan_utama ?? '-')})</div>` : ''}
    ${row.objek_vital_terdekat ? `<div class="pop-row">Objek vital terdekat: ${escapeHtml(row.objek_vital_terdekat)} (${escapeHtml(row.jarak_objek_vital_m ?? '-')} m)</div>` : ''}
    ${row.jumlah_objek_vital_300m !== null && row.jumlah_objek_vital_300m !== undefined ? `<div class="pop-row">${escapeHtml(row.jumlah_objek_vital_300m)} objek vital dalam 300 m</div>` : ''}
    ${row.kategori_kepadatan ? `<div class="pop-row">Kepadatan: ${escapeHtml(row.kategori_kepadatan)} (${escapeHtml(Number(row.kepadatan_penduduk_jiwa_km2 ?? 0).toLocaleString('id-ID'))} jiwa/km&sup2;)</div>` : ''}
    ${row.faktor_akses_jalan !== null && row.faktor_akses_jalan !== undefined ? `<div class="pop-row">Faktor akses jalan: ${escapeHtml(row.faktor_akses_jalan)}</div>` : ''}
    ${row.alasan_rekomendasi ? `<div class="pop-row">${escapeHtml(row.alasan_rekomendasi)}</div>` : ''}
  `;
}

function renderRekomendasi() {
  if (!map) {
    return;
  }
  if (rekomendasiLayer) {
    rekomendasiLayer.remove();
    rekomendasiLayer = null;
  }
  rekomendasiMarkers.clear();
  if (!props.showRekomendasi || props.rekomendasiHidran.length === 0) {
    return;
  }

  rekomendasiLayer = L.layerGroup().addTo(map);
  for (const row of props.rekomendasiHidran) {
    const point = validPoint(row);
    if (!point) {
      continue;
    }
    const marker = L.marker(point, { icon: rekomendasiIcon(row.peringkat_prioritas) });
    marker.bindPopup(rekomendasiPopup(row));
    marker.on('click', () => emit('select-rekomendasi', row.id_rekomendasi));
    marker.addTo(rekomendasiLayer);
    rekomendasiMarkers.set(row.id_rekomendasi, marker);
  }
}

function renderRadius() {
  if (!map) {
    return;
  }
  if (radiusLayer) {
    radiusLayer.remove();
    radiusLayer = null;
  }
  if (!props.showRadius) {
    return;
  }

  radiusLayer = L.layerGroup().addTo(map);
  for (const row of props.hidranPresisi) {
    const point = validPoint(row);
    if (!point || String(row.kondisi ?? '').toLowerCase().includes('rusak')) {
      continue;
    }
    const color = hydrantColor(row);
    L.circle(point, {
      radius: 200,
      color,
      weight: 1,
      dashArray: '4 4',
      fillOpacity: 0.03,
      interactive: false,
    }).addTo(radiusLayer);
    L.circle(point, {
      radius: 100,
      color,
      weight: 1.2,
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(radiusLayer);
  }
  for (const row of props.rekomendasiHidran) {
    const point = validPoint(row);
    if (!point) {
      continue;
    }
    L.circle(point, {
      radius: 200,
      color: '#7c3aed',
      weight: 1.3,
      dashArray: '5 5',
      fillOpacity: 0.06,
      interactive: false,
    }).addTo(radiusLayer);
  }
}

function focusHidran(id) {
  const marker = hidranMarkers.get(id);
  if (!map || !marker) {
    return;
  }
  map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 16), { duration: 0.6 });
  marker.openPopup();
}

function focusRekomendasi(id) {
  const marker = rekomendasiMarkers.get(id);
  if (!map || !marker) {
    return;
  }
  map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 16), { duration: 0.6 });
  marker.openPopup();
}

function fitToRisiko() {
  if (!map) {
    return;
  }
  const bounds = L.latLngBounds([]);
  for (const row of props.risiko) {
    const point = validPoint(row);
    if (point) {
      bounds.extend(point);
    }
  }
  if (bounds.isValid()) {
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
  }
}

function focusRisiko(id) {
  if (!map) {
    return;
  }
  const marker = riskMarkers.get(id);
  if (!marker) {
    return;
  }
  const row = props.risiko.find((item) => item.id_risiko === id);
  for (const [key, item] of riskMarkers) {
    const current = props.risiko.find((entry) => entry.id_risiko === key);
    item.setStyle(selectedStyle(key, current ?? row));
  }
  map.flyTo(marker.getLatLng(), Math.max(map.getZoom(), 14), { duration: 0.6 });
  marker.openPopup();
}

onMounted(() => {
  map = L.map(container.value, {
    zoomControl: true,
    scrollWheelZoom: true,
    fadeAnimation: false,
  }).setView(props.center, props.zoom);

  L.tileLayer(TILE_URL, {
    maxZoom: TILE_MAX_ZOOM,
    attribution: TILE_ATTRIBUTION,
  }).addTo(map);

  renderBoundaries();
  renderHotspots();
  renderRisiko();
  renderPos();
  renderObjekVital();
  renderHidran();
  renderRekomendasi();
  renderRadius();

  resizeObserver = new ResizeObserver(() => map?.invalidateSize());
  resizeObserver.observe(container.value);
});

watch(() => props.boundaries, renderBoundaries);
watch(() => props.showBoundaries, renderBoundaries);
watch(() => props.hotspots, renderHotspots, { deep: true });
watch(() => props.showHotspots, renderHotspots);
watch(() => props.risiko, renderRisiko, { deep: true });
watch(() => props.pos, renderPos, { deep: true });
watch(() => props.showPos, renderPos);
watch(() => props.hidranPresisi, () => {
  renderHidran();
  renderRadius();
}, { deep: true });
watch(() => props.rekomendasiHidran, () => {
  renderRekomendasi();
  renderRadius();
}, { deep: true });
watch(() => props.showHidran, renderHidran);
watch(() => props.showRekomendasi, renderRekomendasi);
watch(() => props.objekVital, renderObjekVital, { deep: true });
watch(() => props.showObjekVital, renderObjekVital);
watch(() => props.showRadius, renderRadius);
watch(() => props.selectedId, (id) => {
  if (id) {
    focusRisiko(id);
  }
});
watch(() => props.selectedHidranId, (id) => {
  if (id) {
    focusHidran(id);
  }
});
watch(() => props.selectedRekomendasiId, (id) => {
  if (id) {
    focusRekomendasi(id);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
  map?.remove();
  map = null;
  riskMarkers.clear();
  hidranMarkers.clear();
  rekomendasiMarkers.clear();
});
</script>

<template>
  <div class="relative overflow-hidden rounded-card border border-line bg-canvas">
    <div ref="container" class="z-0 w-full" :class="heightClass"></div>
    <div class="pointer-events-none absolute bottom-4 left-4 z-[400] rounded-xl border border-line bg-paper/95 px-3 py-2 shadow-card">
      <div class="flex flex-wrap items-center gap-3 text-[10.5px] font-semibold text-navy-700">
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-danger-500"></span>Risiko tinggi</span>
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-warn-500"></span>Risiko sedang</span>
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-eco-500"></span>Risiko rendah</span>
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-danger-500/40"></span>Hotspot</span>
        <span class="flex items-center gap-1"><span class="h-3 w-3 rounded-full bg-danger-500"></span>Pos</span>
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-eco-500 ring-1 ring-white"></span>Hidran aktif</span>
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-warn-500 ring-1 ring-white"></span>Perlu verifikasi</span>
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-danger-500 ring-1 ring-white"></span>Hidran rusak</span>
        <span class="flex items-center gap-1"><span class="h-2 w-2 rotate-45 bg-brand-500"></span>Usulan hidran</span>
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-[2px] bg-info-500 ring-1 ring-white"></span>Gedung pemerintah</span>
        <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-[2px] bg-warn-500 ring-1 ring-white"></span>Cagar budaya</span>
      </div>
    </div>
  </div>
</template>
