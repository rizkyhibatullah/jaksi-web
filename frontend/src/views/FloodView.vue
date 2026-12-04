<script setup>
import { computed, ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import StatCard from '../components/ui/StatCard.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import FloodMap from '../components/flood/FloodMap.vue';
import FloodDetail from '../components/flood/FloodDetail.vue';
import FloodTable from '../components/flood/FloodTable.vue';
import { floodData } from '../data/floodData.js';
import {
  FLOOD_GLOSSARY,
  FLOOD_LAYER_OPTIONS,
  FLOOD_LAYERS,
  FLOOD_NOTES,
  formatFloodNumber,
  getFloodSummary,
} from '../utils/flood.js';

const allRows = floodData.kel.map((row, index) => ({ row, index }));
const summary = getFloodSummary(floodData);

const layer = ref('kelas');
const kecamatan = ref('Semua');
const showPoints = ref(false);
const tableResetKey = ref(0);
const selectedIndex = ref(allRows.reduce((best, item) => (item.row.skor > best.row.skor ? item : best)).index);

const selectedRow = computed(() => floodData.kel[selectedIndex.value] ?? null);
const layerDefinition = computed(() => FLOOD_LAYERS[layer.value] ?? FLOOD_LAYERS.kelas);

const kecamatanOptions = computed(() =>
  [...new Set(floodData.kel.map((row) => row.kec))].sort((a, b) => a.localeCompare(b, 'id')),
);

const tableRows = computed(() =>
  allRows
    .filter((item) => kecamatan.value === 'Semua' || item.row.kec === kecamatan.value)
    .slice()
    .sort((a, b) => b.row.skor - a.row.skor),
);

function selectRow(index) {
  selectedIndex.value = index;
}

function resetFilters() {
  layer.value = 'kelas';
  kecamatan.value = 'Semua';
  showPoints.value = false;
  tableResetKey.value += 1;
}
</script>

<template>
  <div>
    <PageHeader
      title="Banjir Berulang"
      subtitle="Peta kelurahan yang berulang kali banjir di Jakarta Barat, pola pengelompokan wilayah, dan rincian rekam banjir dari empat periode data."
    >
      <template #actions>
        <StatusPill tone="muted">Data statis · 4 periode</StatusPill>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatCard
        label="Tingkat pengelompokan"
        :value="formatFloodNumber(summary.moran, 3)"
        hint="Skala 0–1; makin dekat 1, makin mengelompok."
        icon="layers"
        tone="danger"
      />
      <StatCard
        label="Kelurahan kronis"
        :value="`${summary.chronic} dari ${summary.total}`"
        hint="Banjir di semua 4 periode data."
        icon="droplet"
        tone="warn"
      />
      <StatCard
        label="Klaster rawan"
        :value="summary.hotspots"
        hint="Kelurahan yang masuk klaster rawan."
        icon="alert"
        tone="danger"
      />
      <StatCard
        label="Titik di klaster rawan"
        :value="`${summary.pointsInHotspots} dari ${summary.points}`"
        hint="Titik rawan resmi 2024."
        icon="pin"
        tone="info"
      />
    </div>

    <div class="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] xl:items-start">
      <div class="contents xl:flex xl:flex-col xl:gap-5">
        <section class="card order-1 min-w-0">
          <div class="card-head">
            <div>
              <h2 class="card-title">Peta kekambuhan banjir</h2>
              <p class="card-sub">Pilih lapisan, lalu klik kelurahan pada peta atau tabel untuk melihat rinciannya.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm shrink-0" @click="resetFilters">Atur ulang</button>
          </div>

          <div class="card-body">
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex flex-wrap gap-1" role="group" aria-label="Lapisan peta">
                <button
                  v-for="option in FLOOD_LAYER_OPTIONS"
                  :key="option.key"
                  type="button"
                  class="inline-flex min-h-[34px] items-center rounded-lg border px-3 py-1.5 text-[12px] font-medium transition"
                  :class="
                    layer === option.key
                      ? 'border-navy-700 bg-navy-700 text-paper'
                      : 'border-line bg-paper text-soft hover:border-brand-300 hover:text-brand-500'
                  "
                  :aria-pressed="layer === option.key"
                  @click="layer = option.key"
                >
                  {{ option.label }}
                </button>
              </div>

              <select v-model="kecamatan" class="select w-auto min-w-[165px]" aria-label="Filter kecamatan">
                <option value="Semua">Semua kecamatan</option>
                <option v-for="value in kecamatanOptions" :key="value" :value="value">{{ value }}</option>
              </select>

              <label class="inline-flex items-center gap-2 text-[12px] text-soft">
                <input v-model="showPoints" type="checkbox" class="h-3.5 w-3.5 accent-brand-500" />
                Titik rawan resmi 2024 (▲)
              </label>
            </div>

            <FloodMap
              class="mt-3"
              :rows="floodData.kel"
              :points="floodData.pts"
              :layer="layer"
              :selected-index="selectedIndex"
              :kecamatan="kecamatan"
              :show-points="showPoints"
              @select="selectRow"
            />

            <div class="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-soft">
              <span
                v-for="entry in layerDefinition.legend"
                :key="entry.key"
                class="inline-flex items-center gap-1.5"
              >
                <i class="inline-block h-3 w-3 rounded-sm border border-line" :style="{ backgroundColor: entry.color }"></i>
                {{ entry.label }}
              </span>
              <span v-if="!layerDefinition.legend" class="inline-flex items-center gap-2">
                0 (rendah)
                <span class="inline-block h-2.5 w-32 rounded-sm bg-linear-to-r from-[#fcefd5] to-[#7f0d1a]"></span>
                1 (tinggi)
              </span>
            </div>

            <p class="mt-3 rounded-lg bg-canvas px-3 py-2.5 text-[11.5px] leading-relaxed text-soft">
              {{ layerDefinition.hint }}
            </p>
          </div>
        </section>

        <FloodTable
          :key="tableResetKey"
          class="order-3 min-w-0"
          :rows="tableRows"
          :selected-index="selectedIndex"
          @select="selectRow"
        />
      </div>

      <div class="contents xl:flex xl:flex-col xl:gap-5">
        <FloodDetail class="order-2 min-w-0" :row="selectedRow" />

        <section class="card order-4 min-w-0">
          <div class="card-head">
            <div>
              <h2 class="card-title">Catatan dan keterbatasan data</h2>
              <p class="card-sub">Bacalah bersama angka dan pola pada peta.</p>
            </div>
          </div>
          <div class="card-body">
            <ul class="space-y-2.5">
              <li v-for="note in FLOOD_NOTES" :key="note" class="flex gap-2 text-[12px] leading-relaxed text-soft">
                <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warn-500"></span>
                {{ note }}
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>

    <section class="card mt-5">
      <div class="card-head">
        <div>
          <h2 class="card-title">Keterangan metrik</h2>
          <p class="card-sub">Definisi istilah yang dipakai pada peta dan rincian kelurahan.</p>
        </div>
      </div>
      <div class="card-body">
        <dl class="columns-1 gap-x-8 sm:columns-2 xl:columns-3">
          <div v-for="item in FLOOD_GLOSSARY" :key="item.term" class="mb-4 break-inside-avoid">
            <dt class="text-[12px] font-semibold text-navy-700">{{ item.term }}</dt>
            <dd class="mt-1 text-[11.5px] leading-relaxed text-soft">{{ item.text }}</dd>
          </div>
        </dl>
      </div>
    </section>
  </div>
</template>
