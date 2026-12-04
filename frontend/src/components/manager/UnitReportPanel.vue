<script setup>
import { onMounted, reactive, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatCard from '../ui/StatCard.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatNumber, formatPrice } from '../../utils/format.js';
import * as transactionsApi from '../../api/transactions.js';

const report = ref(null);
const loading = ref(true);
const error = ref(null);
const filters = reactive({
  date_from: '',
  date_to: '',
});

const statusMeta = {
  active: { label: 'Aktif', tone: 'eco' },
  pending: { label: 'Menunggu', tone: 'warn' },
  suspended: { label: 'Ditangguhkan', tone: 'danger' },
};

function statusFor(value) {
  return statusMeta[value] ?? { label: value ?? '-', tone: 'muted' };
}

function exportParams() {
  return {
    date_from: filters.date_from || undefined,
    date_to: filters.date_to || undefined,
  };
}

async function loadReport() {
  loading.value = true;
  error.value = null;
  try {
    report.value = await transactionsApi.getUnitReport(exportParams());
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

function resetFilters() {
  filters.date_from = '';
  filters.date_to = '';
  loadReport();
}

onMounted(loadReport);
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Laporan unit</h2>
        <p class="card-sub">Rekap setoran, saldo, dan pencairan. Kosongkan tanggal untuk semua periode.</p>
      </div>
    </div>

    <div class="card-body space-y-4">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div>
          <label for="report-date-from" class="label">Dari tanggal</label>
          <input id="report-date-from" v-model="filters.date_from" type="date" class="input" />
        </div>
        <div>
          <label for="report-date-to" class="label">Sampai tanggal</label>
          <input id="report-date-to" v-model="filters.date_to" type="date" class="input" />
        </div>
        <button type="button" class="btn btn-primary btn-sm" @click="loadReport">
          <AppIcon name="check" :size="14" />
          Terapkan
        </button>
        <button type="button" class="btn btn-secondary btn-sm" @click="resetFilters">
          Reset
        </button>
      </div>

      <div
        v-if="error"
        class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ error.message }}
      </div>

      <div v-else-if="loading" class="py-8 text-center text-[12.5px] text-soft">
        Memuat laporan unit...
      </div>

      <template v-else-if="report">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
          <StatCard
            label="Setoran berlaku"
            :value="formatNumber(report.summary.deposit_count)"
            icon="layers"
            tone="brand"
          />
          <StatCard
            label="Nilai setoran"
            :value="formatPrice(report.summary.deposit_amount)"
            icon="money"
            tone="eco"
          />
          <StatCard
            label="Setoran dibatalkan"
            :value="formatNumber(report.summary.voided_deposit_count)"
            icon="close"
            tone="danger"
          />
          <StatCard
            label="Pencairan dibayar"
            :value="formatPrice(report.summary.paid_withdrawal_amount)"
            icon="check"
            tone="info"
          />
          <StatCard
            label="Pencairan menunggu"
            :value="formatNumber(report.summary.pending_withdrawal_count)"
            icon="alert"
            tone="warn"
          />
          <StatCard
            label="Total saldo warga"
            :value="formatPrice(report.summary.total_balance)"
            icon="user"
            tone="eco"
          />
        </div>

        <div class="flex flex-wrap gap-2">
          <a
            :href="transactionsApi.unitReportExportUrl('deposits', exportParams())"
            class="btn btn-secondary btn-sm"
            download
          >
            <AppIcon name="external" :size="14" />
            CSV setoran
          </a>
          <a
            :href="transactionsApi.unitReportExportUrl('withdrawals', exportParams())"
            class="btn btn-secondary btn-sm"
            download
          >
            <AppIcon name="external" :size="14" />
            CSV pencairan
          </a>
          <a
            :href="transactionsApi.unitReportExportUrl('nasabah', exportParams())"
            class="btn btn-secondary btn-sm"
            download
          >
            <AppIcon name="external" :size="14" />
            CSV nasabah
          </a>
        </div>

        <div class="overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Nasabah</th>
                <th>Status</th>
                <th class="text-right">Saldo</th>
                <th class="text-right">Setoran</th>
                <th class="text-right">Nilai setoran</th>
                <th class="text-right">Pencairan dibayar</th>
                <th class="text-right">Pencairan pending</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in report.nasabah" :key="row.id">
                <td>
                  <p class="font-semibold text-navy-700">{{ row.display_name }}</p>
                  <p class="text-[11px] text-soft">{{ row.phone ?? '-' }}</p>
                </td>
                <td>
                  <StatusPill :tone="statusFor(row.status).tone">
                    {{ statusFor(row.status).label }}
                  </StatusPill>
                </td>
                <td class="text-right">{{ formatPrice(row.balance) }}</td>
                <td class="text-right">{{ formatNumber(row.deposit_count) }}</td>
                <td class="text-right">{{ formatPrice(row.deposit_amount) }}</td>
                <td class="text-right">{{ formatPrice(row.paid_withdrawal_amount) }}</td>
                <td class="text-right">{{ formatPrice(row.pending_withdrawal_amount) }}</td>
              </tr>
              <tr v-if="report.nasabah.length === 0">
                <td colspan="7" class="text-center text-soft">Belum ada nasabah pada unit ini.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>
  </div>
</template>

