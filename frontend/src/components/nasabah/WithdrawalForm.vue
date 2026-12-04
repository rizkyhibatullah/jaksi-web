<script setup>
import { computed, reactive } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatPrice } from '../../utils/format.js';

const props = defineProps({
  balance: { type: Number, default: 0 },
  bankAccounts: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
});

const emit = defineEmits(['submit']);

const form = reactive({
  amount: '',
  bank_account_id: '',
  note: '',
});

const selectedAccount = computed(() => {
  const accounts = props.bankAccounts;
  if (form.bank_account_id) {
    return accounts.find((account) => String(account.id) === String(form.bank_account_id)) ?? null;
  }
  return accounts.find((account) => account.is_primary) ?? accounts[0] ?? null;
});

function submit() {
  const amount = Number(form.amount);
  if (!Number.isInteger(amount) || amount <= 0) {
    return;
  }
  emit('submit', {
    amount,
    bank_account_id: selectedAccount.value?.id ?? undefined,
    note: form.note.trim() || undefined,
  });
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Ajukan pencairan</h2>
        <p class="card-sub">Saldo tersedia {{ formatPrice(balance) }}. Pencairan diproses manual oleh pengelola unit.</p>
      </div>
    </div>
    <div class="card-body">
      <div
        v-if="error"
        class="mb-4 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ error }}
      </div>

      <p v-if="bankAccounts.length === 0" class="text-[12.5px] text-soft">
        Tambahkan rekening bank terlebih dahulu. Pencairan memerlukan rekening tujuan transfer.
      </p>

      <form v-else class="space-y-3" @submit.prevent="submit">
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="withdrawal-amount" class="label">Jumlah pencairan (Rp)</label>
            <input
              id="withdrawal-amount"
              v-model="form.amount"
              type="number"
              min="1"
              step="1"
              :max="Math.max(1, balance)"
              class="input"
              required
            />
          </div>
          <div>
            <label for="withdrawal-account" class="label">Rekening tujuan</label>
            <select id="withdrawal-account" v-model="form.bank_account_id" class="select">
              <option value="">Gunakan rekening utama</option>
              <option v-for="account in bankAccounts" :key="account.id" :value="account.id">
                {{ account.bank_name }} — {{ account.account_number }}
                {{ account.is_primary ? '(utama)' : '' }}
              </option>
            </select>
          </div>
        </div>
        <div>
          <label for="withdrawal-note" class="label">Catatan (opsional)</label>
          <input id="withdrawal-note" v-model="form.note" class="input" maxlength="500" />
        </div>
        <div class="flex items-center justify-between gap-3">
          <p class="text-[11.5px] text-soft">
            Saldo akan ditahan saat pengajuan dibuat dan dikembalikan bila ditolak.
          </p>
          <button
            type="submit"
            class="btn btn-primary btn-sm"
            :disabled="loading || balance <= 0"
          >
            <span
              v-if="loading"
              class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            ></span>
            <AppIcon v-else name="money" :size="14" />
            {{ loading ? 'Mengajukan...' : 'Ajukan pencairan' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
