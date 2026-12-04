<script setup>
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import WastePriceMarginPanel from '../components/admin/WastePriceMarginPanel.vue';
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
      title="Margin Harga Beli vs Jual"
      subtitle="Bandingkan harga beli nasabah dengan harga jual offtaker, pantau margin terealisasi, dan kelola harga jual."
    >
      <template #actions>
        <RouterLink :to="{ name: 'adminWastePrices' }" class="btn btn-secondary btn-sm">
          <AppIcon name="money" :size="14" />
          Harga Beli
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

    <WastePriceMarginPanel scope="admin" @session-expired="handleSessionExpired" />
  </div>
</template>
