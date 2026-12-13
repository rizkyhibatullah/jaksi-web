<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import AppIcon from '../components/ui/AppIcon.vue';
import { listPublicUnits } from '../api/units.js';
import { useRegionOptions } from '../composables/useRegionOptions.js';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const {
  regions,
  error: regionsError,
  hasRegions,
  loadRegions,
  subdistrictsFor,
} = useRegionOptions();

const units = ref([]);
const unitError = ref('');
const submitted = ref(false);

const form = reactive({
  display_name: '',
  nik: '',
  phone: '',
  email: '',
  password: '',
  address: '',
  district: '',
  subdistrict: '',
  rw: '',
  rt: '',
  unit_id: '',
});

const subdistrictOptions = computed(() => subdistrictsFor(form.district));

function clearSubdistrict() {
  form.subdistrict = '';
}

async function loadUnits() {
  try {
    units.value = await listPublicUnits();
  } catch (error) {
    unitError.value = error.message;
  }
}

function payload() {
  return {
    display_name: form.display_name.trim(),
    nik: form.nik.trim(),
    phone: form.phone.trim(),
    email: form.email.trim() || null,
    password: form.password,
    address: form.address.trim() || null,
    district: form.district.trim() || null,
    subdistrict: form.subdistrict.trim() || null,
    rw: form.rw.trim() || null,
    rt: form.rt.trim() || null,
    unit_id: form.unit_id ? Number(form.unit_id) : null,
  };
}

async function submit() {
  const success = await auth.register(payload());
  if (success) {
    submitted.value = true;
  }
}

async function loadInitial() {
  await Promise.all([loadUnits(), loadRegions()]);
}

onMounted(loadInitial);
</script>

<template>
  <div class="mx-auto w-full max-w-3xl px-4 py-14 sm:px-6">
    <div v-if="submitted" class="card px-6 py-10 text-center">
      <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-eco-100 text-eco-500">
        <AppIcon name="check" :size="24" />
      </div>
      <h1 class="text-lg font-bold text-navy-700">Pendaftaran terkirim</h1>
      <p class="mx-auto mt-2 max-w-lg text-[13px] leading-relaxed text-soft">
        Akun Anda menunggu verifikasi pengelola unit RT/RW. Setelah diverifikasi, Anda dapat masuk
        dan mulai mencatat setoran sampah.
      </p>
      <RouterLink :to="{ name: 'login' }" class="btn btn-primary mt-6">Masuk</RouterLink>
    </div>

    <div v-else class="card px-6 py-8">
      <h1 class="text-lg font-bold text-navy-700">Daftar nasabah bank sampah</h1>
      <p class="mt-1 text-[12.5px] leading-relaxed text-soft">
        Data NIK dipakai hanya untuk verifikasi warga dan tidak ditampilkan di antarmuka.
      </p>

      <form class="mt-6 grid gap-4 sm:grid-cols-2" @submit.prevent="submit">
        <div class="sm:col-span-2">
          <label for="display_name" class="label">Nama lengkap</label>
          <input id="display_name" v-model="form.display_name" class="input" required />
        </div>
        <div>
          <label for="nik" class="label">NIK (16 digit)</label>
          <input
            id="nik"
            v-model="form.nik"
            class="input"
            inputmode="numeric"
            maxlength="16"
            pattern="\d{16}"
            required
          />
        </div>
        <div>
          <label for="phone" class="label">Nomor HP</label>
          <input id="phone" v-model="form.phone" class="input" inputmode="tel" required />
        </div>
        <div>
          <label for="email" class="label">Email (opsional)</label>
          <input id="email" v-model="form.email" type="email" class="input" />
        </div>
        <div>
          <label for="password" class="label">Password</label>
          <input
            id="password"
            v-model="form.password"
            type="password"
            class="input"
            minlength="8"
            required
          />
        </div>
        <div class="sm:col-span-2">
          <label for="unit_id" class="label">Unit pengelola RT/RW</label>
          <select id="unit_id" v-model="form.unit_id" class="input">
            <option value="">Pilih unit (opsional)</option>
            <option v-for="unit in units" :key="unit.id" :value="unit.id">
              {{ unit.name }} — {{ unit.subdistrict }}{{ unit.rw ? `, RW ${unit.rw}` : '' }}{{ unit.rt ? `, RT ${unit.rt}` : '' }}
            </option>
          </select>
          <p v-if="unitError" class="mt-1 text-[11.5px] text-danger-500">{{ unitError }}</p>
        </div>
        <div class="sm:col-span-2">
          <label for="address" class="label">Alamat</label>
          <input id="address" v-model="form.address" class="input" />
        </div>
        <div>
          <label for="district" class="label">Kecamatan</label>
          <select
            v-if="hasRegions"
            id="district"
            v-model="form.district"
            class="input"
            @change="clearSubdistrict"
          >
            <option value="">Pilih kecamatan</option>
            <option v-for="region in regions" :key="region.district" :value="region.district">
              {{ region.district }}
            </option>
          </select>
          <input v-else id="district" v-model="form.district" class="input" />
        </div>
        <div>
          <label for="subdistrict" class="label">Kelurahan</label>
          <select
            v-if="hasRegions"
            id="subdistrict"
            v-model="form.subdistrict"
            class="input"
            :disabled="!form.district"
          >
            <option value="">Pilih kelurahan</option>
            <option
              v-for="subdistrict in subdistrictOptions"
              :key="subdistrict"
              :value="subdistrict"
            >
              {{ subdistrict }}
            </option>
          </select>
          <input v-else id="subdistrict" v-model="form.subdistrict" class="input" />
          <p v-if="regionsError" class="mt-1 text-[11.5px] text-danger-500">
            Daftar wilayah gagal dimuat; isi manual.
          </p>
        </div>
        <div>
          <label for="rw" class="label">RW</label>
          <input id="rw" v-model="form.rw" class="input" />
        </div>
        <div>
          <label for="rt" class="label">RT</label>
          <input id="rt" v-model="form.rt" class="input" />
        </div>

        <div
          v-if="auth.error"
          class="flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500 sm:col-span-2"
        >
          <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
          <span>{{ auth.error }}</span>
        </div>

        <div class="sm:col-span-2">
          <button type="submit" class="btn btn-primary w-full" :disabled="auth.loading">
            {{ auth.loading ? 'Mengirim...' : 'Kirim pendaftaran' }}
          </button>
          <p class="mt-3 text-center text-[12px] text-soft">
            Sudah punya akun?
            <RouterLink :to="{ name: 'login' }" class="font-semibold text-brand-500 hover:underline">
              Masuk
            </RouterLink>
          </p>
        </div>
      </form>
    </div>
  </div>
</template>
