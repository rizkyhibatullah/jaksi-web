<script setup>
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatNumber } from '../../utils/format.js';

defineProps({
  rows: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: null },
});

const emit = defineEmits(['edit', 'quick-update', 'retry']);

function kondisiTone(kondisi) {
  if (kondisi === 'Rusak') {
    return 'danger';
  }
  if (kondisi === 'Perlu Verifikasi') {
    return 'warn';
  }
  return 'eco';
}

function coordinate(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(6) : '-';
}
</script>

<template>
  <div class="card overflow-hidden">
    <div class="card-head">
      <div>
        <h2 class="card-title">Titik hidran presisi</h2>
        <p class="card-sub">Verifikasi kondisi dan akses hidran hasil survei lapangan.</p>
      </div>
      <StatusPill tone="muted">{{ formatNumber(rows.length) }} baris</StatusPill>
    </div>

    <div v-if="loading" class="flex items-center justify-center gap-3 px-6 py-12 text-[13px] text-soft">
      <span class="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
      Memuat data hidran...
    </div>

    <div v-else-if="error" class="px-6 py-10 text-center">
      <p class="text-[12.5px] text-danger-500">{{ error }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-3" @click="emit('retry')">Coba lagi</button>
    </div>

    <div v-else-if="rows.length" class="max-h-[620px] overflow-auto">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID dan lokasi</th>
            <th>Wilayah</th>
            <th>Kondisi</th>
            <th>Akses</th>
            <th>Koordinat</th>
            <th class="text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id_hidran">
            <td class="max-w-[260px]">
              <p class="font-semibold">{{ row.id_hidran }}</p>
              <p class="truncate text-[11px] text-soft">{{ row.nama_lokasi }}</p>
              <p class="truncate text-[10.5px] text-muted">{{ row.alamat ?? '-' }}</p>
            </td>
            <td class="text-[12px] text-soft">
              <p class="font-medium text-navy-700">{{ row.kelurahan }}</p>
              <p>{{ row.kecamatan }}</p>
            </td>
            <td>
              <StatusPill :tone="kondisiTone(row.kondisi)">{{ row.kondisi }}</StatusPill>
            </td>
            <td class="text-[12px] text-soft">{{ row.kategori_akses ?? '-' }}</td>
            <td class="mono whitespace-nowrap text-[11px] text-soft">
              {{ coordinate(row.latitude) }}, {{ coordinate(row.longitude) }}
            </td>
            <td>
              <div class="flex justify-end gap-1.5">
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  @click="emit('edit', row)"
                >
                  <AppIcon name="admin" :size="13" />
                  Ubah
                </button>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  @click="emit('quick-update', { hydrant: row, kondisi: 'Aktif', kategoriAkses: 'Umum' })"
                >
                  Aktif
                </button>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  @click="emit('quick-update', { hydrant: row, kondisi: 'Rusak', kategoriAkses: null })"
                >
                  Rusak
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-else class="px-6 py-10 text-center text-[12.5px] text-soft">
      Tidak ada hidran yang sesuai dengan filter.
    </div>
  </div>
</template>
