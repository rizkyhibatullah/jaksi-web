import { createRouter, createWebHistory } from 'vue-router';
import { homeRouteName, useAuthStore } from '../stores/auth.js';

const routes = [
  {
    path: '/',
    name: 'landing',
    component: () => import('../views/LandingView.vue'),
    meta: { title: 'Jakarta Siaga', layout: 'public' },
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('../views/DashboardView.vue'),
    meta: { title: 'Dashboard', breadcrumb: ['Beranda', 'Dashboard'] },
  },
  {
    path: '/deteksi',
    name: 'deteksi',
    component: () => import('../views/DetectionView.vue'),
    meta: { title: 'Deteksi Sampah', breadcrumb: ['Beranda', 'Deteksi Sampah'] },
  },
  {
    path: '/pemilahan',
    name: 'pemilahan',
    component: () => import('../views/SortingView.vue'),
    meta: { title: 'Rekomendasi Pemilahan', breadcrumb: ['Beranda', 'Rekomendasi Pemilahan'] },
  },
  {
    path: '/estimasi',
    name: 'estimasi',
    component: () => import('../views/EstimationView.vue'),
    meta: { title: 'Estimasi Nilai Ekonomi', breadcrumb: ['Beranda', 'Estimasi Nilai Ekonomi'] },
  },
  {
    path: '/peta',
    name: 'peta',
    component: () => import('../views/MapView.vue'),
    meta: { title: 'Peta Fasilitas', breadcrumb: ['Beranda', 'Peta Fasilitas'] },
  },
  {
    path: '/rekomendasi',
    name: 'rekomendasi',
    component: () => import('../views/RecommendationView.vue'),
    meta: { title: 'Rekomendasi Fasilitas', breadcrumb: ['Beranda', 'Rekomendasi Fasilitas'] },
  },
  {
    path: '/kebakaran',
    name: 'kebakaran',
    component: () => import('../views/KebakaranView.vue'),
    meta: { title: 'Pencegahan Kebakaran', breadcrumb: ['Beranda', 'Pencegahan Kebakaran'] },
  },
  {
    path: '/banjir',
    name: 'banjir',
    component: () => import('../views/FloodView.vue'),
    meta: { title: 'Banjir Berulang', breadcrumb: ['Beranda', 'Banjir Berulang'] },
  },
  {
    path: '/info-harga',
    name: 'priceNews',
    component: () => import('../views/PriceNewsView.vue'),
    meta: { title: 'Info Harga Sampah', breadcrumb: ['Beranda', 'Info Harga Sampah'] },
  },
  {
    path: '/masuk',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: 'Masuk', layout: 'public', guestOnly: true },
  },
  {
    path: '/daftar',
    name: 'register',
    component: () => import('../views/RegisterView.vue'),
    meta: { title: 'Daftar Nasabah', layout: 'public', guestOnly: true },
  },
  {
    path: '/ganti-password',
    name: 'changePassword',
    component: () => import('../views/ChangePasswordView.vue'),
    meta: {
      title: 'Ganti Password',
      layout: 'public',
      requiresAuth: true,
      breadcrumb: ['Beranda', 'Ganti Password'],
    },
  },
  {
    path: '/nasabah',
    component: () => import('../views/NasabahLayoutView.vue'),
    meta: {
      requiresAuth: true,
      roles: ['nasabah'],
    },
    children: [
      {
        path: '',
        name: 'nasabah',
        component: () => import('../views/NasabahSummaryView.vue'),
        meta: {
          title: 'Tabungan Sampah',
          subtitle: 'Saldo, data keanggotaan, dan rekening pencairan Anda.',
          breadcrumb: ['Beranda', 'Tabungan Sampah'],
        },
      },
      {
        path: 'setoran',
        name: 'nasabahDeposits',
        component: () => import('../views/NasabahDepositsView.vue'),
        meta: {
          title: 'Riwayat Setoran',
          subtitle: 'Setoran sampah yang tercatat pada akun Anda.',
          breadcrumb: ['Beranda', 'Tabungan Sampah', 'Setoran'],
        },
      },
      {
        path: 'pencairan',
        name: 'nasabahWithdrawals',
        component: () => import('../views/NasabahWithdrawalsView.vue'),
        meta: {
          title: 'Pencairan Saldo',
          subtitle: 'Ajukan pencairan dan pantau status pemrosesannya.',
          breadcrumb: ['Beranda', 'Tabungan Sampah', 'Pencairan'],
        },
      },
      {
        path: 'reward',
        name: 'nasabahRewards',
        component: () => import('../views/NasabahRewardsView.vue'),
        meta: {
          title: 'Reward Nasabah',
          subtitle: 'Tukar poin margin dengan reward dan pantau statusnya.',
          breadcrumb: ['Beranda', 'Tabungan Sampah', 'Reward'],
        },
      },
    ],
  },
  {
    path: '/pengelola',
    component: () => import('../views/ManagerLayoutView.vue'),
    meta: {
      requiresAuth: true,
      roles: ['unit_manager'],
    },
    children: [
      {
        path: '',
        name: 'pengelola',
        component: () => import('../views/ManagerSummaryView.vue'),
        meta: {
          title: 'Unit Pengelola',
          subtitle: 'Ringkasan operasional unit RT/RW.',
          breadcrumb: ['Beranda', 'Unit Pengelola'],
        },
      },
      {
        path: 'nasabah',
        name: 'managerNasabah',
        component: () => import('../views/ManagerNasabahView.vue'),
        meta: {
          title: 'Nasabah Unit',
          subtitle: 'Kelola warga pada unit RT/RW Anda.',
          breadcrumb: ['Beranda', 'Unit Pengelola', 'Nasabah'],
        },
      },
      {
        path: 'setoran',
        name: 'managerDeposits',
        component: () => import('../views/ManagerDepositsView.vue'),
        meta: {
          title: 'Setoran Sampah',
          subtitle: 'Catat setoran manual atau impor massal CSV.',
          breadcrumb: ['Beranda', 'Unit Pengelola', 'Setoran'],
        },
      },
      {
        path: 'pencairan',
        name: 'managerWithdrawals',
        component: () => import('../views/ManagerWithdrawalsView.vue'),
        meta: {
          title: 'Pencairan Saldo',
          subtitle: 'Proses pengajuan pencairan dan unggah bukti transfer.',
          breadcrumb: ['Beranda', 'Unit Pengelola', 'Pencairan'],
        },
      },
      {
        path: 'laporan',
        name: 'managerReports',
        component: () => import('../views/ManagerReportsView.vue'),
        meta: {
          title: 'Laporan Unit',
          subtitle: 'Rekap transaksi dan ekspor CSV unit.',
          breadcrumb: ['Beranda', 'Unit Pengelola', 'Laporan'],
        },
      },
      {
        path: 'margin',
        name: 'managerMargin',
        component: () => import('../views/ManagerMarginView.vue'),
        meta: {
          title: 'Margin Harga',
          subtitle: 'Perbandingan harga beli dan harga jual unit.',
          breadcrumb: ['Beranda', 'Unit Pengelola', 'Margin Harga'],
        },
      },
    ],
  },
  {
    path: '/admin/pengguna',
    name: 'adminUsers',
    component: () => import('../views/AdminUsersView.vue'),
    meta: {
      title: 'Pengguna',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Pengguna'],
    },
  },
  {
    path: '/admin/unit',
    name: 'adminUnits',
    component: () => import('../views/AdminUnitsView.vue'),
    meta: {
      title: 'Unit RT/RW',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Unit RT/RW'],
    },
  },
  {
    path: '/admin/transaksi',
    name: 'adminTransactions',
    component: () => import('../views/AdminTransactionsView.vue'),
    meta: {
      title: 'Pengawasan Transaksi',
      requiresAuth: true,
      roles: ['super_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Transaksi'],
    },
  },
  {
    path: '/admin/email',
    name: 'adminEmails',
    component: () => import('../views/AdminEmailView.vue'),
    meta: {
      title: 'Email Notifikasi',
      requiresAuth: true,
      roles: ['super_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Email Notifikasi'],
    },
  },
  {
    path: '/admin/audit',
    name: 'adminAudit',
    component: () => import('../views/AdminAuditView.vue'),
    meta: {
      title: 'Audit Log',
      requiresAuth: true,
      roles: ['super_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Audit Log'],
    },
  },
  {
    path: '/admin/kebakaran',
    name: 'adminKebakaran',
    component: () => import('../views/AdminKebakaranView.vue'),
    meta: {
      title: 'Hidran Kebakaran',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Kebakaran', 'Hidran'],
    },
  },
  {
    path: '/admin/kebakaran/kejadian',
    name: 'adminKebakaranKejadian',
    component: () => import('../views/AdminKejadianKebakaranView.vue'),
    meta: {
      title: 'Input Kejadian Kebakaran',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Kebakaran', 'Input Kejadian'],
    },
  },
  {
    path: '/admin/kebakaran/pemodelan',
    name: 'adminKebakaranPemodelan',
    component: () => import('../views/AdminPemodelanKebakaranView.vue'),
    meta: {
      title: 'Pemodelan Kebakaran',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Kebakaran', 'Pemodelan'],
    },
  },
  {
    path: '/admin/fasilitas',
    name: 'adminFacilities',
    component: () => import('../views/AdminFacilitiesView.vue'),
    meta: {
      title: 'Daftar Fasilitas',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Fasilitas'],
    },
  },
  {
    path: '/admin/fasilitas/:id/verifikasi',
    name: 'adminFacilityVerification',
    component: () => import('../views/AdminFacilityVerificationView.vue'),
    meta: {
      title: 'Verifikasi Fasilitas',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Fasilitas', 'Verifikasi'],
    },
  },
  {
    path: '/admin/taksonomi',
    name: 'adminTaxonomy',
    component: () => import('../views/AdminTaxonomyView.vue'),
    meta: {
      title: 'Pemetaan Material',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Pemetaan Material'],
    },
  },
  {
    path: '/admin/harga-sampah',
    name: 'adminWastePrices',
    component: () => import('../views/AdminWastePricesView.vue'),
    meta: {
      title: 'Harga Acuan Sampah',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Harga Acuan Sampah'],
    },
  },
  {
    path: '/admin/margin',
    name: 'adminMargin',
    component: () => import('../views/AdminMarginView.vue'),
    meta: {
      title: 'Margin Harga Beli vs Jual',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Margin Harga'],
    },
  },
  {
    path: '/admin/reward',
    name: 'adminReward',
    component: () => import('../views/AdminRewardsView.vue'),
    meta: {
      title: 'Reward Nasabah',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator', 'Reward Nasabah'],
    },
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../views/AdminView.vue'),
    meta: {
      title: 'Administrator',
      requiresAuth: true,
      roles: ['super_admin', 'module_admin'],
      breadcrumb: ['Beranda', 'Administrator'],
    },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'notFound',
    component: () => import('../views/NotFoundView.vue'),
    meta: { title: 'Halaman Tidak Ditemukan', layout: 'public' },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    if (to.hash) {
      return { el: to.hash, top: 88, behavior: 'smooth' };
    }
    return { top: 0 };
  },
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();

  if (!auth.checked) {
    await auth.fetchCurrentUser();
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    if (auth.mustChangePassword) {
      return { name: 'changePassword' };
    }
    return { name: homeRouteName(auth.role) };
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }

  if (to.meta.roles && !to.meta.roles.includes(auth.role)) {
    return { name: homeRouteName(auth.role) };
  }

  if (auth.isAuthenticated && auth.mustChangePassword && to.name !== 'changePassword') {
    return { name: 'changePassword' };
  }

  return true;
});

router.afterEach((to) => {
  document.title = `${to.meta.title ?? 'Jakarta Siaga'} · JAKSI`;
});

export default router;
