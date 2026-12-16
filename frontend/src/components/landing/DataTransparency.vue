<script setup>
import AppIcon from '../ui/AppIcon.vue';
import LandingSectionLabel from './LandingSectionLabel.vue';

const notes = [
  {
    icon: 'database',
    title: 'Sumber terbuka',
    text: 'Fasilitas, harga, batas wilayah, serta data kebakaran dan banjir berasal dari data terbuka Jakarta Barat.',
  },
  {
    icon: 'check',
    title: 'Status apa adanya',
    text: 'Harga, material, dan hidran yang belum terverifikasi tidak dianggap final.',
  },
  {
    icon: 'info',
    title: 'Batas yang jelas',
    text: 'Jarak rekomendasi berupa garis lurus; data banjir mencakup empat periode; fasilitas tanpa koordinat tidak tampil di peta.',
  },
];
</script>

<template>
  <section id="data" class="scroll-mt-24 border-b border-line bg-paper">
    <div class="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div class="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <LandingSectionLabel index="06" label="Tentang data" />
          <h2 class="mt-2 font-serif text-[31px] leading-tight tracking-tight text-navy-700 sm:text-[38px]">
            Apa adanya, dengan batasnya.
          </h2>
          <p class="mt-3 max-w-sm text-[13.5px] leading-relaxed text-soft">
            Sumber, status, dan keterbatasan data ditampilkan agar Anda bisa menilai sendiri.
          </p>
        </div>

        <ul class="grid gap-6 sm:grid-cols-3">
          <li v-for="note in notes" :key="note.title">
            <AppIcon :name="note.icon" :size="18" class="text-brand-500" />
            <h3 class="mt-3 text-[13.5px] font-semibold text-navy-700">{{ note.title }}</h3>
            <p class="mt-1 text-[12.5px] leading-relaxed text-soft">{{ note.text }}</p>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>
