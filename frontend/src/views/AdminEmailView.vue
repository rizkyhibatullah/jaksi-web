<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatCard from '../components/ui/StatCard.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import { formatDateTime, formatNumber } from '../utils/format.js';
import * as adminEmailsApi from '../api/adminEmails.js';

const summary = ref(null);
const rows = ref([]);
const meta = ref(null);
const loading = ref(true);
const error = ref(null);
const page = ref(1);
const busyId = ref(null);
const actionError = ref('');
const actionSuccess = ref('');

const filters = reactive({
  status: '',
  search: '',
  date_from: '',
  date_to: '',
});

const STATUS = {
  pending: { label: 'Menunggu', tone: 'warn' },
  sending: { label: 'Mengirim', tone: 'info' },
  sent: { label: 'Terkirim', tone: 'eco' },
  failed: { label: 'Gagal', tone: 'danger' },
};

const pages = computed(() => {
  const current = meta.value;
  return current ? Math.max(1, Math.ceil(current.total / current.limit)) : 1;
});

function statusInfo(status) {
  return STATUS[status] ?? { label: status ?? '-', tone: 'muted' };
}

function baseParams() {
  return {
    search: filters.search.trim() || undefined,
    date_from: filters.date_from || undefined,
    date_to: filters.date_to || undefined,
  };
}

async function loadData() {
  loading.value = true;
  error.value = null;
  try {
    const params = baseParams();
    const [summaryData, listData] = await Promise.all([
      adminEmailsApi.getAdminEmailSummary(params),
      adminEmailsApi.listAdminEmails({
        ...params,
        status: filters.status || undefined,
        page: page.value,
        limit: 20,
      }),
    ]);
    summary.value = summaryData;
    rows.value = listData.rows;
    meta.value = listData.meta;
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  page.value = 1;
  loadData();
}

function resetFilters() {
  filters.status = '';
  filters.search = '';
  filters.date_from = '';
  filters.date_to = '';
  applyFilters();
}

function changePage(delta) {
  const next = page.value + delta;
  if (next < 1 || next > pages.value) {
    return;
  }
  page.value = next;
  loadData();
}

async function resend(row) {
  actionError.value = '';
  actionSuccess.value = '';
  busyId.value = row.id;
  try {
    await adminEmailsApi.resendAdminEmail(row.id);
    actionSuccess.value = `Email ke ${row.recipient_email} dijadwalkan ulang.`;
    await loadData();
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    busyId.value = null;
  }
}

onMounted(loadData);
</script>

<template>
  <div>
    <PageHeader
      title="Email Notifikasi"
      subtitle="Status pengiriman email notifikasi melalui antrean SMTP."
    />

    <div
      v-if="summary && !summary.email_configured"
      class="mb-5 flex items-start gap-3 rounded-card border border-warn-100 bg-warn-100/50 p-4 text-[12.5px] text-soft"
    >
      <AppIcon name="alert" :size="18" class="mt-0.5 shrink-0 text-warn-500" />
      <p>
        SMTP belum dikonfigurasi. Antrean email tetap dicatat, tetapi belum ada email yang dikirim.
        Isi <code class="font-semibold text-navy-700">SMTP_HOST</code> dan
        <code class="font-semibold text-navy-700">SMTP_FROM</code> pada konfigurasi backend.
      </p>
    </div>

    <div class="card">
      <div class="card-body">
        <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
          <div class="min-w-[180px]">
            <label for="admin-email-status" class="label">Status</label>
            <select id="admin-email-status" v-model="filters.status" class="select">
              <option value="">Semua status</option>
              <option value="pending">Menunggu</option>
              <option value="sending">Mengirim</option>
              <option value="sent">Terkirim</option>
              <option value="failed">Gagal</option>
            </select>
          </div>
          <div class="min-w-[220px] flex-1">
            <label for="admin-email-search" class="label">Cari penerima</label>
            <input
              id="admin-email-search"
              v-model="filters.search"
              class="input"
              placeholder="Email atau nama pengguna"
              @keyup.enter="applyFilters"
            />
          </div>
          <div>
            <label for="admin-email-from" class="label">Dari tanggal</label>
            <input id="admin-email-from" v-model="filters.date_from" type="date" class="input" />
          </div>
          <div>
            <label for="admin-email-to" class="label">Sampai tanggal</label>
            <input id="admin-email-to" v-model="filters.date_to" type="date" class="input" />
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

    <div
      v-if="actionSuccess"
      class="mt-5 rounded-xl border border-eco-100 bg-eco-100/50 p-3 text-[12px] text-navy-700"
    >
      {{ actionSuccess }}
    </div>
    <div
      v-if="actionError"
      class="mt-5 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
    >
      {{ actionError }}
    </div>

    <div v-if="error" class="card mt-5 px-6 py-8 text-center">
      <p class="text-sm font-semibold text-navy-700">Data email gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ error.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="loadData">
        Coba lagi
      </button>
    </div>

    <div v-else-if="loading" class="card mt-5 px-6 py-10 text-center text-[13px] text-soft">
      Memuat laporan email...
    </div>

    <template v-else-if="summary">
      <div class="mt-5 grid grid-cols-2 gap-4 xl:grid-cols-5">
        <StatCard label="Total antrean" :value="formatNumber(summary.total)" icon="mail" tone="brand" />
        <StatCard label="Menunggu" :value="formatNumber(summary.pending)" icon="alert" tone="warn" />
        <StatCard label="Mengirim" :value="formatNumber(summary.sending)" icon="upload" tone="info" />
        <StatCard label="Terkirim" :value="formatNumber(summary.sent)" icon="check" tone="eco" />
        <StatCard label="Gagal" :value="formatNumber(summary.failed)" icon="close" tone="danger" />
      </div>

      <div class="card mt-5">
        <div class="card-head">
          <div>
            <h2 class="card-title">Riwayat pengiriman email</h2>
            <p class="card-sub">Daftar antrean email sesuai filter status, penerima, dan tanggal.</p>
          </div>
        </div>
        <div class="card-body overflow-x-auto">
          <table class="data-table">
            <thead>
              <tr>
                <th>Dibuat</th>
                <th>Penerima</th>
                <th>Subjek</th>
                <th>Status</th>
                <th class="text-right">Percobaan</th>
                <th>Terkirim</th>
                <th>Error terakhir</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.id">
                <td>{{ formatDateTime(row.created_at) }}</td>
                <td>
                  <p class="font-semibold text-navy-700">{{ row.recipient_email }}</p>
                  <p class="text-[11px] text-soft">{{ row.user_name }} · {{ row.user_role }}</p>
                </td>
                <td>{{ row.subject }}</td>
                <td>
                  <StatusPill :tone="statusInfo(row.status).tone">
                    {{ statusInfo(row.status).label }}
                  </StatusPill>
                </td>
                <td class="text-right">{{ formatNumber(row.attempts) }}</td>
                <td>{{ formatDateTime(row.sent_at) }}</td>
                <td>
                  <p
                    v-if="row.last_error"
                    class="max-w-[220px] truncate text-[11.5px] text-danger-500"
                    :title="row.last_error"
                  >
                    {{ row.last_error }}
                  </p>
                  <span v-else class="text-soft">-</span>
                </td>
                <td>
                  <button
                    v-if="row.status === 'failed'"
                    type="button"
                    class="btn btn-secondary btn-sm"
                    :disabled="busyId === row.id"
                    @click="resend(row)"
                  >
                    <AppIcon name="reset" :size="13" />
                    {{ busyId === row.id ? 'Memproses...' : 'Kirim ulang' }}
                  </button>
                  <span v-else class="text-soft">-</span>
                </td>
              </tr>
              <tr v-if="rows.length === 0">
                <td colspan="8" class="text-center text-soft">Belum ada antrean email.</td>
              </tr>
            </tbody>
          </table>

          <div class="mt-3 flex items-center justify-between text-[12px] text-soft">
            <span>Total {{ formatNumber(meta?.total ?? 0) }}</span>
            <div class="flex gap-2">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                :disabled="page <= 1"
                @click="changePage(-1)"
              >
                Sebelumnya
              </button>
              <span class="px-2 py-1">{{ page }} / {{ pages }}</span>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                :disabled="page >= pages"
                @click="changePage(1)"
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
