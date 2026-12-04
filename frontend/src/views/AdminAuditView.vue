<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import { formatDateTime, formatNumber } from '../utils/format.js';
import * as adminAuditApi from '../api/adminAudit.js';

const rows = ref([]);
const meta = ref(null);
const loading = ref(true);
const error = ref(null);
const page = ref(1);
const filters = reactive({
  action: '',
  entity_type: '',
  date_from: '',
  date_to: '',
});

const pages = computed(() =>
  meta.value ? Math.max(1, Math.ceil(meta.value.total / meta.value.limit)) : 1,
);

const exportUrl = computed(() =>
  adminAuditApi.auditExportUrl({
    action: filters.action.trim() || undefined,
    entity_type: filters.entity_type.trim() || undefined,
    date_from: filters.date_from || undefined,
    date_to: filters.date_to || undefined,
  }),
);

async function loadData() {
  loading.value = true;
  error.value = null;
  try {
    const result = await adminAuditApi.listAuditLogs({
      page: page.value,
      limit: 20,
      action: filters.action.trim() || undefined,
      entity_type: filters.entity_type.trim() || undefined,
      date_from: filters.date_from || undefined,
      date_to: filters.date_to || undefined,
    });
    rows.value = result.rows;
    meta.value = result.meta;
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
  filters.action = '';
  filters.entity_type = '';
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

function detailText(details) {
  if (details === null || details === undefined) {
    return '-';
  }
  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
}

onMounted(loadData);
</script>

<template>
  <div>
    <PageHeader
      title="Audit Log"
      subtitle="Jejak tindakan pengguna, unit, dan transaksi. Hanya super admin."
    >
      <template #actions>
        <a :href="exportUrl" class="btn btn-secondary btn-sm">
          <AppIcon name="external" :size="14" />
          Unduh CSV
        </a>
      </template>
    </PageHeader>

    <div class="card">
      <div class="card-body">
        <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
          <div class="min-w-[200px]">
            <label for="audit-action" class="label">Aksi</label>
            <input
              id="audit-action"
              v-model="filters.action"
              class="input"
              placeholder="contoh: deposit_voided"
            />
          </div>
          <div class="min-w-[200px]">
            <label for="audit-entity" class="label">Tipe entitas</label>
            <input
              id="audit-entity"
              v-model="filters.entity_type"
              class="input"
              placeholder="contoh: deposit"
            />
          </div>
          <div>
            <label for="audit-date-from" class="label">Dari tanggal</label>
            <input id="audit-date-from" v-model="filters.date_from" type="date" class="input" />
          </div>
          <div>
            <label for="audit-date-to" class="label">Sampai tanggal</label>
            <input id="audit-date-to" v-model="filters.date_to" type="date" class="input" />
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
      <p class="text-sm font-semibold text-navy-700">Audit log gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ error.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="loadData">
        Coba lagi
      </button>
    </div>

    <div v-else-if="loading" class="card mt-5 px-6 py-10 text-center text-[13px] text-soft">
      Memuat audit log...
    </div>

    <div v-else class="card mt-5">
      <div class="card-head">
        <div>
          <h2 class="card-title">Riwayat audit</h2>
          <p class="card-sub">Total {{ formatNumber(meta?.total ?? 0) }} catatan.</p>
        </div>
      </div>
      <div class="card-body overflow-x-auto">
        <table class="data-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Pelaku</th>
              <th>Aksi</th>
              <th>Entitas</th>
              <th>ID</th>
              <th>Detail</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id">
              <td class="whitespace-nowrap">{{ formatDateTime(row.created_at) }}</td>
              <td>{{ row.actor_name ?? '-' }}</td>
              <td>
                <code class="rounded bg-canvas px-1.5 py-0.5 text-[11px] text-navy-700">
                  {{ row.action }}
                </code>
              </td>
              <td>{{ row.entity_type }}</td>
              <td class="text-soft">{{ row.entity_id ?? '-' }}</td>
              <td class="max-w-[360px]">
                <code class="block truncate text-[10.5px] text-soft" :title="detailText(row.details)">
                  {{ detailText(row.details) }}
                </code>
              </td>
            </tr>
            <tr v-if="rows.length === 0">
              <td colspan="6" class="text-center text-soft">Belum ada catatan audit.</td>
            </tr>
          </tbody>
        </table>

        <div class="mt-3 flex items-center justify-end gap-2 text-[12px] text-soft">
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
