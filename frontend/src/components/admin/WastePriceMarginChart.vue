<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Chart from 'chart.js/auto';
import { formatPrice } from '../../utils/format.js';

const props = defineProps({
  rows: { type: Array, default: () => [] },
});

const canvas = ref(null);
let chart = null;

const CONDITION_LABELS = {
  clean: 'Bersih',
  mixed: 'Campur',
  contaminated: 'Kotor',
};

const compactRupiah = new Intl.NumberFormat('id-ID', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const chartRows = computed(() =>
  props.rows
    .filter(
      (row) =>
        row.margin_per_kg !== null &&
        row.buy_price !== null &&
        row.sell_price !== null,
    )
    .sort((a, b) => b.margin_per_kg - a.margin_per_kg)
    .slice(0, 8),
);

function renderChart() {
  if (!canvas.value) {
    return;
  }
  chart?.destroy();
  chart = null;

  if (chartRows.value.length === 0) {
    return;
  }

  chart = new Chart(canvas.value, {
    type: 'bar',
    data: {
      labels: chartRows.value.map(
        (row) => `${row.display_name} · ${CONDITION_LABELS[row.condition] ?? row.condition}`,
      ),
      datasets: [
        {
          label: 'Harga beli',
          data: chartRows.value.map((row) => row.buy_price),
          backgroundColor: 'rgba(37, 99, 235, 0.65)',
          borderColor: '#2563eb',
          borderWidth: 1,
          borderRadius: 4,
        },
        {
          label: 'Harga jual',
          data: chartRows.value.map((row) => row.sell_price),
          backgroundColor: 'rgba(63, 122, 82, 0.7)',
          borderColor: '#3f7a52',
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 10, boxHeight: 10, font: { size: 10 }, color: '#475569' },
        },
        tooltip: {
          callbacks: {
            label: (context) => `${context.dataset.label}: ${formatPrice(context.parsed.y)}/kg`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: '#334155', font: { size: 9 }, maxRotation: 40, minRotation: 0 },
          grid: { display: false },
        },
        y: {
          beginAtZero: true,
          ticks: {
            color: '#334155',
            font: { size: 10 },
            callback: (value) => `Rp${compactRupiah.format(value)}`,
          },
          grid: { color: 'rgba(15, 23, 42, 0.08)' },
        },
      },
    },
  });
}

onMounted(renderChart);
watch(chartRows, renderChart, { deep: true });
onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});
</script>

<template>
  <div class="h-[280px]">
    <canvas
      ref="canvas"
      role="img"
      aria-label="Grafik perbandingan harga beli dan harga jual per material"
    ></canvas>
  </div>
</template>
