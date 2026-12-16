<script setup>
import { computed } from 'vue';
import { formatNumber } from '../../utils/format.js';

const props = defineProps({
  overview: { type: Object, default: null },
  fireSummary: { type: Object, default: null },
  floodSummary: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
});

defineEmits(['retry']);

const stats = computed(() => {
  if (!props.overview) {
    return [];
  }

  const items = [
    {
      key: 'facilities',
      label: 'Fasilitas tercatat',
      value: formatNumber(props.overview.facilities.total),
    },
    {
      key: 'classes',
      label: 'Kelas sampah',
      value: formatNumber(props.overview.waste_classes.total),
    },
  ];

  const fire = props.fireSummary?.ringkasan;
  if (fire) {
    items.push({
      key: 'fire',
      label: 'Hotspot kebakaran',
      value: formatNumber(fire.total_hotspot ?? 0),
    });
  }

  if (props.floodSummary) {
    items.push({
      key: 'flood',
      label: 'Kelurahan kronis banjir',
      value: formatNumber(props.floodSummary.chronic ?? 0),
    });
  }

  return items;
});

const totalFacilities = computed(() => props.overview?.facilities?.total ?? 0);
const mappedFacilities = computed(() => props.overview?.facilities?.with_coordinates ?? 0);

const composition = computed(() => {
  const types = props.overview?.facilities?.by_type ?? {};
  const total = totalFacilities.value;

  return [
    { key: 'BSU', label: 'BSU', value: types.BSU ?? 0, tone: 'bg-brand-500' },
    { key: 'TPS3R', label: 'TPS3R', value: types.TPS3R ?? 0, tone: 'bg-warn-500' },
    { key: 'BSI', label: 'BSI', value: types.BSI ?? 0, tone: 'bg-eco-500' },
  ].map((item) => ({
    ...item,
    percent: total > 0 ? (item.value / total) * 100 : 0,
  }));
});

const mappedPercent = computed(() => {
  if (totalFacilities.value <= 0) {
    return 0;
  }
  return Math.round((mappedFacilities.value / totalFacilities.value) * 100);
});
</script>

<template>
  <section class="border-b border-line bg-paper">
    <div class="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 lg:px-8">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <p class="section-title">Ringkasan data</p>
        <p class="text-[11px] text-muted">Diperbarui dari data terbuka Jakarta Barat</p>
      </div>

      <div v-if="loading" class="mt-4 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-end">
        <div class="grid grid-cols-2 gap-5 sm:grid-cols-4" aria-live="polite">
          <div v-for="index in 4" :key="index">
            <span class="block h-2.5 w-20 animate-pulse rounded bg-line"></span>
            <span class="mt-3 block h-6 w-16 animate-pulse rounded bg-line"></span>
          </div>
        </div>
        <div class="rounded-xl border border-line bg-canvas/60 p-4">
          <span class="block h-2.5 w-24 animate-pulse rounded bg-line"></span>
          <span class="mt-3 block h-2 w-full animate-pulse rounded bg-line"></span>
          <span class="mt-3 block h-1.5 w-full animate-pulse rounded bg-line"></span>
        </div>
      </div>

      <div v-else-if="error" class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-[12.5px] text-soft">Ringkasan data belum dapat dimuat.</p>
        <button type="button" class="btn btn-secondary btn-sm self-start" @click="$emit('retry')">
          Coba lagi
        </button>
      </div>

      <div v-else-if="stats.length" class="mt-4 grid gap-6 lg:grid-cols-[1fr_340px] lg:items-end">
        <dl class="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <div v-for="stat in stats" :key="stat.key">
            <dt class="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted">{{ stat.label }}</dt>
            <dd class="mt-1.5 font-mono text-[26px] font-semibold leading-none tracking-tight text-navy-700">
              {{ stat.value }}
            </dd>
          </div>
        </dl>

        <div v-if="totalFacilities > 0" class="rounded-xl border border-line bg-canvas/60 p-4">
          <div class="flex items-center justify-between gap-3">
            <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Komposisi fasilitas</p>
            <span class="font-mono text-[10px] text-muted">{{ formatNumber(totalFacilities) }}</span>
          </div>

          <div class="mt-3 flex h-2 overflow-hidden rounded-full bg-line" role="img" aria-label="Komposisi tipe fasilitas">
            <span
              v-for="item in composition"
              :key="item.key"
              :class="item.tone"
              :style="{ width: `${item.percent}%` }"
            ></span>
          </div>

          <div class="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
            <span v-for="item in composition" :key="item.key" class="inline-flex items-center gap-1.5 text-[10px] text-soft">
              <span class="h-1.5 w-1.5 rounded-full" :class="item.tone" aria-hidden="true"></span>
              {{ item.label }}
              <span class="font-mono text-muted">{{ formatNumber(item.value) }}</span>
            </span>
          </div>

          <div class="mt-3 border-t border-line pt-3">
            <div class="flex items-center justify-between gap-3 text-[10px]">
              <span class="text-muted">Fasilitas berkoordinat</span>
              <span class="font-mono text-soft">
                {{ formatNumber(mappedFacilities) }} / {{ formatNumber(totalFacilities) }}
              </span>
            </div>
            <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line" role="img" :aria-label="`${mappedPercent}% fasilitas berkoordinat`">
              <span class="block h-full rounded-full bg-info-500" :style="{ width: `${mappedPercent}%` }"></span>
            </div>
          </div>
        </div>
      </div>

      <p v-else class="mt-4 text-[12.5px] text-soft">Ringkasan data belum tersedia.</p>
    </div>
  </section>
</template>