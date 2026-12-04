<script setup>
import AppIcon from '../ui/AppIcon.vue';
import LeafletMap from '../map/LeafletMap.vue';
import { formatNumber } from '../../utils/format.js';

defineProps({
  facilities: { type: Array, default: () => [] },
  boundaries: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
  mapped: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
});

defineEmits(['retry']);

const legend = [
  { label: 'BSU', dot: 'bg-brand-500' },
  { label: 'BSI', dot: 'bg-eco-500' },
  { label: 'TPS3R', dot: 'bg-warn-500' },
];
</script>

<template>
  <section class="card flex flex-col">
    <div class="card-head">
      <div>
        <h2 class="card-title">Sebaran fasilitas</h2>
        <p class="card-sub">Ringkasan titik berkoordinat di Jakarta Barat.</p>
      </div>
      <RouterLink :to="{ name: 'peta' }" class="btn btn-ghost btn-sm shrink-0">
        Peta
        <AppIcon name="chevronRight" :size="14" />
      </RouterLink>
    </div>

    <div class="card-body flex flex-1 flex-col p-4">
      <div v-if="loading" class="flex h-[240px] items-center justify-center rounded-card bg-canvas">
        <span class="h-7 w-7 animate-spin rounded-full border-[3px] border-line border-t-brand-400"></span>
      </div>

      <div v-else-if="error" class="flex h-[240px] flex-col items-center justify-center gap-2 rounded-card bg-canvas px-6 text-center">
        <AppIcon name="alert" :size="22" class="text-danger-500" />
        <p class="text-[12.5px] leading-relaxed text-soft">{{ error.message }}</p>
        <button type="button" class="btn btn-secondary btn-sm" @click="$emit('retry')">Coba lagi</button>
      </div>

      <LeafletMap
        v-else
        :facilities="facilities"
        :boundaries="boundaries"
        height-class="h-[240px]"
        :zoom="11"
      />

      <div class="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <div class="flex flex-wrap items-center gap-3 text-[10.5px] text-soft">
          <span v-for="item in legend" :key="item.label" class="inline-flex items-center gap-1.5">
            <span class="h-2 w-2 rounded-full" :class="item.dot"></span>
            {{ item.label }}
          </span>
        </div>
        <span class="mono text-[10.5px] text-muted">
          {{ formatNumber(mapped) }} / {{ formatNumber(total) }} titik
        </span>
      </div>
    </div>
  </section>
</template>