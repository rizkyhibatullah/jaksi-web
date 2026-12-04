<script setup>
import { computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import AdminVerificationPanel from '../components/admin/AdminVerificationPanel.vue';
import { useAuthStore } from '../stores/auth.js';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();

const facilityId = computed(() => Number(route.params.id));
const isValidId = computed(() => Number.isInteger(facilityId.value) && facilityId.value > 0);

function backToFacilities() {
  router.push({ name: 'adminFacilities' });
}

async function handleLogout() {
  await auth.logout();
  router.replace({ name: 'login' });
}

function handleSessionExpired() {
  auth.clearSession();
  router.replace({ name: 'login' });
}

onMounted(() => {
  if (!isValidId.value) {
    backToFacilities();
  }
});
</script>

<template>
  <div>
    <PageHeader
      title="Verifikasi Fasilitas"
      subtitle="Perbarui status operasional, penerimaan material, dan verifikasi harga."
    >
      <template #actions>
        <RouterLink :to="{ name: 'adminFacilities' }" class="btn btn-secondary btn-sm">
          <AppIcon name="reset" :size="14" />
          Daftar fasilitas
        </RouterLink>
        <button type="button" class="btn btn-secondary btn-sm" @click="handleLogout">
          <AppIcon name="logout" :size="14" />
          Keluar
        </button>
      </template>
    </PageHeader>

    <AdminVerificationPanel
      v-if="isValidId"
      :facility-id="facilityId"
      @close="backToFacilities"
      @session-expired="handleSessionExpired"
    />
  </div>
</template>
