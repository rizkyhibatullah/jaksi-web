<script setup>
import { useRouter } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import AdminPemodelanPanel from '../components/kebakaran/AdminPemodelanPanel.vue';
import { useAuthStore } from '../stores/auth.js';

const router = useRouter();
const auth = useAuthStore();

function handleSessionExpired() {
  auth.clearSession();
  router.replace({ name: 'login' });
}
</script>

<template>
  <div>
    <PageHeader
      title="Pemodelan Kebakaran"
      subtitle="Perbarui klaster hotspot, risiko kelurahan, cakupan hidran, dan usulan hidran baru."
    >
      <template #actions>
        <RouterLink :to="{ name: 'adminKebakaranKejadian' }" class="btn btn-secondary btn-sm">
          <AppIcon name="alert" :size="14" />
          Input kejadian
        </RouterLink>
        <RouterLink :to="{ name: 'kebakaran' }" class="btn btn-secondary btn-sm">
          <AppIcon name="map" :size="14" />
          Lihat peta
        </RouterLink>
      </template>
    </PageHeader>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div class="xl:col-span-2">
        <AdminPemodelanPanel @session-expired="handleSessionExpired" />
      </div>

      <div class="card h-fit">
        <div class="card-head">
          <div>
            <h2 class="card-title">Kapan perlu dijalankan?</h2>
            <p class="card-sub">Pemodelan tidak berjalan otomatis pada setiap request baca.</p>
          </div>
          <AppIcon name="info" :size="18" class="text-brand-500" />
        </div>
        <div class="card-body space-y-4 text-[12px] leading-relaxed text-soft">
          <div class="flex gap-3">
            <AppIcon name="check" :size="15" class="mt-0.5 shrink-0 text-eco-500" />
            <p>Setelah ada kejadian kebakaran baru dari halaman input kejadian.</p>
          </div>
          <div class="flex gap-3">
            <AppIcon name="check" :size="15" class="mt-0.5 shrink-0 text-eco-500" />
            <p>Setelah kondisi atau akses jalan hidran presisi diperbarui.</p>
          </div>
          <div class="flex gap-3">
            <AppIcon name="check" :size="15" class="mt-0.5 shrink-0 text-eco-500" />
            <p>Ketika hasil peta, prioritas kelurahan, atau usulan hidran perlu disegarkan.</p>
          </div>
          <p class="rounded-xl border border-line bg-canvas p-3 text-[11px] text-muted">
            Pemodelan membutuhkan Python dan dependensi `kebakaran-model`. Bila proses gagal, data lama tetap dipakai dan log kegagalan ditampilkan pada panel status.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
