<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import StatCard from '../components/ui/StatCard.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import AdminHydrantTable from '../components/kebakaran/AdminHydrantTable.vue';
import AdminHydrantForm from '../components/kebakaran/AdminHydrantForm.vue';
import { getBoundaries } from '../api/gis.js';
import {
  getHidranPresisi,
  getRisikoKelurahan,
  updateHidranPresisi,
} from '../api/kebakaran.js';
import { useAuthStore } from '../stores/auth.js';
import { formatNumber } from '../utils/format.js';

const router = useRouter();
const auth = useAuthStore();

const hydrants = ref([]);
const risiko = ref([]);
const boundaries = ref(null);
const loading = ref(false);
const error = ref(null);
const notice = ref(null);

const filterKondisi = ref('ALL');
const filterAkses = ref('ALL');
const search = ref('');

const formMode = ref(null);
const editingHydrant = ref(null);
const formSection = ref(null);

const summary = computed(() => {
  const conditions = { Aktif: 0, Rusak: 0, 'Perlu Verifikasi': 0 };
  for (const row of hydrants.value) {
    if (conditions[row.kondisi] !== undefined) {
      conditions[row.kondisi] += 1;
    }
  }
  return {
    total: hydrants.value.length,
    aktif: conditions.Aktif,
    rusak: conditions.Rusak,
    perluVerifikasi: conditions['Perlu Verifikasi'],
  };
});

const filteredHydrants = computed(() => {
  const query = search.value.trim().toLowerCase();
  return hydrants.value.filter((row) => {
    if (filterKondisi.value !== 'ALL' && row.kondisi !== filterKondisi.value) {
      return false;
    }
    if (filterAkses.value !== 'ALL' && row.kategori_akses !== filterAkses.value) {
      return false;
    }
    if (!query) {
      return true;
    }
    return [row.id_hidran, row.kelurahan, row.kecamatan, row.nama_lokasi, row.alamat]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(query));
  });
});

async function load() {
  loading.value = true;
  error.value = null;
  try {
    const [hydranRows, risikoRows] = await Promise.all([
      getHidranPresisi(),
      getRisikoKelurahan(),
    ]);
    hydrants.value = hydranRows;
    risiko.value = risikoRows;
    try {
      boundaries.value = await getBoundaries({ simplify: 40 });
    } catch {
      boundaries.value = null;
    }
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

async function refreshHydrants() {
  try {
    hydrants.value = await getHidranPresisi();
  } catch (caught) {
    notice.value = { type: 'error', text: caught.message };
  }
}

async function openCreate() {
  formMode.value = 'create';
  editingHydrant.value = null;
  await nextTick();
  formSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function openEdit(row) {
  formMode.value = 'edit';
  editingHydrant.value = row;
  await nextTick();
  formSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeForm() {
  formMode.value = null;
  editingHydrant.value = null;
}

async function handleSaved() {
  notice.value = { type: 'success', text: 'Data hidran berhasil disimpan.' };
  closeForm();
  await refreshHydrants();
}

async function handleQuickUpdate({ hydrant, kondisi, kategoriAkses }) {
  notice.value = null;
  const payload = { kondisi };
  if (kategoriAkses) {
    payload.kategori_akses = kategoriAkses;
  }
  try {
    const updated = await updateHidranPresisi(hydrant.id_hidran, payload);
    hydrants.value = hydrants.value.map((row) =>
      row.id_hidran === updated.id_hidran ? updated : row,
    );
    notice.value = {
      type: 'success',
      text: `Hidran ${hydrant.id_hidran} diperbarui menjadi ${updated.kondisi}.`,
    };
  } catch (caught) {
    if (caught.status === 401) {
      handleSessionExpired();
      return;
    }
    notice.value = { type: 'error', text: caught.message };
  }
}

function handleSessionExpired() {
  auth.clearSession();
  router.replace({ name: 'login' });
}

function resetFilters() {
  filterKondisi.value = 'ALL';
  filterAkses.value = 'ALL';
  search.value = '';
}

onMounted(load);
</script>

<template>
  <div>
    <PageHeader
      title="Hidran Kebakaran"
      subtitle="Verifikasi titik hidran presisi, perbarui kondisi fisik, dan tambahkan hasil survei lapangan."
    >
      <template #actions>
        <RouterLink :to="{ name: 'kebakaran' }" class="btn btn-secondary btn-sm">
          <AppIcon name="map" :size="14" />
          Lihat peta
        </RouterLink>
        <button type="button" class="btn btn-primary btn-sm" @click="openCreate">
          <AppIcon name="plus" :size="14" />
          Tambah hidran
        </button>
      </template>
    </PageHeader>

    <div
      v-if="notice"
      class="mb-5 flex items-start gap-2 rounded-xl border p-3 text-[12px]"
      :class="notice.type === 'success' ? 'border-eco-100 bg-eco-100/60 text-navy-700' : 'border-danger-100 bg-danger-100/60 text-danger-500'"
    >
      <AppIcon :name="notice.type === 'success' ? 'check' : 'alert'" :size="15" class="mt-0.5 shrink-0" />
      <span>{{ notice.text }}</span>
    </div>

    <AsyncState :loading="loading" :error="error" loading-text="Memuat hidran presisi..." @retry="load">
      <div class="space-y-5">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total hidran" :value="formatNumber(summary.total)" hint="Titik presisi" icon="pin" tone="brand" />
          <StatCard label="Aktif" :value="formatNumber(summary.aktif)" hint="Terverifikasi berfungsi" icon="check" tone="eco" />
          <StatCard label="Perlu verifikasi" :value="formatNumber(summary.perluVerifikasi)" hint="Terutama dari OSM" icon="alert" tone="warn" />
          <StatCard label="Rusak" :value="formatNumber(summary.rusak)" hint="Prioritas perbaikan" icon="flame" tone="danger" />
        </div>

        <div class="card p-4">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
            <select v-model="filterKondisi" class="select sm:max-w-[210px]" aria-label="Filter kondisi">
              <option value="ALL">Semua kondisi</option>
              <option value="Aktif">Aktif</option>
              <option value="Rusak">Rusak</option>
              <option value="Perlu Verifikasi">Perlu Verifikasi</option>
            </select>
            <select v-model="filterAkses" class="select sm:max-w-[210px]" aria-label="Filter akses">
              <option value="ALL">Semua akses</option>
              <option value="Umum">Umum</option>
              <option value="Kompleks/Privat">Kompleks/Privat</option>
              <option value="Perlu Cek">Perlu Cek</option>
            </select>
            <div class="flex flex-1 items-center gap-2 rounded-xl border border-line bg-canvas px-3.5 py-2.5 focus-within:border-brand-400 focus-within:bg-paper">
              <AppIcon name="search" :size="15" class="text-muted" />
              <input
                v-model="search"
                type="search"
                placeholder="Cari ID, kelurahan, atau lokasi..."
                class="w-full bg-transparent text-[13px] text-navy-700 outline-none placeholder:text-muted"
                aria-label="Cari hidran"
              />
            </div>
            <button type="button" class="btn btn-ghost btn-sm" @click="resetFilters">
              <AppIcon name="reset" :size="14" />
              Reset
            </button>
          </div>
        </div>

        <AdminHydrantTable
          :rows="filteredHydrants"
          :loading="false"
          :error="null"
          @edit="openEdit"
          @quick-update="handleQuickUpdate"
        />
      </div>
    </AsyncState>

    <div v-if="formMode" ref="formSection">
      <AdminHydrantForm
        :key="formMode === 'edit' ? `edit-${editingHydrant?.id_hidran}` : 'create'"
        :mode="formMode"
        :hydrant="editingHydrant"
        :risiko="risiko"
        :boundaries="boundaries"
        @saved="handleSaved"
        @cancel="closeForm"
        @session-expired="handleSessionExpired"
      />
    </div>
  </div>
</template>
