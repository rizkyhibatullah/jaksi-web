<script setup>
import { inject } from 'vue';
import StatCard from '../components/ui/StatCard.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import ProfileCard from '../components/nasabah/ProfileCard.vue';
import BankAccountsCard from '../components/nasabah/BankAccountsCard.vue';
import LevelCard from '../components/nasabah/LevelCard.vue';
import DepositGrowthChart from '../components/nasabah/DepositGrowthChart.vue';
import { NASABAH_ACCOUNT_KEY } from '../composables/useNasabahAccount.js';
import { formatNumber, formatPrice } from '../utils/format.js';

const account = inject(NASABAH_ACCOUNT_KEY);
</script>

<template>
  <div v-if="account.state.dashboard">
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Saldo tabungan"
        :value="formatPrice(account.balance)"
        icon="money"
        tone="eco"
        hint="Saldo dalam rupiah"
      />
      <StatCard
        label="Poin tersedia"
        :value="formatNumber(account.state.dashboard.points?.total ?? 0)"
        icon="medal"
        tone="warn"
        hint="Bisa ditukar dengan reward"
      />
      <StatCard
        label="Status keanggotaan"
        :value="account.statusMeta.label"
        icon="user"
        :tone="account.statusMeta.tone"
      />
      <StatCard
        label="Rekening pencairan"
        :value="formatNumber(account.bankAccounts.length)"
        icon="building"
        tone="info"
      />
    </div>

    <div class="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <LevelCard :level="account.state.dashboard.level" />

      <section class="card p-5">
        <div class="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="card-title">Pertumbuhan setoran</h2>
            <p class="card-sub">
              Nilai dan berat setoran valid {{ account.state.growthMonths }} bulan terakhir.
            </p>
          </div>
          <select
            id="growth-range"
            class="select w-32 py-1 text-[11.5px]"
            aria-label="Rentang grafik pertumbuhan setoran"
            :value="account.state.growthMonths"
            :disabled="account.state.growthLoading"
            @change="account.loadGrowth(Number($event.target.value))"
          >
            <option :value="12">12 bulan</option>
            <option :value="24">24 bulan</option>
          </select>
        </div>

        <AsyncState
          :loading="account.state.growthLoading"
          :error="account.state.growthError"
          :empty="!account.state.growth?.series?.some((item) => item.deposit_count > 0)"
          empty-title="Belum ada setoran"
          empty-text="Grafik akan muncul setelah setoran pertama tercatat."
          loading-text="Memuat grafik setoran..."
          error-title="Grafik gagal dimuat"
          @retry="account.loadDashboard"
        >
          <DepositGrowthChart
            :series="account.state.growth?.series ?? []"
            :months="account.state.growthMonths"
          />
        </AsyncState>
      </section>
    </div>

    <div class="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
      <ProfileCard
        :user="account.state.dashboard.user"
        :profile="account.state.dashboard.profile"
        :status-meta="account.statusMeta"
      />
      <BankAccountsCard
        :key="account.state.accountFormKey"
        :accounts="account.bankAccounts"
        :status="account.state.dashboard.profile.status"
        :error="account.state.accountError"
        :saving="account.state.savingAccount"
        @submit="account.addAccount"
        @remove="account.removeAccount"
        @make-primary="account.makePrimary"
      />
    </div>

    <div class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
      <RouterLink
        :to="{ name: 'nasabahDeposits' }"
        class="card flex items-start gap-3 p-5 transition hover:border-brand-300"
      >
        <AppIcon name="layers" :size="18" class="mt-0.5 shrink-0 text-brand-500" />
        <div>
          <p class="text-[13px] font-semibold text-navy-700">Riwayat setoran</p>
          <p class="mt-1 text-[12px] leading-relaxed text-soft">
            Lihat setoran sampah yang sudah tercatat pada akun Anda.
          </p>
        </div>
      </RouterLink>
      <RouterLink
        :to="{ name: 'nasabahWithdrawals' }"
        class="card flex items-start gap-3 p-5 transition hover:border-brand-300"
      >
        <AppIcon name="money" :size="18" class="mt-0.5 shrink-0 text-eco-500" />
        <div>
          <p class="text-[13px] font-semibold text-navy-700">Pencairan saldo</p>
          <p class="mt-1 text-[12px] leading-relaxed text-soft">
            Ajukan pencairan dan pantau status pemrosesannya.
          </p>
        </div>
      </RouterLink>
      <RouterLink
        :to="{ name: 'nasabahRewards' }"
        class="card flex items-start gap-3 p-5 transition hover:border-brand-300"
      >
        <AppIcon name="medal" :size="18" class="mt-0.5 shrink-0 text-warn-500" />
        <div>
          <p class="text-[13px] font-semibold text-navy-700">Tukar poin</p>
          <p class="mt-1 text-[12px] leading-relaxed text-soft">
            Gunakan poin margin untuk menukar reward yang tersedia.
          </p>
        </div>
      </RouterLink>
    </div>
  </div>
</template>
