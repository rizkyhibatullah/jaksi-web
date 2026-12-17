<script setup>
import { ref } from 'vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatNumber, formatPercent, riskCategoryTone } from '../../utils/format.js';

const props = defineProps({
  prioritas: { type: Array, default: () => [] },
  rekomendasi: { type: Array, default: () => [] },
  selectedId: { type: String, default: null },
  selectedRekomendasiId: { type: String, default: null },
});

const emit = defineEmits(['select-risiko', 'select-rekomendasi']);

const mode = ref('risiko');
</script>

<template>
  <div class="card flex max-h-[672px] flex-col">
    <div class="card-head">
      <div>
        <h2 class="card-title">Prioritas tindakan</h2>
        <p class="card-sub">Kelurahan berisiko tinggi dan usulan hidran baru.</p>
      </div>
      <StatusPill tone="muted">
        {{ formatNumber(mode === 'risiko' ? prioritas.length : rekomendasi.length) }} baris
      </StatusPill>
    </div>

    <div class="flex gap-2 border-b border-line px-4 pb-3">
      <button
        type="button"
        class="badge cursor-pointer"
        :class="mode === 'risiko' ? 'badge-danger' : 'badge-muted opacity-80 hover:opacity-100'"
        @click="mode = 'risiko'"
      >
        Prioritas kelurahan
      </button>
      <button
        type="button"
        class="badge cursor-pointer"
        :class="mode === 'rekomendasi' ? 'badge' : 'badge-muted opacity-80 hover:opacity-100'"
        @click="mode = 'rekomendasi'"
      >
        Usulan hidran
      </button>
    </div>

    <div class="flex-1 overflow-y-auto p-3">
      <template v-if="mode === 'risiko'">
        <div v-if="prioritas.length === 0" class="px-4 py-10 text-center text-[12.5px] text-soft">
          Tidak ada kelurahan yang sesuai dengan filter.
        </div>
        <button
          v-for="row in prioritas"
          :key="row.id_risiko"
          type="button"
          class="mb-2 w-full rounded-xl border px-3.5 py-3 text-left transition"
          :class="selectedId === row.id_risiko ? 'border-brand-300 bg-brand-50' : 'border-line bg-paper hover:border-brand-200 hover:bg-canvas'"
          @click="emit('select-risiko', row.id_risiko)"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="truncate text-[12.5px] font-semibold leading-snug text-navy-700">{{ row.kelurahan }}</p>
              <p class="mt-0.5 text-[11px] text-soft">{{ row.kecamatan }}</p>
            </div>
            <StatusPill :tone="riskCategoryTone(row.kategori_kerawanan)">{{ row.kategori_kerawanan }}</StatusPill>
          </div>
          <div class="mt-2 flex items-center justify-between text-[11px] text-soft">
            <span>Probabilitas {{ formatPercent(row.probabilitas_risiko_tinggi) }}</span>
            <span>{{ row.frekuensi_kebakaran_2025_2026 }} kejadian</span>
          </div>
          <div class="mt-1 flex items-center justify-between text-[10.5px] text-muted">
            <span>Blind spot: {{ formatNumber(row.titik_api_di_luar_radius_200m) }}</span>
            <span>Usulan: {{ formatNumber(row.usulan_hidran_baru) }}</span>
          </div>
        </button>
      </template>

      <template v-else>
        <div v-if="rekomendasi.length === 0" class="px-4 py-10 text-center text-[12.5px] text-soft">
          Tidak ada usulan hidran pada filter ini.
        </div>
        <button
          v-for="row in rekomendasi"
          :key="row.id_rekomendasi"
          type="button"
          class="mb-2 w-full rounded-xl border px-3.5 py-3 text-left transition"
          :class="selectedRekomendasiId === row.id_rekomendasi ? 'border-brand-300 bg-brand-50' : 'border-line bg-paper hover:border-brand-200 hover:bg-canvas'"
          @click="emit('select-rekomendasi', row.id_rekomendasi)"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <p class="truncate text-[12.5px] font-semibold leading-snug text-navy-700">
                #{{ row.peringkat_prioritas }} {{ row.kelurahan }}
              </p>
              <p class="mt-0.5 text-[11px] text-soft">{{ row.kecamatan }} - {{ row.id_rekomendasi }}</p>
            </div>
            <StatusPill tone="brand">{{ formatNumber(row.skor_urgensi_100) }}/100</StatusPill>
          </div>
          <div class="mt-2 flex items-center justify-between text-[11px] text-soft">
            <span>{{ formatNumber(row.titik_api_tercakup_200m) }} titik api</span>
            <span>Jarak hidran {{ formatNumber(row.jarak_hidran_eksisting_m) }} m</span>
          </div>
          <p v-if="row.nama_jalan_utama" class="mt-1 truncate text-[10.5px] text-muted">
            {{ row.nama_jalan_utama }} - {{ formatNumber(row.jumlah_objek_vital_300m) }} objek vital <=300 m
          </p>
          <p v-if="row.kategori_kepadatan" class="mt-1 truncate text-[10.5px] text-muted">
            Kepadatan {{ row.kategori_kepadatan }} - faktor akses {{ row.faktor_akses_jalan ?? '-' }}
          </p>
        </button>
      </template>
    </div>
  </div>
</template>
