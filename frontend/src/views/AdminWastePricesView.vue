<script setup>
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import AdminWastePricesPanel from '../components/admin/AdminWastePricesPanel.vue';
import { useAuthStore } from '../stores/auth.js';

const router = useRouter();
const auth = useAuthStore();

async function handleLogout() {
  await auth.logout();
  router.replace({ name: 'login' });
}

function handleSessionExpired() {
  auth.clearSession();
  router.replace({ name: 'login' });
}
</script>

<template>
  <div>
    <PageHeader
      title="Harga Acuan Sampah"
      subtitle="Kelola harga bank sampah per material dan kondisi. Setiap perubahan dicatat sebagai versi baru."
    >
      <template #actions>
        <RouterLink :to="{ name: 'adminMargin' }" class="btn btn-secondary btn-sm">
          <AppIcon name="chart" :size="14" />
          Margin Harga
        </RouterLink>
        <RouterLink :to="{ name: 'admin' }" class="btn btn-secondary btn-sm">
          <AppIcon name="dashboard" :size="14" />
          Ringkasan
        </RouterLink>
        <button type="button" class="btn btn-secondary btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="14" />
          Keluar
        </button>
      </template>
    </PageHeader>

    <AdminWastePricesPanel @session-expired="handleSessionExpired" />
  </div>
</template>
