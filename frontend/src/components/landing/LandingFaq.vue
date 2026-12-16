<script setup>
import AppIcon from '../ui/AppIcon.vue';
import LandingSectionLabel from './LandingSectionLabel.vue';

const faqs = [
  {
    question: 'Apakah harus punya akun untuk memakai deteksi sampah?',
    answer:
      'Tidak. Deteksi foto bisa dicoba tanpa akun. Akun nasabah diperlukan untuk menabung sampah, melihat riwayat setoran, dan mengajukan pencairan.',
  },
  {
    question: 'Dari mana data fasilitas dan harga berasal?',
    answer:
      'Fasilitas dan batas wilayah berasal dari data terbuka Jakarta Barat. Harga bank sampah dikelola administrator dan disimpan per versi, sehingga setoran memakai harga yang berlaku pada tanggal setoran.',
  },
  {
    question: 'Dari mana data kebakaran dan banjir berasal?',
    answer:
      'Data kebakaran mencakup kategori risiko kelurahan, hotspot, pos pemadam, hidran, dan objek vital. Data banjir berulang bersifat statis dari empat periode (2020, 2023, 2024, 2025). Keduanya mengikuti sumber yang tersedia dan bukan prediksi.',
  },
  {
    question: 'Apa arti kelurahan kronis dan klaster rawan banjir?',
    answer:
      'Kelurahan kronis berarti tercatat banjir di semua periode data. Klaster rawan menandai kawasan yang bersama kelurahan tetangganya lebih sering banjir daripada kebetulan; kelurahan kronis belum tentu masuk klaster rawan.',
  },
  {
    question: 'Apakah semua fasilitas menerima semua jenis sampah?',
    answer:
      'Belum tentu. Status dan material yang diterima perlu diverifikasi per fasilitas. Periksa detail fasilitas sebelum datang.',
  },
  {
    question: 'Apakah jarak pada rekomendasi adalah jarak tempuh?',
    answer:
      'Bukan. Jarak yang ditampilkan adalah garis lurus, bukan rute perjalanan. Fasilitas tanpa koordinat juga tidak muncul di peta.',
  },
  {
    question: 'Bagaimana saldo tabungan sampah dicairkan?',
    answer:
      'Nasabah mengajukan pencairan dari akun. Pengelola unit memprosesnya secara manual dan mengunggah bukti transfer. Sistem tidak terhubung langsung ke bank.',
  },
  {
    question: 'Apa bedanya poin dan saldo?',
    answer:
      'Saldo dalam rupiah dan bisa dicairkan lewat pengajuan. Poin berasal dari margin setoran, tidak dapat dicairkan langsung, dan hanya bisa ditukar reward atau dikonversi ke saldo bila administrator mengaktifkannya.',
  },
];
</script>

<template>
  <section id="tanya" class="scroll-mt-24 border-b border-line">
    <div class="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div class="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
        <div v-reveal class="lg:sticky lg:top-28 lg:self-start">
          <LandingSectionLabel index="07" label="Tanya jawab" />
          <h2 class="mt-2 max-w-xs font-serif text-[31px] leading-tight tracking-tight text-navy-700 sm:text-[38px]">
            Hal yang sering ditanyakan.
          </h2>
          <p class="mt-3 max-w-sm text-[13.5px] leading-relaxed text-soft">
            Jawaban singkat soal data, deteksi, kebencanaan, dan tabungan sampah.
          </p>
          <RouterLink
            :to="{ name: 'pemilahan' }"
            class="mt-5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-brand-500 transition hover:text-brand-600"
          >
            Baca panduan pemilahan
            <AppIcon name="chevronRight" :size="13" />
          </RouterLink>
        </div>

        <div v-reveal class="divide-y divide-line border-y border-line">
          <details
            v-for="(item, index) in faqs"
            :key="item.question"
            class="group py-4"
            :open="index === 0"
          >
            <summary
              class="flex cursor-pointer list-none items-start justify-between gap-4 text-[13.5px] font-semibold leading-snug text-navy-700 [&::-webkit-details-marker]:hidden"
            >
              <span>{{ item.question }}</span>
              <span
                class="relative mt-0.5 h-3.5 w-3.5 shrink-0 text-muted transition group-open:text-brand-500"
                aria-hidden="true"
              >
                <span class="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current"></span>
                <span class="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-current transition group-open:scale-y-0"></span>
              </span>
            </summary>
            <p class="mt-2 max-w-2xl pr-6 text-[12.5px] leading-relaxed text-soft">{{ item.answer }}</p>
          </details>
        </div>
      </div>
    </div>
  </section>
</template>
