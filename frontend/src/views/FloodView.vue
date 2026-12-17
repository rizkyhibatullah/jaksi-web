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
  FLOOD_LAYER_GROUPS,
  FLOOD_LAYER_OPTIONS,
  FLOOD_LAYERS,
  FLOOD_NOTES,
  getFloodSummary,
} from '../utils/flood.js';

const allRows = floodData.kel.map((row, index) => ({ row, index }));
const summary = getFloodSummary(floodData);

const layer = ref('kelas');
const kecamatan = ref('Semua');
const showPoints = ref(true);
const showRivers = ref(true);
const tableResetKey = ref(0);
const selectedIndex = ref(allRows.reduce((best, item) => (item.row.skor > best.row.skor ? item : best)).index);

const selectedRow = computed(() => floodData.kel[selectedIndex.value] ?? null);
const layerDefinition = computed(() => FLOOD_LAYERS[layer.value] ?? FLOOD_LAYERS.kelas);

const kecamatanOptions = computed(() =>
  [...new Set(floodData.kel.map((row) => row.kec))].sort((a, b) => a.localeCompare(b, 'id')),
);

const layerGroups = computed(() =>
  FLOOD_LAYER_GROUPS.map((group) => ({
    ...group,
    options: FLOOD_LAYER_OPTIONS.filter((option) => option.group === group.key),
  })),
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
  showPoints.value = true;
  showRivers.value = true;
  tableResetKey.value += 1;
}
</script>

<template>
  <div>
    <PageHeader
      title="Banjir Berulang"
      subtitle="Peta kelurahan yang berulang kali banjir di Jakarta Barat, pola pengelompokan wilayah, kedekatan ke sungai/kanal, dan indikasi awal kajian mitigasi dari empat periode data."
    >
      <template #actions>
        <StatusPill tone="muted">Data statis · 4 periode</StatusPill>
      </template>
    </PageHeader>

    <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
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
        label="Kronis dekat sungai"
        :value="`${summary.chronicNearRiver} dari ${summary.chronic}`"
        hint="Kelurahan kronis berjarak < 250 m dari sungai/kanal."
        icon="pin"
        tone="info"
      />
      <StatCard
        label="Titik rawan di klaster (nama)"
        :value="`${summary.pointsByNameInHotspots} dari ${summary.points}`"
        hint="Titik rawan resmi 2024 menurut nama kelurahan di berkas sumber."
        icon="pin"
        tone="navy"
      />
      <StatCard
        label="Titik rawan di klaster (koordinat)"
        :value="`${summary.pointsByCoordInHotspots} dari ${summary.pointsByCoord}`"
        :hint="`Menurut posisi koordinat; ${summary.points - summary.pointsByCoord} titik di luar batas kelurahan.`"
        icon="pin"
        tone="info"
      />
    </div>

    <div class="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] xl:items-start">
      <div class="contents xl:flex xl:flex-col xl:gap-5">
        <section class="card order-1 min-w-0">
          <div class="card-head">
            <div>
              <h2 class="card-title">Peta kekambuhan dan mitigasi banjir</h2>
              <p class="card-sub">Pilih lapisan, lalu klik kelurahan pada peta atau tabel untuk melihat rinciannya.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm shrink-0" @click="resetFilters">Atur ulang</button>
          </div>

          <div class="card-body">
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex flex-wrap items-center gap-x-4 gap-y-2" role="group" aria-label="Lapisan peta">
                <div
                  v-for="group in layerGroups"
                  :key="group.key"
                  class="flex flex-wrap items-center gap-1.5"
                  role="group"
                  :aria-label="`Lapisan ${group.label}`"
                >
                  <span class="text-[11px] font-medium text-soft">{{ group.label }}</span>
                  <div class="flex flex-wrap gap-1">
                    <button
                      v-for="option in group.options"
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
                </div>
              </div>
            </div>

            <div class="mt-2 flex flex-wrap items-center gap-2">
              <select v-model="kecamatan" class="select w-auto min-w-[165px]" aria-label="Filter kecamatan">
                <option value="Semua">Semua kecamatan</option>
                <option v-for="value in kecamatanOptions" :key="value" :value="value">{{ value }}</option>
              </select>

              <label class="inline-flex items-center gap-2 text-[12px] text-soft">
                <input v-model="showRivers" type="checkbox" class="h-3.5 w-3.5 accent-brand-500" />
                Sungai/kanal
              </label>

              <label class="inline-flex items-center gap-2 text-[12px] text-soft">
                <input v-model="showPoints" type="checkbox" class="h-3.5 w-3.5 accent-brand-500" />
                Titik rawan 2024
              </label>
            </div>

            <FloodMap
              class="mt-3"
              :rows="floodData.kel"
              :points="floodData.pts"
              :rivers="floodData.sungai"
              :layer="layer"
              :selected-index="selectedIndex"
              :kecamatan="kecamatan"
              :show-points="showPoints"
              :show-rivers="showRivers"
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
              <span class="inline-flex items-center gap-1.5">
                <i class="inline-block h-0.5 w-3.5 rounded-full bg-[#1f6fb2]"></i>
                Sungai/kanal
              </span>
              <span class="inline-flex items-center gap-1.5">
                <i class="inline-block h-2.5 w-2.5 rounded-full bg-navy-700"></i>
                Titik rawan 2024 (nama dan koordinat cocok)
              </span>
              <span class="inline-flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                  <path d="M12 2 1 21h22z" fill="#f2a900" stroke="#111" stroke-width="1.5" stroke-linejoin="round" />
                </svg>
                Titik rawan 2024 (berpotensi beda lokasi)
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
