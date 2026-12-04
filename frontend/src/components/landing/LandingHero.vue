<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import LeafletMap from '../map/LeafletMap.vue';

const props = defineProps({
  facilities: { type: Array, default: () => [] },
  boundaries: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
});

defineEmits(['retry']);

const hasPoints = computed(() => props.facilities.length > 0);
const showMap = computed(() => !props.loading && !props.error && hasPoints.value);

const boundaryStyle = {
  color: '#2f5540',
  weight: 1.2,
  opacity: 0.5,
  fillColor: '#3f7a52',
  fillOpacity: 0.07,
};

const legend = [
  { label: 'BSU', dot: 'bg-brand-500' },
  { label: 'BSI', dot: 'bg-eco-500' },
  { label: 'TPS3R', dot: 'bg-warn-500' },
];
</script>

<template>
  <section class="border-b border-line">
    <div class="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:grid-cols-[1.06fr_0.94fr] lg:gap-16 lg:px-8 lg:pb-20 lg:pt-20">
      <div>
        <p class="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          <span class="h-px w-7 bg-brand-300" aria-hidden="true"></span>
          Jakarta Barat
        </p>

        <h1 class="mt-5 font-serif text-[34px] leading-[1.04] tracking-tight text-navy-700 sm:text-[46px] lg:text-[54px]">
          <span class="block">Kenali sampah Anda.</span>
          <span class="block text-brand-500">Temukan fasilitasnya.</span>
        </h1>

        <p class="mt-5 max-w-lg text-[14px] leading-relaxed text-soft sm:text-[15px]">
          Deteksi jenis sampah dari foto, cari bank sampah atau TPS3R terdekat, dan pantau risiko kebakaran serta banjir per kelurahan.
        </p>

        <div class="mt-7 flex flex-wrap gap-3">
          <RouterLink :to="{ name: 'deteksi' }" class="btn btn-primary">
            <AppIcon name="camera" :size="16" />
            Mulai deteksi
          </RouterLink>
          <RouterLink :to="{ name: 'peta' }" class="btn btn-secondary">
            <AppIcon name="map" :size="16" />
            Jelajahi peta
          </RouterLink>
        </div>
      </div>

      <div class="hero-map relative z-0 isolate">
        <div
          v-if="loading"
          class="flex h-[360px] items-center justify-center rounded-card border border-line bg-canvas sm:h-[400px]"
          aria-hidden="true"
        >
          <span class="h-7 w-7 animate-spin rounded-full border-[3px] border-line border-t-brand-400"></span>
        </div>

        <div
          v-else-if="!showMap"
          class="flex h-[360px] flex-col items-center justify-center gap-3 rounded-card border border-line bg-canvas px-6 text-center sm:h-[400px]"
        >
          <AppIcon name="map" :size="22" class="text-muted" />
          <p class="max-w-xs text-[12.5px] leading-relaxed text-soft">
            Pratinjau peta belum tersedia. Anda tetap bisa membuka peta fasilitas.
          </p>
          <div class="flex flex-wrap justify-center gap-2">
            <RouterLink :to="{ name: 'peta' }" class="btn btn-secondary btn-sm">Buka peta</RouterLink>
            <button v-if="error" type="button" class="btn btn-ghost btn-sm" @click="$emit('retry')">Coba lagi</button>
          </div>
        </div>

        <template v-else>
          <LeafletMap
            :facilities="facilities"
            :boundaries="boundaries"
            :boundary-style="boundaryStyle"
            :center="[-6.17, 106.75]"
            :zoom="11"
            :fit-facilities="false"
            :interactive="false"
            dot-markers
            height-class="h-[360px] sm:h-[400px]"
          />

          <span
            class="pointer-events-none absolute inset-0 z-[850] rounded-card shadow-[inset_0_0_80px_rgba(32,57,43,0.12)]"
            aria-hidden="true"
          ></span>

          <span class="pointer-events-none absolute left-3 top-3 z-[900] inline-flex items-center gap-1.5 rounded-md border border-line bg-paper/95 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted shadow-soft">
            <span class="h-1.5 w-1.5 rounded-full bg-eco-500" aria-hidden="true"></span>
            Peta fasilitas
          </span>

          <div class="pointer-events-none absolute bottom-3 left-3 z-[900] flex items-center gap-3 rounded-md border border-line bg-paper/95 px-2.5 py-1.5 shadow-soft">
            <span v-for="item in legend" :key="item.label" class="inline-flex items-center gap-1.5 text-[10px] text-soft">
              <span class="h-2 w-2 rounded-full" :class="item.dot" aria-hidden="true"></span>
              {{ item.label }}
            </span>
          </div>

          <RouterLink
            :to="{ name: 'peta' }"
            class="absolute bottom-3 right-3 z-[900] inline-flex items-center gap-1 rounded-md border border-line bg-paper/95 px-2.5 py-1.5 text-[11px] font-semibold text-brand-500 shadow-soft transition hover:bg-paper"
          >
            Buka peta
            <AppIcon name="chevronRight" :size="12" />
          </RouterLink>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-map :deep(.leaflet-tile) {
  filter: grayscale(0.5) sepia(0.15) saturate(0.75) brightness(1.02) contrast(0.98);
}
</style>
