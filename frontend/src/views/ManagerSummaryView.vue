<script setup>
import { inject } from 'vue';
import StatCard from '../components/ui/StatCard.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import { MANAGER_UNIT_KEY } from '../composables/useManagerUnit.js';
import { formatNumber, formatPrice } from '../utils/format.js';

const manager = inject(MANAGER_UNIT_KEY);
</script>

<template>
  <div>
    <div v-if="manager.state.stats" class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Total nasabah"
        :value="formatNumber(manager.state.stats.total)"
        icon="user"
        tone="brand"
      />
      <StatCard
        label="Aktif"
        :value="formatNumber(manager.state.stats.active)"
        icon="check"
        tone="eco"
      />
      <StatCard
        label="Menunggu verifikasi"
        :value="formatNumber(manager.state.stats.pending)"
        icon="alert"
        tone="warn"
      />
      <StatCard
        label="Total saldo warga"
        :value="formatPrice(Number(manager.state.stats.balance))"
        icon="money"
        tone="info"
      />
    </div>

    <div
      v-if="manager.state.transactionSummary"
      class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      <StatCard
        label="Setoran tercatat"
        :value="formatNumber(manager.state.transactionSummary.deposit_count)"
        icon="layers"
        tone="brand"
      />
      <StatCard
        label="Nilai setoran"
        :value="formatPrice(manager.state.transactionSummary.deposit_amount)"
        icon="money"
        tone="eco"
      />
      <StatCard
        label="Pencairan menunggu"
        :value="formatNumber(manager.state.transactionSummary.pending_withdrawals)"
        icon="alert"
        tone="warn"
      />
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

    <div class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <RouterLink
        :to="{ name: 'managerNasabah' }"
        class="card flex items-start gap-3 p-5 transition hover:border-brand-300"
      >
        <AppIcon name="user" :size="18" class="mt-0.5 shrink-0 text-brand-500" />
        <div>
          <p class="text-[13px] font-semibold text-navy-700">Nasabah unit</p>
          <p class="mt-1 text-[12px] leading-relaxed text-soft">
            Tambah, verifikasi, dan kelola status warga.
          </p>
        </div>
      </RouterLink>
      <RouterLink
        :to="{ name: 'managerDeposits' }"
        class="card flex items-start gap-3 p-5 transition hover:border-brand-300"
      >
        <AppIcon name="layers" :size="18" class="mt-0.5 shrink-0 text-eco-500" />
        <div>
          <p class="text-[13px] font-semibold text-navy-700">Setoran sampah</p>
          <p class="mt-1 text-[12px] leading-relaxed text-soft">
            Catat setoran manual atau impor massal CSV.
          </p>
        </div>
      </RouterLink>
      <RouterLink
        :to="{ name: 'managerWithdrawals' }"
        class="card flex items-start gap-3 p-5 transition hover:border-brand-300"
      >
        <AppIcon name="money" :size="18" class="mt-0.5 shrink-0 text-warn-500" />
        <div>
          <p class="text-[13px] font-semibold text-navy-700">Pencairan saldo</p>
          <p class="mt-1 text-[12px] leading-relaxed text-soft">
            Proses pengajuan pencairan dan unggah bukti transfer.
          </p>
        </div>
      </RouterLink>
      <RouterLink
        :to="{ name: 'managerReports' }"
        class="card flex items-start gap-3 p-5 transition hover:border-brand-300"
      >
        <AppIcon name="chart" :size="18" class="mt-0.5 shrink-0 text-info-500" />
        <div>
          <p class="text-[13px] font-semibold text-navy-700">Laporan unit</p>
          <p class="mt-1 text-[12px] leading-relaxed text-soft">
            Rekap transaksi dan ekspor CSV unit.
          </p>
        </div>
      </RouterLink>
    </div>
  </div>
</template>
