<script setup>
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatCard from '../components/ui/StatCard.vue';
import { useAsync } from '../composables/useAsync.js';
import { useAuthStore } from '../stores/auth.js';
import { getOverview } from '../api/stats.js';
import { formatNumber } from '../utils/format.js';

const auth = useAuthStore();
const router = useRouter();

const {
  data: overview,
  error: overviewError,
  loading: overviewLoading,
  run: loadOverview,
} = useAsync(getOverview);

const coverage = computed(() => {
  if (!overview.value) {
    return [];
  }
  const { facilities, prices, boundaries, roads, detections } = overview.value;
  return [
    { label: 'Fasilitas memiliki koordinat', value: `${formatNumber(facilities.with_coordinates)} / ${formatNumber(facilities.total)}` },
    { label: 'Fasilitas memiliki data harga', value: `${formatNumber(facilities.with_prices)} / ${formatNumber(facilities.total)}` },
    { label: 'Harga terverifikasi', value: `${formatNumber(prices.verified)} / ${formatNumber(prices.total)}` },
    { label: 'Batas kelurahan', value: formatNumber(boundaries.total) },
    { label: 'Segmen jalan', value: formatNumber(roads.total) },
    { label: 'Laporan deteksi tersimpan', value: formatNumber(detections.total) },
  ];
});

const shortcuts = [
  {
    name: 'adminFacilities',
    label: 'Daftar fasilitas',
    description: 'Tambah, ubah, dan verifikasi material serta harga.',
    icon: 'building',
  },
  {
    name: 'adminTaxonomy',
    label: 'Pemetaan material',
    description: 'Petakan material ke kelas sampah dan atur instruksi.',
    icon: 'layers',
  },
  {
    name: 'adminWastePrices',
    label: 'Harga acuan sampah',
    description: 'Atur harga bank sampah per material dan kondisi.',
    icon: 'money',
  },
  {
    name: 'adminMargin',
    label: 'Margin harga beli vs jual',
    description: 'Kelola harga jual, pantau margin, dan poin nasabah.',
    icon: 'chart',
  },
  {
    name: 'adminReward',
    label: 'Reward nasabah',
    description: 'Atur katalog reward dan proses penukaran poin.',
    icon: 'medal',
  },
  {
    name: 'adminUsers',
    label: 'Pengguna',
    description: 'Kelola akun pengelola unit dan nasabah.',
    icon: 'user',
  },
  {
    name: 'adminUnits',
    label: 'Unit RT/RW',
    description: 'Buat unit pengelola dan tetapkan penanggung jawab.',
    icon: 'map',
  },
  {
    name: 'adminKebakaran',
    label: 'Kebakaran',
    description: 'Input kejadian, verifikasi hidran, dan jalankan pemodelan ulang.',
    icon: 'flame',
  },
];

async function handleLogout() {
  await auth.logout();
  router.replace({ name: 'login' });
}

onMounted(loadOverview);
</script>

<template>
  <div>
    <PageHeader
      title="Administrator"
      subtitle="Ringkasan data dan pintasan pengelolaan fasilitas, material, dan pengguna."
    >
      <template #actions>
        <span class="badge badge-muted">
          <AppIcon name="user" :size="13" />
          {{ auth.admin?.email }}
        </span>
        <button type="button" class="btn btn-secondary btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="14" />
          Keluar
        </button>
      </template>
    </PageHeader>

    <div class="mb-5 flex items-start gap-3 rounded-card border border-eco-100 bg-eco-100/50 p-4">
      <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paper text-eco-500">
        <AppIcon name="check" :size="18" />
      </div>
      <div>
        <p class="text-[12.5px] font-semibold text-navy-700">Sesi administrator aktif</p>
        <p class="mt-1 text-[12px] leading-relaxed text-soft">
          Perubahan langsung tersimpan ke database dan memerlukan sesi yang masih berlaku.
        </p>
      </div>
    </div>

    <AsyncState
      :loading="overviewLoading"
      :error="overviewError"
      loading-text="Memuat ringkasan data..."
      @retry="loadOverview"
    >
      <div v-if="overview" class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Fasilitas" :value="formatNumber(overview.facilities.total)" icon="building" tone="brand" />
        <StatCard label="Kelas sampah" :value="formatNumber(overview.waste_classes.total)" icon="layers" tone="eco" />
        <StatCard label="Harga tercatat" :value="formatNumber(overview.prices.total)" :hint="`${formatNumber(overview.prices.verified)} terverifikasi`" icon="money" tone="warn" />
        <StatCard label="Laporan deteksi" :value="formatNumber(overview.detections.total)" icon="detect" tone="info" />
      </div>

      <div v-if="overview" class="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div class="card xl:col-span-1">
          <div class="card-head">
            <div>
              <h2 class="card-title">Kualitas data</h2>
              <p class="card-sub">Angka agregat dari database.</p>
            </div>
          </div>
          <div class="card-body">
            <dl class="space-y-3">
              <div v-for="item in coverage" :key="item.label" class="flex items-center justify-between gap-3 border-b border-line pb-2.5 last:border-0 last:pb-0">
                <dt class="text-[12px] text-soft">{{ item.label }}</dt>
                <dd class="text-[12.5px] font-semibold text-navy-700">{{ item.value }}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div class="card xl:col-span-2">
          <div class="card-head">
            <div>
              <h2 class="card-title">Pintasan</h2>
              <p class="card-sub">Pilih area pengelolaan yang ingin dibuka.</p>
            </div>
          </div>
          <div class="card-body">
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <RouterLink
                v-for="shortcut in shortcuts"
                :key="shortcut.name"
                :to="{ name: shortcut.name }"
                class="group flex items-start gap-3 rounded-xl border border-line p-4 transition hover:border-brand-400 hover:bg-canvas"
              >
                <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500">
                  <AppIcon :name="shortcut.icon" :size="17" />
                </span>
                <span class="min-w-0">
                  <span class="flex items-center gap-1 text-[13px] font-semibold text-navy-700">
                    {{ shortcut.label }}
                    <AppIcon name="chevronRight" :size="13" class="text-muted transition group-hover:translate-x-0.5" />
                  </span>
                  <span class="mt-1 block text-[11.5px] leading-relaxed text-soft">{{ shortcut.description }}</span>
                </span>
              </RouterLink>
            </div>
          </div>
        </div>
      </div>
    </AsyncState>
  </div>
</template>
