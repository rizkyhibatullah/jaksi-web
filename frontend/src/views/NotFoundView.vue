<script setup>
import AppIcon from '../components/ui/AppIcon.vue';
</script>

<template>
  <div class="flex min-h-[60vh] items-center justify-center">
    <div class="card w-full max-w-md px-6 py-12 text-center">
      <div class="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-500">
        <AppIcon name="alert" :size="22" />
      </div>
      <p class="text-[26px] font-bold text-navy-700">404</p>
      <h1 class="mt-1 text-sm font-semibold text-navy-700">Halaman tidak ditemukan</h1>
      <p class="mx-auto mt-1 max-w-xs text-[12.5px] leading-relaxed text-soft">
        Alamat yang Anda buka tidak tersedia pada aplikasi JAKSI.
      </p>
      <div class="mt-5 flex flex-wrap justify-center gap-2">
        <RouterLink :to="{ name: 'landing' }" class="btn btn-primary">
          <AppIcon name="leaf" :size="15" />
          Kembali ke beranda
        </RouterLink>
        <RouterLink :to="{ name: 'dashboard' }" class="btn btn-secondary">
          <AppIcon name="dashboard" :size="15" />
          Buka dashboard
        </RouterLink>
      </div>
    </div>
  </div>
</template>
