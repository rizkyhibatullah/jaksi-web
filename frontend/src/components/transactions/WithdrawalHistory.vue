<script setup>
import StatusPill from '../ui/StatusPill.vue';
import { formatDateTime, formatPrice } from '../../utils/format.js';

defineProps({
  withdrawals: { type: Array, default: () => [] },
  proofUrlBuilder: { type: Function, default: null },
  busyId: { type: [Number, String], default: null },
});

defineEmits(['cancel']);

const STATUS = {
  pending: { label: 'Menunggu diproses', tone: 'warn' },
  paid: { label: 'Sudah dibayar', tone: 'eco' },
  rejected: { label: 'Ditolak', tone: 'danger' },
  cancelled: { label: 'Dibatalkan', tone: 'muted' },
  reversed: { label: 'Dikoreksi', tone: 'danger' },
};

function statusMeta(status) {
  return STATUS[status] ?? { label: status ?? '-', tone: 'muted' };
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Riwayat pencairan</h2>
        <p class="card-sub">Pengajuan pencairan saldo dan status pemrosesannya.</p>
      </div>
    </div>
    <div class="card-body">
      <p v-if="withdrawals.length === 0" class="text-[12.5px] text-soft">
        Belum ada pengajuan pencairan.
      </p>

      <div v-else class="space-y-3">
        <div
          v-for="withdrawal in withdrawals"
          :key="withdrawal.id"
          class="rounded-xl border border-line p-4"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[13px] font-bold text-navy-700">
                {{ formatPrice(withdrawal.amount) }}
              </p>
              <p class="mt-0.5 text-[11.5px] text-soft">
                {{ withdrawal.bank_name }} &middot; {{ withdrawal.account_number }} a.n.
                {{ withdrawal.account_holder }}
              </p>
              <p class="mt-0.5 text-[11.5px] text-soft">
                Diajukan {{ formatDateTime(withdrawal.requested_at) }}
                <span v-if="withdrawal.processed_at">
                  &middot; Diproses {{ formatDateTime(withdrawal.processed_at) }}
                </span>
              </p>
              <p v-if="withdrawal.note" class="mt-1 text-[11.5px] text-soft">
                Catatan: {{ withdrawal.note }}
              </p>
              <p v-if="withdrawal.rejection_reason" class="mt-1 text-[11.5px] text-danger-500">
                Alasan penolakan: {{ withdrawal.rejection_reason }}
              </p>
              <p v-if="withdrawal.reversal_reason" class="mt-1 text-[11.5px] text-danger-500">
                Alasan koreksi: {{ withdrawal.reversal_reason }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <StatusPill :tone="statusMeta(withdrawal.status).tone">
                {{ statusMeta(withdrawal.status).label }}
              </StatusPill>
              <a
                v-if="withdrawal.proof_available && proofUrlBuilder"
                :href="proofUrlBuilder(withdrawal.id)"
                target="_blank"
                rel="noopener"
                class="btn btn-secondary btn-sm"
              >
                Lihat bukti
              </a>
              <button
                v-if="withdrawal.status === 'pending'"
                type="button"
                class="btn btn-secondary btn-sm text-danger-500"
                :disabled="busyId === withdrawal.id"
                @click="$emit('cancel', withdrawal.id)"
              >
                {{ busyId === withdrawal.id ? 'Memproses...' : 'Batalkan' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
