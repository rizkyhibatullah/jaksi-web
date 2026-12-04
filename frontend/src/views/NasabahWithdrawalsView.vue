<script setup>
import { inject } from 'vue';
import WithdrawalForm from '../components/nasabah/WithdrawalForm.vue';
import WithdrawalHistory from '../components/transactions/WithdrawalHistory.vue';
import * as transactionsApi from '../api/transactions.js';
import { NASABAH_ACCOUNT_KEY } from '../composables/useNasabahAccount.js';

const account = inject(NASABAH_ACCOUNT_KEY);
</script>

<template>
  <div>
    <div
      v-if="account.state.transactionsLoading"
      class="card px-6 py-8 text-center text-[12.5px] text-soft"
    >
      Memuat transaksi tabungan...
    </div>
    <div v-else-if="account.state.transactionsError" class="card px-6 py-8 text-center">
      <p class="text-sm font-semibold text-navy-700">Transaksi gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ account.state.transactionsError.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="account.loadTransactions">
        Coba lagi
      </button>
    </div>
    <template v-else>
      <div v-if="account.state.dashboard.profile.status === 'active'" class="mb-5">
        <WithdrawalForm
          :key="account.state.withdrawalFormKey"
          :balance="account.balance"
          :bank-accounts="account.bankAccounts"
          :loading="account.state.withdrawalSaving"
          :error="account.state.withdrawalError"
          @submit="account.submitWithdrawal"
        />
      </div>

      <WithdrawalHistory
        :withdrawals="account.state.withdrawals"
        :proof-url-builder="transactionsApi.nasabahWithdrawalProofUrl"
        :busy-id="account.state.cancellingId"
        @cancel="account.cancelWithdrawal"
      />
    </template>
  </div>
</template>
