<script setup>
import { inject } from 'vue';
import WithdrawalReview from '../components/manager/WithdrawalReview.vue';
import * as transactionsApi from '../api/transactions.js';
import { MANAGER_UNIT_KEY } from '../composables/useManagerUnit.js';

const manager = inject(MANAGER_UNIT_KEY);
</script>

<template>
  <div>
    <div
      v-if="manager.state.withdrawalSuccess"
      class="mb-4 rounded-xl border border-eco-100 bg-eco-100/50 p-3 text-[12px] text-navy-700"
    >
      {{ manager.state.withdrawalSuccess }}
    </div>

    <div
      v-if="manager.state.transactionsLoading"
      class="card px-6 py-8 text-center text-[12.5px] text-soft"
    >
      Memuat transaksi unit...
    </div>
    <div v-else-if="manager.state.transactionsError" class="card px-6 py-8 text-center">
      <p class="text-sm font-semibold text-navy-700">Transaksi gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ manager.state.transactionsError.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="manager.loadTransactions">
        Coba lagi
      </button>
    </div>
    <WithdrawalReview
      v-else
      :withdrawals="manager.state.withdrawals"
      :proof-url-builder="transactionsApi.unitWithdrawalProofUrl"
      :busy-id="manager.state.withdrawalBusyId"
      :error="manager.state.withdrawalError"
      @pay="manager.payWithdrawal"
      @reject="manager.rejectWithdrawal"
      @reverse="manager.reverseWithdrawal"
    />
  </div>
</template>
