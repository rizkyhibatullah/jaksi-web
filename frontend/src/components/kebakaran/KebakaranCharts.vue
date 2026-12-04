<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Chart from 'chart.js/auto';
import { formatNumber } from '../../utils/format.js';

const props = defineProps({
  statistik: { type: Object, default: null },
});

const chartKec = ref(null);
const chartCakupan = ref(null);
const chartPenyebab = ref(null);
const chartBlindspot = ref(null);
const chartImportance = ref(null);

const charts = {};

const TEXT_COLOR = '#334155';
const GRID_COLOR = 'rgba(15, 23, 42, 0.08)';

const FEATURE_LABELS = {
  jumlah_penduduk_wni_wna: 'Jumlah penduduk',
  jumlah_kepadatan: 'Kepadatan penduduk',
  luas_wilayah_km2: 'Luas wilayah',
  jumlah_hidran: 'Jumlah hidran',
  jumlah_pos_damkar: 'Jumlah pos damkar',
  indeks_beban_penduduk_hidran: 'Beban penduduk/hidran',
};

function destroyCharts() {
  for (const key of Object.keys(charts)) {
    charts[key]?.destroy();
    delete charts[key];
  }
}

function baseOptions({ horizontal = false } = {}) {
  return {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: horizontal ? 'y' : 'x',
    plugins: {
      legend: {
        labels: { color: TEXT_COLOR, font: { size: 11 } },
      },
    },
    scales: {
      x: {
        ticks: { color: TEXT_COLOR, font: { size: 10 } },
        grid: { color: horizontal ? GRID_COLOR : 'transparent' },
      },
      y: {
        ticks: { color: TEXT_COLOR, font: { size: 10 } },
        grid: { color: horizontal ? 'transparent' : GRID_COLOR },
      },
    },
  };
}

function doughnutOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '58%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: TEXT_COLOR, font: { size: 10.5 } },
      },
    },
  };
}

function renderCharts() {
  destroyCharts();
  const g = props.statistik;
  if (!g) {
    return;
  }

  const kecRows = [...(g.perbandingan_kecamatan ?? [])].sort(
    (a, b) => Number(b.total_kebakaran) - Number(a.total_kebakaran),
  );
  if (chartKec.value) {
    charts.kec = new Chart(chartKec.value, {
      type: 'bar',
      data: {
        labels: kecRows.map((row) => row.kecamatan),
        datasets: [
          {
            label: 'Kejadian 2025-2026',
            data: kecRows.map((row) => row.total_kebakaran),
            backgroundColor: '#a44235',
            borderRadius: 4,
          },
          {
            label: 'Hidran rekap 2024',
            data: kecRows.map((row) => row.hidran_rekap_2024),
            backgroundColor: '#2563eb',
            borderRadius: 4,
          },
          {
            label: 'Hidran presisi',
            data: kecRows.map((row) => row.hidran_presisi_terpetakan),
            backgroundColor: '#3f7a52',
            borderRadius: 4,
          },
        ],
      },
      options: baseOptions(),
    });
  }

  const cakupan = g.cakupan_hidran ?? {};
  if (chartCakupan.value) {
    charts.cakupan = new Chart(chartCakupan.value, {
      type: 'doughnut',
      data: {
        labels: ['Zona aman <=100 m', 'Batas darurat 100-200 m', 'Blind spot >200 m'],
        datasets: [
          {
            data: [
              cakupan.kejadian_aman_100m ?? 0,
              cakupan.kejadian_darurat_200m ?? 0,
              cakupan.kejadian_blind_spot_gt200m ?? 0,
            ],
            backgroundColor: ['#3f7a52', '#b1792d', '#a44235'],
            borderWidth: 0,
          },
        ],
      },
      options: doughnutOptions(),
    });
  }

  const penyebab = g.proporsi_penyebab_jakbar ?? [];
  if (chartPenyebab.value) {
    charts.penyebab = new Chart(chartPenyebab.value, {
      type: 'doughnut',
      data: {
        labels: penyebab.map((row) => row.penyebab),
        datasets: [
          {
            data: penyebab.map((row) => row.jumlah),
            backgroundColor: ['#a44235', '#b1792d', '#2563eb', '#7c3aed', '#3f7a52', '#64748b'],
            borderWidth: 0,
          },
        ],
      },
      options: doughnutOptions(),
    });
  }

  const topBlindSpot = g.top_10_kelurahan_blind_spot ?? [];
  if (chartBlindspot.value) {
    charts.blindspot = new Chart(chartBlindspot.value, {
      type: 'bar',
      data: {
        labels: topBlindSpot.map((row) => row.kelurahan),
        datasets: [
          {
            label: 'Blind spot >200 m',
            data: topBlindSpot.map((row) => row.titik_api_di_luar_radius_200m),
            backgroundColor: '#a44235',
            borderRadius: 4,
          },
          {
            label: 'Usulan hidran',
            data: topBlindSpot.map((row) => row.usulan_hidran_baru),
            backgroundColor: '#7c3aed',
            borderRadius: 4,
          },
        ],
      },
      options: baseOptions({ horizontal: true }),
    });
  }

  const importance = g.feature_importance ?? {};
  const importanceEntries = Object.entries(importance);
  if (chartImportance.value) {
    charts.importance = new Chart(chartImportance.value, {
      type: 'bar',
      data: {
        labels: importanceEntries.map(([key]) => FEATURE_LABELS[key] ?? key),
        datasets: [
          {
            label: 'Feature importance',
            data: importanceEntries.map(([, value]) => value),
            backgroundColor: '#2563eb',
            borderRadius: 4,
          },
        ],
      },
      options: baseOptions({ horizontal: true }),
    });
  }
}

onMounted(renderCharts);
watch(() => props.statistik, renderCharts, { deep: true });
onBeforeUnmount(destroyCharts);
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 class="text-[15px] font-semibold text-navy-700">Grafik dan analisis kebijakan</h2>
        <p class="mt-1 text-[12px] leading-relaxed text-soft">
          Evaluasi ST-DBSCAN, Random Forest bebas leakage, cakupan hidran, dan prioritas usulan hidran.
        </p>
      </div>
      <span class="badge badge-muted">Data precomputed</span>
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Intensitas kebakaran vs ketersediaan hidran</h3>
            <p class="card-sub">Perbandingan 8 kecamatan.</p>
          </div>
        </div>
        <div class="card-body">
          <div class="h-[280px]"><canvas ref="chartKec"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Cakupan jangkauan hidran</h3>
            <p class="card-sub">Standar radius 100 m dan 200 m.</p>
          </div>
        </div>
        <div class="card-body">
          <div class="h-[280px]"><canvas ref="chartCakupan"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Proporsi penyebab kebakaran</h3>
            <p class="card-sub">Korsleting listrik mendominasi kejadian.</p>
          </div>
        </div>
        <div class="card-body">
          <div class="h-[280px]"><canvas ref="chartPenyebab"></canvas></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Top 10 kelurahan blind spot</h3>
            <p class="card-sub">Titik api di luar radius 200 m dan usulan hidran.</p>
          </div>
        </div>
        <div class="card-body">
          <div class="h-[280px]"><canvas ref="chartBlindspot"></canvas></div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <h3 class="card-title">Bobot fitur Random Forest</h3>
          <p class="card-sub">
            ROC-AUC 3 kelas {{ formatNumber(statistik?.random_forest_3kelas_jakbar?.roc_auc_ovr_weighted) }};
            ROC-AUC biner {{ formatNumber(statistik?.random_forest_biner_tinggi_jakbar?.roc_auc) }}.
          </p>
        </div>
      </div>
      <div class="card-body">
        <div class="h-[260px]"><canvas ref="chartImportance"></canvas></div>
      </div>
    </div>
  </div>
</template>
