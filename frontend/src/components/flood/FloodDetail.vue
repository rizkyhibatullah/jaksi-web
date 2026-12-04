<script setup>
import { computed } from 'vue';
import {
  FLOOD_CLASS_COLORS,
  FLOOD_CLASS_LABELS,
  FLOOD_CLUSTER_LABELS,
  FLOOD_PERIODS,
  formatFloodNumber,
  getFloodNote,
} from '../../utils/flood.js';

const props = defineProps({
  row: { type: Object, default: null },
});

const metrics = computed(() => {
  if (!props.row) {
    return [];
  }

  return [
    {
      label: 'Seberapa sering banjir',
      value: `${formatFloodNumber(props.row.np)} dari 4 periode`,
    },
    {
      label: 'Skor kronis (0–1)',
      value: formatFloodNumber(props.row.skor, 2),
      hint: 'Makin tinggi makin sering dan parah.',
    },
    {
      label: 'Bulan yang pernah banjir',
      value: `${formatFloodNumber(props.row.bln)} bulan`,
      hint: 'Jumlah bulan yang tercatat banjir dari seluruh periode data.',
    },
    {
      label: 'Jumlah kejadian banjir',
      value: formatFloodNumber(props.row.kej),
      hint: 'Total kejadian yang tercatat.',
    },
    {
      label: 'Genangan tertinggi',
      value: props.row.tinggi === null ? '–' : `${formatFloodNumber(props.row.tinggi)} cm`,
    },
    {
      label: 'Jiwa terdampak',
      value: `${formatFloodNumber(props.row.jiwa)} jiwa`,
      hint: 'Angka tertinggi yang pernah tercatat.',
    },
    {
      label: 'Klaster banjir',
      value: FLOOD_CLUSTER_LABELS[props.row.gi] ?? props.row.gi,
      hint: `Kekuatan pola: ${formatFloodNumber(props.row.giz, 2)}. Lolos uji ketat: ${props.row.fdr ? 'ya' : 'tidak'}.`,
    },
    {
      label: 'Dibanding tetangga',
      value: FLOOD_CLUSTER_LABELS[props.row.lisa] ?? props.row.lisa,
    },
    {
      label: 'Titik rawan resmi 2024',
      value: `${formatFloodNumber(props.row.trn)} titik`,
      hint: `Menurut koordinat: ${formatFloodNumber(props.row.trk)} titik. Sebagian titik bergeser ke kelurahan sebelah.`,
    },
    {
      label: 'RW terdampak',
      value: `${formatFloodNumber(props.row.rw)} RW`,
      hint: 'Angka tertinggi yang pernah tercatat.',
    },
  ];
});

const note = computed(() => (props.row ? getFloodNote(props.row) : ''));
const badgeStyle = computed(() => {
  if (!props.row) {
    return {};
  }
  return {
    backgroundColor: FLOOD_CLASS_COLORS[props.row.kelas],
    color: props.row.kelas === 'kronis' ? '#fffdf8' : undefined,
  };
});
</script>

<template>
  <section class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">
          <template v-if="row">{{ row.n }} <span class="font-normal text-soft">· {{ row.kec }}</span></template>
          <template v-else>Rincian kelurahan</template>
        </h2>
        <p v-if="row" class="card-sub">Rincian rekam banjir pada empat periode data.</p>
      </div>
      <span
        v-if="row"
        class="inline-flex shrink-0 items-center rounded-md border border-transparent px-2 py-0.5 text-[11px] font-semibold"
        :style="badgeStyle"
      >
        {{ FLOOD_CLASS_LABELS[row.kelas] }}
      </span>
    </div>

    <div class="card-body">
      <template v-if="row">
        <div class="grid grid-cols-4 gap-1.5">
          <div
            v-for="(period, index) in FLOOD_PERIODS"
            :key="period"
            class="rounded-lg border px-2 py-2 text-center"
            :class="
              row.b[index]
                ? 'border-danger-500 bg-danger-500 text-white'
                : 'border-line bg-canvas/60 text-muted'
            "
          >
            <span class="block text-[10px] font-semibold tracking-wide">{{ period }}</span>
            <span class="mt-0.5 block text-[11px]">{{ row.b[index] ? 'Banjir' : '–' }}</span>
          </div>
        </div>

        <div class="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <div v-for="metric in metrics" :key="metric.label">
            <p class="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">{{ metric.label }}</p>
            <p class="mt-0.5 text-[12.5px] font-semibold leading-snug text-navy-700">{{ metric.value }}</p>
            <p v-if="metric.hint" class="mt-0.5 text-[10.5px] leading-snug text-soft">{{ metric.hint }}</p>
          </div>
        </div>

        <div v-if="note" class="mt-4 rounded-lg border-l-[3px] border-danger-500 bg-canvas px-3 py-2.5">
          <p class="text-[11.5px] leading-relaxed text-soft">{{ note }}</p>
        </div>
      </template>

      <template v-else>
        <p class="text-[12.5px] leading-relaxed text-soft">
          Pilih sebuah kelurahan pada peta atau tabel peringkat untuk melihat:
        </p>
        <ul class="mt-3 list-disc space-y-1.5 pl-5 text-[12.5px] leading-relaxed text-soft">
          <li>berapa periode kelurahan itu banjir,</li>
          <li>skor kronis kelurahan itu,</li>
          <li>apakah kelurahan itu masuk klaster rawan,</li>
          <li>jumlah titik rawan resmi di dalamnya.</li>
        </ul>
      </template>
    </div>
  </section>
</template>
