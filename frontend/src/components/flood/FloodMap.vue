<script setup>
import { computed, ref } from 'vue';
import {
  FLOOD_CLASS_LABELS,
  FLOOD_LAYERS,
  buildFloodLinePath,
  buildFloodPath,
  buildFloodPointPath,
  createFloodProjection,
  formatFloodNumber,
  projectFloodPoint,
} from '../../utils/flood.js';

const props = defineProps({
  rows: { type: Array, required: true },
  points: { type: Array, default: () => [] },
  rivers: { type: Array, default: () => [] },
  layer: { type: String, default: 'kelas' },
  selectedIndex: { type: Number, default: null },
  kecamatan: { type: String, default: 'Semua' },
  showPoints: { type: Boolean, default: false },
  showRivers: { type: Boolean, default: false },
});

const emit = defineEmits(['select']);

const mapBox = ref(null);
const tooltip = ref({
  visible: false,
  left: 0,
  top: 0,
  title: '',
  lines: [],
});

const projection = computed(() => createFloodProjection(props.rows));
const layerDefinition = computed(() => FLOOD_LAYERS[props.layer] ?? FLOOD_LAYERS.kelas);

const paths = computed(() =>
  props.rows.map((row, index) => ({
    row,
    index,
    d: buildFloodPath(row, projection.value.project),
  })),
);

const riverPaths = computed(() =>
  props.rivers.map((line, index) => ({
    index,
    d: buildFloodLinePath(line, projection.value.project),
  })),
);

const pointPaths = computed(() =>
  props.points.map((point, index) => ({
    point,
    index,
    isWarning: point.st !== 'konsisten',
    d: buildFloodPointPath(point, projection.value.project),
    ...projectFloodPoint(point, projection.value.project),
  })),
);

function fillFor(row) {
  return layerDefinition.value.fill(row);
}

function hideTooltip() {
  tooltip.value.visible = false;
}

function showRowTooltip(event, row) {
  const box = mapBox.value?.getBoundingClientRect();
  if (!box) {
    return;
  }

  tooltip.value = {
    visible: true,
    left: Math.max(4, Math.min(event.clientX - box.left + 12, box.width - 244)),
    top: Math.max(4, event.clientY - box.top - 10),
    title: row.n,
    lines: [
      row.kec,
      `${FLOOD_CLASS_LABELS[row.kelas]} · ${row.np}/4 periode · skor ${formatFloodNumber(row.skor, 2)}`,
    ],
  };
}

function pointCoordinateNote(point) {
  if (point.st === 'konsisten') {
    return 'Koordinat sesuai kelurahan';
  }
  if (point.st === 'beda kelurahan') {
    return `Koordinat jatuh di ${point.kk}`;
  }
  const distance = point.dl ? ` (${formatFloodNumber(point.dl)} m dari ${point.kt})` : '';
  return `Koordinat di luar batas kelurahan${distance}`;
}

function showPointTooltip(event, point) {
  const box = mapBox.value?.getBoundingClientRect();
  if (!box) {
    return;
  }

  const lines = [`Kelurahan tertulis: ${point.ks}`, pointCoordinateNote(point)];
  if (point.st !== 'konsisten') {
    lines.push('Perlu verifikasi ke sumber data');
  }
  if (point.jr !== null && point.jr !== undefined) {
    lines.push(`Jarak ke sungai: ${formatFloodNumber(point.jr)} m`);
  }

  tooltip.value = {
    visible: true,
    left: Math.max(4, Math.min(event.clientX - box.left + 12, box.width - 244)),
    top: Math.max(4, event.clientY - box.top - 10),
    title: 'Titik rawan 2024',
    lines,
  };
}
</script>

<template>
  <div ref="mapBox" class="relative rounded-xl border border-line bg-canvas/40 p-2">
    <svg
      :viewBox="`0 0 ${projection.width} ${projection.height}`"
      class="flood-map-svg"
      role="img"
      aria-label="Peta kelurahan Jakarta Barat"
    >
      <g>
        <path
          v-for="item in paths"
          :key="item.row.n"
          :d="item.d"
          class="flood-map-path"
          :class="{
            'is-dim': kecamatan !== 'Semua' && item.row.kec !== kecamatan,
            'is-selected': item.index === selectedIndex,
          }"
          :style="{ fill: fillFor(item.row) }"
          :aria-label="`${item.row.n}, ${item.row.kec}`"
          fill-rule="evenodd"
          role="button"
          tabindex="0"
          @click="emit('select', item.index)"
          @keydown.enter.prevent="emit('select', item.index)"
          @keydown.space.prevent="emit('select', item.index)"
          @mousemove="showRowTooltip($event, item.row)"
          @mouseleave="hideTooltip"
        />
      </g>

      <g v-if="showRivers" class="flood-map-rivers" aria-hidden="true">
        <path
          v-for="item in riverPaths"
          :key="`river-${item.index}`"
          :d="item.d"
          class="flood-map-river"
        />
      </g>

      <g v-if="showPoints">
        <template v-for="item in pointPaths" :key="`${item.point.ks}-${item.index}`">
          <path
            v-if="item.isWarning"
            :d="item.d"
            class="flood-map-point is-warning"
            @mousemove="showPointTooltip($event, item.point)"
            @mouseleave="hideTooltip"
          />
          <circle
            v-else
            :cx="item.x"
            :cy="item.y"
            r="5"
            class="flood-map-point"
            @mousemove="showPointTooltip($event, item.point)"
            @mouseleave="hideTooltip"
          />
        </template>
      </g>
    </svg>

    <div
      v-show="tooltip.visible"
      class="pointer-events-none absolute z-10 max-w-[240px] -translate-y-full rounded-lg bg-navy-700 px-3 py-2 text-[11.5px] leading-snug text-paper shadow-lg"
      :style="{ left: `${tooltip.left}px`, top: `${tooltip.top}px` }"
      role="tooltip"
    >
      <p class="font-semibold">{{ tooltip.title }}</p>
      <p v-for="line in tooltip.lines" :key="line" class="mt-0.5 text-paper/75">{{ line }}</p>
    </div>
  </div>
</template>

<style scoped>
.flood-map-svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 68vh;
}

.flood-map-path {
  stroke: var(--color-canvas);
  stroke-width: 0.7;
  vector-effect: non-scaling-stroke;
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.flood-map-path:hover,
.flood-map-path:focus-visible,
.flood-map-path.is-selected {
  stroke: var(--color-navy-700);
  stroke-width: 1.8;
  outline: none;
}

.flood-map-path.is-selected {
  stroke-width: 2.6;
}

.flood-map-path.is-dim {
  opacity: 0.22;
}

.flood-map-rivers {
  pointer-events: none;
}

.flood-map-river {
  fill: none;
  stroke: #1f6fb2;
  stroke-width: 1.6;
  stroke-linejoin: round;
  stroke-linecap: round;
  opacity: 0.85;
  vector-effect: non-scaling-stroke;
}

.flood-map-point {
  fill: var(--color-navy-700);
  stroke: var(--color-paper);
  stroke-width: 0.8;
  vector-effect: non-scaling-stroke;
  cursor: help;
}

.flood-map-point.is-warning {
  fill: #f2a900;
  stroke: #111111;
  stroke-width: 1;
}
</style>
