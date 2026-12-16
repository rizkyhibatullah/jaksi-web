<script setup>
import AppIcon from '../ui/AppIcon.vue';
import LandingSectionLabel from './LandingSectionLabel.vue';

const modules = [
  {
    key: 'sampah',
    title: 'Sampah',
    icon: 'leaf',
    tone: 'bg-brand-50 text-brand-500 ring-brand-100',
    text: 'Deteksi, panduan pemilahan, estimasi nilai, dan fasilitas penerima.',
    links: [
      { icon: 'detect', title: 'Deteksi Sampah', text: 'Kenali jenis sampah dari foto.', to: { name: 'deteksi' } },
      { icon: 'sort', title: 'Panduan Pemilahan', text: 'Cara memilah tiap kelas sampah.', to: { name: 'pemilahan' } },
      { icon: 'calc', title: 'Estimasi Nilai', text: 'Hitung nilai dari harga yang tersedia.', to: { name: 'estimasi' } },
      { icon: 'map', title: 'Peta Fasilitas', text: 'Sebaran bank sampah, BSI, dan TPS3R.', to: { name: 'peta' } },
      { icon: 'route', title: 'Rekomendasi Fasilitas', text: 'Fasilitas yang menerima material Anda.', to: { name: 'rekomendasi' } },
    ],
  },
  {
    key: 'kebakaran',
    title: 'Kebakaran',
    icon: 'flame',
    tone: 'bg-danger-100 text-danger-500 ring-danger-100',
    text: 'Risiko per kelurahan, hotspot, pos pemadam, dan hidran.',
    links: [
      { icon: 'flame', title: 'Pencegahan Kebakaran', text: 'Risiko, hotspot, pos pemadam, dan hidran.', to: { name: 'kebakaran' } },
    ],
  },
  {
    key: 'banjir',
    title: 'Banjir',
    icon: 'droplet',
    tone: 'bg-info-50 text-info-500 ring-info-50',
    text: 'Kelurahan rawan dan pola periode banjir.',
    links: [
      { icon: 'droplet', title: 'Banjir Berulang', text: 'Kelurahan rawan dan pola periode banjir.', to: { name: 'banjir' } },
    ],
  },
];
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
          Tiga modul lingkungan Jakarta Barat: sampah, kebakaran, dan banjir.
        </p>
      </div>

      <div class="mt-8 grid gap-4 lg:grid-cols-3">
        <div
          v-for="module in modules"
          :key="module.key"
          class="flex flex-col overflow-hidden rounded-card border border-line bg-canvas"
        >
          <div class="flex items-start gap-3 border-b border-line px-4 py-4">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1" :class="module.tone">
              <AppIcon :name="module.icon" :size="18" />
            </span>
            <div class="min-w-0">
              <h3 class="text-[14px] font-semibold text-navy-700">{{ module.title }}</h3>
              <p class="mt-0.5 text-[12px] leading-relaxed text-soft">{{ module.text }}</p>
            </div>
          </div>

          <div class="flex-1 divide-y divide-line/70">
            <RouterLink
              v-for="link in module.links"
              :key="link.title"
              :to="link.to"
              class="group flex items-center gap-3 px-4 py-3 transition hover:bg-paper"
            >
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-paper text-brand-500 ring-1 ring-line transition group-hover:bg-brand-600 group-hover:text-white group-hover:ring-brand-600">
                <AppIcon :name="link.icon" :size="16" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-[13px] font-semibold text-navy-700">{{ link.title }}</span>
                <span class="mt-0.5 block text-[11.5px] leading-relaxed text-soft">{{ link.text }}</span>
              </span>
              <AppIcon
                name="chevronRight"
                :size="14"
                class="shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand-500"
              />
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
