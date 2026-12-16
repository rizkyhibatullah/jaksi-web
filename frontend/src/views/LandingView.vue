<script setup>
import { onMounted } from 'vue';
import LandingHero from '../components/landing/LandingHero.vue';
import LandingStats from '../components/landing/LandingStats.vue';
import ServiceGrid from '../components/landing/ServiceGrid.vue';
import WasteBankBand from '../components/landing/WasteBankBand.vue';
import PriceBoard from '../components/landing/PriceBoard.vue';
import DetectionSpotlight from '../components/landing/DetectionSpotlight.vue';
import HazardReadinessBand from '../components/landing/HazardReadinessBand.vue';
import DataTransparency from '../components/landing/DataTransparency.vue';
import LandingFaq from '../components/landing/LandingFaq.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import { useAsync } from '../composables/useAsync.js';
import { getOverview } from '../api/stats.js';
import { listWasteClasses } from '../api/wasteClasses.js';
import { listWastePriceNews } from '../api/wastePrices.js';
import { getRingkasanKebakaran } from '../api/kebakaran.js';
import { floodData } from '../data/floodData.js';
import { getFloodSummary } from '../utils/flood.js';

const floodSummary = getFloodSummary(floodData);

const {
  data: overview,
  error: overviewError,
  loading: overviewLoading,
  run: loadOverview,
} = useAsync(getOverview);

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
  loadWasteClasses();
  loadFireSummary();
  loadPriceNews();
});
</script>

<template>
  <div>
    <LandingHero
      :overview="overview"
      :overview-loading="overviewLoading"
      :overview-error="overviewError"
      :fire-summary="fireSummary"
      :fire-loading="fireLoading"
      :fire-error="fireError"
      :flood-summary="floodSummary"
    />

    <LandingStats
      :overview="overview"
      :fire-summary="fireSummary"
      :flood-summary="floodSummary"
      :loading="overviewLoading"
      :error="overviewError"
      @retry="loadOverview"
    />

    <ServiceGrid />

    <WasteBankBand />

    <HazardReadinessBand
      :fire-summary="fireSummary"
      :flood-summary="floodSummary"
      :loading="fireLoading"
      :error="fireError"
      @retry="loadFireSummary"
    />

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
              Pilih modul yang Anda butuhkan.
            </h2>
            <p class="mt-2 max-w-md text-[13px] leading-relaxed text-white/70">
              Deteksi sampah, peta fasilitas, risiko kebakaran, dan banjir berulang bisa dibuka tanpa akun.
            </p>
          </div>
          <div class="mt-6 flex flex-wrap items-center gap-4 lg:mt-0 lg:shrink-0">
            <RouterLink
              :to="{ name: 'register' }"
              class="btn bg-paper text-brand-600 hover:bg-brand-50"
            >
              Daftar nasabah
              <AppIcon name="chevronRight" :size="14" />
            </RouterLink>
            <RouterLink
              :to="{ name: 'login' }"
              class="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-white/70 transition hover:text-white"
            >
              Masuk ke akun
              <AppIcon name="chevronRight" :size="13" />
            </RouterLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>