<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import TypeBadge from '../components/ui/TypeBadge.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import LeafletMap from '../components/map/LeafletMap.vue';
import { useAsync } from '../composables/useAsync.js';
import { listWasteClasses } from '../api/wasteClasses.js';
import { getFacilityRecommendations } from '../api/recommendations.js';
import { getBoundaries } from '../api/gis.js';
import {
  formatDistance,
  formatNumber,
  formatPrice,
  materialAcceptanceBadgeClass,
  materialAcceptanceLabel,
} from '../utils/format.js';

const route = useRoute();

const {
  data: wasteClasses,
  error: classesError,
  loading: classesLoading,
  run: loadWasteClasses,
} = useAsync(listWasteClasses);

const { data: boundaries, run: loadBoundaries } = useAsync(() => getBoundaries({ simplify: 40 }));

const wasteClassId = ref('');
const radius = ref(3000);
const sortBy = ref('distance');
const verifiedOnly = ref(false);
const location = ref(null);
const locating = ref(false);
const pickingLocation = ref(false);
const locationError = ref('');
const manualLatitude = ref('');
const manualLongitude = ref('');

const submitting = ref(false);
const formError = ref(null);
const results = ref(null);
const selectedId = ref(null);

const radiusOptions = [
  { value: 1000, label: '1 km' },
  { value: 3000, label: '3 km' },
  { value: 5000, label: '5 km' },
  { value: 10000, label: '10 km' },
];

const mapFacilities = computed(() => results.value?.facilities ?? []);

const mapLines = computed(() => {
  if (!location.value) {
    return [];
  }
  return mapFacilities.value.slice(0, 10).map((facility) => ({
    from: [location.value.latitude, location.value.longitude],
    to: [Number(facility.latitude), Number(facility.longitude)],
  }));
});

const userLocation = computed(() => (location.value ? [location.value.latitude, location.value.longitude] : null));

function geolocate() {
  locationError.value = '';
  if (!navigator.geolocation) {
    locationError.value = 'Perangkat tidak mendukung geolokasi. Masukkan koordinat secara manual.';
    return;
  }
  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    (position) => {
      location.value = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      locating.value = false;
      pickingLocation.value = false;
    },
    (error) => {
      locationError.value =
        error.code === error.PERMISSION_DENIED
          ? 'Izin lokasi ditolak. Aktifkan izin lokasi atau masukkan koordinat manual.'
          : 'Lokasi tidak dapat diperoleh. Masukkan koordinat manual.';
      locating.value = false;
    },
    { enableHighAccuracy: true, timeout: 10000 },
  );
}

function useManualLocation() {
  const latitude = Number(manualLatitude.value);
  const longitude = Number(manualLongitude.value);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    locationError.value = 'Latitude harus berupa angka antara -90 dan 90.';
    return;
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    locationError.value = 'Longitude harus berupa angka antara -180 dan 180.';
    return;
  }

  location.value = { latitude, longitude };
  locationError.value = '';
  pickingLocation.value = false;
}

function handlePick({ latitude, longitude }) {
  location.value = { latitude: Number(latitude), longitude: Number(longitude) };
  locationError.value = '';
  formError.value = null;
}

watch(location, () => {
  results.value = null;
  selectedId.value = null;
});

watch(verifiedOnly, () => {
  if (results.value) {
    submit();
  }
});

async function submit() {
  formError.value = null;

  if (!wasteClassId.value) {
    formError.value = 'Pilih kelas sampah terlebih dahulu.';
    return;
  }
  if (!location.value) {
    formError.value = 'Tentukan lokasi Anda menggunakan geolokasi atau koordinat manual.';
    return;
  }

  submitting.value = true;
  selectedId.value = null;
  try {
    results.value = await getFacilityRecommendations({
      latitude: location.value.latitude,
      longitude: location.value.longitude,
      waste_class_id: Number(wasteClassId.value),
      radius: Number(radius.value),
      sort_by: sortBy.value,
      verified_only: verifiedOnly.value,
      limit: 20,
    });
  } catch (error) {
    formError.value = error.message;
  } finally {
    submitting.value = false;
  }
}

function selectFacility(id) {
  selectedId.value = id;
}

async function initialize() {
  loadBoundaries();
  const classes = await loadWasteClasses();
  if (!classes) {
    return;
  }
  const requestedCode = typeof route.query.class === 'string' ? route.query.class : '';
  const requested = classes.find((item) => item.class_code === requestedCode);
  if (requested) {
    wasteClassId.value = String(requested.id);
  }
}

onMounted(initialize);
</script>

<template>
  <div>
    <PageHeader
      title="Rekomendasi Fasilitas"
      subtitle="Temukan bank sampah atau TPS3R terdekat yang menerima kelas sampah tertentu berdasarkan jarak garis lurus."
    />

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Parameter pencarian</h2>
            <p class="card-sub">Lokasi tidak disimpan oleh sistem.</p>
          </div>
        </div>
        <div class="card-body">
          <AsyncState
            :loading="classesLoading"
            :error="classesError"
            :empty="!classesLoading && !classesError && (wasteClasses?.length ?? 0) === 0"
            empty-text="Kelas sampah belum tersedia."
            @retry="loadWasteClasses"
          >
            <form class="space-y-4" @submit.prevent="submit">
              <div>
                <label for="recommendation-class" class="label">Kelas sampah</label>
                <select id="recommendation-class" v-model="wasteClassId" class="select" required>
                  <option value="" disabled>Pilih kelas sampah</option>
                  <option v-for="wasteClass in wasteClasses" :key="wasteClass.id" :value="String(wasteClass.id)">
                    {{ wasteClass.display_name }} ({{ wasteClass.class_code }})
                  </option>
                </select>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="radius" class="label">Radius</label>
                  <select id="radius" v-model.number="radius" class="select">
                    <option v-for="option in radiusOptions" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </div>
                <div>
                  <label for="sort" class="label">Urutan</label>
                  <select id="sort" v-model="sortBy" class="select">
                    <option value="distance">Jarak terdekat</option>
                    <option value="name">Nama fasilitas</option>
                  </select>
                </div>
              </div>

              <label class="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line p-3.5">
                <input
                  v-model="verifiedOnly"
                  type="checkbox"
                  class="mt-0.5 h-4 w-4 shrink-0 rounded border-line text-brand-500 focus:ring-brand-400"
                />
                <span class="min-w-0">
                  <span class="block text-[12px] font-semibold text-navy-700">Hanya material terverifikasi</span>
                  <span class="mt-0.5 block text-[11px] leading-relaxed text-soft">
                    Sembunyikan fasilitas yang materialnya belum diverifikasi administrator.
                  </span>
                </span>
              </label>

              <div class="rounded-xl border border-line p-3.5">
                <div class="flex items-center justify-between gap-2">
                  <p class="text-[12px] font-semibold text-navy-700">Lokasi Anda</p>
                  <StatusPill :tone="location ? 'eco' : 'muted'">{{ location ? 'Siap' : 'Belum diatur' }}</StatusPill>
                </div>

                <p v-if="location" class="mono mt-2 text-[11px] text-soft" data-testid="picked-coordinates">
                  {{ location.latitude.toFixed(6) }}, {{ location.longitude.toFixed(6) }}
                </p>

                <button type="button" class="btn btn-secondary btn-sm mt-2.5 w-full" :disabled="locating" @click="geolocate">
                  <span v-if="locating" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
                  <AppIcon v-else name="pin" :size="14" />
                  {{ locating ? 'Mendeteksi lokasi...' : 'Gunakan lokasi saya' }}
                </button>

                <button
                  type="button"
                  class="btn btn-sm mt-2 w-full"
                  :class="pickingLocation ? 'btn-primary' : 'btn-secondary'"
                  @click="pickingLocation = !pickingLocation"
                >
                  <AppIcon name="map" :size="14" />
                  {{ pickingLocation ? 'Selesai memilih titik' : 'Pilih titik di peta' }}
                </button>

                <p class="mt-2 text-[11px] leading-relaxed text-muted">
                  Klik peta untuk mengisi koordinat otomatis. Geser marker untuk menyesuaikan titik.
                </p>

                <p v-if="locationError" class="mt-2 text-[11px] leading-relaxed text-danger-500">{{ locationError }}</p>

                <details class="mt-3">
                  <summary class="cursor-pointer text-[11.5px] font-semibold text-brand-500">Masukkan koordinat manual</summary>
                  <div class="mt-2 grid grid-cols-2 gap-2">
                    <input v-model="manualLatitude" type="number" step="any" min="-90" max="90" class="input" placeholder="Latitude" aria-label="Latitude" />
                    <input v-model="manualLongitude" type="number" step="any" min="-180" max="180" class="input" placeholder="Longitude" aria-label="Longitude" />
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm mt-2 w-full" @click="useManualLocation">Gunakan koordinat</button>
                </details>
              </div>

              <div v-if="formError" class="flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500">
                <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
                <span>{{ formError }}</span>
              </div>

              <button type="submit" class="btn btn-primary w-full" :disabled="submitting">
                <span v-if="submitting" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
                <AppIcon v-else name="route" :size="16" />
                {{ submitting ? 'Mencari fasilitas...' : 'Cari fasilitas' }}
              </button>
            </form>
          </AsyncState>
        </div>
      </div>

      <div class="xl:col-span-2">
        <div class="card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Peta rekomendasi</h2>
              <p class="card-sub">
                {{ results ? `${formatNumber(results.facilities.length)} fasilitas ditemukan dalam radius ${formatDistance(results.meta.radius_m)}.` : 'Lokasi dan fasilitas hasil pencarian akan tampil di sini.' }}
              </p>
            </div>
            <StatusPill v-if="results" tone="info">{{ formatDistance(results.meta.radius_m) }}</StatusPill>
          </div>
          <div v-if="pickingLocation" class="flex items-start gap-2 border-b border-brand-100 bg-brand-50 px-5 py-2.5 text-[11.5px] leading-relaxed text-brand-500">
            <AppIcon name="info" :size="14" class="mt-0.5 shrink-0" />
            <p>Klik peta atau geser marker untuk memilih titik. Koordinat terisi otomatis dan hasil sebelumnya dibersihkan.</p>
          </div>
          <div class="p-4">
            <LeafletMap
              data-testid="recommendation-map"
              :facilities="mapFacilities"
              :boundaries="boundaries"
              :user-location="userLocation"
              :lines="mapLines"
              :selected-facility-id="selectedId"
              :pick-location="pickingLocation"
              height-class="h-[430px]"
              :zoom="12"
              @pick="handlePick"
            />
          </div>
          <div v-if="results" class="flex items-start gap-2 border-t border-line px-5 py-3 text-[11.5px] leading-relaxed text-soft">
            <AppIcon name="info" :size="15" class="mt-0.5 shrink-0 text-brand-500" />
            <div class="space-y-1">
              <p>{{ results.meta.distance_note }}</p>
              <p v-if="results.meta.verification_note">{{ results.meta.verification_note }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="results" class="mt-5">
      <div v-if="results.facilities.length === 0" class="card px-6 py-12 text-center">
        <div class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-soft">
          <AppIcon name="pin" :size="20" />
        </div>
        <p class="text-sm font-semibold text-navy-700">Tidak ada fasilitas dalam radius ini</p>
        <p class="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-soft">
          <template v-if="verifiedOnly">
            Tidak ada fasilitas dengan material terverifikasi dalam radius ini. Matikan filter “Hanya material terverifikasi”
            atau perbesar radius pencarian.
          </template>
          <template v-else>
            Coba perbesar radius pencarian atau pilih kelas sampah lain. Fasilitas tanpa koordinat tidak dapat direkomendasikan.
          </template>
        </p>
      </div>

      <div v-else class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <article
          v-for="(facility, index) in results.facilities"
          :key="facility.id"
          class="card cursor-pointer p-4 transition"
          :class="selectedId === facility.id ? 'ring-2 ring-brand-300' : 'hover:border-brand-200'"
          @click="selectFacility(facility.id)"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-500">{{ index + 1 }}</span>
                <h3 class="truncate text-[13.5px] font-bold text-navy-700">{{ facility.name }}</h3>
              </div>
              <p class="mt-1.5 text-[11.5px] leading-snug text-soft">
                {{ [facility.subdistrict, facility.district].filter(Boolean).join(', ') || 'Lokasi tidak tersedia' }}
              </p>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-1.5">
              <TypeBadge :type="facility.facility_type" short />
              <span class="text-[12px] font-bold text-brand-500">{{ formatDistance(facility.distance_m) }}</span>
            </div>
          </div>

          <div v-if="facility.materials.length" class="mt-3">
            <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Material sesuai</p>
            <div class="mt-1.5 space-y-1">
              <div
                v-for="material in facility.materials.slice(0, 4)"
                :key="material.material_name"
                class="flex items-center justify-between gap-2 text-[11.5px]"
              >
                <span class="truncate text-soft">{{ material.material_name }}</span>
                <span class="badge shrink-0" :class="materialAcceptanceBadgeClass(material)">
                  {{ materialAcceptanceLabel(material) }}
                </span>
              </div>
              <p v-if="facility.materials.length > 4" class="text-[10.5px] text-muted">
                +{{ facility.materials.length - 4 }} material lain
              </p>
            </div>
            <p
              class="mt-1.5 flex items-center gap-1 text-[10.5px]"
              :class="facility.has_verified_material ? 'text-eco-500' : 'text-[#8a5a1c]'"
            >
              <AppIcon :name="facility.has_verified_material ? 'check' : 'alert'" :size="12" />
              {{
                facility.has_verified_material
                  ? 'Material sesuai sudah terverifikasi'
                  : 'Material sesuai belum terverifikasi'
              }}
            </p>
          </div>

          <div class="mt-3 border-t border-line pt-3">
            <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Harga tercatat</p>
            <div v-if="facility.prices.length" class="mt-1.5 space-y-1">
              <div v-for="price in facility.prices.slice(0, 3)" :key="price.id" class="flex items-center justify-between gap-2 text-[11.5px]">
                <span class="truncate text-soft">{{ price.material_name }}</span>
                <span class="shrink-0 font-semibold text-navy-700">
                  {{ formatPrice(price.price) }}
                  <span v-if="!price.unit" class="font-normal text-muted">(satuan belum tersedia)</span>
                </span>
              </div>
            </div>
            <p v-else class="mt-1 text-[11.5px] text-soft">Harga belum tersedia pada data sumber.</p>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>
