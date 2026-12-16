<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatCard from '../components/ui/StatCard.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import { formatDateTime, formatNumber, formatPrice } from '../utils/format.js';
import { useAuthStore } from '../stores/auth.js';
import * as usersApi from '../api/users.js';
import { listUnitOptions } from '../api/units.js';

const auth = useAuthStore();
const router = useRouter();

const stats = ref(null);
const rows = ref([]);
const units = ref([]);
const loading = ref(true);
const error = ref(null);
const actionError = ref('');
const credentials = ref(null);
const saving = ref(false);
const showAdminForm = ref(false);
const showManagerForm = ref(false);
const showNasabahForm = ref(false);

const isSuperAdmin = computed(() => auth.role === 'super_admin');

const filters = reactive({ search: '', role: '', status: '' });

const adminForm = reactive({
  display_name: '',
  email: '',
  phone: '',
  role: 'module_admin',
  temporary_password: '',
});

const managerForm = reactive({
  display_name: '',
  email: '',
  phone: '',
  unit_id: '',
  temporary_password: '',
});

const nasabahForm = reactive({
  display_name: '',
  nik: '',
  phone: '',
  email: '',
  unit_id: '',
  address: '',
  temporary_password: '',
});

const ROLE_LABELS = {
  super_admin: 'Super admin',
  module_admin: 'Admin modul',
  unit_manager: 'Pengelola unit',
  nasabah: 'Nasabah',
};

function roleLabel(role) {
  return ROLE_LABELS[role] ?? role;
}

function statusTone(status) {
  if (status === 'active') return 'eco';
  if (status === 'suspended') return 'danger';
  return 'warn';
}

async function loadData() {
  loading.value = true;
  error.value = null;
  try {
    const [statsData, list, unitOptions] = await Promise.all([
      usersApi.getUserStats(),
      usersApi.listUsers({
        search: filters.search.trim() || undefined,
        role: filters.role || undefined,
        status: filters.status || undefined,
        limit: 50,
      }),
      listUnitOptions(),
    ]);
    stats.value = statsData;
    rows.value = list.rows;
    units.value = unitOptions;
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

async function applyFilters() {
  actionError.value = '';
  try {
    const list = await usersApi.listUsers({
      search: filters.search.trim() || undefined,
      role: filters.role || undefined,
      status: filters.status || undefined,
      limit: 50,
    });
    rows.value = list.rows;
  } catch (caught) {
    actionError.value = caught.message;
  }
}

async function submitAdmin() {
  actionError.value = '';
  credentials.value = null;
  saving.value = true;
  try {
    const result = await usersApi.createAdmin({
      display_name: adminForm.display_name.trim(),
      email: adminForm.email.trim(),
      phone: adminForm.phone.trim() || null,
      role: adminForm.role,
      temporary_password: adminForm.temporary_password || undefined,
    });
    credentials.value = result;
    adminForm.display_name = '';
    adminForm.email = '';
    adminForm.phone = '';
    adminForm.role = 'module_admin';
    adminForm.temporary_password = '';
    showAdminForm.value = false;
    await loadData();
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    saving.value = false;
  }
}

async function submitManager() {
  actionError.value = '';
  credentials.value = null;
  saving.value = true;
  try {
    const result = await usersApi.createManager({
      display_name: managerForm.display_name.trim(),
      email: managerForm.email.trim() || null,
      phone: managerForm.phone.trim(),
      unit_id: Number(managerForm.unit_id),
      temporary_password: managerForm.temporary_password || undefined,
    });
    credentials.value = result;
    managerForm.display_name = '';
    managerForm.email = '';
    managerForm.phone = '';
    managerForm.unit_id = '';
    managerForm.temporary_password = '';
    showManagerForm.value = false;
    await loadData();
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    saving.value = false;
  }
}

async function submitNasabah() {
  actionError.value = '';
  credentials.value = null;
  saving.value = true;
  try {
    const result = await usersApi.createNasabah({
      display_name: nasabahForm.display_name.trim(),
      nik: nasabahForm.nik.trim(),
      phone: nasabahForm.phone.trim(),
      email: nasabahForm.email.trim() || null,
      unit_id: Number(nasabahForm.unit_id),
      address: nasabahForm.address.trim() || null,
      temporary_password: nasabahForm.temporary_password || undefined,
    });
    credentials.value = result;
    nasabahForm.display_name = '';
    nasabahForm.nik = '';
    nasabahForm.phone = '';
    nasabahForm.email = '';
    nasabahForm.unit_id = '';
    nasabahForm.address = '';
    nasabahForm.temporary_password = '';
    showNasabahForm.value = false;
    await loadData();
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    saving.value = false;
  }
}

async function verify(row) {
  actionError.value = '';
  try {
    await usersApi.verifyNasabah(row.id);
    await loadData();
  } catch (caught) {
    actionError.value = caught.message;
  }
}

async function resetPassword(row) {
  actionError.value = '';
  try {
    const result = await usersApi.resetUserPassword(row.id);
    credentials.value = {
      user: row,
      temporary_password: result.temporary_password,
    };
  } catch (caught) {
    actionError.value = caught.message;
  }
}

async function changeStatus(row, status) {
  actionError.value = '';
  try {
    await usersApi.setNasabahStatus(row.id, status);
    await loadData();
  } catch (caught) {
    actionError.value = caught.message;
  }
}

async function handleLogout() {
  await auth.logout();
  router.replace({ name: 'login' });
}

onMounted(loadData);
</script>

<template>
  <div>
    <PageHeader title="Pengguna" subtitle="Kelola akun pengelola unit dan nasabah lintas unit.">
      <template #actions>
        <RouterLink :to="{ name: 'adminUnits' }" class="btn btn-secondary btn-sm">
          <AppIcon name="building" :size="14" />
          Unit RT/RW
        </RouterLink>
        <RouterLink :to="{ name: 'changePassword' }" class="btn btn-secondary btn-sm">
          <AppIcon name="lock" :size="14" />
          Ganti password
        </RouterLink>
        <button type="button" class="btn btn-secondary btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="14" />
          Keluar
        </button>
      </template>
    </PageHeader>

    <div v-if="loading" class="card px-6 py-12 text-center text-[13px] text-soft">
      Memuat data pengguna...
    </div>

    <div v-else-if="error" class="card px-6 py-10 text-center">
      <p class="text-sm font-semibold text-navy-700">Data pengguna gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ error.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="loadData">Coba lagi</button>
    </div>

    <template v-else>
      <div v-if="stats" class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Nasabah" :value="formatNumber(stats.users_by_role.nasabah)" icon="user" tone="brand" />
        <StatCard label="Pengelola unit" :value="formatNumber(stats.users_by_role.unit_manager)" icon="layers" tone="info" />
        <StatCard label="Menunggu verifikasi" :value="formatNumber(stats.nasabah_by_status.pending)" icon="alert" tone="warn" />
        <StatCard label="Unit aktif" :value="formatNumber(stats.active_units)" icon="building" tone="eco" />
      </div>

      <div
        v-if="credentials"
        class="mt-5 flex items-start gap-3 rounded-card border border-eco-100 bg-eco-100/50 p-4"
      >
        <AppIcon name="check" :size="18" class="mt-0.5 shrink-0 text-eco-500" />
        <div class="text-[12.5px] leading-relaxed text-soft">
          <p class="font-semibold text-navy-700">Kredensial sementara</p>
          <p class="mt-1">
            {{ credentials.user.display_name }}:
            <code class="rounded bg-paper px-1.5 py-0.5 font-semibold text-navy-700">{{ credentials.temporary_password }}</code>
          </p>
          <p class="mt-1">Sampaikan secara langsung. Pengguna wajib mengganti password saat masuk pertama.</p>
        </div>
      </div>

      <div class="mt-5 card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Daftar pengguna</h2>
            <p class="card-sub">Gunakan filter untuk mempersempit daftar.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              v-if="isSuperAdmin"
              type="button"
              class="btn btn-secondary btn-sm"
              @click="showAdminForm = !showAdminForm"
            >
              <AppIcon name="lock" :size="14" />
              Buat admin
            </button>
            <button type="button" class="btn btn-secondary btn-sm" @click="showManagerForm = !showManagerForm">
              <AppIcon name="plus" :size="14" />
              Pengelola
            </button>
            <button type="button" class="btn btn-primary btn-sm" @click="showNasabahForm = !showNasabahForm">
              <AppIcon name="plus" :size="14" />
              Nasabah
            </button>
          </div>
        </div>

        <div class="card-body space-y-4">
          <div
            v-if="actionError"
            class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
          >
            {{ actionError }}
          </div>

          <form
            v-if="showAdminForm && isSuperAdmin"
            class="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2"
            @submit.prevent="submitAdmin"
          >
            <div>
              <label for="ad-name" class="label">Nama lengkap</label>
              <input id="ad-name" v-model="adminForm.display_name" class="input" required />
            </div>
            <div>
              <label for="ad-email" class="label">Email</label>
              <input id="ad-email" v-model="adminForm.email" type="email" class="input" required />
            </div>
            <div>
              <label for="ad-phone" class="label">Nomor HP (opsional)</label>
              <input id="ad-phone" v-model="adminForm.phone" class="input" inputmode="tel" />
            </div>
            <div>
              <label for="ad-role" class="label">Role</label>
              <select id="ad-role" v-model="adminForm.role" class="input" required>
                <option value="module_admin">Admin modul</option>
                <option value="super_admin">Super admin</option>
              </select>
            </div>
            <div class="sm:col-span-2">
              <label for="ad-password" class="label">Password sementara (opsional)</label>
              <input id="ad-password" v-model="adminForm.temporary_password" class="input" minlength="8" />
            </div>
            <div class="flex justify-end gap-2 sm:col-span-2">
              <button type="button" class="btn btn-secondary btn-sm" @click="showAdminForm = false">Batal</button>
              <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
                {{ saving ? 'Menyimpan...' : 'Buat admin' }}
              </button>
            </div>
          </form>

          <form
            v-if="showManagerForm"
            class="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2"
            @submit.prevent="submitManager"
          >
            <div>
              <label for="mg-name" class="label">Nama lengkap</label>
              <input id="mg-name" v-model="managerForm.display_name" class="input" required />
            </div>
            <div>
              <label for="mg-phone" class="label">Nomor HP</label>
              <input id="mg-phone" v-model="managerForm.phone" class="input" inputmode="tel" required />
            </div>
            <div>
              <label for="mg-email" class="label">Email (opsional)</label>
              <input id="mg-email" v-model="managerForm.email" type="email" class="input" />
            </div>
            <div>
              <label for="mg-unit" class="label">Unit RT/RW</label>
              <select id="mg-unit" v-model="managerForm.unit_id" class="input" required>
                <option value="">Pilih unit</option>
                <option v-for="unit in units" :key="unit.id" :value="unit.id">
                  {{ unit.name }} — {{ unit.subdistrict }}
                </option>
              </select>
            </div>
            <div class="sm:col-span-2">
              <label for="mg-password" class="label">Password sementara (opsional)</label>
              <input id="mg-password" v-model="managerForm.temporary_password" class="input" minlength="8" />
            </div>
            <div class="flex justify-end gap-2 sm:col-span-2">
              <button type="button" class="btn btn-secondary btn-sm" @click="showManagerForm = false">Batal</button>
              <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
                {{ saving ? 'Menyimpan...' : 'Buat pengelola' }}
              </button>
            </div>
          </form>

          <form
            v-if="showNasabahForm"
            class="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2"
            @submit.prevent="submitNasabah"
          >
            <div>
              <label for="ns-name" class="label">Nama lengkap</label>
              <input id="ns-name" v-model="nasabahForm.display_name" class="input" required />
            </div>
            <div>
              <label for="ns-nik" class="label">NIK</label>
              <input id="ns-nik" v-model="nasabahForm.nik" class="input" inputmode="numeric" maxlength="16" pattern="\d{16}" required />
            </div>
            <div>
              <label for="ns-phone" class="label">Nomor HP</label>
              <input id="ns-phone" v-model="nasabahForm.phone" class="input" inputmode="tel" required />
            </div>
            <div>
              <label for="ns-email" class="label">Email (opsional)</label>
              <input id="ns-email" v-model="nasabahForm.email" type="email" class="input" />
            </div>
            <div>
              <label for="ns-unit" class="label">Unit RT/RW</label>
              <select id="ns-unit" v-model="nasabahForm.unit_id" class="input" required>
                <option value="">Pilih unit</option>
                <option v-for="unit in units" :key="unit.id" :value="unit.id">
                  {{ unit.name }} — {{ unit.subdistrict }}
                </option>
              </select>
            </div>
            <div>
              <label for="ns-address" class="label">Alamat</label>
              <input id="ns-address" v-model="nasabahForm.address" class="input" />
            </div>
            <div class="sm:col-span-2">
              <label for="ns-password" class="label">Password sementara (opsional)</label>
              <input id="ns-password" v-model="nasabahForm.temporary_password" class="input" minlength="8" />
            </div>
            <div class="flex justify-end gap-2 sm:col-span-2">
              <button type="button" class="btn btn-secondary btn-sm" @click="showNasabahForm = false">Batal</button>
              <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
                {{ saving ? 'Menyimpan...' : 'Buat nasabah' }}
              </button>
            </div>
          </form>

          <div class="flex flex-col gap-2 sm:flex-row">
            <input
              v-model="filters.search"
              class="input sm:max-w-xs"
              placeholder="Cari nama, email, atau HP"
              @keyup.enter="applyFilters"
            />
            <select v-model="filters.role" class="input sm:max-w-[180px]" @change="applyFilters">
              <option value="">Semua role</option>
              <option value="nasabah">Nasabah</option>
              <option value="unit_manager">Pengelola unit</option>
              <option value="module_admin">Admin modul</option>
              <option value="super_admin">Super admin</option>
            </select>
            <select v-model="filters.status" class="input sm:max-w-[180px]" @change="applyFilters">
              <option value="">Semua status</option>
              <option value="pending">Menunggu verifikasi</option>
              <option value="active">Aktif</option>
              <option value="suspended">Ditangguhkan</option>
            </select>
            <button type="button" class="btn btn-secondary btn-sm" @click="applyFilters">Terapkan</button>
          </div>

          <p v-if="rows.length === 0" class="text-[12.5px] text-soft">Tidak ada pengguna pada filter ini.</p>

          <div class="space-y-3">
            <div
              v-for="row in rows"
              :key="row.id"
              class="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line p-4"
            >
              <div class="min-w-0">
                <p class="text-[13px] font-semibold text-navy-700">
                  {{ row.display_name }}
                  <span class="ml-1 text-[11.5px] font-normal text-soft">· {{ roleLabel(row.role) }}</span>
                </p>
                <p class="mt-0.5 text-[11.5px] text-soft">
                  {{ row.phone ?? '-' }}{{ row.email ? ` · ${row.email}` : '' }}
                </p>
                <p class="mt-0.5 text-[11.5px] text-soft">
                  {{ row.unit_name ? `Unit ${row.unit_name}` : 'Tanpa unit' }}
                  <span v-if="row.role === 'nasabah'"> · Saldo {{ formatPrice(Number(row.balance ?? 0)) }}</span>
                </p>
                <p class="mt-0.5 text-[11px] text-muted">Dibuat {{ formatDateTime(row.created_at) }}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <StatusPill v-if="row.role === 'nasabah'" :tone="statusTone(row.nasabah_status)">
                  {{ row.nasabah_status === 'active' ? 'Aktif' : row.nasabah_status === 'suspended' ? 'Ditangguhkan' : 'Menunggu' }}
                </StatusPill>
                <StatusPill v-else :tone="row.is_active ? 'eco' : 'muted'">
                  {{ row.is_active ? 'Aktif' : 'Nonaktif' }}
                </StatusPill>
                <button
                  v-if="row.role === 'nasabah' && row.nasabah_status === 'pending'"
                  type="button"
                  class="btn btn-primary btn-sm"
                  @click="verify(row)"
                >
                  Verifikasi
                </button>
                <button
                  v-if="row.role === 'nasabah' && row.nasabah_status === 'active'"
                  type="button"
                  class="btn btn-secondary btn-sm"
                  @click="changeStatus(row, 'suspended')"
                >
                  Tangguhkan
                </button>
                <button
                  v-if="row.role === 'nasabah' && row.nasabah_status === 'suspended'"
                  type="button"
                  class="btn btn-secondary btn-sm"
                  @click="changeStatus(row, 'active')"
                >
                  Aktifkan
                </button>
                <button type="button" class="btn btn-secondary btn-sm" @click="resetPassword(row)">
                  Reset password
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
