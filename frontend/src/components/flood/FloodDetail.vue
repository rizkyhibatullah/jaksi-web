<script setup>
import { computed } from 'vue';
import {
  FLOOD_CLASS_COLORS,
  FLOOD_CLASS_LABELS,
  FLOOD_LABELS,
  FLOOD_PERIODS,
  formatFloodNumber,
  getFloodNotes,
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
      label: 'Skor kekambuhan (0–1)',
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
      value: FLOOD_LABELS[props.row.gi] ?? props.row.gi,
    },
    {
      label: 'Posisi dibanding tetangga',
      value: FLOOD_LABELS[props.row.lisa] ?? props.row.lisa,
    },
    {
      label: 'RW terdampak',
      value: `${formatFloodNumber(props.row.rw)} RW`,
      hint: 'Angka tertinggi yang pernah tercatat.',
    },
  ];
});

const mitigation = computed(() => {
  if (!props.row) {
    return [];
  }

  return [
    {
      label: 'Jarak titik tengah kelurahan ke sungai/kanal',
      value: `${formatFloodNumber(props.row.jr)} m`,
      hint: props.row.sg,
    },
    {
      label: 'Kategori jarak',
      value: FLOOD_LABELS[props.row.kj] ?? props.row.kj,
    },
    {
      label: 'Indikasi prioritas kajian sungai/kanal',
      value: `${formatFloodNumber(props.row.P1, 2)} · ${props.row.kP1}`,
      hint: 'Skor 0–1, makin tinggi makin diprioritaskan.',
    },
    {
      label: 'Indikasi prioritas kajian drainase lokal',
      value: `${formatFloodNumber(props.row.P2, 2)} · ${props.row.kP2}`,
      hint: 'Skor 0–1, makin tinggi makin diprioritaskan.',
    },
    {
      label: 'Arah kajian mitigasi awal',
      value: FLOOD_LABELS[props.row.jl] ?? props.row.jl,
      hint: 'Saran awal untuk menentukan dari mana kajian dimulai, bukan keputusan teknis.',
      wide: true,
    },
  ];
});

const notes = computed(() => (props.row ? getFloodNotes(props.row) : []));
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
        <p v-if="row" class="card-sub">Rincian rekam banjir dan mitigasi pada empat periode data.</p>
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
        <div class="grid grid-cols-2 gap-1.5">
          <div
            v-for="(period, index) in FLOOD_PERIODS"
            :key="period.key"
            class="rounded-lg border px-2 py-2"
            :class="
              row.b[index]
                ? 'border-danger-500 bg-danger-500 text-white'
                : 'border-line bg-canvas/60 text-muted'
            "
          >
            <span class="block text-[10.5px] font-semibold tracking-wide">{{ period.key }}</span>
            <span
              class="mt-0.5 block text-[10px] leading-snug"
              :class="row.b[index] ? 'text-white/80' : 'text-soft'"
            >
              {{ period.label }}
            </span>
            <span class="mt-1 block text-[11px] font-medium">{{ row.b[index] ? 'Banjir' : '–' }}</span>
          </div>
        </div>

        <div class="mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <div v-for="metric in metrics" :key="metric.label">
            <p class="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">{{ metric.label }}</p>
            <p class="mt-0.5 text-[12.5px] font-semibold leading-snug text-navy-700">{{ metric.value }}</p>
            <p v-if="metric.hint" class="mt-0.5 text-[10.5px] leading-snug text-soft">{{ metric.hint }}</p>
          </div>
        </div>

        <div class="mt-4 border-t border-line pt-4">
          <h3 class="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Titik rawan banjir 2024</h3>
          <div class="mt-2 grid grid-cols-2 gap-3">
            <div>
              <p class="text-[20px] font-semibold leading-none text-navy-700">{{ formatFloodNumber(row.trn) }}</p>
              <p class="mt-1 text-[11.5px] font-semibold text-navy-700">Berdasarkan nama kelurahan</p>
              <p class="mt-0.5 text-[10.5px] leading-snug text-soft">
                Mengikuti nama kelurahan pada dataset sumber.
              </p>
            </div>
            <div>
              <p class="text-[20px] font-semibold leading-none text-navy-700">{{ formatFloodNumber(row.trk) }}</p>
              <p class="mt-1 text-[11.5px] font-semibold text-navy-700">Berdasarkan koordinat</p>
              <p class="mt-0.5 text-[10.5px] leading-snug text-soft">
                Mengikuti posisi titik terhadap batas administrasi.
              </p>
            </div>
          </div>
          <div
            v-if="row.trn !== row.trk"
            class="mt-3 rounded-lg border-l-[3px] border-warn-500 bg-canvas px-3 py-2.5"
          >
            <p class="text-[11.5px] font-semibold text-navy-700">Catatan verifikasi</p>
            <p class="mt-0.5 text-[11.5px] leading-relaxed text-soft">
              Perbedaan hasil dapat terjadi akibat ketidaksesuaian nama wilayah dan posisi koordinat titik terhadap
              batas administrasi.
            </p>
          </div>
        </div>

        <div class="mt-4 border-t border-line pt-4">
          <h3 class="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Mitigasi</h3>
          <div class="mt-2 grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <div v-for="metric in mitigation" :key="metric.label" :class="metric.wide ? 'sm:col-span-2' : ''">
              <p class="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">{{ metric.label }}</p>
              <p class="mt-0.5 text-[12.5px] font-semibold leading-snug text-navy-700">{{ metric.value }}</p>
              <p v-if="metric.hint" class="mt-0.5 text-[10.5px] leading-snug text-soft">{{ metric.hint }}</p>
            </div>
          </div>
        </div>

        <div v-if="notes.length" class="mt-4 space-y-2">
          <div
            v-for="note in notes"
            :key="note"
            class="rounded-lg border-l-[3px] border-danger-500 bg-canvas px-3 py-2.5"
          >
            <p class="text-[11.5px] leading-relaxed text-soft">{{ note }}</p>
          </div>
        </div>
      </template>

      <template v-else>
        <p class="text-[12.5px] leading-relaxed text-soft">
          Pilih sebuah kelurahan pada peta atau tabel peringkat untuk melihat:
        </p>
        <ul class="mt-3 list-disc space-y-1.5 pl-5 text-[12.5px] leading-relaxed text-soft">
          <li>berapa periode kelurahan itu banjir,</li>
          <li>skor kekambuhan kelurahan itu,</li>
          <li>apakah kelurahan itu masuk klaster rawan,</li>
          <li>jarak ke sungai/kanal dan indikasi prioritas kajian mitigasinya.</li>
        </ul>
      </template>
    </div>
  </section>
</template>
