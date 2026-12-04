<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatNumber } from '../../utils/format.js';

const props = defineProps({
  byType: { type: Object, required: true },
  byTypeWithCoordinates: { type: Object, default: () => ({}) },
  total: { type: Number, required: true },
});

const definitions = [
  { key: 'BSU', label: 'Bank Sampah Unit', bar: 'bg-brand-500', dot: 'bg-brand-500' },
  { key: 'TPS3R', label: 'TPS3R', bar: 'bg-warn-500', dot: 'bg-warn-500' },
  { key: 'BSI', label: 'Bank Sampah Induk', bar: 'bg-eco-500', dot: 'bg-eco-500' },
];

const rows = computed(() =>
  definitions.map((definition) => {
    const count = props.byType[definition.key] ?? 0;
    const mapped = props.byTypeWithCoordinates[definition.key] ?? 0;
    const percent = props.total > 0 ? (count / props.total) * 100 : 0;
    return {
      ...definition,
      count,
      mapped,
      percent,
      percentLabel: `${percent.toFixed(percent > 0 && percent < 1 ? 1 : 0).replace('.', ',')}%`,
      width: count > 0 ? Math.max(percent, 1.5) : 0,
    };
  }),
);

const bsuShare = computed(() => {
  const bsu = props.byType.BSU ?? 0;
  return props.total > 0 ? Math.round((bsu / props.total) * 100) : 0;
});
</script>

<template>
  <section class="card flex flex-col">
    <div class="card-head">
      <div>
        <h2 class="card-title">Komposisi fasilitas</h2>
        <p class="card-sub">Tipe fasilitas pengelola sampah yang tercatat.</p>
      </div>
      <StatusPill tone="muted">{{ formatNumber(total) }} total</StatusPill>
    </div>

    <div class="card-body flex flex-1 flex-col">
      <div class="space-y-4">
        <div v-for="row in rows" :key="row.key">
          <div class="flex items-baseline justify-between gap-3">
            <span class="flex items-center gap-2 text-[12.5px] font-semibold text-navy-700">
              <span class="h-2 w-2 rounded-full" :class="row.dot"></span>
              {{ row.label }}
            </span>
            <span class="mono text-[12px] font-semibold text-navy-700">{{ formatNumber(row.count) }}</span>
          </div>
          <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas" role="img" :aria-label="`${row.label}: ${row.count} fasilitas, ${row.mapped} berkoordinat`">
            <div class="h-full rounded-full" :class="row.bar" :style="{ width: `${row.width}%` }"></div>
          </div>
          <div class="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-muted">
            <span>{{ row.percentLabel }} dari total</span>
            <span>{{ formatNumber(row.mapped) }} berkoordinat</span>
          </div>
        </div>
      </div>

      <div class="mt-auto flex gap-2 border-t border-line pt-4 text-[11px] leading-relaxed text-soft">
        <AppIcon name="info" :size="14" class="mt-0.5 shrink-0 text-brand-500" />
        <p>BSU mencakup sekitar {{ bsuShare }}% fasilitas. BSI hanya satu, sehingga datanya tidak bisa dibandingkan setara.</p>
      </div>
    </div>
  </section>
</template>