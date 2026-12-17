<script setup>
import { computed, ref } from 'vue';
import { FLOOD_CLASS_COLORS, FLOOD_CLASS_LABELS, formatFloodNumber } from '../../utils/flood.js';

const props = defineProps({
  rows: { type: Array, default: () => [] },
  selectedIndex: { type: Number, default: null },
});

const emit = defineEmits(['select']);
const query = ref('');

const filteredRows = computed(() => {
  const keyword = query.value.trim().toLowerCase();
  if (!keyword) {
    return props.rows;
  }
  return props.rows.filter((item) => item.row.n.toLowerCase().includes(keyword));
});

function select(item) {
  emit('select', item.index);
}
</script>

<template>
  <section class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Peringkat kelurahan</h2>
        <p class="card-sub">Gulir untuk melihat seluruh kelurahan. Klik baris untuk membuka rincian.</p>
      </div>
      <span class="badge badge-muted">{{ filteredRows.length }} kelurahan</span>
    </div>

    <div class="card-body">
      <input
        v-model="query"
        type="search"
        class="input"
        placeholder="Cari kelurahan…"
        aria-label="Cari kelurahan"
      />

      <div class="mt-3 max-h-[280px] overflow-auto rounded-lg border border-line">
        <table class="data-table">
          <thead>
            <tr>
              <th class="sticky top-0 z-10 text-right">#</th>
              <th class="sticky top-0 z-10">Kelurahan</th>
              <th class="sticky top-0 z-10">Kecamatan</th>
              <th class="sticky top-0 z-10 text-right">Periode</th>
              <th class="sticky top-0 z-10 text-right">Skor</th>
              <th class="sticky top-0 z-10 text-right">Jarak ke sungai</th>
              <th class="sticky top-0 z-10">Kelas</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in filteredRows"
              :key="item.row.n"
              class="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/30"
              :class="item.index === selectedIndex ? 'bg-brand-50/60' : ''"
              tabindex="0"
              @click="select(item)"
              @keydown.enter.prevent="select(item)"
              @keydown.space.prevent="select(item)"
            >
              <td class="text-right font-mono text-[11px] text-muted">{{ item.row.rank }}</td>
              <td class="font-semibold">{{ item.row.n }}</td>
              <td class="text-[12px] text-soft">{{ item.row.kec }}</td>
              <td class="text-right font-mono text-[11px]">{{ item.row.np }}/4</td>
              <td class="text-right font-mono text-[11px]">{{ formatFloodNumber(item.row.skor, 2) }}</td>
              <td class="text-right font-mono text-[11px]">{{ formatFloodNumber(item.row.jr) }} m</td>
              <td>
                <span
                  class="inline-flex items-center rounded-md border border-transparent px-2 py-0.5 text-[10.5px] font-semibold"
                  :style="{
                    backgroundColor: FLOOD_CLASS_COLORS[item.row.kelas],
                    color: item.row.kelas === 'kronis' ? '#fffdf8' : undefined,
                  }"
                >
                  {{ FLOOD_CLASS_LABELS[item.row.kelas] }}
                </span>
              </td>
            </tr>
            <tr v-if="filteredRows.length === 0">
              <td colspan="7" class="py-8 text-center text-[12.5px] text-soft">
                Tidak ada kelurahan yang cocok dengan pencarian.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
