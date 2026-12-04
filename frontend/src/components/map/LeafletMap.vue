<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import L from 'leaflet';
import { escapeHtml, facilityTypeLabel } from '../../utils/format.js';
import { TILE_ATTRIBUTION, TILE_MAX_ZOOM, TILE_URL } from '../../utils/mapTiles.js';

const props = defineProps({
  center: { type: Array, default: () => [-6.1683, 106.7587] },
  zoom: { type: Number, default: 12 },
  heightClass: { type: String, default: 'h-[460px]' },
  facilities: { type: Array, default: () => [] },
  boundaries: { type: Object, default: null },
  userLocation: { type: Array, default: null },
  userLocationTitle: { type: String, default: 'Lokasi pencarian' },
  userLocationNote: { type: String, default: 'Titik yang dipakai untuk menghitung jarak.' },
  lines: { type: Array, default: () => [] },
  showBoundaries: { type: Boolean, default: true },
  fitFacilities: { type: Boolean, default: true },
  selectedFacilityId: { type: [Number, String], default: null },
  pickLocation: { type: Boolean, default: false },
  interactive: { type: Boolean, default: true },
  dotMarkers: { type: Boolean, default: false },
  boundaryStyle: { type: Object, default: null },
});

const emit = defineEmits(['select', 'pick']);

const container = ref(null);
const markers = new Map();

let map = null;
let boundaryLayer = null;
let facilityLayer = null;
let lineLayer = null;
let userMarker = null;
let resizeObserver = null;
let outsideClickHandler = null;

const MARKER_LETTERS = { BSU: 'B', BSI: 'S', TPS3R: 'T' };

function markerClass(type) {
  if (type === 'BSI') {
    return 'bsi';
  }
  if (type === 'TPS3R') {
    return 'tps3r';
  }
  return '';
}

function buildIcon(facility) {
  if (props.dotMarkers) {
    return L.divIcon({
      className: 'border-0 bg-transparent',
      html: `<div class="marker-dot ${markerClass(facility.facility_type)}"></div>`,
      iconSize: [9, 9],
      iconAnchor: [4.5, 4.5],
      popupAnchor: [0, -6],
    });
  }

  return L.divIcon({
    className: 'border-0 bg-transparent',
    html: `<div class="marker-pin ${markerClass(facility.facility_type)}"><span>${MARKER_LETTERS[facility.facility_type] ?? 'F'}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30],
  });
}

function buildPopup(facility) {
  const location = [facility.subdistrict, facility.district].filter(Boolean).join(', ');
  return `
    <div class="pop-title">${escapeHtml(facility.name)}</div>
    <div class="pop-row">${escapeHtml(facilityTypeLabel(facility.facility_type))}</div>
    ${location ? `<div class="pop-row">${escapeHtml(location)}</div>` : ''}
    ${facility.address ? `<div class="pop-row">${escapeHtml(facility.address)}</div>` : ''}
    ${facility.verification?.label ? `<div class="pop-row">Status data: ${escapeHtml(facility.verification.label)}</div>` : ''}
    <div class="pop-row">Klik untuk melihat detail fasilitas.</div>
  `;
}

function hasCoordinates(facility) {
  return Number.isFinite(Number(facility.latitude)) && Number.isFinite(Number(facility.longitude));
}

function renderFacilities({ fit = false } = {}) {
  if (!map) {
    return;
  }
  if (facilityLayer) {
    facilityLayer.remove();
  }
  facilityLayer = L.layerGroup().addTo(map);
  markers.clear();

  const bounds = L.latLngBounds([]);
  if (props.userLocation) {
    bounds.extend(props.userLocation);
  }

  for (const facility of props.facilities) {
    if (!hasCoordinates(facility)) {
      continue;
    }
    const latLng = [Number(facility.latitude), Number(facility.longitude)];
    const marker = L.marker(latLng, { icon: buildIcon(facility) });
    marker.bindPopup(buildPopup(facility));
    marker.on('click', () => emit('select', facility.id));
    marker.addTo(facilityLayer);
    markers.set(String(facility.id), marker);
    bounds.extend(latLng);
  }

  if (fit && bounds.isValid()) {
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
  }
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
    style: props.boundaryStyle ?? {
      color: '#422AFB',
      weight: 1,
      opacity: 0.55,
      fillColor: '#7551FF',
      fillOpacity: 0.04,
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

function renderUserLocation() {
  if (!map) {
    return;
  }
  if (userMarker) {
    userMarker.remove();
    userMarker = null;
  }
  if (!props.userLocation) {
    return;
  }
  userMarker = L.marker(props.userLocation, {
    icon: L.divIcon({
      className: 'border-0 bg-transparent',
      html: '<div class="marker-pin user"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    }),
    zIndexOffset: 500,
    draggable: props.pickLocation,
  })
    .bindPopup(
      props.pickLocation
        ? '<div class="pop-title">Titik yang dipilih</div><div class="pop-row">Geser marker untuk menyesuaikan lokasi.</div>'
        : `<div class="pop-title">${escapeHtml(props.userLocationTitle)}</div><div class="pop-row">${escapeHtml(props.userLocationNote)}</div>`,
    )
    .addTo(map);

  if (props.pickLocation) {
    userMarker.on('dragend', () => {
      const position = userMarker.getLatLng();
      emit('pick', { latitude: position.lat, longitude: position.lng });
    });
  }
}

function handleMapClick(event) {
  if (!props.pickLocation) {
    return;
  }
  const { lat, lng } = event.latlng;
  if (userMarker) {
    userMarker.setLatLng([lat, lng]);
  }
  emit('pick', { latitude: lat, longitude: lng });
}

function handleOutsidePointer(event) {
  if (!map) {
    return;
  }
  const popup = map._popup;
  if (!popup || !popup.isOpen()) {
    return;
  }
  const target = event.target;
  if (popup.getElement()?.contains(target)) {
    return;
  }
  if (target?.closest?.('.leaflet-marker-icon')) {
    return;
  }
  map.closePopup();
}

function renderLines() {
  if (!map) {
    return;
  }
  if (lineLayer) {
    lineLayer.remove();
    lineLayer = null;
  }
  if (props.lines.length === 0) {
    return;
  }
  lineLayer = L.layerGroup().addTo(map);
  for (const line of props.lines) {
    L.polyline([line.from, line.to], {
      color: '#422AFB',
      weight: 2,
      opacity: 0.55,
      dashArray: '6 6',
    }).addTo(lineLayer);
  }
}

function focusFacility(id) {
  if (!map || id === null || id === undefined) {
    return;
  }
  const marker = markers.get(String(id));
  if (!marker) {
    return;
  }
  const targetZoom = Math.max(map.getZoom(), 15);
  map.flyTo(marker.getLatLng(), targetZoom, { duration: 0.6 });
  marker.openPopup();
}

function focusUserLocation() {
  if (!map || !props.userLocation) {
    return;
  }
  map.flyTo(props.userLocation, Math.max(map.getZoom(), 14), { duration: 0.6 });
}

defineExpose({ focusUserLocation });

onMounted(() => {
  map = L.map(container.value, {
    zoomControl: props.interactive,
    scrollWheelZoom: props.interactive,
    dragging: props.interactive,
    touchZoom: props.interactive,
    doubleClickZoom: props.interactive,
    boxZoom: props.interactive,
    keyboard: props.interactive,
    fadeAnimation: false,
  }).setView(props.center, props.zoom);

  L.tileLayer(TILE_URL, {
    maxZoom: TILE_MAX_ZOOM,
    attribution: TILE_ATTRIBUTION,
  }).addTo(map);

  map.on('click', handleMapClick);

  outsideClickHandler = handleOutsidePointer;
  document.addEventListener('pointerdown', outsideClickHandler, true);

  renderBoundaries();
  renderFacilities({ fit: props.fitFacilities });
  renderUserLocation();
  renderLines();

  if (props.selectedFacilityId !== null) {
    focusFacility(props.selectedFacilityId);
  }

  resizeObserver = new ResizeObserver(() => map?.invalidateSize());
  resizeObserver.observe(container.value);
});

watch(() => props.facilities, () => renderFacilities({ fit: props.fitFacilities }));
watch(() => props.boundaries, renderBoundaries);
watch(() => props.boundaryStyle, renderBoundaries, { deep: true });
watch(() => props.userLocation, renderUserLocation);
watch(() => props.pickLocation, renderUserLocation);
watch(() => props.lines, renderLines, { deep: true });
watch(() => props.selectedFacilityId, (id) => {
  if (id === null || id === undefined) {
    map?.closePopup();
    return;
  }
  focusFacility(id);
});
watch(
  () => props.showBoundaries,
  (visible) => {
    if (!map || !boundaryLayer) {
      return;
    }
    if (visible) {
      boundaryLayer.addTo(map);
    } else {
      boundaryLayer.remove();
    }
  },
);

onBeforeUnmount(() => {
  if (outsideClickHandler) {
    document.removeEventListener('pointerdown', outsideClickHandler, true);
    outsideClickHandler = null;
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
  map?.remove();
  map = null;
  markers.clear();
});
</script>

<template>
  <div
    class="relative overflow-hidden rounded-card border border-line bg-canvas"
    :class="[pickLocation ? 'cursor-crosshair' : '', interactive ? '' : 'select-none']"
  >
    <div ref="container" class="z-0 w-full" :class="heightClass"></div>
  </div>
</template>
