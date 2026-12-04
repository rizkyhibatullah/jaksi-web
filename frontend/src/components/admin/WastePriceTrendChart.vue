<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Chart from 'chart.js/auto';
import { formatDate, formatPrice } from '../../utils/format.js';

const props = defineProps({
  history: { type: Array, default: () => [] },
});

const canvas = ref(null);
let chart = null;

const sortedHistory = computed(() =>
  [...props.history].sort((a, b) =>
    String(a.effective_from).localeCompare(String(b.effective_from)),
  ),
);

function renderChart() {
  if (!canvas.value) {
    return;
  }
  chart?.destroy();
  chart = null;

  const rows = sortedHistory.value;
  if (rows.length === 0) {
    return;
  }

  chart = new Chart(canvas.value, {
    type: 'line',
    data: {
      labels: rows.map((row) => formatDate(row.effective_from)),
      datasets: [
        {
          label: 'Harga acuan per kg',
          data: rows.map((row) => row.price),
          borderColor: '#3f7a52',
          backgroundColor: 'rgba(63, 122, 82, 0.12)',
          pointBackgroundColor: '#3f7a52',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
          pointRadius: 4,
          pointHoverRadius: 5,
          borderWidth: 2,
          fill: true,
          stepped: 'after',
          tension: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => `Harga: ${formatPrice(context.parsed.y)} / kg`,
            afterLabel: (context) => {
              const note = rows[context.dataIndex]?.notes;
              return note ? `Catatan: ${note}` : '';
            },
          },
        },
      },
      scales: {
        x: {
          ticks: { color: '#334155', font: { size: 10 }, maxRotation: 0, autoSkip: true },
          grid: { display: false },
        },
        y: {
          beginAtZero: false,
          ticks: {
            color: '#334155',
            font: { size: 10 },
            callback: (value) => formatPrice(value),
          },
          grid: { color: 'rgba(15, 23, 42, 0.08)' },
        },
      },
    },
  });
}

onMounted(renderChart);
watch(() => props.history, renderChart, { deep: true });
onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});
</script>

<template>
  <div class="h-full min-h-[220px]">
    <canvas ref="canvas" role="img" aria-label="Grafik tren harga acuan bank sampah"></canvas>
  </div>
</template>
