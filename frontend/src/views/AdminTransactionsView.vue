<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatCard from '../components/ui/StatCard.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import { formatDateTime, formatNumber, formatPrice } from '../utils/format.js';
import * as adminTransactionsApi from '../api/adminTransactions.js';
import { listUnitOptions } from '../api/units.js';

const units = ref([]);
const summary = ref(null);
const deposits = ref([]);
const depositMeta = ref(null);
const withdrawals = ref([]);
const withdrawalMeta = ref(null);
const loading = ref(true);
const error = ref(null);
const depositPage = ref(1);
const withdrawalPage = ref(1);
const filters = reactive({
  unit_id: '',
  date_from: '',
  date_to: '',
});

const depositPages = computed(() => {
  const meta = depositMeta.value;
  return meta ? Math.max(1, Math.ceil(meta.total / meta.limit)) : 1;
});
const withdrawalPages = computed(() => {
  const meta = withdrawalMeta.value;
  return meta ? Math.max(1, Math.ceil(meta.total / meta.limit)) : 1;
});

const DEPOSIT_STATUS = {
  posted: { label: 'Berlaku', tone: 'eco' },
  voided: { label: 'Dibatalkan', tone: 'danger' },
};
const WITHDRAWAL_STATUS = {
  pending: { label: 'Menunggu', tone: 'warn' },
  paid: { label: 'Dibayar', tone: 'eco' },
  rejected: { label: 'Ditolak', tone: 'danger' },
  cancelled: { label: 'Dibatalkan', tone: 'muted' },
  reversed: { label: 'Dikoreksi', tone: 'danger' },
};

function depositStatus(status) {
  return DEPOSIT_STATUS[status] ?? { label: status ?? '-', tone: 'muted' };
}
function withdrawalStatus(status) {
  return WITHDRAWAL_STATUS[status] ?? { label: status ?? '-', tone: 'muted' };
}

function baseParams() {
  return {
    unit_id: filters.unit_id || undefined,
    date_from: filters.date_from || undefined,
    date_to: filters.date_to || undefined,
  };
}

async function loadUnits() {
  try {
    units.value = await listUnitOptions();
  } catch {
    units.value = [];
  }
}

async function loadData() {
  loading.value = true;
  error.value = null;
  try {
    const params = baseParams();
    const [summaryData, depositData, withdrawalData] = await Promise.all([
      adminTransactionsApi.getAdminTransactionSummary(params),
      adminTransactionsApi.listAdminDeposits({
        ...params,
        page: depositPage.value,
        limit: 10,
      }),
      adminTransactionsApi.listAdminWithdrawals({
        ...params,
        page: withdrawalPage.value,
        limit: 10,
      }),
    ]);
    summary.value = summaryData;
    deposits.value = depositData.rows;
    depositMeta.value = depositData.meta;
    withdrawals.value = withdrawalData.rows;
    withdrawalMeta.value = withdrawalData.meta;
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  depositPage.value = 1;
  withdrawalPage.value = 1;
  loadData();
}

function resetFilters() {
  filters.unit_id = '';
  filters.date_from = '';
  filters.date_to = '';
  applyFilters();
}

function changeDepositPage(delta) {
  const next = depositPage.value + delta;
  if (next < 1 || next > depositPages.value) {
    return;
  }
  depositPage.value = next;
  loadData();
}

function changeWithdrawalPage(delta) {
  const next = withdrawalPage.value + delta;
  if (next < 1 || next > withdrawalPages.value) {
    return;
  }
  withdrawalPage.value = next;
  loadData();
}

onMounted(() => {
  loadUnits();
  loadData();
});
</script>

<template>
  <div>
    <PageHeader
      title="Pengawasan Transaksi"
      subtitle="Rekap setoran, saldo, dan pencairan lintas unit RT/RW."
    />

    <div class="card">
      <div class="card-body">
        <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
          <div class="min-w-[200px]">
            <label for="admin-tx-unit" class="label">Unit RT/RW</label>
            <select id="admin-tx-unit" v-model="filters.unit_id" class="select">
              <option value="">Semua unit</option>
              <option v-for="unit in units" :key="unit.id" :value="unit.id">
                {{ unit.name }} — {{ unit.subdistrict }}
              </option>
            </select>
          </div>
          <div>
            <label for="admin-tx-from" class="label">Dari tanggal</label>
            <input id="admin-tx-from" v-model="filters.date_from" type="date" class="input" />
          </div>
          <div>
            <label for="admin-tx-to" class="label">Sampai tanggal</label>
            <input id="admin-tx-to" v-model="filters.date_to" type="date" class="input" />
          </div>
          <button type="button" class="btn btn-primary btn-sm" @click="applyFilters">
            <AppIcon name="check" :size="14" />
            Terapkan
          </button>
          <button type="button" class="btn btn-secondary btn-sm" @click="resetFilters">
            Reset
          </button>
        </div>
      </div>
    </div>

    <div v-if="error" class="card mt-5 px-6 py-8 text-center">
      <p class="text-sm font-semibold text-navy-700">Data transaksi gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ error.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="loadData">
        Coba lagi
      </button>
    </div>

    <div v-else-if="loading" class="card mt-5 px-6 py-10 text-center text-[13px] text-soft">
      Memuat pengawasan transaksi...
    </div>

    <template v-else-if="summary">
      <div class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Setoran berlaku"
          :value="formatNumber(summary.summary.deposit_count)"
          icon="layers"
          tone="brand"
        />
        <StatCard
          label="Nilai setoran"
          :value="formatPrice(summary.summary.deposit_amount)"
          icon="money"
          tone="eco"
        />
        <StatCard
          label="Setoran dibatalkan"
          :value="formatNumber(summary.summary.voided_deposit_count)"
          icon="close"
          tone="danger"
        />
        <StatCard
          label="Pencairan dibayar"
          :value="formatPrice(summary.summary.paid_withdrawal_amount)"
          icon="check"
          tone="info"
        />
        <StatCard
          label="Pencairan menunggu"
          :value="formatNumber(summary.summary.pending_withdrawal_count)"
          icon="alert"
          tone="warn"
        />
        <StatCard
          label="Total saldo warga"
          :value="formatPrice(summary.summary.total_balance)"
          icon="user"
          tone="eco"
        />
        <StatCard
          label="Jumlah unit"
          :value="formatNumber(summary.summary.unit_count)"
          icon="building"
          tone="brand"
        />
        <StatCard
          label="Jumlah nasabah"
          :value="formatNumber(summary.summary.nasabah_count)"
          icon="user"
          tone="info"
        />
      </div>

      <div class="card mt-5">
        <div class="card-head">
          <div>
            <h2 class="card-title">Rekap per unit</h2>
            <p class="card-sub">Angka mengikuti filter tanggal dan unit.</p>
          </div>
          <a
            :href="adminTransactionsApi.adminTransactionExportUrl('summary', baseParams())"
            class="btn btn-secondary btn-sm shrink-0"
            download
          >
            <AppIcon name="external" :size="14" />
            CSV rekap
          </a>
        </div>
        <div class="card-body overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Unit</th>
                <th class="text-right">Nasabah</th>
                <th class="text-right">Setoran</th>
                <th class="text-right">Nilai setoran</th>
                <th class="text-right">Dibatalkan</th>
                <th class="text-right">Pencairan dibayar</th>
                <th class="text-right">Pending</th>
                <th class="text-right">Saldo</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in summary.units" :key="row.id">
                <td>
                  <p class="font-semibold text-navy-700">{{ row.name }}</p>
                  <p class="text-[11px] text-soft">{{ row.code }} · {{ row.subdistrict }}</p>
                </td>
                <td class="text-right">{{ formatNumber(row.nasabah_count) }}</td>
                <td class="text-right">{{ formatNumber(row.deposit_count) }}</td>
                <td class="text-right">{{ formatPrice(row.deposit_amount) }}</td>
                <td class="text-right">{{ formatNumber(row.voided_deposit_count) }}</td>
                <td class="text-right">{{ formatPrice(row.paid_withdrawal_amount) }}</td>
                <td class="text-right">{{ formatNumber(row.pending_withdrawal_count) }}</td>
                <td class="text-right font-semibold">{{ formatPrice(row.total_balance) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card mt-5">
        <div class="card-head">
          <div>
            <h2 class="card-title">Setoran terbaru</h2>
            <p class="card-sub">Daftar setoran lintas unit sesuai filter.</p>
          </div>
          <a
            :href="adminTransactionsApi.adminTransactionExportUrl('deposits', baseParams())"
            class="btn btn-secondary btn-sm shrink-0"
            download
          >
            <AppIcon name="external" :size="14" />
            CSV setoran
          </a>
        </div>
        <div class="card-body overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Unit</th>
                <th>Nasabah</th>
                <th>Status</th>
                <th class="text-right">Berat</th>
                <th class="text-right">Nilai</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in deposits" :key="row.id">
                <td>{{ formatDateTime(row.deposited_at) }}</td>
                <td>{{ row.unit_name }}</td>
                <td>{{ row.nasabah_name }}</td>
                <td>
                  <StatusPill :tone="depositStatus(row.status).tone">
                    {{ depositStatus(row.status).label }}
                  </StatusPill>
                </td>
                <td class="text-right">{{ formatNumber(row.total_weight_kg) }} kg</td>
                <td class="text-right font-semibold">{{ formatPrice(row.total_amount) }}</td>
              </tr>
              <tr v-if="deposits.length === 0">
                <td colspan="6" class="text-center text-soft">Belum ada setoran.</td>
              </tr>
            </tbody>
          </table>

          <div class="mt-3 flex items-center justify-between text-[12px] text-soft">
            <span>Total {{ formatNumber(depositMeta?.total ?? 0) }}</span>
            <div class="flex gap-2">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                :disabled="depositPage <= 1"
                @click="changeDepositPage(-1)"
              >
                Sebelumnya
              </button>
              <span class="px-2 py-1">{{ depositPage }} / {{ depositPages }}</span>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                :disabled="depositPage >= depositPages"
                @click="changeDepositPage(1)"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="card mt-5">
        <div class="card-head">
          <div>
            <h2 class="card-title">Pencairan terbaru</h2>
            <p class="card-sub">Daftar pengajuan pencairan lintas unit sesuai filter.</p>
          </div>
          <a
            :href="adminTransactionsApi.adminTransactionExportUrl('withdrawals', baseParams())"
            class="btn btn-secondary btn-sm shrink-0"
            download
          >
            <AppIcon name="external" :size="14" />
            CSV pencairan
          </a>
        </div>
        <div class="card-body overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Unit</th>
                <th>Nasabah</th>
                <th>Bank</th>
                <th class="text-right">Jumlah</th>
                <th>Status</th>
                <th>Bukti</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in withdrawals" :key="row.id">
                <td>{{ formatDateTime(row.requested_at) }}</td>
                <td>{{ row.unit_name }}</td>
                <td>{{ row.nasabah_name }}</td>
                <td>{{ row.bank_name }} · {{ row.account_number }}</td>
                <td class="text-right font-semibold">{{ formatPrice(row.amount) }}</td>
                <td>
                  <StatusPill :tone="withdrawalStatus(row.status).tone">
                    {{ withdrawalStatus(row.status).label }}
                  </StatusPill>
                </td>
                <td>
                  <a
                    v-if="row.proof_available"
                    :href="adminTransactionsApi.adminWithdrawalProofUrl(row.id)"
                    target="_blank"
                    rel="noopener"
                    class="text-brand-500 hover:underline"
                  >
                    Lihat
                  </a>
                  <span v-else class="text-soft">-</span>
                </td>
              </tr>
              <tr v-if="withdrawals.length === 0">
                <td colspan="7" class="text-center text-soft">Belum ada pencairan.</td>
              </tr>
            </tbody>
          </table>

          <div class="mt-3 flex items-center justify-between text-[12px] text-soft">
            <span>Total {{ formatNumber(withdrawalMeta?.total ?? 0) }}</span>
            <div class="flex gap-2">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                :disabled="withdrawalPage <= 1"
                @click="changeWithdrawalPage(-1)"
              >
                Sebelumnya
              </button>
              <span class="px-2 py-1">{{ withdrawalPage }} / {{ withdrawalPages }}</span>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                :disabled="withdrawalPage >= withdrawalPages"
                @click="changeWithdrawalPage(1)"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
