<script setup>
import AppIcon from '../ui/AppIcon.vue';
import LandingSectionLabel from './LandingSectionLabel.vue';

const steps = [
  {
    title: 'Daftar dan verifikasi',
    text: 'Ajukan akun nasabah, lalu pengelola unit RT/RW memverifikasi data Anda.',
  },
  {
    title: 'Setor sampah',
    text: 'Sampah ditimbang dan dicatat sebagai setoran multi-item oleh pengelola unit.',
  },
  {
    title: 'Harga acuan tersimpan',
    text: 'Harga per kilogram mengikuti acuan yang berlaku pada tanggal setoran.',
  },
  {
    title: 'Saldo dan poin bertambah',
    text: 'Nilai setoran masuk ke saldo rupiah. Margin yang terealisasi menambah poin.',
  },
  {
    title: 'Cairkan saldo',
    text: 'Ajukan pencairan dari akun; pengelola memproses transfer dan mengunggah bukti.',
  },
];
</script>

<template>
  <section id="tabungan" class="scroll-mt-24 border-b border-line bg-brand-50/70">
    <div class="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
      <div class="grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16">
        <div v-reveal>
          <LandingSectionLabel index="02" label="Bank sampah digital" />
          <h2 class="mt-2 max-w-md font-serif text-[31px] leading-tight tracking-tight text-navy-700 sm:text-[38px]">
            Sampah rumah tangga, tercatat rapi seperti tabungan.
          </h2>
          <p class="mt-4 max-w-md text-[13.5px] leading-relaxed text-soft">
            Lewat unit RT/RW, setoran sampah Anda dihitung dalam rupiah, dicatat per item, dan bisa dilihat kembali kapan saja.
          </p>

          <div class="mt-6 flex flex-wrap gap-3">
            <RouterLink :to="{ name: 'register' }" class="btn btn-primary">
              Daftar sebagai nasabah
            </RouterLink>
            <RouterLink :to="{ name: 'login' }" class="btn btn-secondary">
              Masuk ke akun
            </RouterLink>
          </div>

          <p class="mt-5 flex max-w-sm items-start gap-2 text-[11.5px] leading-relaxed text-muted">
            <AppIcon name="lock" :size="13" class="mt-0.5 shrink-0 text-brand-400" />
            Pencairan diproses manual oleh pengelola unit. Sistem tidak terhubung langsung ke rekening bank.
          </p>
        </div>

        <div v-reveal class="relative">
          <div
            class="absolute inset-0 translate-x-2 translate-y-2 rounded-card border border-line bg-paper/60"
            aria-hidden="true"
          ></div>

          <div class="relative rounded-card border border-line bg-paper shadow-soft">
            <div class="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <p class="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">Alur setoran</p>
              <span class="rounded-md border border-brand-200 bg-brand-50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-brand-500">
                Unit RT/RW
              </span>
            </div>

            <ol>
              <li
                v-for="(step, index) in steps"
                :key="step.title"
                class="flex gap-4 border-b border-line/70 px-5 py-3.5 last:border-b-0"
              >
                <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-brand-200 bg-brand-50 font-mono text-[10px] font-semibold text-brand-500">
                  {{ index + 1 }}
                </span>
                <span class="min-w-0">
                  <span class="block text-[13px] font-semibold text-navy-700">{{ step.title }}</span>
                  <span class="mt-0.5 block text-[12px] leading-relaxed text-soft">{{ step.text }}</span>
                </span>
              </li>
            </ol>

            <div class="flex items-start gap-2 rounded-b-card border-t border-line bg-canvas/70 px-5 py-3">
              <AppIcon name="info" :size="13" class="mt-0.5 shrink-0 text-muted" />
              <p class="text-[11px] leading-relaxed text-muted">
                Harga dan margin disimpan sebagai snapshot saat setoran dicatat, sehingga riwayat tidak berubah saat harga baru terbit.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
