<script setup>
import AppIcon from '../ui/AppIcon.vue';
import LandingSectionLabel from './LandingSectionLabel.vue';

const services = [
  {
    icon: 'detect',
    title: 'Deteksi Sampah',
    text: 'Kenali jenis sampah dari foto.',
    to: { name: 'deteksi' },
  },
  {
    icon: 'sort',
    title: 'Panduan Pemilahan',
    text: 'Cara memilah tiap kelas sampah.',
    to: { name: 'pemilahan' },
  },
  {
    icon: 'calc',
    title: 'Estimasi Nilai',
    text: 'Hitung nilai dari harga yang tersedia.',
    to: { name: 'estimasi' },
  },
  {
    icon: 'map',
    title: 'Peta Fasilitas',
    text: 'Sebaran bank sampah, BSI, dan TPS3R.',
    to: { name: 'peta' },
  },
  {
    icon: 'route',
    title: 'Rekomendasi Fasilitas',
    text: 'Fasilitas yang menerima material Anda.',
    to: { name: 'rekomendasi' },
  },
  {
    icon: 'flame',
    title: 'Pencegahan Kebakaran',
    text: 'Risiko, hotspot, pos pemadam, dan hidran.',
    to: { name: 'kebakaran' },
  },
];

const floodService = {
  title: 'Banjir Berulang',
  text: 'Kelurahan rawan dan pola periode banjir.',
  to: { name: 'banjir' },
};
</script>

<template>
  <section id="layanan" class="scroll-mt-24 border-b border-line">
    <div class="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div class="grid gap-3 lg:grid-cols-[0.8fr_1.2fr] lg:items-end lg:gap-12">
        <div>
          <LandingSectionLabel index="01" label="Layanan" />
          <h2 class="mt-2 font-serif text-[31px] leading-tight tracking-tight text-navy-700 sm:text-[38px]">
            Yang bisa Anda lakukan.
          </h2>
        </div>
        <p class="max-w-lg text-[13.5px] leading-relaxed text-soft lg:pb-1">
          Dari deteksi foto sampai pencarian fasilitas dan pemantauan risiko lingkungan di Jakarta Barat.
        </p>
      </div>

      <div class="mt-8 grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-2">
        <RouterLink
          v-for="service in services"
          :key="service.title"
          :to="service.to"
          class="group flex items-center gap-4 bg-canvas px-4 py-4 transition hover:bg-paper"
        >
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paper text-brand-500 ring-1 ring-line transition group-hover:bg-brand-600 group-hover:text-white group-hover:ring-brand-600">
            <AppIcon :name="service.icon" :size="18" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block text-[14px] font-semibold text-navy-700">{{ service.title }}</span>
            <span class="mt-0.5 block text-[12.5px] leading-relaxed text-soft">{{ service.text }}</span>
          </span>
          <AppIcon
            name="chevronRight"
            :size="15"
            class="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-500"
          />
        </RouterLink>
      </div>

      <RouterLink
        :to="floodService.to"
        class="group mt-4 flex flex-col gap-3 rounded-card border border-line bg-paper px-4 py-4 transition hover:border-brand-300 sm:flex-row sm:items-center sm:justify-between"
      >
        <span class="flex items-center gap-4">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 ring-1 ring-brand-100 transition group-hover:bg-brand-600 group-hover:text-white group-hover:ring-brand-600">
            <AppIcon name="droplet" :size="18" />
          </span>
          <span>
            <span class="flex flex-wrap items-center gap-2">
              <span class="text-[14px] font-semibold text-navy-700">{{ floodService.title }}</span>
              <span class="rounded-full border border-line bg-canvas px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                Kebencanaan
              </span>
            </span>
            <span class="mt-0.5 block text-[12.5px] leading-relaxed text-soft">{{ floodService.text }}</span>
          </span>
        </span>
        <AppIcon
          name="chevronRight"
          :size="16"
          class="hidden shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-500 sm:block"
        />
      </RouterLink>
    </div>
  </section>
</template>
