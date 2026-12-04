<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatNumber } from '../../utils/format.js';

const props = defineProps({
  rows: { type: Array, default: () => [] },
  total: { type: Number, required: true },
});

const missingDistrict = computed(() => props.rows.find((row) => row.name === 'Belum terisi') ?? null);
const districts = computed(() => props.rows.filter((row) => row.name !== 'Belum terisi'));
const maxTotal = computed(() => Math.max(...districts.value.map((row) => row.total), 1));
</script>

<template>
  <section class="card flex flex-col">
    <div class="card-head">
      <div>
        <h2 class="card-title">Fasilitas per kecamatan</h2>
        <p class="card-sub">Sebaran delapan kecamatan, ditambah fasilitas tanpa kecamatan.</p>
      </div>
      <StatusPill tone="muted">{{ districts.length }} kecamatan</StatusPill>
    </div>

    <div class="card-body flex flex-1 flex-col">
      <div
        v-if="missingDistrict"
        class="mb-5 flex flex-col gap-3 rounded-xl border border-warn-100 bg-warn-100/60 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="flex gap-2.5">
          <AppIcon name="alert" :size="16" class="mt-0.5 shrink-0 text-[#b45309]" />
          <div>
            <p class="text-[12.5px] font-semibold text-[#8a5a06]">Kecamatan belum terisi</p>
            <p class="mt-0.5 text-[11px] leading-relaxed text-[#8a5a06]">
              {{ formatNumber(missingDistrict.total) }} fasilitas belum memiliki kecamatan. Angka ini tidak dianggap nol.
            </p>
          </div>
        </div>
        <div class="shrink-0 rounded-lg bg-paper/70 px-3 py-1.5 text-right">
          <p class="mono text-[15px] font-semibold text-[#8a5a06]">{{ formatNumber(missingDistrict.total) }}</p>
          <p class="text-[10px] text-[#8a5a06]">fasilitas</p>
        </div>
      </div>

      <div class="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <div v-for="row in districts" :key="row.name">
          <div class="flex items-baseline justify-between gap-2">
            <span class="text-[12px] font-semibold text-navy-700">{{ row.name }}</span>
            <span class="mono text-[11px] text-soft">{{ formatNumber(row.total) }}</span>
          </div>
          <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas" role="img" :aria-label="`${row.name}: ${row.total} fasilitas`">
            <div class="h-full rounded-full bg-brand-400" :style="{ width: `${(row.total / maxTotal) * 100}%` }"></div>
          </div>
          <p class="mt-1 text-[10.5px] text-muted">{{ formatNumber(row.with_coordinates) }} berkoordinat</p>
        </div>
      </div>

      <p class="mt-auto border-t border-line pt-4 text-[10.5px] leading-relaxed text-muted">
        Panjang bar dibandingkan dengan kecamatan terbesar, bukan terhadap total {{ formatNumber(total) }} fasilitas.
      </p>
    </div>
  </section>
</template>