<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import TypeBadge from '../components/ui/TypeBadge.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import AdminFacilityForm from '../components/admin/AdminFacilityForm.vue';
import { useAuthStore } from '../stores/auth.js';
import { listFacilities } from '../api/facilities.js';
import {
  coordinateStatusLabel,
  formatNumber,
  priceDataStatusLabel,
} from '../utils/format.js';

const PAGE_SIZE = 10;

const auth = useAuthStore();
const router = useRouter();

const facilityPage = ref(null);
const facilitiesError = ref(null);
const facilitiesLoading = ref(false);
let facilitiesRequestId = 0;

const searchInput = ref('');
const appliedSearch = ref('');
const facilityType = ref('');
const offset = ref(0);
const facilityFormMode = ref(null);
const facilityFormFacility = ref(null);
const facilityFormSection = ref(null);

const total = computed(() => facilityPage.value?.meta?.total ?? 0);
const currentPage = computed(() => Math.floor(offset.value / PAGE_SIZE) + 1);
const totalPages = computed(() => Math.max(Math.ceil(total.value / PAGE_SIZE), 1));

async function fetchFacilities() {
  const requestId = ++facilitiesRequestId;
  facilitiesLoading.value = true;
  facilitiesError.value = null;
  try {
    const result = await listFacilities({
      search: appliedSearch.value.trim() || undefined,
      facility_type: facilityType.value || undefined,
      limit: PAGE_SIZE,
      offset: offset.value,
    });
    if (requestId !== facilitiesRequestId) {
      return;
    }
    facilityPage.value = result;
  } catch (error) {
    if (requestId !== facilitiesRequestId) {
      return;
    }
    facilitiesError.value = error;
  } finally {
    if (requestId === facilitiesRequestId) {
      facilitiesLoading.value = false;
    }
  }
}

function applySearch() {
  appliedSearch.value = searchInput.value;
  offset.value = 0;
  fetchFacilities();
}

function changeType() {
  offset.value = 0;
  fetchFacilities();
}

function goToPage(page) {
  if (page < 1 || page > totalPages.value) {
    return;
  }
  offset.value = (page - 1) * PAGE_SIZE;
  fetchFacilities();
}

async function openCreateFacility() {
  facilityFormMode.value = 'create';
  facilityFormFacility.value = null;
  await nextTick();
  facilityFormSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function openEditFacility(facility) {
  facilityFormMode.value = 'edit';
  facilityFormFacility.value = facility;
  await nextTick();
  facilityFormSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeFacilityForm() {
  facilityFormMode.value = null;
  facilityFormFacility.value = null;
}

function openVerification(facilityId) {
  router.push({ name: 'adminFacilityVerification', params: { id: facilityId } });
}

async function handleFacilitySaved() {
  await fetchFacilities();
  if (facilityFormMode.value === 'create') {
    closeFacilityForm();
  }
}

async function handleLogout() {
  await auth.logout();
  router.replace({ name: 'login' });
}

function handleSessionExpired() {
  auth.clearSession();
  router.replace({ name: 'login' });
}

onMounted(fetchFacilities);
</script>

<template>
  <div>
    <PageHeader
      title="Daftar Fasilitas"
      subtitle="Kelola data fasilitas, material, dan harga yang tersimpan di database."
    >
      <template #actions>
        <RouterLink :to="{ name: 'admin' }" class="btn btn-secondary btn-sm">
          <AppIcon name="dashboard" :size="14" />
          Ringkasan
        </RouterLink>
        <button type="button" class="btn btn-secondary btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="14" />
          Keluar
        </button>
      </template>
    </PageHeader>

    <div class="card">
      <div class="card-head">
        <div>
          <h2 class="card-title">Fasilitas</h2>
          <p class="card-sub">Pilih fasilitas untuk memverifikasi material dan harga.</p>
        </div>
        <div class="flex items-center gap-2">
          <StatusPill tone="muted">{{ formatNumber(total) }} baris</StatusPill>
          <button type="button" class="btn btn-primary btn-sm" @click="openCreateFacility">
            <AppIcon name="plus" :size="14" />
            Tambah
          </button>
        </div>
      </div>

      <div class="border-b border-line p-4">
        <div class="flex flex-col gap-2 sm:flex-row">
          <form class="flex flex-1 items-center gap-2 rounded-xl border border-line bg-canvas px-3.5 py-2.5 focus-within:border-brand-400 focus-within:bg-paper" @submit.prevent="applySearch">
            <AppIcon name="search" :size="15" class="text-muted" />
            <input
              v-model="searchInput"
              type="search"
              placeholder="Cari nama atau alamat..."
              class="w-full bg-transparent text-[13px] text-navy-700 outline-none placeholder:text-muted"
              aria-label="Cari fasilitas"
            />
          </form>
          <select v-model="facilityType" class="select sm:max-w-[180px]" aria-label="Filter tipe fasilitas" @change="changeType">
            <option value="">Semua tipe</option>
            <option value="BSU">BSU</option>
            <option value="BSI">BSI</option>
            <option value="TPS3R">TPS3R</option>
          </select>
          <button type="button" class="btn btn-secondary" @click="applySearch">Terapkan</button>
        </div>
      </div>

      <div class="overflow-x-auto">
        <div v-if="facilitiesLoading" class="flex items-center justify-center gap-3 px-6 py-12 text-[13px] text-soft">
          <span class="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
          Memuat fasilitas...
        </div>
        <div v-else-if="facilitiesError" class="px-6 py-10 text-center">
          <p class="text-[12.5px] text-danger-500">{{ facilitiesError.message }}</p>
          <button type="button" class="btn btn-secondary btn-sm mt-3" @click="fetchFacilities">Coba lagi</button>
        </div>
        <table v-else-if="facilityPage?.rows?.length" class="data-table">
          <thead>
            <tr>
              <th>Fasilitas</th>
              <th>Tipe</th>
              <th>Wilayah</th>
              <th>Koordinat</th>
              <th>Harga</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="facility in facilityPage.rows" :key="facility.id">
              <td class="max-w-[220px]">
                <div class="truncate font-semibold">{{ facility.name }}</div>
                <div class="mono text-[10.5px] text-muted">{{ facility.facility_code }}</div>
              </td>
              <td>
                <div class="flex flex-col items-start gap-1">
                  <TypeBadge :type="facility.facility_type" short />
                  <StatusPill :tone="facility.operational_status === 'inactive' ? 'warn' : 'eco'">
                    {{ facility.operational_status === 'inactive' ? 'Nonaktif' : 'Aktif' }}
                  </StatusPill>
                </div>
              </td>
              <td class="text-[12px] text-soft">
                {{ [facility.subdistrict, facility.district].filter(Boolean).join(', ') || '-' }}
              </td>
              <td class="text-[12px] text-soft">{{ coordinateStatusLabel(facility.coordinate_status) }}</td>
              <td class="text-[12px] text-soft">{{ priceDataStatusLabel(facility.price_data_status) }}</td>
              <td class="text-right">
                <div class="flex justify-end gap-1.5">
                  <button type="button" class="btn btn-ghost btn-sm" @click="openEditFacility(facility)">
                    <AppIcon name="admin" :size="13" />
                    Ubah
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" @click="openVerification(facility.id)">
                    <AppIcon name="check" :size="13" />
                    Kelola
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
        <div v-else class="px-6 py-10 text-center text-[12.5px] text-soft">Tidak ada fasilitas yang sesuai.</div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
        <p class="text-[11.5px] text-soft">Halaman {{ currentPage }} dari {{ totalPages }}</p>
        <div class="flex gap-2">
          <button type="button" class="btn btn-secondary btn-sm" :disabled="offset === 0 || facilitiesLoading" @click="goToPage(currentPage - 1)">
            Sebelumnya
          </button>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="offset + PAGE_SIZE >= total || facilitiesLoading" @click="goToPage(currentPage + 1)">
            Berikutnya
          </button>
        </div>
      </div>
    </div>

    <div v-if="facilityFormMode" ref="facilityFormSection">
      <AdminFacilityForm
        :key="facilityFormMode === 'edit' ? `edit-${facilityFormFacility?.id}` : 'create'"
        :mode="facilityFormMode"
        :facility="facilityFormFacility"
        @saved="handleFacilitySaved"
        @cancel="closeFacilityForm"
        @session-expired="handleSessionExpired"
      />
    </div>
  </div>
</template>
