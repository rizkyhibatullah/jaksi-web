<script setup>
import { inject } from 'vue';
import DepositForm from '../components/manager/DepositForm.vue';
import DepositImportForm from '../components/manager/DepositImportForm.vue';
import DepositHistory from '../components/transactions/DepositHistory.vue';
import { MANAGER_UNIT_KEY } from '../composables/useManagerUnit.js';

const manager = inject(MANAGER_UNIT_KEY);
</script>

<template>
  <div>
    <div v-if="manager.state.showImportForm">
      <DepositImportForm
        :waste-classes="manager.state.wasteClasses"
        :previewing="manager.state.previewing"
        :preview-error="manager.state.previewError"
        :preview="manager.state.importPreview"
        :loading="manager.state.importing"
        :error="manager.state.importError"
        :result="manager.state.importResult"
        @preview="manager.previewImport"
        @submit="manager.importDeposits"
        @reset="manager.resetImportPreview"
        @cancel="manager.state.showImportForm = false"
      />
    </div>

    <div v-if="manager.state.showDepositForm" class="mt-5">
      <DepositForm
        :nasabah-options="manager.activeNasabahOptions"
        :waste-classes="manager.state.wasteClasses"
        :waste-prices="manager.state.wastePrices"
        :loading="manager.state.depositSaving"
        :error="manager.state.depositError"
        @submit="manager.createDeposit"
        @cancel="manager.state.showDepositForm = false"
      />
    </div>

    <div
      v-if="manager.state.depositError && !manager.state.showDepositForm"
      class="mt-5 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
    >
      {{ manager.state.depositError }}
    </div>
    <div
      v-if="manager.state.depositSuccess"
      class="mt-5 rounded-xl border border-eco-100 bg-eco-100/50 p-3 text-[12px] text-navy-700"
    >
      {{ manager.state.depositSuccess }}
    </div>

    <div
      v-if="manager.state.transactionsLoading"
      class="card mt-5 px-6 py-8 text-center text-[12.5px] text-soft"
    >
      Memuat transaksi unit...
    </div>
    <div v-else-if="manager.state.transactionsError" class="card mt-5 px-6 py-8 text-center">
      <p class="text-sm font-semibold text-navy-700">Transaksi gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ manager.state.transactionsError.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="manager.loadTransactions">
        Coba lagi
      </button>
    </div>
    <DepositHistory
      v-else
      class="mt-5"
      :deposits="manager.state.deposits"
      show-nasabah
      allow-void
      :busy-id="manager.state.voidingDepositId"
      @void="manager.voidDeposit"
    />
  </div>
</template>
