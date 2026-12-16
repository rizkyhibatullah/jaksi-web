<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatNumber } from '../../utils/format.js';

const props = defineProps({
  overview: { type: Object, default: null },
  overviewLoading: { type: Boolean, default: false },
  overviewError: { type: Object, default: null },
  fireSummary: { type: Object, default: null },
  fireLoading: { type: Boolean, default: false },
  fireError: { type: Object, default: null },
  floodSummary: { type: Object, default: null },
});

function statValue(value) {
  return value === null || value === undefined ? '–' : formatNumber(value);
}

const fire = computed(() => props.fireSummary?.ringkasan ?? null);

const modules = computed(() => [
  {
    key: 'sampah',
    title: 'Sampah',
    caption: 'Deteksi foto, pemilahan, fasilitas.',
    icon: 'leaf',
    tone: 'bg-brand-50 text-brand-500',
    to: { name: 'deteksi' },
    loading: props.overviewLoading || (!props.overview && !props.overviewError),
    error: Boolean(props.overviewError),
    stats: [
      { label: 'Fasilitas', value: statValue(props.overview?.facilities?.total) },
      { label: 'Kelas sampah', value: statValue(props.overview?.waste_classes?.total) },
    ],
  },
  {
    key: 'kebakaran',
    title: 'Kebakaran',
    caption: 'Risiko, hotspot, pos pemadam, hidran.',
    icon: 'flame',
    tone: 'bg-danger-100 text-danger-500',
    to: { name: 'kebakaran' },
    loading: props.fireLoading || (!fire.value && !props.fireError),
    error: Boolean(props.fireError),
    stats: [
      { label: 'Hotspot', value: statValue(fire.value?.total_hotspot) },
      { label: 'Hidran', value: statValue(fire.value?.total_hidran_unit) },
    ],
  },
  {
    key: 'banjir',
    title: 'Banjir',
    caption: 'Kekambuhan banjir per kelurahan.',
    icon: 'droplet',
    tone: 'bg-info-50 text-info-500',
    to: { name: 'banjir' },
    loading: false,
    error: !props.floodSummary,
    stats: [
      { label: 'Kelurahan kronis', value: statValue(props.floodSummary?.chronic) },
      { label: 'Klaster rawan', value: statValue(props.floodSummary?.hotspots) },
    ],
  },
]);
</script>

<template>
  <section class="border-b border-line">
    <div class="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.06fr_0.94fr] lg:gap-16 lg:px-8 lg:pb-20 lg:pt-20">
      <div>
        <p class="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          <span class="h-px w-7 bg-brand-300" aria-hidden="true"></span>
          Jakarta Barat
        </p>

        <h1 class="mt-5 font-serif text-[34px] leading-[1.04] tracking-tight text-navy-700 sm:text-[46px] lg:text-[54px]">
          <span class="block">Kenali lingkungan</span>
          <span class="block text-brand-500">Jakarta Barat.</span>
        </h1>

        <p class="mt-5 max-w-lg text-[14px] leading-relaxed text-soft sm:text-[15px]">
          Deteksi jenis sampah dari foto, cari bank sampah atau TPS3R terdekat, dan pantau risiko kebakaran serta banjir per kelurahan.
        </p>

        <div class="mt-7 flex flex-wrap gap-3">
          <RouterLink :to="{ name: 'deteksi' }" class="btn btn-primary">
            <AppIcon name="camera" :size="16" />
            Mulai deteksi
          </RouterLink>
          <RouterLink :to="{ name: 'landing', hash: '#layanan' }" class="btn btn-secondary">
            <AppIcon name="layers" :size="16" />
            Jelajahi layanan
          </RouterLink>
        </div>
      </div>

      <div class="grid gap-3" data-testid="hero-modules">
        <RouterLink
          v-for="module in modules"
          :key="module.key"
          :to="module.to"
          class="group flex items-center gap-4 rounded-card border border-line bg-paper px-4 py-4 transition hover:border-brand-300 hover:shadow-soft sm:px-5"
        >
          <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1 ring-line" :class="module.tone">
            <AppIcon :name="module.icon" :size="19" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-center justify-between gap-3">
              <span class="text-[14px] font-semibold text-navy-700">{{ module.title }}</span>
              <AppIcon
                name="chevronRight"
                :size="14"
                class="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-500"
              />
            </span>
            <span class="mt-0.5 block text-[11.5px] leading-relaxed text-muted">{{ module.caption }}</span>

            <span v-if="module.loading" class="mt-2.5 flex gap-4" aria-hidden="true">
              <span class="block h-3.5 w-20 animate-pulse rounded bg-line"></span>
              <span class="block h-3.5 w-24 animate-pulse rounded bg-line"></span>
            </span>
            <span v-else-if="module.error" class="mt-2 block text-[11px] text-muted">Data belum tersedia</span>
            <span v-else class="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span v-for="stat in module.stats" :key="stat.label" class="inline-flex items-baseline gap-1.5">
                <span class="font-mono text-[15px] font-semibold leading-none text-navy-700">{{ stat.value }}</span>
                <span class="text-[10.5px] text-muted">{{ stat.label }}</span>
              </span>
            </span>
          </span>
        </RouterLink>
      </div>
    </div>
  </section>
</template>
