<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import TypeBadge from '../components/ui/TypeBadge.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import LeafletMap from '../components/map/LeafletMap.vue';
import { useAsync } from '../composables/useAsync.js';
import { getBoundaries, getFacilitiesGeoJson } from '../api/gis.js';
import { getFacility, getFacilityMaterials, getFacilityPrices } from '../api/facilities.js';
import {
  coordinateStatusLabel,
  facilityTypeLabel,
  facilityVerificationSummary,
  formatDateTime,
  formatNumber,
  formatPrice,
  priceDataStatusLabel,
  verificationStatusLabel,
  verificationSummary,
} from '../utils/format.js';

const route = useRoute();

const mapRef = ref(null);
const userLocation = ref(null);
const locating = ref(false);
const locationError = ref('');

const {
  data: geo,
  error: geoError,
  loading: geoLoading,
  run: loadGeo,
} = useAsync(async () => {
  const [boundaries, facilities] = await Promise.all([
    getBoundaries({ simplify: 30 }),
    getFacilitiesGeoJson(),
  ]);
  return {
    boundaries,
    facilities: facilities.features.map((feature) => {
      const properties = {
        ...feature.properties,
        latitude: feature.geometry.coordinates[1],
        longitude: feature.geometry.coordinates[0],
      };
      return {
        ...properties,
        verification: facilityVerificationSummary(properties),
      };
    }),
  };
});

const facilityType = ref('ALL');
const district = ref('ALL');
const material = ref('ALL');
const search = ref(typeof route.query.q === 'string' ? route.query.q : '');
const showBoundaries = ref(true);

const selectedId = ref(null);
const detail = ref(null);
const materials = ref([]);
const prices = ref([]);
const detailLoading = ref(false);
const detailError = ref(null);

const detailVerification = computed(() => {
  if (!detail.value) {
    return null;
  }
  return verificationSummary({
    materialCount: materials.value.length,
    verifiedMaterialCount: materials.value.filter(
      (material) => material.verification_status === 'verified',
    ).length,
    priceCount: prices.value.length,
    verifiedPriceCount: prices.value.filter((price) => price.verification_status === 'verified')
      .length,
  });
});

const allFacilities = computed(() => geo.value?.facilities ?? []);

const districts = computed(() => {
  const values = new Set(allFacilities.value.map((facility) => facility.district).filter(Boolean));
  return [...values].sort((a, b) => a.localeCompare(b, 'id'));
});

const materialOptions = computed(() => {
  const values = new Set();
  for (const facility of allFacilities.value) {
    for (const name of facility.materials ?? []) {
      values.add(name);
    }
  }
  return [...values].sort((a, b) => a.localeCompare(b, 'id'));
});

const filteredFacilities = computed(() => {
  const keyword = search.value.trim().toLowerCase();
  return allFacilities.value.filter((facility) => {
    if (facilityType.value !== 'ALL' && facility.facility_type !== facilityType.value) {
      return false;
    }
    if (district.value !== 'ALL' && facility.district !== district.value) {
      return false;
    }
    if (material.value !== 'ALL' && !(facility.materials ?? []).includes(material.value)) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    return [facility.name, facility.address, facility.subdistrict, facility.facility_code]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(keyword));
  });
});

const typeCounts = computed(() => {
  const counts = { BSU: 0, BSI: 0, TPS3R: 0 };
  for (const facility of allFacilities.value) {
    if (counts[facility.facility_type] !== undefined) {
      counts[facility.facility_type] += 1;
    }
  }
  return counts;
});

function geolocate() {
  locationError.value = '';
  if (!navigator.geolocation) {
    locationError.value = 'Perangkat tidak mendukung geolokasi. Pilih fasilitas secara manual.';
    return;
  }

  locating.value = true;
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      userLocation.value = [position.coords.latitude, position.coords.longitude];
      locating.value = false;
      await nextTick();
      mapRef.value?.focusUserLocation();
    },
    (error) => {
      locationError.value =
        error.code === error.PERMISSION_DENIED
          ? 'Izin lokasi ditolak. Aktifkan izin lokasi pada browser untuk memakai fitur ini.'
          : 'Lokasi tidak dapat diperoleh. Coba lagi atau pilih fasilitas secara manual.';
      locating.value = false;
    },
    { enableHighAccuracy: true, timeout: 10000 },
  );
}

function clearUserLocation() {
  userLocation.value = null;
}

async function selectFacility(id) {
  selectedId.value = id;
  detailLoading.value = true;
  detailError.value = null;
  detail.value = null;
  materials.value = [];
  prices.value = [];

  try {
    const [facility, facilityMaterials, facilityPrices] = await Promise.all([
      getFacility(id),
      getFacilityMaterials(id),
      getFacilityPrices(id),
    ]);
    detail.value = facility;
    materials.value = facilityMaterials;
    prices.value = facilityPrices;
  } catch (error) {
    detailError.value = error.message;
  } finally {
    detailLoading.value = false;
  }
}

function closeDetail() {
  selectedId.value = null;
  detail.value = null;
  materials.value = [];
  prices.value = [];
  detailError.value = null;
}

watch(
  () => route.query.q,
  (value) => {
    search.value = typeof value === 'string' ? value : '';
  },
);

watch([facilityType, district, material, search], () => {
  if (selectedId.value !== null && !filteredFacilities.value.some((facility) => facility.id === selectedId.value)) {
    closeDetail();
  }
});

watch(geo, async (value) => {
  if (value && userLocation.value) {
    await nextTick();
    mapRef.value?.focusUserLocation();
  }
});

onMounted(loadGeo);
</script>

<template>
  <div>
    <PageHeader
      title="Peta Fasilitas"
      subtitle="Sebaran bank sampah unit, bank sampah induk, dan TPS3R di Jakarta Barat beserta batas kelurahan."
    >
      <template #actions>
        <RouterLink :to="{ name: 'rekomendasi' }" class="btn btn-primary">
          <AppIcon name="route" :size="16" />
          Cari fasilitas terdekat
        </RouterLink>
      </template>
    </PageHeader>

    <div class="card mb-5 p-4">
      <div class="flex flex-col gap-3 xl:flex-row xl:items-center">
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="badge cursor-pointer"
            :class="facilityType === 'ALL' ? '' : 'badge-muted opacity-80 hover:opacity-100'"
            @click="facilityType = 'ALL'"
          >
            Semua tipe
          </button>
          <button
            v-for="type in ['BSU', 'BSI', 'TPS3R']"
            :key="type"
            type="button"
            class="badge cursor-pointer"
            :class="facilityType === type ? (type === 'BSI' ? 'badge-eco' : type === 'TPS3R' ? 'badge-warn' : '') : 'badge-muted opacity-80 hover:opacity-100'"
            @click="facilityType = type"
          >
            {{ type }} ({{ typeCounts[type] }})
          </button>
        </div>

        <div class="flex flex-1 flex-col gap-2 sm:flex-row">
          <select v-model="district" class="select sm:max-w-[190px]" aria-label="Filter kecamatan">
            <option value="ALL">Semua kecamatan</option>
            <option v-for="item in districts" :key="item" :value="item">{{ item }}</option>
          </select>
          <select v-model="material" class="select sm:max-w-[210px]" aria-label="Filter material">
            <option value="ALL">Semua material</option>
            <option v-for="item in materialOptions" :key="item" :value="item">{{ item }}</option>
          </select>
          <div class="flex flex-1 items-center gap-2 rounded-xl border border-line bg-canvas px-3.5 py-2.5 focus-within:border-brand-400 focus-within:bg-paper">
            <AppIcon name="search" :size="15" class="text-muted" />
            <input
              v-model="search"
              type="search"
              placeholder="Cari nama, alamat, atau kode fasilitas..."
              class="w-full bg-transparent text-[13px] text-navy-700 outline-none placeholder:text-muted"
              aria-label="Cari fasilitas"
            />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="btn btn-secondary btn-sm" :disabled="locating" @click="geolocate">
            <span v-if="locating" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
            <AppIcon v-else name="pin" :size="14" />
            {{ locating ? 'Mendeteksi lokasi...' : 'Gunakan lokasi saya' }}
          </button>
          <button v-if="userLocation" type="button" class="btn btn-ghost btn-sm" @click="clearUserLocation">
            Hapus lokasi
          </button>
          <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
            <input v-model="showBoundaries" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
            Batas kelurahan
          </label>
        </div>
      </div>

      <p v-if="userLocation" data-testid="user-location-coordinates" class="mono mt-2 text-[11px] text-soft">
        Lokasi Anda: {{ userLocation[0].toFixed(6) }}, {{ userLocation[1].toFixed(6) }}
      </p>
      <p v-if="locationError" class="mt-2 text-[11.5px] leading-relaxed text-danger-500">{{ locationError }}</p>
    </div>

    <AsyncState
      :loading="geoLoading"
      :error="geoError"
      loading-text="Memuat peta dan data fasilitas..."
      @retry="loadGeo"
    >
      <div v-if="geo" class="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div class="card xl:col-span-2">
          <div class="card-head">
            <div>
              <h2 class="card-title">Peta sebaran</h2>
              <p class="card-sub">
                Menampilkan {{ formatNumber(filteredFacilities.length) }} dari {{ formatNumber(allFacilities.length) }} fasilitas berkoordinat.
              </p>
            </div>
            <StatusPill tone="muted">{{ formatNumber(typeCounts.BSU + typeCounts.BSI + typeCounts.TPS3R) }} titik</StatusPill>
          </div>
          <div class="relative p-4">
            <LeafletMap
              ref="mapRef"
              :facilities="filteredFacilities"
              :boundaries="geo.boundaries"
              :show-boundaries="showBoundaries"
              :selected-facility-id="selectedId"
              :user-location="userLocation"
              user-location-title="Lokasi Anda"
              user-location-note="Titik lokasi perangkat saat ini."
              height-class="h-[540px]"
              :zoom="11"
              @select="selectFacility"
            />
            <div class="pointer-events-none absolute bottom-7 left-7 rounded-xl border border-line bg-paper/95 px-3 py-2 shadow-card">
              <div class="flex items-center gap-3 text-[10.5px] font-semibold text-navy-700">
                <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-brand-500"></span>BSU</span>
                <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-eco-500"></span>BSI</span>
                <span class="flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-warn-500"></span>TPS3R</span>
              </div>
            </div>
          </div>
        </div>

        <div class="card flex max-h-[640px] flex-col">
          <div class="card-head">
            <div>
              <h2 class="card-title">Daftar fasilitas</h2>
              <p class="card-sub">Klik fasilitas untuk melihat detail.</p>
            </div>
          </div>
          <div class="flex-1 overflow-y-auto p-3">
            <div v-if="filteredFacilities.length === 0" class="px-4 py-10 text-center text-[12.5px] text-soft">
              Tidak ada fasilitas yang sesuai dengan filter.
            </div>
            <button
              v-for="facility in filteredFacilities"
              :key="facility.id"
              type="button"
              class="mb-2 w-full rounded-xl border px-3.5 py-3 text-left transition"
              :class="selectedId === facility.id ? 'border-brand-300 bg-brand-50' : 'border-line bg-paper hover:border-brand-200 hover:bg-canvas'"
              @click="selectFacility(facility.id)"
            >
              <div class="flex items-start justify-between gap-2">
                <span class="text-[12.5px] font-semibold leading-snug text-navy-700">{{ facility.name }}</span>
                <TypeBadge :type="facility.facility_type" short />
              </div>
              <p class="mt-1 text-[11px] leading-snug text-soft">
                {{ [facility.subdistrict, facility.district].filter(Boolean).join(', ') || 'Lokasi tidak tersedia' }}
              </p>
              <p v-if="(facility.materials ?? []).length" class="mt-1 line-clamp-1 text-[10.5px] text-muted">
                {{ facility.materials.slice(0, 3).join(', ') }}{{ facility.materials.length > 3 ? ` +${facility.materials.length - 3}` : '' }}
              </p>
              <div class="mt-1.5 flex flex-wrap gap-1.5">
                <StatusPill :tone="facility.verification.tone">
                  {{ facility.verification.label }}
                </StatusPill>
                <StatusPill v-if="facility.coordinate_status === 'outside_boundary'" tone="warn">
                  Di luar batas
                </StatusPill>
                <StatusPill v-if="facility.operational_status === 'inactive'" tone="danger">
                  Nonaktif
                </StatusPill>
              </div>
            </button>
          </div>
        </div>
      </div>

      <div v-if="geo" class="mt-4 flex items-start gap-2 rounded-xl border border-line bg-paper p-4 text-[11.5px] leading-relaxed text-soft">
        <AppIcon name="info" :size="15" class="mt-0.5 shrink-0 text-brand-500" />
        <p>
          410 dari 526 fasilitas berkoordinat ditampilkan. Sebagian berada di luar batas administrasi Jakarta Barat.
        </p>
      </div>

      <div v-if="selectedId !== null" class="card mt-5">
        <div class="card-head">
          <div class="min-w-0">
            <h2 class="card-title">{{ detail?.name ?? 'Detail fasilitas' }}</h2>
            <p class="card-sub">{{ detail ? `${facilityTypeLabel(detail.facility_type)} - ${detail.facility_code}` : 'Memuat detail fasilitas...' }}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" aria-label="Tutup detail" @click="closeDetail">
            <AppIcon name="close" :size="16" />
          </button>
        </div>

        <div class="card-body">
          <div v-if="detailLoading" class="flex items-center gap-3 py-6 text-[13px] text-soft">
            <span class="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
            Memuat detail fasilitas...
          </div>
          <div v-else-if="detailError" class="rounded-xl border border-danger-100 bg-danger-100/60 p-4 text-[12.5px] text-danger-500">
            {{ detailError }}
          </div>
          <div v-else-if="detail" class="space-y-5">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div class="rounded-xl bg-canvas p-3.5">
                <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Alamat</p>
                <p class="mt-1 text-[12.5px] leading-snug text-navy-700">{{ detail.address || 'Belum tersedia' }}</p>
              </div>
              <div class="rounded-xl bg-canvas p-3.5">
                <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Kecamatan / kelurahan</p>
                <p class="mt-1 text-[12.5px] leading-snug text-navy-700">
                  {{ [detail.district, detail.subdistrict].filter(Boolean).join(' / ') || 'Belum tersedia' }}
                </p>
                <p v-if="detail.computed_district" class="mt-1 text-[11px] text-soft">Hasil spasial: {{ detail.computed_district }} / {{ detail.computed_subdistrict ?? '-' }}</p>
              </div>
              <div class="rounded-xl bg-canvas p-3.5">
                <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Koordinat</p>
                <p class="mt-1 text-[12.5px] leading-snug text-navy-700">
                  {{ detail.latitude !== null ? `${detail.latitude}, ${detail.longitude}` : 'Belum tersedia' }}
                </p>
                <p class="mt-1 text-[11px] text-soft">{{ coordinateStatusLabel(detail.coordinate_status) }}</p>
              </div>
              <div class="rounded-xl bg-canvas p-3.5">
                <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Data harga</p>
                <p class="mt-1 text-[12.5px] leading-snug text-navy-700">{{ priceDataStatusLabel(detail.price_data_status) }}</p>
                <p class="mt-1 text-[11px] text-soft">Status operasional: {{ detail.operational_status === 'inactive' ? 'Nonaktif' : 'Aktif' }}</p>
                <p v-if="detail.duplicate_coordinate_group" class="mt-1 text-[11px] text-soft">Grup koordinat duplikat: {{ detail.duplicate_coordinate_group }}</p>
              </div>
            </div>

            <div class="rounded-xl border border-line p-3.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Status verifikasi data</p>
                <StatusPill :tone="detailVerification.tone">{{ detailVerification.label }}</StatusPill>
              </div>
              <div class="mt-2 grid grid-cols-1 gap-2 text-[11.5px] text-soft sm:grid-cols-2">
                <p>
                  Material:
                  <span class="font-semibold text-navy-700">
                    {{ detailVerification.verifiedMaterialCount }}/{{ detailVerification.materialCount }}
                  </span>
                  terverifikasi
                </p>
                <p>
                  Harga:
                  <span class="font-semibold text-navy-700">
                    {{ detailVerification.verifiedPriceCount }}/{{ detailVerification.priceCount }}
                  </span>
                  terverifikasi
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div class="overflow-hidden rounded-xl border border-line">
                <div class="border-b border-line bg-canvas px-4 py-2.5 text-[12px] font-semibold text-navy-700">
                  Material tercatat ({{ materials.length }})
                </div>
                <div v-if="materials.length === 0" class="px-4 py-6 text-center text-[12px] text-soft">Belum ada material tercatat.</div>
                <div v-else class="max-h-[280px] overflow-y-auto">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th>Kelas</th>
                        <th>Verifikasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="material in materials" :key="`${material.material_name}-${material.waste_class_id}`">
                        <td class="font-medium">{{ material.material_name }}</td>
                        <td class="text-[12px] text-soft">{{ material.waste_class_name ?? 'Belum dipetakan' }}</td>
                        <td><StatusPill tone="muted">{{ verificationStatusLabel(material.verification_status) }}</StatusPill></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="overflow-hidden rounded-xl border border-line">
                <div class="border-b border-line bg-canvas px-4 py-2.5 text-[12px] font-semibold text-navy-700">
                  Harga tercatat ({{ prices.length }})
                </div>
                <div v-if="prices.length === 0" class="px-4 py-6 text-center text-[12px] text-soft">Belum ada harga tercatat.</div>
                <div v-else class="max-h-[280px] overflow-y-auto">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Material</th>
                        <th>Harga</th>
                        <th>Satuan</th>
                        <th>Verifikasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="price in prices" :key="price.id">
                        <td class="font-medium">{{ price.material_name }}</td>
                        <td class="whitespace-nowrap font-semibold">{{ formatPrice(Number(price.price)) }}</td>
                        <td>
                          <span v-if="price.unit" class="mono">{{ price.unit }}</span>
                          <StatusPill v-else tone="warn">Belum tersedia</StatusPill>
                        </td>
                        <td>
                          <StatusPill :tone="price.verification_status === 'verified' ? 'eco' : 'muted'">
                            {{ verificationStatusLabel(price.verification_status) }}
                          </StatusPill>
                          <p class="mt-1 text-[10.5px] text-muted">{{ formatDateTime(price.scraped_at) }}</p>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AsyncState>
  </div>
</template>
