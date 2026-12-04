<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatDateTime, formatNumber } from '../../utils/format.js';
import { redemptionStatusLabel, redemptionStatusTone } from '../../utils/rewards.js';
import * as adminApi from '../../api/admin.js';

const emit = defineEmits(['changed']);

const rows = ref([]);
const meta = ref(null);
const loading = ref(true);
const error = ref(null);
const actionError = ref('');
const actionMessage = ref('');
const processing = ref(false);
const selected = ref(null);
const decision = ref('fulfilled');
const adminNote = ref('');

const filters = reactive({
  status: 'pending',
  search: '',
});

const summary = computed(
  () =>
    meta.value?.summary ?? {
      total: 0,
      pending: 0,
      fulfilled: 0,
      rejected: 0,
    },
);

const page = computed(() => Number(meta.value?.page ?? 1));
const totalPages = computed(() => {
  const total = Number(meta.value?.total ?? 0);
  const limit = Number(meta.value?.limit ?? 10);
  return Math.max(1, Math.ceil(total / limit));
});

function buildParams(targetPage) {
  const params = { page: targetPage, limit: 10 };
  if (filters.status) {
    params.status = filters.status;
  }
  const search = filters.search.trim();
  if (search) {
    params.search = search;
  }
  return params;
}

async function load(targetPage = 1) {
  loading.value = true;
  error.value = null;
  try {
    const result = await adminApi.listRewardRedemptions(buildParams(targetPage));
    rows.value = result.rows;
    meta.value = result.meta;
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

function applyFilters() {
  load(1);
}

function openDecision(row, targetStatus) {
  selected.value = row;
  decision.value = targetStatus;
  adminNote.value = '';
  actionError.value = '';
  actionMessage.value = '';
}

function closeDecision() {
  if (processing.value) {
    return;
  }
  selected.value = null;
  adminNote.value = '';
  actionError.value = '';
}

async function submitDecision() {
  if (!selected.value) {
    return;
  }
  processing.value = true;
  actionError.value = '';
  try {
    await adminApi.processRewardRedemption(selected.value.id, {
      status: decision.value,
      admin_note: adminNote.value.trim() || undefined,
    });
    actionMessage.value =
      decision.value === 'fulfilled'
        ? `Penukaran ${selected.value.reward_name} disetujui.`
        : `Penukaran ${selected.value.reward_name} ditolak dan stok dikembalikan.`;
    selected.value = null;
    adminNote.value = '';
    await load(page.value);
    emit('changed');
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    processing.value = false;
  }
}

onMounted(() => load(1));

defineExpose({ load });
</script>

<template>
  <section class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Penukaran reward</h2>
        <p class="card-sub">Setujui atau tolak pengajuan penukaran nasabah.</p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" :disabled="loading" @click="load(page)">
        <AppIcon name="reset" :size="13" />
        Muat ulang
      </button>
    </div>

    <div class="card-body space-y-4">
      <div class="flex flex-wrap gap-2">
        <span class="badge badge-warn">{{ formatNumber(summary.pending) }} menunggu</span>
        <span class="badge badge-eco">{{ formatNumber(summary.fulfilled) }} disetujui</span>
        <span class="badge badge-danger">{{ formatNumber(summary.rejected) }} ditolak</span>
        <span class="badge badge-muted">{{ formatNumber(summary.total) }} total</span>
      </div>

      <div
        v-if="actionMessage"
        class="rounded-xl border border-eco-100 bg-eco-100/50 p-3 text-[12px] text-eco-600"
      >
        {{ actionMessage }}
      </div>

      <form class="flex flex-wrap items-end gap-2" @submit.prevent="applyFilters">
        <div class="min-w-36 flex-1">
          <label for="redemption-status" class="label">Status</label>
          <select id="redemption-status" v-model="filters.status" class="select">
            <option value="">Semua status</option>
            <option value="pending">Menunggu</option>
            <option value="fulfilled">Disetujui</option>
            <option value="rejected">Ditolak</option>
          </select>
        </div>
        <div class="min-w-48 flex-1">
          <label for="redemption-search" class="label">Cari</label>
          <input
            id="redemption-search"
            v-model="filters.search"
            class="input"
            maxlength="120"
            placeholder="Nama nasabah, telepon, atau reward"
          />
        </div>
        <button type="submit" class="btn btn-secondary btn-sm" :disabled="loading">
          <AppIcon name="search" :size="14" />
          Terapkan
        </button>
      </form>

      <div v-if="loading" class="py-8 text-center text-[12.5px] text-soft">
        Memuat penukaran reward...
      </div>
      <div v-else-if="error" class="rounded-xl border border-danger-100 bg-danger-100/60 p-4">
        <p class="text-[12px] text-danger-500">{{ error.message }}</p>
        <button type="button" class="btn btn-secondary btn-sm mt-3" @click="load(page)">
          Coba lagi
        </button>
      </div>
      <p v-else-if="rows.length === 0" class="py-8 text-center text-[12.5px] text-soft">
        Tidak ada pengajuan penukaran pada filter ini.
      </p>

      <div v-else class="space-y-3" data-testid="redemption-list">
        <div
          v-for="row in rows"
          :key="row.id"
          class="rounded-xl border border-line p-4"
          data-testid="redemption-row"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <p class="text-[13px] font-semibold text-navy-700">{{ row.reward_name }}</p>
                <StatusPill :tone="redemptionStatusTone(row.status)">
                  {{ redemptionStatusLabel(row.status) }}
                </StatusPill>
              </div>
              <p class="mt-1 text-[11.5px] text-soft">
                {{ row.nasabah_name }} · {{ row.nasabah_phone }}
                <span v-if="row.nasabah_nik_last4"> · NIK {{ row.nasabah_nik_last4 }}</span>
              </p>
              <p class="mt-0.5 text-[11.5px] text-soft">
                {{ formatNumber(row.points_spent) }} poin
                <span v-if="row.unit_name"> · Unit {{ row.unit_name }}</span>
                · Diajukan {{ formatDateTime(row.requested_at) }}
              </p>
            </div>

            <div v-if="row.status === 'pending'" class="flex gap-2">
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                data-testid="reject-redemption"
                @click="openDecision(row, 'rejected')"
              >
                Tolak
              </button>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-testid="fulfill-redemption"
                @click="openDecision(row, 'fulfilled')"
              >
                Setujui
              </button>
            </div>
          </div>

          <p v-if="row.note" class="mt-2 rounded-lg bg-canvas px-3 py-2 text-[11.5px] text-soft">
            Catatan nasabah: {{ row.note }}
          </p>
          <p
            v-if="row.admin_note"
            class="mt-1 rounded-lg bg-brand-50/70 px-3 py-2 text-[11.5px] text-soft"
          >
            Catatan admin: {{ row.admin_note }}
            <span v-if="row.processed_by_name"> · {{ row.processed_by_name }}</span>
          </p>
        </div>
      </div>

      <div
        v-if="!loading && !error && meta && meta.total > meta.limit"
        class="flex items-center justify-between gap-3 border-t border-line pt-3"
      >
        <p class="text-[11px] text-soft">Halaman {{ page }} dari {{ totalPages }}</p>
        <div class="flex gap-2">
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="page <= 1"
            @click="load(page - 1)"
          >
            Sebelumnya
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="page >= totalPages"
            @click="load(page + 1)"
          >
            Berikutnya
          </button>
        </div>
      </div>
    </div>

    <div
      v-if="selected"
      class="fixed inset-0 z-[60] flex items-center justify-center bg-navy-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="redemption-decision-title"
    >
      <div class="card w-full max-w-md p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-soft">
              {{ decision === 'fulfilled' ? 'Setujui penukaran' : 'Tolak penukaran' }}
            </p>
            <h2 id="redemption-decision-title" class="mt-1 text-[17px] font-semibold text-navy-700">
              {{ selected.reward_name }}
            </h2>
          </div>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            aria-label="Tutup konfirmasi"
            :disabled="processing"
            @click="closeDecision"
          >
            <AppIcon name="close" :size="13" />
          </button>
        </div>

        <p class="mt-3 text-[12.5px] leading-relaxed text-soft">
          {{ selected.nasabah_name }} · {{ formatNumber(selected.points_spent) }} poin
        </p>
        <p v-if="decision === 'rejected'" class="mt-1 text-[11.5px] text-soft">
          Poin akan tersedia kembali dan stok reward dipulihkan.
        </p>

        <form class="mt-4" @submit.prevent="submitDecision">
          <label for="admin-note" class="label">Catatan admin (opsional)</label>
          <textarea
            id="admin-note"
            v-model="adminNote"
            class="input min-h-20"
            maxlength="500"
            placeholder="Contoh: reward diambil di kantor unit"
          ></textarea>

          <p
            v-if="actionError"
            class="mt-3 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
          >
            {{ actionError }}
          </p>

          <div class="mt-4 flex justify-end gap-2">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              :disabled="processing"
              @click="closeDecision"
            >
              Batal
            </button>
            <button type="submit" class="btn btn-primary btn-sm" :disabled="processing">
              {{ processing ? 'Memproses...' : decision === 'fulfilled' ? 'Setujui' : 'Tolak' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
