<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Chart from 'chart.js/auto';
import { formatMonth, formatNumber, formatPrice } from '../../utils/format.js';

const props = defineProps({
  series: { type: Array, default: () => [] },
  months: { type: Number, default: 12 },
});

const canvas = ref(null);
let chart = null;
const compactRupiah = new Intl.NumberFormat('id-ID', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const rows = computed(() => props.series ?? []);

function renderChart() {
  if (!canvas.value) {
    return;
  }
  chart?.destroy();
  chart = null;

  if (rows.value.length === 0) {
    return;
  }

  chart = new Chart(canvas.value, {
    type: 'bar',
    data: {
      labels: rows.value.map((row) => formatMonth(row.month)),
      datasets: [
        {
          label: 'Nilai setoran',
          data: rows.value.map((row) => row.total_amount),
          backgroundColor: 'rgba(63, 122, 82, 0.7)',
          borderColor: '#3f7a52',
          borderWidth: 1,
          borderRadius: 4,
          yAxisID: 'y',
        },
        {
          type: 'line',
          label: 'Berat setoran',
          data: rows.value.map((row) => row.total_weight_kg),
          borderColor: '#d97706',
          backgroundColor: '#d97706',
          pointBackgroundColor: '#d97706',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointRadius: 3,
          pointHoverRadius: 5,
          borderWidth: 2,
          tension: 0.3,
          yAxisID: 'y1',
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
            label: (context) =>
              context.dataset.yAxisID === 'y1'
                ? `Berat: ${formatNumber(context.parsed.y)} kg`
                : `Nilai: ${formatPrice(context.parsed.y)}`,
          },
        },
      },
      scales: {
        x: {
          ticks: { color: '#334155', font: { size: 10 }, maxRotation: 0, autoSkip: true },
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
        y1: {
          beginAtZero: true,
          position: 'right',
          ticks: {
            color: '#334155',
            font: { size: 10 },
            callback: (value) => `${formatNumber(value)} kg`,
          },
          grid: { drawOnChartArea: false },
        },
      },
    },
  });
}

onMounted(renderChart);
watch(rows, renderChart, { deep: true });
onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});
</script>

<template>
  <div class="h-[260px]">
    <canvas
      ref="canvas"
      role="img"
      :aria-label="`Grafik pertumbuhan setoran nasabah ${months} bulan terakhir`"
    ></canvas>
  </div>
</template>
