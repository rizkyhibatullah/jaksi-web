<script setup>
import { computed, reactive, ref, watch } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import LeafletMap from '../map/LeafletMap.vue';
import { createHidranPresisi, updateHidranPresisi } from '../../api/kebakaran.js';

const props = defineProps({
  mode: { type: String, default: 'create' },
  hydrant: { type: Object, default: null },
  risiko: { type: Array, default: () => [] },
  boundaries: { type: Object, default: null },
});

const emit = defineEmits(['saved', 'cancel', 'session-expired']);

const isEdit = computed(() => props.mode === 'edit');
const saving = ref(false);
const feedback = ref(null);
const pickLocation = ref(false);

const form = reactive({
  kecamatan: '',
  kelurahan: '',
  nama_lokasi: '',
  alamat: '',
  tipe_hidran: 'pillar',
  kategori_akses: 'Umum',
  kondisi: 'Aktif',
  latitude: '',
  longitude: '',
  sumber_data: 'Input Admin Kelurahan',
});

const kecamatanOptions = computed(() => {
  const values = new Set(props.risiko.map((row) => row.kecamatan).filter(Boolean));
  return [...values].sort((a, b) => a.localeCompare(b, 'id'));
});

const kelurahanOptions = computed(() => {
  const values = new Set(
    props.risiko
      .filter((row) => row.kecamatan === form.kecamatan)
      .map((row) => row.kelurahan)
      .filter(Boolean),
  );
  return [...values].sort((a, b) => a.localeCompare(b, 'id'));
});

const pickedLocation = computed(() => {
  if (form.latitude === '' || form.latitude === null || form.longitude === '' || form.longitude === null) {
    return null;
  }
  const latitude = Number(form.latitude);
  const longitude = Number(form.longitude);
  return Number.isFinite(latitude) && Number.isFinite(longitude)
    ? [latitude, longitude]
    : null;
});

function fillForm(hydrant) {
  form.kecamatan = hydrant?.kecamatan ?? '';
  form.kelurahan = hydrant?.kelurahan ?? '';
  form.nama_lokasi = hydrant?.nama_lokasi ?? '';
  form.alamat = hydrant?.alamat ?? '';
  form.tipe_hidran = hydrant?.tipe_hidran ?? 'pillar';
  form.kategori_akses = hydrant?.kategori_akses ?? 'Umum';
  form.kondisi = hydrant?.kondisi ?? 'Aktif';
  form.latitude = hydrant?.latitude ?? '';
  form.longitude = hydrant?.longitude ?? '';
  form.sumber_data = hydrant?.sumber_data ?? 'Input Admin Kelurahan';
  pickLocation.value = false;
  feedback.value = null;
}

watch(
  () => props.hydrant,
  (value) => fillForm(value),
  { immediate: true },
);

watch(
  kecamatanOptions,
  (options) => {
    if (!form.kecamatan && options.length > 0) {
      form.kecamatan = options[0];
    }
  },
  { immediate: true },
);

watch(
  () => form.kecamatan,
  () => {
    if (!kelurahanOptions.value.includes(form.kelurahan)) {
      form.kelurahan = kelurahanOptions.value[0] ?? '';
    }
  },
);

function handlePick({ latitude, longitude }) {
  form.latitude = Number(latitude).toFixed(6);
  form.longitude = Number(longitude).toFixed(6);
}

function errorMessage(error) {
  const details = Array.isArray(error.details)
    ? error.details.map((detail) => `${detail.field}: ${detail.message}`).join('; ')
    : '';
  return details ? `${error.message} ${details}` : error.message;
}

async function submit() {
  saving.value = true;
  feedback.value = null;

  if (isEdit.value) {
    const payload = {
      kondisi: form.kondisi,
      kategori_akses: form.kategori_akses,
      nama_lokasi: form.nama_lokasi.trim(),
      alamat: form.alamat.trim(),
    };
    try {
      const updated = await updateHidranPresisi(props.hydrant.id_hidran, payload);
      feedback.value = { type: 'success', text: 'Data hidran diperbarui.' };
      emit('saved', updated);
    } catch (error) {
      if (error.status === 401) {
        emit('session-expired');
        return;
      }
      feedback.value = { type: 'error', text: errorMessage(error) };
    } finally {
      saving.value = false;
    }
    return;
  }

  const latitude = Number(form.latitude);
  const longitude = Number(form.longitude);
  if (
    form.latitude === '' ||
    form.longitude === '' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    feedback.value = { type: 'error', text: 'Latitude dan longitude wajib diisi.' };
    saving.value = false;
    return;
  }

  const payload = {
    kecamatan: form.kecamatan,
    kelurahan: form.kelurahan,
    nama_lokasi: form.nama_lokasi.trim(),
    alamat: form.alamat.trim() || '-',
    tipe_hidran: form.tipe_hidran,
    kategori_akses: form.kategori_akses,
    kondisi: form.kondisi,
    latitude,
    longitude,
    sumber_data: form.sumber_data,
  };

  try {
    const created = await createHidranPresisi(payload);
    feedback.value = { type: 'success', text: `Hidran ${created.id_hidran} berhasil ditambahkan.` };
    emit('saved', created);
  } catch (error) {
    if (error.status === 401) {
      emit('session-expired');
      return;
    }
    feedback.value = { type: 'error', text: errorMessage(error) };
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section class="card mt-5">
    <div class="card-head">
      <div>
        <h2 class="card-title">{{ isEdit ? 'Ubah hidran presisi' : 'Tambah hidran presisi' }}</h2>
        <p class="card-sub">
          {{ isEdit ? 'Perubahan kondisi dan akses langsung disimpan ke database.' : 'Simpan titik hidran hasil verifikasi lapangan.' }}
        </p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Tutup formulir" @click="emit('cancel')">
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
            <label for="hydrant-kecamatan" class="label">Kecamatan</label>
            <select id="hydrant-kecamatan" v-model="form.kecamatan" class="select" :disabled="isEdit" required>
              <option v-for="item in kecamatanOptions" :key="item" :value="item">{{ item }}</option>
            </select>
          </div>
          <div>
            <label for="hydrant-kelurahan" class="label">Kelurahan</label>
            <select id="hydrant-kelurahan" v-model="form.kelurahan" class="select" :disabled="isEdit" required>
              <option v-for="item in kelurahanOptions" :key="item" :value="item">{{ item }}</option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label for="hydrant-name" class="label">Nama lokasi / patokan</label>
            <input id="hydrant-name" v-model="form.nama_lokasi" type="text" maxlength="200" class="input" required />
          </div>
          <div class="sm:col-span-2">
            <label for="hydrant-address" class="label">Alamat lengkap</label>
            <input id="hydrant-address" v-model="form.alamat" type="text" maxlength="500" class="input" />
          </div>
          <div>
            <label for="hydrant-latitude" class="label">Latitude</label>
            <input
              id="hydrant-latitude"
              v-model="form.latitude"
              type="number"
              step="0.000001"
              min="-6.26"
              max="-6.07"
              class="input"
              :disabled="isEdit"
              required
            />
          </div>
          <div>
            <label for="hydrant-longitude" class="label">Longitude</label>
            <input
              id="hydrant-longitude"
              v-model="form.longitude"
              type="number"
              step="0.000001"
              min="106.68"
              max="106.84"
              class="input"
              :disabled="isEdit"
              required
            />
          </div>
        </div>

        <div v-if="!isEdit" class="space-y-3">
          <button type="button" class="btn btn-secondary btn-sm" @click="pickLocation = !pickLocation">
            <AppIcon name="map" :size="14" />
            {{ pickLocation ? 'Selesai memilih titik' : 'Pilih koordinat dari peta' }}
          </button>
          <p v-if="pickLocation" class="text-[11px] leading-relaxed text-muted">
            Klik peta untuk mengisi koordinat. Geser marker untuk menyesuaikan posisi hidran.
          </p>
          <LeafletMap
            v-if="pickLocation"
            :boundaries="boundaries"
            :user-location="pickedLocation"
            :pick-location="pickLocation"
            :fit-facilities="false"
            height-class="h-[320px]"
            @pick="handlePick"
          />
        </div>

        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label for="hydrant-access" class="label">Kategori akses</label>
            <select id="hydrant-access" v-model="form.kategori_akses" class="select">
              <option value="Umum">Umum</option>
              <option value="Kompleks/Privat">Kompleks/Privat</option>
              <option v-if="isEdit" value="Perlu Cek">Perlu Cek</option>
            </select>
          </div>
          <div>
            <label for="hydrant-condition" class="label">Kondisi</label>
            <select id="hydrant-condition" v-model="form.kondisi" class="select">
              <option value="Aktif">Aktif</option>
              <option value="Rusak">Rusak</option>
              <option value="Perlu Verifikasi">Perlu Verifikasi</option>
            </select>
          </div>
          <div v-if="!isEdit">
            <label for="hydrant-type" class="label">Tipe hidran</label>
            <select id="hydrant-type" v-model="form.tipe_hidran" class="select">
              <option value="pillar">Pillar</option>
              <option value="underground">Underground</option>
              <option value="wall">Wall / Gedung</option>
            </select>
          </div>
          <div v-if="!isEdit">
            <label for="hydrant-source" class="label">Sumber verifikasi</label>
            <select id="hydrant-source" v-model="form.sumber_data" class="select">
              <option value="Input Admin Kelurahan">Input Admin Kelurahan</option>
              <option value="Data Resmi Sudin Gulkarmat / PAM Jaya">Data Resmi Sudin Gulkarmat / PAM Jaya</option>
              <option value="Survei Lapangan Redkar / PPSU">Survei Lapangan Redkar / PPSU</option>
            </select>
          </div>
        </div>

        <div class="flex flex-wrap gap-2">
          <button type="submit" class="btn btn-primary" :disabled="saving">
            <span v-if="saving" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
            <AppIcon v-else name="check" :size="15" />
            {{ saving ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Simpan hidran' }}
          </button>
          <button type="button" class="btn btn-secondary" @click="emit('cancel')">Batal</button>
        </div>
      </form>
    </div>
  </section>
</template>
