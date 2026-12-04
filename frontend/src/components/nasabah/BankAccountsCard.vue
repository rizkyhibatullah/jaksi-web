<script setup>
import { reactive, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';

defineProps({
  accounts: { type: Array, default: () => [] },
  status: { type: String, default: '' },
  error: { type: String, default: '' },
  saving: { type: Boolean, default: false },
});

const emit = defineEmits(['submit', 'remove', 'make-primary']);

const showForm = ref(false);
const form = reactive({
  bank_name: '',
  account_number: '',
  account_holder: '',
});

function submit() {
  emit('submit', {
    bank_name: form.bank_name,
    account_number: form.account_number,
    account_holder: form.account_holder,
  });
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Rekening pencairan</h2>
        <p class="card-sub">Rekening tujuan transfer saat pencairan saldo.</p>
      </div>
      <button
        v-if="status === 'active'"
        type="button"
        class="btn btn-secondary btn-sm"
        @click="showForm = !showForm"
      >
        <AppIcon name="plus" :size="14" />
        Tambah
      </button>
    </div>
    <div class="card-body space-y-3">
      <div
        v-if="error"
        class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ error }}
      </div>

      <form
        v-if="showForm"
        class="space-y-3 rounded-xl border border-line bg-canvas p-4"
        @submit.prevent="submit"
      >
        <div>
          <label for="bank_name" class="label">Nama bank</label>
          <input id="bank_name" v-model="form.bank_name" class="input" required />
        </div>
        <div>
          <label for="account_number" class="label">Nomor rekening</label>
          <input
            id="account_number"
            v-model="form.account_number"
            class="input"
            inputmode="numeric"
            pattern="\d{5,32}"
            required
          />
        </div>
        <div>
          <label for="account_holder" class="label">Nama pemilik</label>
          <input id="account_holder" v-model="form.account_holder" class="input" required />
        </div>
        <div class="flex justify-end gap-2">
          <button type="button" class="btn btn-secondary btn-sm" @click="showForm = false">
            Batal
          </button>
          <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
            {{ saving ? 'Menyimpan...' : 'Simpan' }}
          </button>
        </div>
      </form>

      <p v-if="accounts.length === 0" class="text-[12.5px] text-soft">
        Belum ada rekening. Tambahkan rekening agar pencairan saldo dapat diproses.
      </p>

      <div
        v-for="account in accounts"
        :key="account.id"
        class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3"
      >
        <div class="min-w-0">
          <p class="text-[12.5px] font-semibold text-navy-700">
            {{ account.bank_name }} · {{ account.account_number }}
            <StatusPill v-if="account.is_primary" tone="eco" class="ml-1">Utama</StatusPill>
          </p>
          <p class="text-[11.5px] text-soft">a.n. {{ account.account_holder }}</p>
        </div>
        <div class="flex items-center gap-2">
          <button
            v-if="!account.is_primary"
            type="button"
            class="btn btn-secondary btn-sm"
            @click="$emit('make-primary', account.id)"
          >
            Jadikan utama
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm text-danger-500"
            @click="$emit('remove', account.id)"
          >
            <AppIcon name="trash" :size="14" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
