<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatDateTime, formatNumber, formatPrice } from '../../utils/format.js';
import { redemptionStatusLabel, redemptionStatusTone } from '../../utils/rewards.js';

const props = defineProps({
  rows: { type: Array, default: () => [] },
  meta: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
});

const emit = defineEmits(['retry', 'page']);

const page = computed(() => Number(props.meta?.page ?? 1));
const totalPages = computed(() => {
  const total = Number(props.meta?.total ?? 0);
  const limit = Number(props.meta?.limit ?? 20);
  return Math.max(1, Math.ceil(total / limit));
});
</script>

<template>
  <div class="card" data-testid="conversion-history">
    <div class="card-head">
      <div>
        <h2 class="card-title">Riwayat konversi saldo</h2>
        <p class="card-sub">Status pengajuan konversi poin Anda.</p>
      </div>
      <button
        v-if="error"
        type="button"
        class="btn btn-secondary btn-sm"
        @click="$emit('retry')"
      >
        <AppIcon name="reset" :size="13" />
        Coba lagi
      </button>
    </div>

    <div class="card-body">
      <div v-if="loading" class="py-8 text-center text-[12.5px] text-soft">
        Memuat riwayat konversi...
      </div>

      <div
        v-else-if="error"
        class="rounded-xl border border-danger-100 bg-danger-100/60 p-4 text-[12px] text-danger-500"
      >
        {{ error.message }}
      </div>

      <p v-else-if="rows.length === 0" class="py-8 text-center text-[12.5px] text-soft">
        Belum ada konversi poin ke saldo.
      </p>

      <div v-else class="space-y-3">
        <div
          v-for="row in rows"
          :key="row.id"
          class="rounded-xl border border-line p-4"
          data-testid="conversion-row"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[13px] font-semibold text-navy-700">
                {{ formatPrice(row.cash_amount) }}
              </p>
              <p class="mt-0.5 text-[11.5px] text-soft">
                {{ formatNumber(row.points_spent) }} poin
                · 1 poin = {{ formatPrice(row.rupiah_per_point) }}
                <span v-if="row.unit_name"> · Unit {{ row.unit_name }}</span>
              </p>
            </div>
            <StatusPill :tone="redemptionStatusTone(row.status)">
              {{ redemptionStatusLabel(row.status) }}
            </StatusPill>
          </div>

          <div class="mt-3 grid gap-1 text-[11px] text-soft sm:grid-cols-2">
            <p>Diajukan {{ formatDateTime(row.requested_at) }}</p>
            <p v-if="row.processed_at">
              Diproses {{ formatDateTime(row.processed_at) }}
              <span v-if="row.processed_by_name">oleh {{ row.processed_by_name }}</span>
            </p>
          </div>

          <p v-if="row.note" class="mt-2 rounded-lg bg-canvas px-3 py-2 text-[11.5px] text-soft">
            Catatan Anda: {{ row.note }}
          </p>
          <p
            v-if="row.admin_note"
            class="mt-1 rounded-lg bg-brand-50/70 px-3 py-2 text-[11.5px] text-soft"
          >
            Catatan admin: {{ row.admin_note }}
          </p>
        </div>
      </div>

      <div
        v-if="!loading && !error && meta && meta.total > meta.limit"
        class="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3"
      >
        <p class="text-[11px] text-soft">Halaman {{ page }} dari {{ totalPages }}</p>
        <div class="flex gap-2">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="page <= 1"
            @click="$emit('page', page - 1)"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="page >= totalPages"
            @click="$emit('page', page + 1)"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
