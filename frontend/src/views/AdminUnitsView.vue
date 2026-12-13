<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import { formatNumber } from '../utils/format.js';
import { useAuthStore } from '../stores/auth.js';
import * as unitsApi from '../api/units.js';
import { listUsers } from '../api/users.js';
import { useRegionOptions } from '../composables/useRegionOptions.js';

const auth = useAuthStore();
const router = useRouter();

const {
  regions,
  error: regionsError,
  hasRegions,
  loadRegions,
  subdistrictsFor,
} = useRegionOptions();
const rows = ref([]);
const managers = ref([]);
const loading = ref(true);
const error = ref(null);
const actionError = ref('');
const saving = ref(false);
const showForm = ref(false);

const form = reactive({
  code: '',
  name: '',
  district: '',
  subdistrict: '',
  rw: '',
  rt: '',
  manager_user_id: '',
  phone: '',
  service_schedule: '',
});

const subdistrictOptions = computed(() => subdistrictsFor(form.district));

function clearSubdistrict() {
  form.subdistrict = '';
}

async function loadData() {
  loading.value = true;
  error.value = null;
  try {
    const [unitList, managerList] = await Promise.all([
      unitsApi.listUnits({ limit: 100 }),
      listUsers({ role: 'unit_manager', limit: 100 }),
      loadRegions(),
    ]);
    rows.value = unitList.rows;
    managers.value = managerList.rows;
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

async function createUnit() {
  actionError.value = '';
  saving.value = true;
  try {
    await unitsApi.createUnit({
      code: form.code.trim() || null,
      name: form.name.trim(),
      district: form.district.trim(),
      subdistrict: form.subdistrict.trim(),
      rw: form.rw.trim() || null,
      rt: form.rt.trim() || null,
      manager_user_id: form.manager_user_id ? Number(form.manager_user_id) : null,
      phone: form.phone.trim() || null,
      service_schedule: form.service_schedule.trim() || null,
    });
    form.code = '';
    form.name = '';
    form.district = '';
    form.subdistrict = '';
    form.rw = '';
    form.rt = '';
    form.manager_user_id = '';
    form.phone = '';
    form.service_schedule = '';
    showForm.value = false;
    await loadData();
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    saving.value = false;
  }
}

async function assignManager(row, value) {
  actionError.value = '';
  try {
    await unitsApi.updateUnit(row.id, {
      manager_user_id: value ? Number(value) : null,
    });
    await loadData();
  } catch (caught) {
    actionError.value = caught.message;
  }
}

async function deactivate(row) {
  actionError.value = '';
  try {
    await unitsApi.deactivateUnit(row.id);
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
    <PageHeader title="Unit RT/RW" subtitle="Buat unit pengelola dan tetapkan pengelola bertanggung jawab.">
      <template #actions>
        <RouterLink :to="{ name: 'adminUsers' }" class="btn btn-secondary btn-sm">
          <AppIcon name="user" :size="14" />
          Pengguna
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
      Memuat unit pengelola...
    </div>

    <div v-else-if="error" class="card px-6 py-10 text-center">
      <p class="text-sm font-semibold text-navy-700">Data unit gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ error.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="loadData">Coba lagi</button>
    </div>

    <div v-else class="card">
      <div class="card-head">
        <div>
          <h2 class="card-title">Unit pengelola sampah</h2>
          <p class="card-sub">{{ formatNumber(rows.length) }} unit terdaftar.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" @click="showForm = !showForm">
          <AppIcon name="plus" :size="14" />
          Tambah unit
        </button>
      </div>

      <div class="card-body space-y-4">
        <div
          v-if="actionError"
          class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
        >
          {{ actionError }}
        </div>

        <form
          v-if="showForm"
          class="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2"
          @submit.prevent="createUnit"
        >
          <p
            v-if="regionsError"
            class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500 sm:col-span-2"
          >
            Daftar wilayah gagal dimuat ({{ regionsError }}). Kecamatan dan kelurahan diisi manual.
          </p>
          <div>
            <label for="u-code" class="label">Kode unit (opsional)</label>
            <input
              id="u-code"
              v-model="form.code"
              class="input"
              placeholder="Otomatis, mis. JOGLO-RW05-RT03"
            />
            <p class="mt-1 text-[11px] text-soft">
              Kosongkan agar sistem membuat kode dari kelurahan, RW, dan RT.
            </p>
          </div>
          <div>
            <label for="u-name" class="label">Nama unit</label>
            <input id="u-name" v-model="form.name" class="input" required />
          </div>
          <div>
            <label for="u-district" class="label">Kecamatan</label>
            <select
              v-if="hasRegions"
              id="u-district"
              v-model="form.district"
              class="input"
              required
              @change="clearSubdistrict"
            >
              <option value="" disabled>Pilih kecamatan</option>
              <option v-for="region in regions" :key="region.district" :value="region.district">
                {{ region.district }}
              </option>
            </select>
            <input v-else id="u-district" v-model="form.district" class="input" required />
          </div>
          <div>
            <label for="u-subdistrict" class="label">Kelurahan</label>
            <select
              v-if="hasRegions"
              id="u-subdistrict"
              v-model="form.subdistrict"
              class="input"
              required
              :disabled="!form.district"
            >
              <option value="" disabled>Pilih kelurahan</option>
              <option
                v-for="subdistrict in subdistrictOptions"
                :key="subdistrict"
                :value="subdistrict"
              >
                {{ subdistrict }}
              </option>
            </select>
            <input v-else id="u-subdistrict" v-model="form.subdistrict" class="input" required />
          </div>
          <div>
            <label for="u-rw" class="label">RW</label>
            <input id="u-rw" v-model="form.rw" class="input" />
          </div>
          <div>
            <label for="u-rt" class="label">RT</label>
            <input id="u-rt" v-model="form.rt" class="input" />
          </div>
          <div>
            <label for="u-manager" class="label">Pengelola</label>
            <select id="u-manager" v-model="form.manager_user_id" class="input">
              <option value="">Belum ditetapkan</option>
              <option v-for="manager in managers" :key="manager.id" :value="manager.id">
                {{ manager.display_name }} · {{ manager.phone ?? manager.email }}
              </option>
            </select>
          </div>
          <div>
            <label for="u-phone" class="label">Nomor HP unit</label>
            <input id="u-phone" v-model="form.phone" class="input" />
          </div>
          <div class="sm:col-span-2">
            <label for="u-schedule" class="label">Jadwal layanan</label>
            <input id="u-schedule" v-model="form.service_schedule" class="input" placeholder="Contoh: Sabtu 08.00-11.00" />
          </div>
          <div class="flex justify-end gap-2 sm:col-span-2">
            <button type="button" class="btn btn-secondary btn-sm" @click="showForm = false">Batal</button>
            <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
              {{ saving ? 'Menyimpan...' : 'Simpan unit' }}
            </button>
          </div>
        </form>

        <p v-if="rows.length === 0" class="text-[12.5px] text-soft">Belum ada unit pengelola.</p>

        <div class="space-y-3">
          <div
            v-for="row in rows"
            :key="row.id"
            class="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line p-4"
          >
            <div class="min-w-0">
              <p class="text-[13px] font-semibold text-navy-700">
                {{ row.name }}
                <span class="ml-1 text-[11.5px] font-normal text-soft">· {{ row.code }}</span>
              </p>
              <p class="mt-0.5 text-[11.5px] text-soft">
                {{ row.subdistrict }}, {{ row.district }}
                <span v-if="row.rw"> · RW {{ row.rw }}</span>
                <span v-if="row.rt"> · RT {{ row.rt }}</span>
              </p>
              <p class="mt-0.5 text-[11.5px] text-soft">
                Pengelola: {{ row.manager_name ?? 'Belum ditetapkan' }}
                <span v-if="row.phone"> · {{ row.phone }}</span>
              </p>
              <p v-if="row.service_schedule" class="mt-0.5 text-[11px] text-muted">
                Jadwal: {{ row.service_schedule }}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <StatusPill :tone="row.is_active ? 'eco' : 'muted'">
                {{ row.is_active ? 'Aktif' : 'Nonaktif' }}
              </StatusPill>
              <select
                class="input w-[210px] py-1.5 text-[12px]"
                :value="row.manager_user_id ?? ''"
                @change="assignManager(row, $event.target.value)"
              >
                <option value="">Tanpa pengelola</option>
                <option v-for="manager in managers" :key="manager.id" :value="manager.id">
                  {{ manager.display_name }}
                </option>
              </select>
              <button
                v-if="row.is_active"
                type="button"
                class="btn btn-secondary btn-sm"
                @click="deactivate(row)"
              >
                Nonaktifkan
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
