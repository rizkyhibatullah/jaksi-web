<script setup>
import { reactive } from 'vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatDateTime, formatPrice } from '../../utils/format.js';

defineProps({
  withdrawals: { type: Array, default: () => [] },
  proofUrlBuilder: { type: Function, default: null },
  busyId: { type: [Number, String], default: null },
  error: { type: String, default: '' },
});

const emit = defineEmits(['pay', 'reject', 'reverse']);

const proofs = reactive({});
const reasons = reactive({});
const showReject = reactive({});
const reverseReasons = reactive({});
const showReverse = reactive({});
const localError = reactive({});

const STATUS = {
  pending: { label: 'Menunggu', tone: 'warn' },
  paid: { label: 'Sudah dibayar', tone: 'eco' },
  rejected: { label: 'Ditolak', tone: 'danger' },
  cancelled: { label: 'Dibatalkan', tone: 'muted' },
  reversed: { label: 'Dikoreksi', tone: 'danger' },
};

function statusMeta(status) {
  return STATUS[status] ?? { label: status ?? '-', tone: 'muted' };
}

function setProof(id, event) {
  proofs[id] = event.target.files?.[0] ?? null;
  localError[id] = '';
}

function pay(withdrawal) {
  if (!proofs[withdrawal.id]) {
    localError[withdrawal.id] = 'Pilih file bukti transfer terlebih dahulu.';
    return;
  }
  emit('pay', { id: withdrawal.id, file: proofs[withdrawal.id] });
}

function reject(withdrawal) {
  const reason = String(reasons[withdrawal.id] ?? '').trim();
  if (reason.length < 3) {
    localError[withdrawal.id] = 'Alasan penolakan minimal 3 karakter.';
    return;
  }
  emit('reject', { id: withdrawal.id, reason });
}

function reverse(withdrawal) {
  const reason = String(reverseReasons[withdrawal.id] ?? '').trim();
  if (reason.length < 3) {
    localError[withdrawal.id] = 'Alasan koreksi minimal 3 karakter.';
    return;
  }
  emit('reverse', { id: withdrawal.id, reason });
}

</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Pencairan saldo</h2>
        <p class="card-sub">Proses transfer manual dan unggah bukti. Penolakan mengembalikan saldo nasabah.</p>
      </div>
    </div>
    <div class="card-body">
      <div
        v-if="error"
        class="mb-4 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ error }}
      </div>

      <p v-if="withdrawals.length === 0" class="text-[12.5px] text-soft">
        Belum ada pengajuan pencairan.
      </p>

      <div v-else class="space-y-6">
        <div
          v-for="withdrawal in withdrawals"
          :key="withdrawal.id"
          class="rounded-xl border border-line p-4"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[13px] font-bold text-navy-700">
                {{ withdrawal.nasabah_name }} &middot; {{ formatPrice(withdrawal.amount) }}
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
                Catatan nasabah: {{ withdrawal.note }}
              </p>
              <p v-if="withdrawal.rejection_reason" class="mt-1 text-[11.5px] text-danger-500">
                Alasan: {{ withdrawal.rejection_reason }}
              </p>
              <p v-if="withdrawal.reversal_reason" class="mt-1 text-[11.5px] text-danger-500">
                Alasan koreksi: {{ withdrawal.reversal_reason }}
              </p>
            </div>
            <StatusPill :tone="statusMeta(withdrawal.status).tone">
              {{ statusMeta(withdrawal.status).label }}
            </StatusPill>
          </div>

          <div
            v-if="withdrawal.status === 'pending'"
            class="mt-4 space-y-3 border-t border-line pt-4"
          >
            <div class="flex flex-wrap items-end gap-2">
              <div class="min-w-[220px] flex-1">
                <label :for="`proof-${withdrawal.id}`" class="label">Bukti transfer</label>
                <input
                  :id="`proof-${withdrawal.id}`"
                  type="file"
                  accept="image/jpeg,image/png"
                  class="input"
                  @change="setProof(withdrawal.id, $event)"
                />
              </div>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                :disabled="busyId === withdrawal.id"
                @click="pay(withdrawal)"
              >
                {{ busyId === withdrawal.id ? 'Memproses...' : 'Tandai dibayar' }}
              </button>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                @click="showReject[withdrawal.id] = !showReject[withdrawal.id]"
              >
                Tolak
              </button>
            </div>

            <div v-if="showReject[withdrawal.id]" class="flex flex-wrap items-end gap-2">
              <div class="min-w-[220px] flex-1">
                <label :for="`reject-${withdrawal.id}`" class="label">Alasan penolakan</label>
                <input
                  :id="`reject-${withdrawal.id}`"
                  v-model="reasons[withdrawal.id]"
                  class="input"
                  maxlength="500"
                />
              </div>
              <button
                type="button"
                class="btn btn-secondary btn-sm text-danger-500"
                :disabled="busyId === withdrawal.id"
                @click="reject(withdrawal)"
              >
                Kirim penolakan
              </button>
            </div>

          </div>

          <div v-else class="mt-3 flex flex-wrap items-center justify-end gap-2">
            <a
              v-if="withdrawal.proof_available && proofUrlBuilder"
              :href="proofUrlBuilder(withdrawal.id)"
              target="_blank"
              rel="noopener"
              class="btn btn-secondary btn-sm"
            >
              Lihat bukti transfer
            </a>
            <button
              v-if="withdrawal.status === 'paid'"
              type="button"
              class="btn btn-secondary btn-sm text-danger-500"
              @click="showReverse[withdrawal.id] = !showReverse[withdrawal.id]"
            >
              Koreksi pembayaran
            </button>
          </div>

          <div
            v-if="withdrawal.status === 'paid' && showReverse[withdrawal.id]"
            class="mt-3 space-y-2 rounded-xl border border-danger-100 bg-danger-100/40 p-3"
          >
            <p class="text-[11.5px] leading-relaxed text-danger-500">
              Koreksi hanya untuk pembayaran yang gagal atau dibatalkan bank. Saldo nasabah
              akan dikembalikan sebesar nilai pencairan dan status menjadi dikoreksi.
            </p>
            <div class="flex flex-wrap items-end gap-2">
              <div class="min-w-[220px] flex-1">
                <label :for="`reverse-${withdrawal.id}`" class="label">Alasan koreksi</label>
                <input
                  :id="`reverse-${withdrawal.id}`"
                  v-model="reverseReasons[withdrawal.id]"
                  class="input"
                  maxlength="500"
                />
              </div>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                :disabled="busyId === withdrawal.id"
                @click="reverse(withdrawal)"
              >
                {{ busyId === withdrawal.id ? 'Memproses...' : 'Koreksi & kembalikan saldo' }}
              </button>
            </div>
          </div>

          <p v-if="localError[withdrawal.id]" class="mt-2 text-[11.5px] text-danger-500">
            {{ localError[withdrawal.id] }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

