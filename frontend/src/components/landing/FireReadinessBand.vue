<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import LandingSectionLabel from './LandingSectionLabel.vue';
import { formatNumber } from '../../utils/format.js';

const props = defineProps({
  summary: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
});

defineEmits(['retry']);

const ringkasan = computed(() => props.summary?.ringkasan ?? null);
const totalKelurahan = computed(() => ringkasan.value?.total_kelurahan ?? 0);

const segments = computed(() => {
  const distribusi = ringkasan.value?.distribusi_kategori ?? {};
  const total = totalKelurahan.value;

  return [
    { key: 'tinggi', label: 'Tinggi', value: distribusi.Tinggi ?? 0, tone: 'bg-danger-500' },
    { key: 'sedang', label: 'Sedang', value: distribusi.Sedang ?? 0, tone: 'bg-warn-500' },
    { key: 'rendah', label: 'Rendah', value: distribusi.Rendah ?? 0, tone: 'bg-eco-500' },
  ].map((item) => ({
    ...item,
    percent: total > 0 ? (item.value / total) * 100 : 0,
  }));
});

const stats = computed(() => [
  { key: 'hotspot', label: 'Hotspot', value: ringkasan.value?.total_hotspot },
  { key: 'pos', label: 'Pos pemadam', value: ringkasan.value?.total_pos_pemadam },
  { key: 'hidran', label: 'Unit hidran', value: ringkasan.value?.total_hidran_unit },
]);

const hasData = computed(() => Boolean(ringkasan.value) && totalKelurahan.value > 0);
</script>

<template>
  <section class="border-b border-brand-500/40 bg-brand-600">
    <div class="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16 lg:px-8 lg:py-20">
      <div v-reveal>
        <LandingSectionLabel index="04" label="Kesiapsiagaan kebakaran" tone="dark" />
        <h2 class="mt-3 max-w-md font-serif text-[31px] leading-tight tracking-tight text-white sm:text-[38px]">
          Risiko kebakaran, per kelurahan.
        </h2>
        <p class="mt-4 max-w-md text-[13.5px] leading-relaxed text-white/70">
          Sebaran kategori risiko, hotspot, pos pemadam, dan hidran di Jakarta Barat.
        </p>
        <RouterLink :to="{ name: 'kebakaran' }" class="btn mt-6 bg-warn-500 text-white hover:bg-warn-500/90">
          Lihat peta risiko
          <AppIcon name="chevronRight" :size="14" />
        </RouterLink>
      </div>

      <div v-reveal class="rounded-card border border-white/10 bg-white/[0.04] p-4 sm:p-5">
        <div v-if="loading" class="space-y-4" aria-live="polite">
          <span class="block h-2.5 w-32 animate-pulse rounded bg-white/10"></span>
          <span class="block h-2.5 w-full animate-pulse rounded-full bg-white/10"></span>
          <div class="grid grid-cols-3 gap-3">
            <span v-for="index in 3" :key="index" class="block h-10 animate-pulse rounded bg-white/10"></span>
          </div>
        </div>

        <div v-else-if="error || !hasData" class="py-2">
          <p class="text-[12.5px] text-white/70">Ringkasan risiko belum dapat dimuat.</p>
          <button
            type="button"
            class="btn btn-sm mt-3 border-white/15 bg-white/10 text-white hover:bg-white/15"
            @click="$emit('retry')"
          >
            Coba lagi
          </button>
        </div>

        <template v-else>
          <div class="flex items-baseline justify-between gap-3">
            <p class="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/60">Kategori risiko</p>
            <p class="font-mono text-[10.5px] text-white/60">{{ formatNumber(totalKelurahan) }} kelurahan</p>
          </div>

          <div
            class="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10"
            role="img"
            :aria-label="`Distribusi risiko: ${segments.map((segment) => `${segment.label} ${segment.value}`).join(', ')}`"
          >
            <span
              v-for="segment in segments"
              :key="segment.key"
              :class="segment.tone"
              :style="{ width: `${segment.percent}%` }"
            ></span>
          </div>

          <div class="mt-3 grid grid-cols-3 gap-3">
            <div v-for="segment in segments" :key="segment.key">
              <div class="flex items-center gap-1.5">
                <span class="h-1.5 w-1.5 rounded-full" :class="segment.tone" aria-hidden="true"></span>
                <span class="text-[10.5px] text-white/70">{{ segment.label }}</span>
              </div>
              <p class="mt-0.5 font-mono text-[18px] font-semibold leading-none text-white">{{ formatNumber(segment.value) }}</p>
            </div>
          </div>

          <div class="mt-5 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
            <div v-for="stat in stats" :key="stat.key">
              <p class="font-mono text-[18px] font-semibold leading-none text-white">{{ formatNumber(stat.value) }}</p>
              <p class="mt-1 text-[10.5px] text-white/60">{{ stat.label }}</p>
            </div>
          </div>

          <p class="mt-4 text-[10.5px] leading-relaxed text-white/45">Data mengikuti sumber yang tersedia.</p>
        </template>
      </div>
    </div>
  </section>
</template>