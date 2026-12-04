<script setup>
import { computed, onMounted, provide } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import { useAuthStore } from '../stores/auth.js';
import { createNasabahAccount, NASABAH_ACCOUNT_KEY } from '../composables/useNasabahAccount.js';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const account = createNasabahAccount();

provide(NASABAH_ACCOUNT_KEY, account);

const title = computed(() => route.meta.title ?? 'Tabungan Sampah');
const subtitle = computed(() => route.meta.subtitle ?? '');
const showStatusBanner = computed(
  () => account.state.dashboard && account.state.dashboard.profile.status !== 'active',
);

onMounted(account.loadDashboard);

async function handleLogout() {
  await auth.logout();
  router.replace({ name: 'login' });
}
</script>

<template>
  <div>
    <PageHeader :title="title" :subtitle="subtitle">
      <template #actions>
        <RouterLink :to="{ name: 'changePassword' }" class="btn btn-secondary btn-sm">
          <AppIcon name="lock" :size="14" />
          Ganti password
        </RouterLink>
        <button type="button" class="btn btn-secondary btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="14" />
          Keluar
        </button>
      </template>
    </PageHeader>

    <div v-if="account.state.loading" class="card px-6 py-12 text-center text-[13px] text-soft">
      Memuat data tabungan...
    </div>

    <div v-else-if="account.state.error" class="card px-6 py-10 text-center">
      <p class="text-sm font-semibold text-navy-700">Data gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ account.state.error.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="account.loadDashboard">
        Coba lagi
      </button>
    </div>

    <template v-else>
      <div
        v-if="showStatusBanner"
        class="mb-5 flex items-start gap-3 rounded-card border border-warn-100 bg-warn-100/50 p-4"
      >
        <AppIcon name="alert" :size="18" class="mt-0.5 shrink-0 text-warn-500" />
        <div>
          <p class="text-[12.5px] font-semibold text-navy-700">{{ account.statusMeta.label }}</p>
          <p class="mt-1 text-[12px] leading-relaxed text-soft">
            Akun Anda belum dapat melakukan transaksi. Hubungi pengelola unit RT/RW untuk
            verifikasi.
          </p>
        </div>
      </div>

      <RouterView />
    </template>
  </div>
</template>
