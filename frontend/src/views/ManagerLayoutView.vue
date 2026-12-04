<script setup>
import { computed, onMounted, provide } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import { useAuthStore } from '../stores/auth.js';
import { createManagerUnit, MANAGER_UNIT_KEY } from '../composables/useManagerUnit.js';

const auth = useAuthStore();
const route = useRoute();
const router = useRouter();
const manager = createManagerUnit();

provide(MANAGER_UNIT_KEY, manager);

const title = computed(() => route.meta.title ?? 'Unit Pengelola');
const subtitle = computed(() => {
  const base = route.meta.subtitle ?? '';
  const unit = manager.state.unit;
  if (!unit) {
    return base;
  }
  const location = `${unit.name} · ${unit.subdistrict}${unit.rw ? `, RW ${unit.rw}` : ''}${unit.rt ? `, RT ${unit.rt}` : ''}`;
  return base ? `${base} · ${location}` : location;
});

onMounted(() => {
  manager.loadData();
  manager.loadTransactions();
});

function retryLoad() {
  manager.loadData();
  manager.loadTransactions();
}

function openDeposit() {
  manager.openDepositForm();
  router.push({ name: 'managerDeposits' });
}

function openImport() {
  manager.openImportForm();
  router.push({ name: 'managerDeposits' });
}

async function handleLogout() {
  await auth.logout();
  router.replace({ name: 'login' });
}
</script>

<template>
  <div>
    <PageHeader :title="title" :subtitle="subtitle">
      <template #actions>
        <button type="button" class="btn btn-primary btn-sm" @click="openDeposit">
          <AppIcon name="plus" :size="14" />
          Catat setoran
        </button>
        <button type="button" class="btn btn-secondary btn-sm" @click="openImport">
          <AppIcon name="upload" :size="14" />
          Impor CSV
        </button>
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

    <div v-if="manager.state.loading" class="card px-6 py-12 text-center text-[13px] text-soft">
      Memuat data unit...
    </div>

    <div v-else-if="manager.state.error" class="card px-6 py-10 text-center">
      <p class="text-sm font-semibold text-navy-700">Data unit gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ manager.state.error.message }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="retryLoad">
        Coba lagi
      </button>
    </div>

    <RouterView v-else />
  </div>
</template>
