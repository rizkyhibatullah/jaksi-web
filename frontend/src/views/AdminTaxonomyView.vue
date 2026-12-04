<script setup>
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import AdminTaxonomyPanel from '../components/admin/AdminTaxonomyPanel.vue';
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
      title="Pemetaan Material"
      subtitle="Kelola pemetaan material ke kelas sampah serta instruksi pemilahan dan penanganan."
    >
      <template #actions>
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

    <AdminTaxonomyPanel @session-expired="handleSessionExpired" />
  </div>
</template>
