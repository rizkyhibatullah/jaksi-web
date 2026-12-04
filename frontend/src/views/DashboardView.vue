<script setup>
import { computed, onMounted } from 'vue';
import StatCard from '../components/ui/StatCard.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import TypeBreakdownCard from '../components/dashboard/TypeBreakdownCard.vue';
import DataReadinessCard from '../components/dashboard/DataReadinessCard.vue';
import SubdistrictBreakdownCard from '../components/dashboard/SubdistrictBreakdownCard.vue';
import CompactFacilityMap from '../components/dashboard/CompactFacilityMap.vue';
import { useAsync } from '../composables/useAsync.js';
import { getDashboardStats, getOverview } from '../api/stats.js';
import { getBoundaries, getFacilitiesGeoJson } from '../api/gis.js';
import { formatNumber } from '../utils/format.js';

const {
  data,
  error,
  loading,
  run: loadDashboard,
} = useAsync(async () => {
  const [overview, dashboard] = await Promise.all([getOverview(), getDashboardStats()]);
  return { overview, dashboard };
});

const {
  data: geo,
  error: geoError,
  loading: geoLoading,
  run: loadGeo,
} = useAsync(async () => {
  const [boundaries, facilities] = await Promise.all([
    getBoundaries({ simplify: 40 }),
    getFacilitiesGeoJson(),
  ]);
  return {
    boundaries,
    facilities: facilities.features.map((feature) => ({
      ...feature.properties,
      latitude: feature.geometry.coordinates[1],
      longitude: feature.geometry.coordinates[0],
    })),
  };
});

onMounted(() => {
  loadDashboard();
  loadGeo();
});

const overview = computed(() => data.value?.overview ?? null);
const dashboard = computed(() => data.value?.dashboard ?? null);

const typeBreakdown = computed(() => {
  if (!overview.value) {
    return '';
  }
  const types = overview.value.facilities.by_type;
  return `${formatNumber(types.BSU)} BSU, ${formatNumber(types.BSI)} BSI, ${formatNumber(types.TPS3R)} TPS3R`;
});

const steps = [
  {
    icon: 'detect',
    title: 'Deteksi sampah',
    text: 'Unggah atau ambil foto sampah. Model YOLO11s mengenali kelas sampah pada gambar.',
    to: { name: 'deteksi' },
    action: 'Mulai deteksi',
  },
  {
    icon: 'sort',
    title: 'Pahami pemilahan',
    text: 'Lihat cara memilah dan menangani setiap kelas sampah berdasarkan data yang tersedia.',
    to: { name: 'pemilahan' },
    action: 'Lihat panduan',
  },
  {
    icon: 'route',
    title: 'Cari fasilitas terdekat',
    text: 'Temukan bank sampah atau TPS3R yang menerima material tertentu di sekitar lokasi Anda.',
    to: { name: 'rekomendasi' },
    action: 'Cari fasilitas',
  },
];

const limitations = computed(() => {
  if (!dashboard.value) {
    return [];
  }
  const facilities = dashboard.value.facilities;
  const prices = dashboard.value.prices;
  const materials = dashboard.value.materials;
  return [
    `${formatNumber(facilities.without_coordinates)} dari ${formatNumber(facilities.total)} fasilitas belum memiliki koordinat dan tidak muncul pada peta maupun rekomendasi.`,
    `${formatNumber(facilities.by_district.find((row) => row.name === 'Belum terisi')?.total ?? 0)} fasilitas belum memiliki kecamatan; angka ini ditampilkan terpisah, bukan dianggap nol.`,
    `Dari ${formatNumber(prices.total)} baris harga, baru ${formatNumber(prices.verified)} yang terverifikasi. Estimasi nilai hanya memakai harga yang memadai.`,
    `${formatNumber(materials.unknown)} dari ${formatNumber(materials.total)} material masih berstatus unknown, sehingga kesiapan data material rendah.`,
    'Jarak rekomendasi adalah jarak garis lurus, bukan jarak tempuh melalui jalan.',
    'Deteksi membutuhkan layanan AI yang sedang berjalan.',
  ];
});
</script>

<template>
  <div>
    <section class="mb-7 border-b border-line pb-7">
      <p class="section-title">JAKSI · Jakarta Barat</p>
      <h2 class="mt-2 max-w-2xl text-[28px] font-semibold leading-[1.15] tracking-tight text-navy-700 sm:text-[34px]">
        Kelola sampah rumah tangga dengan data yang jelas.
      </h2>
      <p class="mt-3 max-w-xl text-[13.5px] leading-relaxed text-soft">
        Deteksi jenis sampah, baca panduan pemilahan, temukan fasilitas pengelola, dan lihat estimasi nilai berdasarkan data yang tersedia.
      </p>

      <div class="mt-5 flex flex-wrap gap-2">
        <RouterLink :to="{ name: 'deteksi' }" class="btn btn-primary">
          <AppIcon name="camera" :size="16" />
          Mulai deteksi
        </RouterLink>
        <RouterLink :to="{ name: 'peta' }" class="btn btn-secondary">
          <AppIcon name="map" :size="16" />
          Lihat peta fasilitas
        </RouterLink>
      </div>

      <dl v-if="overview" class="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3">
        <div>
          <dt class="text-[11px] text-muted">Fasilitas</dt>
          <dd class="mt-0.5 text-[15px] font-semibold text-navy-700">{{ formatNumber(overview.facilities.total) }}</dd>
        </div>
        <div>
          <dt class="text-[11px] text-muted">Titik terpetakan</dt>
          <dd class="mt-0.5 text-[15px] font-semibold text-navy-700">{{ formatNumber(overview.facilities.with_coordinates) }}</dd>
        </div>
        <div>
          <dt class="text-[11px] text-muted">Kelas sampah</dt>
          <dd class="mt-0.5 text-[15px] font-semibold text-navy-700">{{ formatNumber(overview.waste_classes.total) }}</dd>
        </div>
      </dl>
    </section>

    <AsyncState
      :loading="loading"
      :error="error"
      :empty="!loading && !error && (!overview || !dashboard)"
      loading-text="Memuat ringkasan data..."
      @retry="loadDashboard"
    >
      <div v-if="overview && dashboard">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Fasilitas tercatat"
            :value="formatNumber(overview.facilities.total)"
            :hint="typeBreakdown"
            icon="building"
            tone="brand"
          />
          <StatCard
            label="Titik terpetakan"
            :value="formatNumber(overview.facilities.with_coordinates)"
            :hint="`${formatNumber(dashboard.facilities.without_coordinates)} fasilitas belum memiliki koordinat`"
            icon="pin"
            tone="info"
          />
          <StatCard
            label="Kelas sampah"
            :value="formatNumber(overview.waste_classes.total)"
            hint="Kelas pada model deteksi dan panduan pemilahan"
            icon="layers"
            tone="eco"
          />
          <StatCard
            label="Harga tercatat"
            :value="formatNumber(overview.prices.total)"
            :hint="`${formatNumber(overview.prices.verified)} terverifikasi, ${formatNumber(overview.prices.unverified)} belum terverifikasi`"
            icon="money"
            tone="warn"
          />
        </div>

        <div class="mt-5 grid gap-5 xl:grid-cols-3">
          <TypeBreakdownCard
            :by-type="dashboard.facilities.by_type"
            :by-type-with-coordinates="dashboard.facilities.by_type_with_coordinates"
            :total="dashboard.facilities.total"
          />
          <DataReadinessCard
            :facilities="dashboard.facilities"
            :prices="dashboard.prices"
            :materials="dashboard.materials"
          />
          <CompactFacilityMap
            :facilities="geo?.facilities ?? []"
            :boundaries="geo?.boundaries ?? null"
            :loading="geoLoading"
            :error="geoError"
            :mapped="overview.facilities.with_coordinates"
            :total="overview.facilities.total"
            @retry="loadGeo"
          />
        </div>

        <div class="mt-5 grid gap-5 xl:grid-cols-3">
          <SubdistrictBreakdownCard
            class="xl:col-span-2"
            :rows="dashboard.facilities.by_district"
            :total="dashboard.facilities.total"
          />

          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Catatan data</h2>
                <p class="card-sub">Angka penting yang membatasi kesimpulan.</p>
              </div>
            </div>
            <div class="card-body">
              <ul class="space-y-2.5">
                <li v-for="note in limitations" :key="note" class="flex gap-2.5 rounded-lg bg-canvas px-3 py-2.5 text-[11.5px] leading-relaxed text-soft">
                  <AppIcon name="info" :size="14" class="mt-0.5 shrink-0 text-brand-500" />
                  <span>{{ note }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </AsyncState>

    <div class="card mt-5">
      <div class="card-head">
        <div>
          <h2 class="card-title">Alur penggunaan</h2>
          <p class="card-sub">Tiga langkah dari foto sampai aksi.</p>
        </div>
      </div>
      <div class="card-body grid grid-cols-1 gap-4 md:grid-cols-3">
        <RouterLink
          v-for="(step, index) in steps"
          :key="step.title"
          :to="step.to"
          class="group relative flex flex-col rounded-xl border border-line bg-canvas/60 p-4 transition hover:border-brand-300 hover:bg-brand-50"
        >
          <span class="absolute right-4 top-3 text-[11px] font-bold text-muted/70">0{{ index + 1 }}</span>
          <div class="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-paper text-brand-500 shadow-sm ring-1 ring-brand-100 transition group-hover:bg-brand-600 group-hover:text-white">
            <AppIcon :name="step.icon" :size="19" />
          </div>
          <h3 class="text-[13.5px] font-bold text-navy-700">{{ step.title }}</h3>
          <p class="mt-1.5 flex-1 text-[12px] leading-relaxed text-soft">{{ step.text }}</p>
          <span class="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-500">
            {{ step.action }}
            <AppIcon name="chevronRight" :size="13" />
          </span>
        </RouterLink>
      </div>
    </div>
  </div>
</template>