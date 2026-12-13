<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { facilityTypeLabel } from '../../utils/format.js';
import { buildGeoPath, createGeoProjection } from '../../utils/geoMap.js';

const props = defineProps({
  facilities: { type: Array, default: () => [] },
  boundaries: { type: Object, default: null },
  heightClass: { type: String, default: 'h-[360px] sm:h-[400px]' },
});

const BOUNDARY_FILLS = ['#f7f2e6', '#f4eede', '#f9f5ec', '#f1ebdb'];
const FACILITY_COLORS = {
  BSU: '#2f5540',
  BSI: '#3f7a52',
  TPS3R: '#b1792d',
};

const mapBox = ref(null);
const size = ref({ width: 640, height: 440 });
const tooltip = ref({ visible: false, left: 0, top: 0, below: false, title: '', lines: [] });

let resizeObserver = null;

const projection = computed(() =>
  createGeoProjection(
    props.boundaries?.features ?? [],
    props.facilities
      .map((facility) => [Number(facility.longitude), Number(facility.latitude)])
      .filter(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat)),
    {
      width: size.value.width,
      height: size.value.height,
      padding: size.value.width < 480 ? 18 : 26,
    },
  ),
);

const boundaryPaths = computed(() => {
  if (!projection.value) {
    return [];
  }
  return (props.boundaries?.features ?? []).map((feature, index) => {
    const name = feature.properties?.name ?? `Kelurahan ${index + 1}`;
    return {
      key: name,
      name,
      district: feature.properties?.district ?? '',
      d: buildGeoPath(feature.geometry, projection.value.project),
      fill: BOUNDARY_FILLS[hashIndex(name, BOUNDARY_FILLS.length)],
    };
  });
});

const facilityPoints = computed(() => {
  if (!projection.value) {
    return [];
  }
  return props.facilities
    .filter((facility) => Number.isFinite(Number(facility.latitude)) && Number.isFinite(Number(facility.longitude)))
    .map((facility) => {
      const [x, y] = projection.value.project([Number(facility.longitude), Number(facility.latitude)]);
      return {
        id: facility.id,
        name: facility.name,
        facilityType: facility.facility_type,
        subdistrict: facility.subdistrict,
        district: facility.district,
        x,
        y,
        color: FACILITY_COLORS[facility.facility_type] ?? '#686b61',
      };
    });
});

const ariaLabel = computed(
  () => `Peta vektor sebaran ${facilityPoints.value.length} fasilitas sampah di Jakarta Barat`,
);

function hashIndex(value, length) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash % length;
}

function updateTooltip(event, title, lines) {
  const box = mapBox.value?.getBoundingClientRect();
  if (!box) {
    return;
  }
  const cursorX = event.clientX - box.left;
  const cursorY = event.clientY - box.top;
  const below = cursorY < 96;
  tooltip.value = {
    visible: true,
    left: Math.max(6, Math.min(cursorX + 14, box.width - 226)),
    top: below ? Math.max(8, Math.min(cursorY + 16, box.height - 84)) : Math.max(36, cursorY - 12),
    below,
    title,
    lines: lines.filter(Boolean),
  };
}

function showFacilityTooltip(event, facility) {
  updateTooltip(event, facility.name, [
    facilityTypeLabel(facility.facilityType),
    [facility.subdistrict, facility.district].filter(Boolean).join(', '),
  ]);
}

function showBoundaryTooltip(event, boundary) {
  updateTooltip(event, boundary.name, [boundary.district ? `Kecamatan ${boundary.district}` : '']);
}

function hideTooltip() {
  tooltip.value.visible = false;
}

function syncSize() {
  const rect = mapBox.value?.getBoundingClientRect();
  if (rect?.width && rect?.height) {
    size.value = { width: Math.round(rect.width), height: Math.round(rect.height) };
  }
}

onMounted(() => {
  syncSize();
  resizeObserver = new ResizeObserver(syncSize);
  resizeObserver.observe(mapBox.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<template>
  <div
    ref="mapBox"
    class="relative isolate overflow-hidden rounded-card border border-line bg-canvas"
    :class="heightClass"
    @mouseleave="hideTooltip"
  >
    <svg
      :viewBox="`0 0 ${size.width} ${size.height}`"
      class="hero-map-svg block h-full w-full select-none"
      role="img"
      :aria-label="ariaLabel"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <pattern id="landing-map-dots" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1" fill="#d8d1bf" opacity="0.55" />
        </pattern>
        <radialGradient id="landing-map-light" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stop-color="#fffdf8" stop-opacity="0.7" />
          <stop offset="100%" stop-color="#fffdf8" stop-opacity="0" />
        </radialGradient>
        <filter id="landing-map-shadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="9" flood-color="#20392b" flood-opacity="0.12" />
        </filter>
        <clipPath id="landing-map-clip">
          <path v-for="boundary in boundaryPaths" :key="`clip-${boundary.key}`" :d="boundary.d" />
        </clipPath>
      </defs>

      <rect :width="size.width" :height="size.height" fill="#ece7da" />
      <rect :width="size.width" :height="size.height" fill="url(#landing-map-dots)" />
      <rect :width="size.width" :height="size.height" fill="url(#landing-map-light)" />

      <g v-if="boundaryPaths.length" filter="url(#landing-map-shadow)" aria-hidden="true">
        <path
          v-for="boundary in boundaryPaths"
          :key="`silhouette-${boundary.key}`"
          :d="boundary.d"
          fill="#eae4d4"
        />
      </g>

      <g>
        <path
          v-for="boundary in boundaryPaths"
          :key="boundary.key"
          :d="boundary.d"
          class="hero-boundary"
          :style="{ fill: boundary.fill }"
          fill-rule="evenodd"
          @mousemove="showBoundaryTooltip($event, boundary)"
        />
      </g>

      <g :clip-path="boundaryPaths.length ? 'url(#landing-map-clip)' : undefined">
        <g
          v-for="facility in facilityPoints"
          :key="facility.id"
          class="hero-facility"
          @mousemove="showFacilityTooltip($event, facility)"
        >
          <circle :cx="facility.x" :cy="facility.y" r="5.5" fill="transparent" />
          <circle
            v-if="facility.facilityType === 'BSI'"
            :cx="facility.x"
            :cy="facility.y"
            r="5"
            class="hero-facility-pulse"
            :style="{ stroke: facility.color }"
          />
          <circle :cx="facility.x" :cy="facility.y" r="3.6" class="hero-facility-halo" :style="{ fill: facility.color }" />
          <circle :cx="facility.x" :cy="facility.y" r="2.1" class="hero-facility-dot" :style="{ fill: facility.color }" />
        </g>
      </g>
    </svg>

    <div
      v-show="tooltip.visible"
      class="pointer-events-none absolute z-20 max-w-[220px] rounded-lg bg-navy-700 px-3 py-2 text-[11.5px] leading-snug text-paper shadow-lg"
      :class="tooltip.below ? '' : '-translate-y-full'"
      :style="{ left: `${tooltip.left}px`, top: `${tooltip.top}px` }"
      role="tooltip"
    >
      <p class="font-semibold">{{ tooltip.title }}</p>
      <p v-for="line in tooltip.lines" :key="line" class="mt-0.5 text-paper/75">{{ line }}</p>
    </div>
  </div>
</template>

<style scoped>
.hero-map-svg {
  animation: hero-map-appear 800ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

.hero-boundary {
  stroke: #d8d1bf;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  transition: stroke 150ms ease;
}

.hero-boundary:hover {
  stroke: var(--color-brand-300);
  stroke-width: 1.4;
}

.hero-facility {
  cursor: help;
}

.hero-facility-halo {
  opacity: 0.16;
}

.hero-facility-dot {
  stroke: var(--color-paper);
  stroke-width: 0.9;
  vector-effect: non-scaling-stroke;
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 150ms ease;
}

.hero-facility:hover .hero-facility-dot {
  transform: scale(1.4);
}

.hero-facility-pulse {
  fill: none;
  stroke-width: 1.3;
  opacity: 0;
  vector-effect: non-scaling-stroke;
  transform-box: fill-box;
  transform-origin: center;
  animation: hero-map-pulse 3s ease-out infinite;
}

@keyframes hero-map-appear {
  from {
    opacity: 0;
    transform: scale(1.015);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes hero-map-pulse {
  0% {
    transform: scale(0.6);
    opacity: 0.5;
  }
  70% {
    transform: scale(2.1);
    opacity: 0;
  }
  100% {
    transform: scale(2.1);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-map-svg,
  .hero-facility-pulse {
    animation: none;
  }
}
</style>
