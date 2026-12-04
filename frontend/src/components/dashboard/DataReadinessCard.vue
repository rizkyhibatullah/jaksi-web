<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatNumber } from '../../utils/format.js';

const props = defineProps({
  facilities: { type: Object, required: true },
  prices: { type: Object, required: true },
  materials: { type: Object, required: true },
});

function percentLabel(part, total) {
  if (!total) {
    return '0%';
  }
  const percent = (part / total) * 100;
  return `${percent.toFixed(percent > 0 && percent < 10 ? 1 : 0).replace('.', ',')}%`;
}

const rows = computed(() => [
  {
    label: 'Fasilitas berkoordinat',
    value: props.facilities.with_coordinates,
    total: props.facilities.total,
    hint: `${formatNumber(props.facilities.without_coordinates)} fasilitas belum memiliki koordinat`,
    bar: 'bg-brand-500',
  },
  {
    label: 'Harga terverifikasi',
    value: props.prices.verified,
    total: props.prices.total,
    hint: `${formatNumber(props.facilities.with_prices)} fasilitas memiliki data harga`,
    bar: 'bg-eco-500',
  },
  {
    label: 'Material accepted',
    value: props.materials.accepted,
    total: props.materials.total,
    hint: `${formatNumber(props.materials.unknown)} material belum dipetakan`,
    bar: 'bg-warn-500',
  },
]);
</script>

<template>
  <section class="card flex flex-col">
    <div class="card-head">
      <div>
        <h2 class="card-title">Kesiapan data</h2>
        <p class="card-sub">Seberapa jauh data bisa dipakai untuk keputusan.</p>
      </div>
      <StatusPill tone="muted">Snapshot</StatusPill>
    </div>

    <div class="card-body flex flex-1 flex-col">
      <div class="space-y-4">
        <div v-for="row in rows" :key="row.label">
          <div class="flex items-baseline justify-between gap-3">
            <span class="text-[12.5px] font-semibold text-navy-700">{{ row.label }}</span>
            <span class="mono text-[11px] text-soft">
              {{ formatNumber(row.value) }} / {{ formatNumber(row.total) }}
            </span>
          </div>
          <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas" role="img" :aria-label="`${row.label}: ${row.value} dari ${row.total}`">
            <div
              class="h-full rounded-full"
              :class="row.bar"
              :style="{ width: `${row.total ? Math.max((row.value / row.total) * 100, row.value > 0 ? 1 : 0) : 0}%` }"
            ></div>
          </div>
          <div class="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-muted">
            <span>{{ percentLabel(row.value, row.total) }}</span>
            <span class="text-right">{{ row.hint }}</span>
          </div>
        </div>
      </div>

      <div class="mt-auto flex gap-2 rounded-lg border border-warn-100 bg-warn-100/60 px-3 py-2.5 text-[11px] leading-relaxed text-[#8a5a06]">
        <AppIcon name="alert" :size="14" class="mt-0.5 shrink-0" />
        <p>Harga dan material yang belum terverifikasi tidak dianggap final. Angka kesiapan ditampilkan apa adanya.</p>
      </div>
    </div>
  </section>
</template>