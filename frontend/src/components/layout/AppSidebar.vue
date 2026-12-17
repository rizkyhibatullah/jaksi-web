<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import AppIcon from '../ui/AppIcon.vue';
import BrandMark from './BrandMark.vue';
import { useAuthStore } from '../../stores/auth.js';

defineProps({
  open: { type: Boolean, default: false },
  collapsed: { type: Boolean, default: false },
});
defineEmits(['close', 'toggle-collapse']);

const router = useRouter();
const auth = useAuthStore();

const groups = computed(() => {
  if (!auth.isAuthenticated) {
    return [
      {
        label: 'Ringkasan',
        items: [{ name: 'dashboard', label: 'Dashboard', icon: 'dashboard' }],
      },
      {
        label: 'Layanan',
        items: [
          { name: 'deteksi', label: 'Deteksi Sampah', icon: 'detect' },
          { name: 'pemilahan', label: 'Panduan Pemilahan', icon: 'sort' },
          { name: 'estimasi', label: 'Estimasi Nilai', icon: 'calc' },
          { name: 'priceNews', label: 'Info Harga', icon: 'money' },
        ],
      },
      {
        label: 'Fasilitas',
        items: [
          { name: 'peta', label: 'Peta Fasilitas', icon: 'map' },
          { name: 'rekomendasi', label: 'Rekomendasi Fasilitas', icon: 'route' },
        ],
      },
      {
        label: 'Kebencanaan',
        items: [
          { name: 'kebakaran', label: 'Pencegahan Kebakaran', icon: 'flame' },
          { name: 'banjir', label: 'Banjir Berulang', icon: 'droplet' },
        ],
      },
      {
        label: 'Akun',
        items: [
          { name: 'login', label: 'Masuk', icon: 'lock' },
          { name: 'register', label: 'Daftar Nasabah', icon: 'user' },
        ],
      },
    ];
  }

  if (auth.isNasabah) {
    return [
      {
        label: 'Tabungan',
        items: [
          { name: 'nasabah', label: 'Ringkasan', icon: 'dashboard' },
          { name: 'nasabahDeposits', label: 'Setoran', icon: 'layers' },
          { name: 'nasabahWithdrawals', label: 'Pencairan', icon: 'money' },
          { name: 'nasabahRewards', label: 'Reward', icon: 'medal' },
        ],
      },
      {
        label: 'Edukasi',
        items: [
          { name: 'deteksi', label: 'Deteksi Sampah', icon: 'detect' },
          { name: 'pemilahan', label: 'Panduan Pemilahan', icon: 'sort' },
          { name: 'priceNews', label: 'Info Harga', icon: 'money' },
        ],
      },
    ];
  }

  if (auth.isUnitManager) {
    return [
      {
        label: 'Unit Saya',
        items: [
          { name: 'pengelola', label: 'Ringkasan', icon: 'dashboard' },
          { name: 'managerNasabah', label: 'Nasabah', icon: 'user' },
          { name: 'managerDeposits', label: 'Setoran', icon: 'layers' },
          { name: 'managerWithdrawals', label: 'Pencairan', icon: 'money' },
          { name: 'managerReports', label: 'Laporan', icon: 'chart' },
          { name: 'managerMargin', label: 'Margin Harga', icon: 'chart' },
          { name: 'priceNews', label: 'Info Harga', icon: 'money' },
        ],
      },
    ];
  }

  if (auth.isAdmin) {
    const items = [
      {
        label: 'Ringkasan',
        items: [
          { name: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
          { name: 'admin', label: 'Administrator', icon: 'admin' },
        ],
      },
      {
        label: 'Data Fasilitas',
        items: [
          { name: 'adminFacilities', label: 'Daftar Fasilitas', icon: 'building' },
          { name: 'adminTaxonomy', label: 'Pemetaan Material', icon: 'layers' },
          { name: 'peta', label: 'Peta Fasilitas', icon: 'map' },
          { name: 'rekomendasi', label: 'Rekomendasi Fasilitas', icon: 'route' },
        ],
      },
      {
        label: 'Kebencanaan',
        items: [
          { name: 'adminKebakaran', label: 'Hidran Kebakaran', icon: 'flame' },
          { name: 'adminKebakaranKejadian', label: 'Input Kejadian', icon: 'alert' },
          { name: 'adminKebakaranPemodelan', label: 'Pemodelan Kebakaran', icon: 'reset' },
        ],
      },
      {
        label: 'Bank Sampah',
        items: [
          { name: 'adminWastePrices', label: 'Harga Acuan', icon: 'money' },
          { name: 'adminMargin', label: 'Margin Harga', icon: 'chart' },
          { name: 'adminReward', label: 'Reward Nasabah', icon: 'medal' },
          { name: 'priceNews', label: 'Info Harga', icon: 'chart' },
        ],
      },
      {
        label: 'Pengguna & Unit',
        items: [
          { name: 'adminUsers', label: 'Pengguna', icon: 'user' },
          { name: 'adminUnits', label: 'Unit RT/RW', icon: 'building' },
        ],
      },
    ];

    if (auth.role === 'super_admin') {
      items.push({
        label: 'Lingkungan',
        items: [
          { name: 'kebakaran', label: 'Pencegahan Kebakaran', icon: 'flame' },
          { name: 'banjir', label: 'Banjir Berulang', icon: 'droplet' },
        ],
      });
      items.push({
        label: 'Pengawasan',
        items: [
          { name: 'adminTransactions', label: 'Transaksi', icon: 'layers' },
          { name: 'adminEmails', label: 'Email Notifikasi', icon: 'mail' },
          { name: 'adminAudit', label: 'Audit Log', icon: 'database' },
        ],
      });
    }

    return items;
  }

  return [];
});

async function handleLogout() {
  await auth.logout();
  router.push({ name: 'login' });
}
</script>

<template>
  <aside
    class="fixed inset-y-0 left-0 z-50 flex h-full w-[272px] flex-col overflow-y-auto bg-brand-600 text-white transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0"
    :class="[open ? 'translate-x-0' : '-translate-x-full', collapsed ? 'lg:w-[76px]' : 'lg:w-[272px]']"
  >
    <div
      class="flex items-center gap-3 border-b border-white/10 px-4 py-4"
      :class="collapsed ? 'lg:flex-col lg:gap-2 lg:py-3' : ''"
    >
      <BrandMark :compact="collapsed" />
      <button
        class="hidden h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#b7c6ba] transition hover:bg-white/10 hover:text-white lg:inline-flex"
        :class="collapsed ? '' : 'ml-auto'"
        :aria-label="collapsed ? 'Perluas sidebar' : 'Ringkas sidebar'"
        :title="collapsed ? 'Perluas sidebar' : 'Ringkas sidebar'"
        @click="$emit('toggle-collapse')"
      >
        <AppIcon :name="collapsed ? 'panelLeftOpen' : 'panelLeftClose'" :size="17" />
      </button>
      <button
        class="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#b7c6ba] transition hover:bg-white/10 hover:text-white lg:hidden"
        aria-label="Tutup menu"
        @click="$emit('close')"
      >
        <AppIcon name="close" :size="16" />
      </button>
    </div>

    <nav class="flex-1 px-3 py-4" :class="collapsed ? 'lg:px-2' : ''">
      <div v-for="group in groups" :key="group.label" class="mb-4" :class="collapsed ? 'lg:mb-2' : ''">
        <div
          class="px-3 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#a9b8ad]"
          :class="collapsed ? 'lg:hidden' : ''"
        >
          {{ group.label }}
        </div>
        <RouterLink
          v-for="item in group.items"
          :key="item.name"
          :to="{ name: item.name }"
          class="nav-item"
          active-class="nav-item-ancestor"
          exact-active-class="router-link-active"
          :class="collapsed ? 'lg:justify-center lg:px-0' : ''"
          :aria-label="item.label"
          :title="collapsed ? item.label : undefined"
          @click="$emit('close')"
        >
          <AppIcon :name="item.icon" :size="18" />
          <span class="truncate" :class="collapsed ? 'lg:hidden' : ''">{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>

    <div class="border-t border-white/10 px-5 py-4" :class="collapsed ? 'lg:px-3 lg:py-3' : ''">
      <div v-if="collapsed" class="hidden justify-center lg:flex" title="Sistem aktif - Jakarta Barat">
        <span class="h-2 w-2 rounded-full bg-eco-500"></span>
      </div>
      <p class="text-[11px] leading-relaxed text-[#a9b8ad]" :class="collapsed ? 'lg:hidden' : ''">
        Data fasilitas, harga, batas wilayah, dan kebencanaan berasal dari sumber terbuka Jakarta Barat.
      </p>
      <button
        v-if="auth.isAuthenticated"
        type="button"
        class="mt-3 inline-flex w-full items-center gap-2 rounded-md px-3 py-2 text-[12px] font-medium text-[#d8e2d9] transition hover:bg-white/10 hover:text-white"
        :class="collapsed ? 'lg:justify-center lg:px-0' : ''"
        @click="handleLogout"
      >
        <AppIcon name="logout" :size="16" />
        <span :class="collapsed ? 'lg:hidden' : ''">Keluar</span>
      </button>
    </div>
  </aside>
</template>