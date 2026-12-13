<script setup>
import { onMounted } from 'vue';
import LandingHero from '../components/landing/LandingHero.vue';
import LandingStats from '../components/landing/LandingStats.vue';
import ServiceGrid from '../components/landing/ServiceGrid.vue';
import WasteBankBand from '../components/landing/WasteBankBand.vue';
import PriceBoard from '../components/landing/PriceBoard.vue';
import DetectionSpotlight from '../components/landing/DetectionSpotlight.vue';
import FireReadinessBand from '../components/landing/FireReadinessBand.vue';
import DataTransparency from '../components/landing/DataTransparency.vue';
import LandingFaq from '../components/landing/LandingFaq.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import { useAsync } from '../composables/useAsync.js';
import { getOverview } from '../api/stats.js';
import { getBoundaries, getFacilitiesGeoJson } from '../api/gis.js';
import { listWasteClasses } from '../api/wasteClasses.js';
import { listWastePriceNews } from '../api/wastePrices.js';
import { getRingkasanKebakaran } from '../api/kebakaran.js';

const {
  data: overview,
  error: overviewError,
  loading: overviewLoading,
  run: loadOverview,
} = useAsync(getOverview);

const {
  data: geo,
  error: geoError,
  loading: geoLoading,
  run: loadGeo,
} = useAsync(async () => {
  const facilities = await getFacilitiesGeoJson();

  return {
    facilities: facilities.features.map((feature) => ({
      ...feature.properties,
      latitude: feature.geometry.coordinates[1],
      longitude: feature.geometry.coordinates[0],
    })),
  };
});

const {
  data: boundaries,
  error: boundariesError,
  loading: boundariesLoading,
  run: loadBoundaries,
} = useAsync(() => getBoundaries({ simplify: 40 }));

function reloadHero() {
  loadGeo();
  loadBoundaries();
}

const {
  data: wasteClasses,
  error: classesError,
  loading: classesLoading,
  run: loadWasteClasses,
} = useAsync(listWasteClasses);

const {
  data: fireSummary,
  error: fireError,
  loading: fireLoading,
  run: loadFireSummary,
} = useAsync(getRingkasanKebakaran);

const {
  data: priceNews,
  error: priceNewsError,
  loading: priceNewsLoading,
  run: loadPriceNews,
} = useAsync(() => listWastePriceNews({ limit: 20 }));

onMounted(() => {
  loadOverview();
  loadGeo();
  loadBoundaries();
  loadWasteClasses();
  loadFireSummary();
  loadPriceNews();
});
</script>

<template>
  <div>
    <LandingHero
      :facilities="geo?.facilities ?? []"
      :boundaries="boundaries"
      :loading="geoLoading"
      :error="geoError"
      :boundaries-loading="boundariesLoading"
      :boundaries-error="boundariesError"
      @retry="reloadHero"
    />

    <LandingStats
      :overview="overview"
      :loading="overviewLoading"
      :error="overviewError"
      @retry="loadOverview"
    />

    <ServiceGrid />

    <WasteBankBand />

    <PriceBoard
      :items="priceNews ?? []"
      :loading="priceNewsLoading"
      :error="priceNewsError"
      @retry="loadPriceNews"
    />

    <DetectionSpotlight
      :classes="wasteClasses ?? []"
      :loading="classesLoading"
      :error="classesError"
      @retry="loadWasteClasses"
    />

    <FireReadinessBand
      :summary="fireSummary"
      :loading="fireLoading"
      :error="fireError"
      @retry="loadFireSummary"
    />

    <DataTransparency />

    <LandingFaq />

    <section class="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div v-reveal class="relative overflow-hidden rounded-[22px] bg-brand-600 px-7 py-10 sm:px-12 sm:py-14">
        <div
          class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,253,248,0.10),transparent_55%)]"
          aria-hidden="true"
        ></div>
        <div class="relative lg:flex lg:items-end lg:justify-between lg:gap-12">
          <div>
            <h2 class="max-w-xl font-serif text-[32px] leading-tight tracking-tight text-white sm:text-[42px]">
              Mulai dari satu foto.
            </h2>
            <p class="mt-2 max-w-md text-[13px] leading-relaxed text-white/70">
              Unggah foto sampah dan lihat jenis yang dikenali. Tanpa akun.
            </p>
          </div>
          <div class="mt-6 flex flex-wrap items-center gap-4 lg:mt-0 lg:shrink-0">
            <RouterLink
              :to="{ name: 'deteksi' }"
              class="btn bg-paper text-brand-600 hover:bg-brand-50"
            >
              Mulai deteksi
              <AppIcon name="chevronRight" :size="14" />
            </RouterLink>
            <RouterLink
              :to="{ name: 'register' }"
              class="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white/70 transition hover:text-white"
            >
              Daftar nasabah
              <AppIcon name="chevronRight" :size="13" />
            </RouterLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>