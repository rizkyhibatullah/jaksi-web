<script setup>
import { computed, reactive, ref, watch } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import CoordinatePickerModal from './CoordinatePickerModal.vue';
import { createKejadianKebakaran } from '../../api/kebakaran.js';

const props = defineProps({
  risiko: { type: Array, default: () => [] },
  boundaries: { type: Object, default: null },
});

const emit = defineEmits(['saved', 'session-expired']);

const saving = ref(false);
const feedback = ref(null);
const pickerOpen = ref(false);
const locating = ref(false);
const locationFeedback = ref(null);

const GPS_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 12000,
  maximumAge: 0,
};

const JAKARTA_BARAT_BOUNDS = {
  minLatitude: -6.26,
  maxLatitude: -6.07,
  minLongitude: 106.68,
  maxLongitude: 106.84,
};

const form = reactive({
  tanggal_kejadian: '',
  kecamatan: '',
  kelurahan: '',
  alamat: '',
  penyebab_bencana: 'KORSLETING LISTRIK',
  latitude: '',
  longitude: '',
  pelapor: '',
  jumlah_nilai_kerugian: 0,
  rusak_rumah_tinggal: 0,
  rusak_semi_permanen: 0,
  rusak_gedung: 0,
  rusak_gudang: 0,
  rusak_kios_ruko: 0,
  rusak_lainnya: 0,
  jumlah_korban_meninggal: 0,
  jumlah_korban_luka: 0,
  jumlah_pengungsi: 0,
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

function errorMessage(error) {
  const details = Array.isArray(error.details)
    ? error.details.map((detail) => `${detail.field}: ${detail.message}`).join('; ')
    : '';
  return details ? `${error.message} ${details}` : error.message;
}

function resetForm() {
  form.tanggal_kejadian = '';
  form.alamat = '';
  form.latitude = '';
  form.longitude = '';
  form.pelapor = '';
  form.penyebab_bencana = 'KORSLETING LISTRIK';
  form.jumlah_nilai_kerugian = 0;
  form.rusak_rumah_tinggal = 0;
  form.rusak_semi_permanen = 0;
  form.rusak_gedung = 0;
  form.rusak_gudang = 0;
  form.rusak_kios_ruko = 0;
  form.rusak_lainnya = 0;
  form.jumlah_korban_meninggal = 0;
  form.jumlah_korban_luka = 0;
  form.jumlah_pengungsi = 0;
  locationFeedback.value = null;
  locating.value = false;
  pickerOpen.value = false;
}

function isInsideJakartaBarat(latitude, longitude) {
  return (
    latitude >= JAKARTA_BARAT_BOUNDS.minLatitude &&
    latitude <= JAKARTA_BARAT_BOUNDS.maxLatitude &&
    longitude >= JAKARTA_BARAT_BOUNDS.minLongitude &&
    longitude <= JAKARTA_BARAT_BOUNDS.maxLongitude
  );
}

function setCoordinates(latitude, longitude) {
  form.latitude = Number(latitude.toFixed(6));
  form.longitude = Number(longitude.toFixed(6));
}

function handlePickerSelect({ latitude, longitude }) {
  setCoordinates(latitude, longitude);
  pickerOpen.value = false;
  locationFeedback.value = {
    type: 'success',
    text: 'Titik dari peta berhasil dipakai. Periksa kembali koordinat sebelum menyimpan.',
  };
}

function useDeviceLocation() {
  if (!('geolocation' in navigator)) {
    locationFeedback.value = { type: 'error', text: 'Perangkat ini tidak mendukung geolocation.' };
    return;
  }
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    locationFeedback.value = {
      type: 'error',
      text: 'GPS browser membutuhkan HTTPS atau localhost. Gunakan tombol "Tentukan di peta" sebagai alternatif.',
    };
    return;
  }

  locating.value = true;
  locationFeedback.value = null;

  navigator.geolocation.getCurrentPosition(
    (position) => {
      locating.value = false;
      const latitude = Number(position.coords.latitude.toFixed(6));
      const longitude = Number(position.coords.longitude.toFixed(6));
      const accuracy = Math.round(Number(position.coords.accuracy) || 0);
      setCoordinates(latitude, longitude);

      if (!isInsideJakartaBarat(latitude, longitude)) {
        locationFeedback.value = {
          type: 'warning',
          text: `Koordinat GPS berada di luar Jakarta Barat (akurasi ±${accuracy} m). Pilih titik lain sebelum menyimpan.`,
        };
        return;
      }

      locationFeedback.value = {
        type: accuracy > 50 ? 'warning' : 'success',
        text: `Koordinat GPS terisi dengan akurasi ±${accuracy} m. Periksa kembali sebelum menyimpan.`,
      };
    },
    (error) => {
      locating.value = false;
      const message =
        error.code === 1
          ? 'Izin lokasi ditolak. Aktifkan izin lokasi browser atau gunakan pemilihan titik di peta.'
          : error.code === 2
            ? 'Lokasi tidak tersedia. Coba lagi atau gunakan pemilihan titik di peta.'
            : 'Permintaan lokasi melebihi batas waktu. Coba lagi atau gunakan pemilihan titik di peta.';
      locationFeedback.value = { type: 'error', text: message };
    },
    GPS_OPTIONS,
  );
}

async function submit() {
  saving.value = true;
  feedback.value = null;

  const latitude = Number(form.latitude);
  const longitude = Number(form.longitude);
  if (form.latitude === '' || form.longitude === '' || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    feedback.value = { type: 'error', text: 'Latitude dan longitude wajib diisi dengan angka desimal.' };
    saving.value = false;
    return;
  }

  const payload = {
    tanggal_kejadian: form.tanggal_kejadian || undefined,
    kecamatan: form.kecamatan,
    kelurahan: form.kelurahan,
    alamat: form.alamat.trim(),
    penyebab_bencana: form.penyebab_bencana.trim() || 'KORSLETING LISTRIK',
    latitude,
    longitude,
    pelapor: form.pelapor.trim() || undefined,
    jumlah_nilai_kerugian: Number(form.jumlah_nilai_kerugian) || 0,
    rusak_rumah_tinggal: Number(form.rusak_rumah_tinggal) || 0,
    rusak_semi_permanen: Number(form.rusak_semi_permanen) || 0,
    rusak_gedung: Number(form.rusak_gedung) || 0,
    rusak_gudang: Number(form.rusak_gudang) || 0,
    rusak_kios_ruko: Number(form.rusak_kios_ruko) || 0,
    rusak_lainnya: Number(form.rusak_lainnya) || 0,
    jumlah_korban_meninggal: Number(form.jumlah_korban_meninggal) || 0,
    jumlah_korban_luka: Number(form.jumlah_korban_luka) || 0,
    jumlah_pengungsi: Number(form.jumlah_pengungsi) || 0,
  };

  try {
    const result = await createKejadianKebakaran(payload);
    feedback.value = {
      type: 'success',
      text: `${result.pesan} Jarak hidran terdekat: ${result.data?.jarak_hidran_terdekat_m ?? '-'} m (${result.data?.status_jangkauan_hidran ?? '-'}).`,
    };
    resetForm();
    emit('saved', result);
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
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Input kejadian kebakaran</h2>
        <p class="card-sub">
          Kejadian baru langsung tampil di peta Web-GIS. Jalankan pemodelan ulang agar klaster, risiko kelurahan, dan usulan hidran ikut diperbarui.
        </p>
      </div>
      <AppIcon name="flame" :size="18" class="text-danger-500" />
    </div>

    <form class="card-body space-y-4" @submit.prevent="submit">
      <div
        v-if="feedback"
        class="flex items-start gap-2 rounded-xl border p-3 text-[12px]"
        :class="feedback.type === 'success' ? 'border-eco-100 bg-eco-100/60 text-navy-700' : 'border-danger-100 bg-danger-100/60 text-danger-500'"
      >
        <AppIcon :name="feedback.type === 'success' ? 'check' : 'alert'" :size="15" class="mt-0.5 shrink-0" />
        <span>{{ feedback.text }}</span>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label for="fire-date" class="label">Tanggal kejadian</label>
          <input id="fire-date" v-model="form.tanggal_kejadian" type="date" class="input" />
          <p class="mt-1 text-[10.5px] text-muted">Kosongkan untuk tanggal hari ini (WIB).</p>
        </div>
        <div>
          <label for="fire-kecamatan" class="label">Kecamatan</label>
          <select id="fire-kecamatan" v-model="form.kecamatan" class="input" required>
            <option v-for="item in kecamatanOptions" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
        <div>
          <label for="fire-kelurahan" class="label">Kelurahan</label>
          <select id="fire-kelurahan" v-model="form.kelurahan" class="input" required>
            <option v-for="item in kelurahanOptions" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label for="fire-address" class="label">Alamat lengkap</label>
          <input id="fire-address" v-model="form.alamat" type="text" maxlength="500" class="input" required />
        </div>
        <div>
          <label for="fire-cause" class="label">Penyebab bencana</label>
          <input id="fire-cause" v-model="form.penyebab_bencana" type="text" maxlength="100" class="input" />
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label for="fire-lat" class="label">Latitude</label>
          <input id="fire-lat" v-model="form.latitude" type="number" step="0.000001" min="-6.26" max="-6.07" class="input" required />
        </div>
        <div>
          <label for="fire-lon" class="label">Longitude</label>
          <input id="fire-lon" v-model="form.longitude" type="number" step="0.000001" min="106.68" max="106.84" class="input" required />
        </div>
        <div>
          <label for="fire-reporter" class="label">Pelapor / petugas</label>
          <input id="fire-reporter" v-model="form.pelapor" type="text" maxlength="160" class="input" placeholder="Default: akun yang login" />
        </div>
      </div>

      <div class="rounded-xl border border-line bg-canvas p-3.5">
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="btn btn-secondary btn-sm" :disabled="locating" @click="useDeviceLocation">
            <AppIcon name="pin" :size="14" />
            {{ locating ? 'Mencari lokasi...' : 'Gunakan lokasi saya' }}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" @click="pickerOpen = true">
            <AppIcon name="map" :size="14" />
            Tentukan di peta
          </button>
        </div>
        <p v-if="locationFeedback" class="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed" :class="locationFeedback.type === 'success' ? 'text-eco-600' : locationFeedback.type === 'warning' ? 'text-warn-600' : 'text-danger-500'">
          <AppIcon :name="locationFeedback.type === 'success' ? 'check' : 'alert'" :size="13" class="mt-0.5 shrink-0" />
          <span>{{ locationFeedback.text }}</span>
        </p>
        <p v-else class="mt-2 text-[11px] leading-relaxed text-muted">
          GPS browser membutuhkan izin lokasi. Anda juga dapat memilih titik langsung dari peta.
        </p>
      </div>

      <div>
        <p class="label">Kerusakan sarana</p>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <label for="fire-rumah" class="text-[10.5px] text-muted">Rumah tinggal</label>
            <input id="fire-rumah" v-model.number="form.rusak_rumah_tinggal" type="number" min="0" step="1" class="input" />
          </div>
          <div>
            <label for="fire-semi" class="text-[10.5px] text-muted">Semi permanen</label>
            <input id="fire-semi" v-model.number="form.rusak_semi_permanen" type="number" min="0" step="1" class="input" />
          </div>
          <div>
            <label for="fire-gedung" class="text-[10.5px] text-muted">Gedung</label>
            <input id="fire-gedung" v-model.number="form.rusak_gedung" type="number" min="0" step="1" class="input" />
          </div>
          <div>
            <label for="fire-gudang" class="text-[10.5px] text-muted">Gudang</label>
            <input id="fire-gudang" v-model.number="form.rusak_gudang" type="number" min="0" step="1" class="input" />
          </div>
          <div>
            <label for="fire-kios" class="text-[10.5px] text-muted">Kios / ruko</label>
            <input id="fire-kios" v-model.number="form.rusak_kios_ruko" type="number" min="0" step="1" class="input" />
          </div>
          <div>
            <label for="fire-lain" class="text-[10.5px] text-muted">Lainnya</label>
            <input id="fire-lain" v-model.number="form.rusak_lainnya" type="number" min="0" step="1" class="input" />
          </div>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <div>
          <label for="fire-korban-meninggal" class="label">Korban meninggal</label>
          <input id="fire-korban-meninggal" v-model.number="form.jumlah_korban_meninggal" type="number" min="0" step="1" class="input" />
        </div>
        <div>
          <label for="fire-korban-luka" class="label">Korban luka</label>
          <input id="fire-korban-luka" v-model.number="form.jumlah_korban_luka" type="number" min="0" step="1" class="input" />
        </div>
        <div>
          <label for="fire-pengungsi" class="label">Pengungsi</label>
          <input id="fire-pengungsi" v-model.number="form.jumlah_pengungsi" type="number" min="0" step="1" class="input" />
        </div>
        <div>
          <label for="fire-kerugian" class="label">Nilai kerugian (Rp)</label>
          <input id="fire-kerugian" v-model.number="form.jumlah_nilai_kerugian" type="number" min="0" step="1" class="input" />
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p class="text-[11px] leading-relaxed text-muted">
          Koordinat memakai format desimal (latitude Jakarta Barat negatif, longitude positif). Kejadian dengan periode dan lokasi &lt;10 m ditolak sebagai duplikat.
        </p>
        <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
          <AppIcon name="plus" :size="14" />
          {{ saving ? 'Menyimpan...' : 'Simpan kejadian' }}
        </button>
      </div>
    </form>

    <CoordinatePickerModal
      :open="pickerOpen"
      :latitude="form.latitude"
      :longitude="form.longitude"
      :boundaries="boundaries"
      title="Tentukan titik kejadian kebakaran"
      @select="handlePickerSelect"
      @close="pickerOpen = false"
    />
  </div>
</template>
