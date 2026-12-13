<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { createFacility, updateFacility } from '../../api/admin.js';
import { useRegionOptions } from '../../composables/useRegionOptions.js';

const props = defineProps({
  facility: { type: Object, default: null },
  mode: { type: String, default: 'create' },
});

const emit = defineEmits(['saved', 'cancel', 'session-expired']);

const saving = ref(false);
const feedback = ref(null);

const form = reactive({
  facility_code: '',
  name: '',
  facility_type: 'BSU',
  address: '',
  district: '',
  subdistrict: '',
  latitude: '',
  longitude: '',
  operational_status: 'active',
  price_data_status: 'unavailable',
});

const isEdit = computed(() => props.mode === 'edit');

const {
  regions,
  error: regionsError,
  hasRegions,
  loadRegions,
  subdistrictsFor,
} = useRegionOptions();

const districtOptions = computed(() => {
  const values = regions.value.map((region) => region.district);
  if (form.district && !values.includes(form.district)) {
    values.push(form.district);
  }
  return values;
});

const subdistrictOptions = computed(() => {
  const values = subdistrictsFor(form.district);
  if (form.subdistrict && !values.includes(form.subdistrict)) {
    return [...values, form.subdistrict];
  }
  return values;
});

function clearSubdistrict() {
  form.subdistrict = '';
}

function fillForm(facility) {
  form.facility_code = facility?.facility_code ?? '';
  form.name = facility?.name ?? '';
  form.facility_type = facility?.facility_type ?? 'BSU';
  form.address = facility?.address ?? '';
  form.district = facility?.district ?? '';
  form.subdistrict = facility?.subdistrict ?? '';
  form.latitude = facility?.latitude ?? '';
  form.longitude = facility?.longitude ?? '';
  form.operational_status = facility?.operational_status ?? 'active';
  form.price_data_status = facility?.price_data_status ?? 'unavailable';
}

watch(
  () => props.facility,
  (value) => {
    feedback.value = null;
    fillForm(value);
  },
  { immediate: true },
);

onMounted(loadRegions);

function optionalText(value) {
  const trimmed = String(value ?? '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

function optionalCoordinate(value) {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function handleError(error) {
  if (error.status === 401) {
    emit('session-expired');
    return;
  }
  const details = Array.isArray(error.details)
    ? error.details.map((detail) => `${detail.field}: ${detail.message}`).join('; ')
    : '';
  feedback.value = {
    type: 'error',
    text: details ? `${error.message} ${details}` : error.message,
  };
}

async function submit() {
  saving.value = true;
  feedback.value = null;

  const payload = {
    name: form.name.trim(),
    facility_type: form.facility_type,
    address: optionalText(form.address),
    district: optionalText(form.district),
    subdistrict: optionalText(form.subdistrict),
    latitude: optionalCoordinate(form.latitude),
    longitude: optionalCoordinate(form.longitude),
    operational_status: form.operational_status,
    price_data_status: form.price_data_status,
  };

  if (!payload.name) {
    feedback.value = { type: 'error', text: 'Nama fasilitas wajib diisi.' };
    saving.value = false;
    return;
  }

  const latitudeFilled = form.latitude !== '' && form.latitude !== null;
  const longitudeFilled = form.longitude !== '' && form.longitude !== null;
  if (latitudeFilled !== longitudeFilled) {
    feedback.value = {
      type: 'error',
      text: 'Latitude dan longitude harus diisi bersama atau dikosongkan bersama.',
    };
    saving.value = false;
    return;
  }

  try {
    const saved = isEdit.value
      ? await updateFacility(props.facility.id, payload)
      : await createFacility({ ...payload, facility_code: form.facility_code.trim() });
    feedback.value = {
      type: 'success',
      text: isEdit.value
        ? 'Data fasilitas diperbarui.'
        : 'Fasilitas baru berhasil dibuat.',
    };
    emit('saved', saved);
  } catch (error) {
    handleError(error);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section class="card mt-5">
    <div class="card-head">
      <div>
        <h2 class="card-title">{{ isEdit ? 'Ubah data fasilitas' : 'Tambah fasilitas' }}</h2>
        <p class="card-sub">
          {{
            isEdit
              ? 'Perubahan langsung disimpan ke database.'
              : 'Kode fasilitas harus unik dan tidak dapat diubah setelah dibuat.'
          }}
        </p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Tutup formulir" @click="$emit('cancel')">
        <AppIcon name="close" :size="16" />
      </button>
    </div>

    <div class="card-body">
      <div
        v-if="feedback"
        class="mb-4 flex items-start gap-2 rounded-xl border p-3 text-[12px]"
        :class="feedback.type === 'success' ? 'border-eco-100 bg-eco-100/60 text-navy-700' : 'border-danger-100 bg-danger-100/60 text-danger-500'"
      >
        <AppIcon :name="feedback.type === 'success' ? 'check' : 'alert'" :size="15" class="mt-0.5 shrink-0" />
        <span>{{ feedback.text }}</span>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label for="facility-code" class="label">Kode fasilitas</label>
            <input
              id="facility-code"
              v-model="form.facility_code"
              type="text"
              maxlength="32"
              class="input"
              :disabled="isEdit"
              required
            />
          </div>
          <div>
            <label for="facility-name" class="label">Nama fasilitas</label>
            <input id="facility-name" v-model="form.name" type="text" maxlength="255" class="input" required />
          </div>
          <div>
            <label for="facility-type" class="label">Tipe</label>
            <select id="facility-type" v-model="form.facility_type" class="select">
              <option value="BSU">BSU</option>
              <option value="BSI">BSI</option>
              <option value="TPS3R">TPS3R</option>
            </select>
          </div>
          <div>
            <label for="facility-operational" class="label">Status operasional</label>
            <select id="facility-operational" v-model="form.operational_status" class="select">
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>
          <div>
            <label for="facility-district" class="label">Kecamatan</label>
            <select
              v-if="hasRegions"
              id="facility-district"
              v-model="form.district"
              class="input"
              @change="clearSubdistrict"
            >
              <option value="">Pilih kecamatan</option>
              <option v-for="district in districtOptions" :key="district" :value="district">
                {{ district }}
              </option>
            </select>
            <input
              v-else
              id="facility-district"
              v-model="form.district"
              type="text"
              maxlength="64"
              class="input"
            />
            <p v-if="regionsError" class="mt-1 text-[11px] text-danger-500">
              Daftar wilayah gagal dimuat; isi manual.
            </p>
          </div>
          <div>
            <label for="facility-subdistrict" class="label">Kelurahan</label>
            <select
              v-if="hasRegions"
              id="facility-subdistrict"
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
            <input
              v-else
              id="facility-subdistrict"
              v-model="form.subdistrict"
              type="text"
              maxlength="64"
              class="input"
            />
          </div>
          <div class="sm:col-span-2">
            <label for="facility-address" class="label">Alamat</label>
            <input id="facility-address" v-model="form.address" type="text" maxlength="2000" class="input" />
          </div>
          <div>
            <label for="facility-latitude" class="label">Latitude</label>
            <input
              id="facility-latitude"
              v-model="form.latitude"
              type="number"
              step="any"
              min="-90"
              max="90"
              class="input"
              placeholder="Contoh: -6.1683"
            />
          </div>
          <div>
            <label for="facility-longitude" class="label">Longitude</label>
            <input
              id="facility-longitude"
              v-model="form.longitude"
              type="number"
              step="any"
              min="-180"
              max="180"
              class="input"
              placeholder="Contoh: 106.7587"
            />
          </div>
          <div>
            <label for="facility-price-status" class="label">Status data harga</label>
            <select id="facility-price-status" v-model="form.price_data_status" class="select">
              <option value="available">Harga tersedia</option>
              <option value="unavailable">Harga belum tersedia</option>
            </select>
          </div>
        </div>

        <p class="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
          <AppIcon name="info" :size="14" class="mt-0.5 shrink-0 text-brand-500" />
          <span>
            Isi latitude dan longitude bersama. Bila dikosongkan, fasilitas tidak memiliki koordinat dan tidak
            tampil pada peta maupun rekomendasi.
          </span>
        </p>

        <div class="flex flex-wrap gap-2">
          <button type="submit" class="btn btn-primary" :disabled="saving">
            <span v-if="saving" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
            <AppIcon v-else name="check" :size="15" />
            {{ saving ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Buat fasilitas' }}
          </button>
          <button type="button" class="btn btn-secondary" @click="$emit('cancel')">Batal</button>
        </div>
      </form>
    </div>
  </section>
</template>