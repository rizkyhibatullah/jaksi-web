<script setup>
import AppIcon from './AppIcon.vue';

defineProps({
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
  empty: { type: Boolean, default: false },
  emptyText: { type: String, default: 'Belum ada data untuk ditampilkan.' },
  emptyTitle: { type: String, default: 'Data kosong' },
  loadingText: { type: String, default: 'Memuat data...' },
  errorTitle: { type: String, default: 'Data gagal dimuat' },
});

defineEmits(['retry']);
</script>

<template>
  <div v-if="loading" class="card space-y-4 p-6" aria-busy="true">
    <div class="h-4 w-1/3 animate-pulse rounded-full bg-brand-50"></div>
    <div class="h-3 w-2/3 animate-pulse rounded-full bg-brand-50"></div>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div class="h-20 animate-pulse rounded-xl bg-brand-50"></div>
      <div class="h-20 animate-pulse rounded-xl bg-brand-50"></div>
      <div class="h-20 animate-pulse rounded-xl bg-brand-50"></div>
    </div>
    <p class="sr-only">{{ loadingText }}</p>
  </div>

  <div v-else-if="error" class="card px-6 py-10 text-center">
    <div class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-danger-100 text-danger-500">
      <AppIcon name="alert" :size="20" />
    </div>
    <p class="text-sm font-semibold text-navy-700">{{ errorTitle }}</p>
    <p class="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-soft">{{ error.message }}</p>
    <button type="button" class="btn btn-secondary btn-sm mt-4" @click="$emit('retry')">
      <AppIcon name="reset" :size="14" />
      Coba lagi
    </button>
  </div>

  <div v-else-if="empty" class="card px-6 py-12 text-center">
    <div class="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-soft">
      <AppIcon name="info" :size="20" />
    </div>
    <p class="text-sm font-semibold text-navy-700">{{ emptyTitle }}</p>
    <p class="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-soft">{{ emptyText }}</p>
    <slot name="empty-action" />
  </div>

  <slot v-else />
</template>