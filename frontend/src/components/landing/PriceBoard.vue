<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import LandingSectionLabel from './LandingSectionLabel.vue';
import { formatDateTime, formatNumber, formatPrice } from '../../utils/format.js';

const props = defineProps({
  items: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
});

defineEmits(['retry']);

const MAX_ITEMS = 6;
const CONDITION_LABELS = {
  clean: 'Bersih',
  mixed: 'Campur',
  contaminated: 'Kotor',
};
const CONDITION_TONES = {
  clean: 'bg-eco-500',
  mixed: 'bg-warn-500',
  contaminated: 'bg-danger-500',
};

const uniqueItems = computed(() => {
  const seen = new Set();
  const result = [];

  for (const item of props.items) {
    const key = `${item.waste_class_id}:${item.condition}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(item);
    if (result.length >= MAX_ITEMS) {
      break;
    }
  }

  return result;
});

const latestUpdate = computed(() => {
  let latest = null;
  let latestTime = -Infinity;

  for (const item of uniqueItems.value) {
    const time = new Date(item.created_at).getTime();
    if (Number.isNaN(time) || time <= latestTime) {
      continue;
    }
    latestTime = time;
    latest = item.created_at;
  }

  return latest;
});

const hasItems = computed(() => uniqueItems.value.length > 0);
const showTicker = computed(() => hasItems.value && !props.loading && !props.error);

const pausedByUser = ref(false);
const intersecting = ref(true);
const documentHidden = ref(false);
const reduceMotion = ref(false);
const tickerViewport = ref(null);
let observer = null;
let motionQuery = null;
let motionListener = null;

const isPaused = computed(
  () => pausedByUser.value || !intersecting.value || documentHidden.value || reduceMotion.value,
);

function conditionLabel(value) {
  return CONDITION_LABELS[value] ?? value ?? '-';
}

function conditionTone(value) {
  return CONDITION_TONES[value] ?? 'bg-brand-300';
}

function unitLabel(item) {
  return item.unit ? `/${item.unit}` : '';
}

function differenceText(item, compact = false) {
  if (item.previous_price === null || item.previous_price === undefined) {
    return 'Baru';
  }

  const amount = Number(item.change_amount ?? 0);
  if (amount === 0) {
    return 'Tetap';
  }

  const arrow = amount > 0 ? '▲' : '▼';
  if (compact) {
    return item.change_percentage === null || item.change_percentage === undefined
      ? arrow
      : `${arrow} ${formatNumber(Math.abs(item.change_percentage))}%`;
  }

  const percentage =
    item.change_percentage === null || item.change_percentage === undefined
      ? ''
      : ` (${formatNumber(Math.abs(item.change_percentage))}%)`;

  return `${arrow} ${formatPrice(Math.abs(amount))}${percentage}`;
}

function differenceTone(item, onDark = false) {
  if (item.previous_price === null || item.previous_price === undefined) {
    return onDark ? 'text-brand-100' : 'text-brand-500';
  }

  const amount = Number(item.change_amount ?? 0);
  if (amount > 0) {
    return onDark ? 'text-eco-100' : 'text-eco-500';
  }
  if (amount < 0) {
    return onDark ? 'text-danger-100' : 'text-danger-500';
  }
  return onDark ? 'text-brand-200' : 'text-muted';
}

function togglePause() {
  pausedByUser.value = !pausedByUser.value;
}

function handleVisibility() {
  documentHidden.value = document.hidden;
}

onMounted(() => {
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  reduceMotion.value = motionQuery.matches;
  motionListener = (event) => {
    reduceMotion.value = event.matches;
  };
  motionQuery.addEventListener?.('change', motionListener);

  document.addEventListener('visibilitychange', handleVisibility);
  documentHidden.value = document.hidden;

  if (typeof IntersectionObserver !== 'undefined' && tickerViewport.value) {
    observer = new IntersectionObserver(
      ([entry]) => {
        intersecting.value = entry.isIntersecting;
      },
      { threshold: 0.15 },
    );
    observer.observe(tickerViewport.value);
  }
});

onBeforeUnmount(() => {
  observer?.disconnect();
  document.removeEventListener('visibilitychange', handleVisibility);
  motionQuery?.removeEventListener?.('change', motionListener);
});
</script>

<template>
  <section id="harga" class="scroll-mt-24 border-b border-line bg-canvas">
    <div class="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div class="grid gap-8 lg:grid-cols-[0.72fr_1.28fr] lg:items-start lg:gap-14">
        <div v-reveal class="lg:pt-1">
          <LandingSectionLabel index="04" label="Info harga" />
          <h2 class="mt-2 max-w-sm font-serif text-[31px] leading-tight tracking-tight text-navy-700 sm:text-[38px]">
            Harga acuan, dari catatan pengelola.
          </h2>
          <p class="mt-4 max-w-md text-[13.5px] leading-relaxed text-soft">
            Perubahan terbaru harga bank sampah per kilogram di Jakarta Barat. Angka ini referensi, bukan penawaran.
          </p>
          <div class="mt-6 flex flex-wrap items-center gap-3">
            <RouterLink :to="{ name: 'priceNews' }" class="btn btn-secondary">
              Lihat semua info harga
              <AppIcon name="chevronRight" :size="14" />
            </RouterLink>
          </div>
          <p class="mt-5 flex max-w-sm items-start gap-2 text-[11px] leading-relaxed text-muted">
            <AppIcon name="info" :size="13" class="mt-0.5 shrink-0 text-brand-400" />
            Sumber: pengelola unit RT/RW. Harga dapat berubah sesuai pencatatan terbaru.
          </p>
        </div>

        <div v-reveal class="min-w-0 overflow-hidden rounded-card border border-line bg-paper shadow-soft">
          <div class="flex items-center gap-3 bg-brand-600 px-4 py-2.5 text-white sm:px-5">
            <span class="inline-flex shrink-0 items-center gap-1.5 text-[8.5px] font-semibold uppercase tracking-[0.16em] text-brand-200 sm:text-[9px]">
              <span class="h-1.5 w-1.5 rounded-full bg-eco-100" aria-hidden="true"></span>
              Harga acuan
            </span>

            <div
              ref="tickerViewport"
              class="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              :class="reduceMotion ? '' : 'lg:overflow-hidden'"
            >
              <div
                v-if="showTicker"
                class="ticker-track flex w-max items-center"
                :data-paused="isPaused ? 'true' : 'false'"
                aria-hidden="true"
              >
                <ul class="flex items-center gap-5 pr-5">
                  <li
                    v-for="item in uniqueItems"
                    :key="item.price_reference_id"
                    class="flex items-center gap-2 whitespace-nowrap text-[11px]"
                  >
                    <span class="font-medium text-white">{{ item.display_name }}</span>
                    <span class="text-brand-200/80">{{ conditionLabel(item.condition) }}</span>
                    <span class="font-mono font-semibold text-white">
                      {{ formatPrice(item.price) }}{{ unitLabel(item) }}
                    </span>
                    <span class="font-mono text-[10px] font-semibold" :class="differenceTone(item, true)">
                      {{ differenceText(item, true) }}
                    </span>
                    <span class="ml-1 h-3 w-px bg-white/15" aria-hidden="true"></span>
                  </li>
                </ul>
                <ul class="hidden items-center gap-5 pr-5 lg:flex">
                  <li
                    v-for="item in uniqueItems"
                    :key="item.price_reference_id"
                    class="flex items-center gap-2 whitespace-nowrap text-[11px]"
                  >
                    <span class="font-medium text-white">{{ item.display_name }}</span>
                    <span class="text-brand-200/80">{{ conditionLabel(item.condition) }}</span>
                    <span class="font-mono font-semibold text-white">
                      {{ formatPrice(item.price) }}{{ unitLabel(item) }}
                    </span>
                    <span class="font-mono text-[10px] font-semibold" :class="differenceTone(item, true)">
                      {{ differenceText(item, true) }}
                    </span>
                    <span class="ml-1 h-3 w-px bg-white/15" aria-hidden="true"></span>
                  </li>
                </ul>
              </div>
              <p v-else-if="loading" class="py-1 text-[10.5px] text-brand-200">Memuat harga acuan...</p>
              <p v-else-if="error" class="py-1 text-[10.5px] text-brand-200">Harga acuan gagal dimuat.</p>
              <p v-else class="py-1 text-[10.5px] text-brand-200">Belum ada harga acuan yang dicatat.</p>
            </div>

            <button
              v-if="showTicker && !reduceMotion"
              type="button"
              class="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 text-brand-100 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60 lg:inline-flex"
              :aria-label="pausedByUser ? 'Lanjutkan ticker harga' : 'Jeda ticker harga'"
              :aria-pressed="pausedByUser"
              @click="togglePause"
            >
              <AppIcon :name="pausedByUser ? 'play' : 'pause'" :size="12" />
            </button>
          </div>

          <div v-if="loading" class="space-y-3 p-4 sm:p-5" aria-live="polite">
            <div v-for="index in 4" :key="index" class="flex items-center justify-between gap-4">
              <div class="min-w-0 flex-1 space-y-2">
                <span class="block h-2.5 w-28 animate-pulse rounded bg-line"></span>
                <span class="block h-2 w-16 animate-pulse rounded bg-line"></span>
              </div>
              <span class="h-3 w-20 animate-pulse rounded bg-line"></span>
            </div>
          </div>

          <div v-else-if="error" class="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="text-[12.5px] font-semibold text-navy-700">Harga acuan belum dapat dimuat.</p>
              <p class="mt-1 text-[11.5px] leading-relaxed text-soft">
                Coba lagi atau buka halaman Info Harga.
              </p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm self-start" @click="$emit('retry')">
              Coba lagi
            </button>
          </div>

          <div v-else-if="!hasItems" class="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="text-[12.5px] font-semibold text-navy-700">Belum ada harga acuan yang dicatat.</p>
              <p class="mt-1 text-[11.5px] leading-relaxed text-soft">
                Harga akan muncul setelah pengelola unit mencatat versi baru.
              </p>
            </div>
            <RouterLink :to="{ name: 'priceNews' }" class="btn btn-secondary btn-sm self-start">
              Buka Info Harga
            </RouterLink>
          </div>

          <template v-else>
            <div class="divide-y divide-line/70">
              <div
                v-for="item in uniqueItems"
                :key="item.price_reference_id"
                class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-5"
              >
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <span
                      class="h-1.5 w-1.5 shrink-0 rounded-full"
                      :class="conditionTone(item.condition)"
                      aria-hidden="true"
                    ></span>
                    <p class="truncate text-[12.5px] font-semibold text-navy-700">{{ item.display_name }}</p>
                  </div>
                  <p class="mt-0.5 text-[10px] text-muted">
                    <span class="font-mono uppercase tracking-[0.08em]">{{ item.class_code }}</span>
                    <span class="mx-1.5 text-line">/</span>
                    {{ conditionLabel(item.condition) }}
                    <span v-if="!item.unit" class="ml-1 text-warn-500">· satuan belum tersedia</span>
                  </p>
                </div>
                <div class="text-right">
                  <p class="font-mono text-[13px] font-semibold tabular-nums text-navy-700">
                    {{ formatPrice(item.price) }}<span class="text-[10px] font-normal text-muted">{{ unitLabel(item) }}</span>
                  </p>
                  <p class="mt-0.5 font-mono text-[10px] font-semibold" :class="differenceTone(item)">
                    {{ differenceText(item) }}
                  </p>
                </div>
              </div>
            </div>
            <div class="flex flex-col gap-1 border-t border-line bg-canvas/40 px-4 py-2.5 text-[10px] text-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <span>Diperbarui {{ formatDateTime(latestUpdate) }}</span>
              <span>Harga acuan, bukan penawaran.</span>
            </div>
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
@keyframes price-ticker {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-50%);
  }
}

@media (min-width: 1024px) {
  .ticker-track {
    animation: price-ticker 48s linear infinite;
  }

  .ticker-track:hover,
  .ticker-track[data-paused='true'] {
    animation-play-state: paused;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ticker-track {
    animation: none;
  }
}
</style>
