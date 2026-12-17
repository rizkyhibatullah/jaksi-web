<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import LeafletMap from '../map/LeafletMap.vue';

const props = defineProps({
  open: { type: Boolean, default: false },
  latitude: { type: [Number, String], default: null },
  longitude: { type: [Number, String], default: null },
  boundaries: { type: Object, default: null },
  title: { type: String, default: 'Tentukan titik kejadian' },
});

const emit = defineEmits(['select', 'close']);

const JAKARTA_BARAT_BOUNDS = {
  minLatitude: -6.26,
  maxLatitude: -6.07,
  minLongitude: 106.68,
  maxLongitude: 106.84,
};

const closeButton = ref(null);
const draft = ref({ latitude: null, longitude: null });

function parseCoordinate(value) {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

const selectedPoint = computed(() => {
  const latitude = parseCoordinate(draft.value.latitude);
  const longitude = parseCoordinate(draft.value.longitude);
  return latitude !== null && longitude !== null ? [latitude, longitude] : null;
});

const initialCenter = computed(() => {
  const latitude = parseCoordinate(props.latitude);
  const longitude = parseCoordinate(props.longitude);
  return latitude !== null && longitude !== null ? [latitude, longitude] : [-6.1683, 106.7587];
});

const outsideJakartaBarat = computed(() => {
  if (!selectedPoint.value) {
    return false;
  }
  const [latitude, longitude] = selectedPoint.value;
  return (
    latitude < JAKARTA_BARAT_BOUNDS.minLatitude ||
    latitude > JAKARTA_BARAT_BOUNDS.maxLatitude ||
    longitude < JAKARTA_BARAT_BOUNDS.minLongitude ||
    longitude > JAKARTA_BARAT_BOUNDS.maxLongitude
  );
});

function formatCoordinate(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(6) : '-';
}

function applyDraftFromProps() {
  draft.value = {
    latitude: parseCoordinate(props.latitude),
    longitude: parseCoordinate(props.longitude),
  };
}

function handlePick({ latitude, longitude }) {
  draft.value = {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

function confirmSelection() {
  if (!selectedPoint.value || outsideJakartaBarat.value) {
    return;
  }
  emit('select', {
    latitude: selectedPoint.value[0],
    longitude: selectedPoint.value[1],
  });
}

function close() {
  emit('close');
}

function handleBackdropClick(event) {
  if (event.target === event.currentTarget) {
    close();
  }
}

function handleKeydown(event) {
  if (!props.open) {
    return;
  }
  if (event.key === 'Escape') {
    close();
  }
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      applyDraftFromProps();
      document.addEventListener('keydown', handleKeydown);
      document.body.style.overflow = 'hidden';
      await nextTick();
      closeButton.value?.focus();
    } else {
      document.removeEventListener('keydown', handleKeydown);
      document.body.style.overflow = '';
    }
  },
  { immediate: true },
);

watch(
  () => [props.latitude, props.longitude],
  () => {
    if (props.open) {
      applyDraftFromProps();
    }
  },
);

onBeforeUnmount(() => {
  document.removeEventListener('keydown', handleKeydown);
  document.body.style.overflow = '';
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[80] flex items-center justify-center bg-navy-900/55 p-3 sm:p-6"
      role="presentation"
      @click="handleBackdropClick"
    >
      <section
        class="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-card border border-line bg-paper shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="coordinate-picker-title"
      >
        <div class="card-head shrink-0">
          <div>
            <h2 id="coordinate-picker-title" class="card-title">{{ title }}</h2>
            <p class="card-sub">Klik peta atau geser marker untuk memilih titik. Koordinat memakai WGS84.</p>
          </div>
          <button ref="closeButton" type="button" class="btn btn-ghost btn-sm" aria-label="Tutup pemilih koordinat" @click="close">
            <AppIcon name="close" :size="16" />
          </button>
        </div>

        <div class="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          <LeafletMap
            :center="initialCenter"
            :boundaries="boundaries"
            :user-location="selectedPoint"
            :pick-location="true"
            :interactive="true"
            :fit-facilities="false"
            height-class="h-[360px] sm:h-[440px]"
            @pick="handlePick"
          />
          <div class="mt-3 rounded-xl border border-line bg-canvas p-3.5">
            <div class="grid grid-cols-1 gap-2 text-[12px] text-soft sm:grid-cols-2">
              <p>Latitude: <span class="font-semibold text-navy-700">{{ formatCoordinate(draft.latitude) }}</span></p>
              <p>Longitude: <span class="font-semibold text-navy-700">{{ formatCoordinate(draft.longitude) }}</span></p>
            </div>
            <p v-if="!selectedPoint" class="mt-2 text-[11px] text-muted">
              Belum ada titik dipilih. Klik area peta untuk menentukan lokasi kejadian.
            </p>
            <p v-else-if="outsideJakartaBarat" class="mt-2 flex items-start gap-1.5 text-[11px] text-danger-500">
              <AppIcon name="alert" :size="13" class="mt-0.5 shrink-0" />
              Titik berada di luar batas Jakarta Barat. Pilih titik lain sebelum melanjutkan.
            </p>
          </div>
        </div>

        <div class="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line bg-paper px-4 py-3">
          <button type="button" class="btn btn-secondary btn-sm" @click="close">Batal</button>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            :disabled="!selectedPoint || outsideJakartaBarat"
            @click="confirmSelection"
          >
            <AppIcon name="check" :size="14" />
            Gunakan titik ini
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

