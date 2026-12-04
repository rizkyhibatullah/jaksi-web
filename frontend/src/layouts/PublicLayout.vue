<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue';
import AppIcon from '../components/ui/AppIcon.vue';
import BrandMark from '../components/layout/BrandMark.vue';

const menuOpen = ref(false);
const currentYear = new Date().getFullYear();

function closeMenu() {
  menuOpen.value = false;
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    closeMenu();
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown));
</script>

<template>
  <div class="min-h-screen bg-canvas">
    <a
      href="#konten-utama"
      class="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
    >
      Lewati ke konten
    </a>

    <header class="sticky top-0 z-40 border-b border-line/80 bg-canvas/90 backdrop-blur">
      <div class="mx-auto flex h-[72px] max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <RouterLink :to="{ name: 'landing' }" class="shrink-0" aria-label="JAKSI — Jakarta Siaga">
          <BrandMark on-light />
        </RouterLink>

        <nav class="hidden items-center gap-7 lg:flex" aria-label="Navigasi utama">
          <RouterLink
            :to="{ name: 'landing', hash: '#layanan' }"
            class="text-[12.5px] font-medium text-soft transition hover:text-brand-500"
          >
            Layanan
          </RouterLink>
          <RouterLink
            :to="{ name: 'landing', hash: '#tabungan' }"
            class="text-[12.5px] font-medium text-soft transition hover:text-brand-500"
          >
            Tabungan
          </RouterLink>
          <RouterLink
            :to="{ name: 'landing', hash: '#data' }"
            class="text-[12.5px] font-medium text-soft transition hover:text-brand-500"
          >
            Data
          </RouterLink>
          <RouterLink
            :to="{ name: 'landing', hash: '#tanya' }"
            class="text-[12.5px] font-medium text-soft transition hover:text-brand-500"
          >
            Tanya jawab
          </RouterLink>
        </nav>

        <div class="flex items-center gap-2">
          <RouterLink :to="{ name: 'login' }" class="hidden text-[12.5px] font-medium text-soft transition hover:text-brand-500 sm:inline">
            Masuk
          </RouterLink>
          <RouterLink :to="{ name: 'register' }" class="btn btn-secondary btn-sm hidden sm:inline-flex">
            Daftar Nasabah
          </RouterLink>
          <RouterLink :to="{ name: 'dashboard' }" class="btn btn-primary btn-sm hidden sm:inline-flex">
            Buka Aplikasi
            <AppIcon name="chevronRight" :size="14" />
          </RouterLink>
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-paper text-brand-500 transition hover:bg-brand-50 lg:hidden"
            aria-controls="menu-publik"
            :aria-expanded="menuOpen"
            :aria-label="menuOpen ? 'Tutup menu' : 'Buka menu'"
            @click="menuOpen = !menuOpen"
          >
            <AppIcon :name="menuOpen ? 'close' : 'menu'" :size="18" />
          </button>
        </div>
      </div>

      <div v-if="menuOpen" id="menu-publik" class="border-t border-line bg-paper px-4 py-4 lg:hidden">
        <nav class="mx-auto flex max-w-[1200px] flex-col gap-1" aria-label="Navigasi mobile">
          <RouterLink
            :to="{ name: 'landing', hash: '#layanan' }"
            class="rounded-md px-3 py-2.5 text-[13px] font-medium text-soft transition hover:bg-brand-50 hover:text-brand-500"
            @click="closeMenu"
          >
            Layanan
          </RouterLink>
          <RouterLink
            :to="{ name: 'landing', hash: '#tabungan' }"
            class="rounded-md px-3 py-2.5 text-[13px] font-medium text-soft transition hover:bg-brand-50 hover:text-brand-500"
            @click="closeMenu"
          >
            Tabungan
          </RouterLink>
          <RouterLink
            :to="{ name: 'landing', hash: '#data' }"
            class="rounded-md px-3 py-2.5 text-[13px] font-medium text-soft transition hover:bg-brand-50 hover:text-brand-500"
            @click="closeMenu"
          >
            Data
          </RouterLink>
          <RouterLink
            :to="{ name: 'landing', hash: '#tanya' }"
            class="rounded-md px-3 py-2.5 text-[13px] font-medium text-soft transition hover:bg-brand-50 hover:text-brand-500"
            @click="closeMenu"
          >
            Tanya jawab
          </RouterLink>
          <RouterLink
            :to="{ name: 'login' }"
            class="rounded-md px-3 py-2.5 text-[13px] font-medium text-soft transition hover:bg-brand-50 hover:text-brand-500"
            @click="closeMenu"
          >
            Masuk
          </RouterLink>
          <RouterLink
            :to="{ name: 'register' }"
            class="rounded-md px-3 py-2.5 text-[13px] font-medium text-soft transition hover:bg-brand-50 hover:text-brand-500"
            @click="closeMenu"
          >
            Daftar Nasabah
          </RouterLink>
          <RouterLink :to="{ name: 'dashboard' }" class="btn btn-primary mt-2 w-full" @click="closeMenu">
            Buka Aplikasi
            <AppIcon name="chevronRight" :size="15" />
          </RouterLink>
        </nav>
      </div>
    </header>

    <main id="konten-utama" class="min-h-[60vh]">
      <slot />
    </main>

    <footer class="border-t border-line bg-paper">
      <div class="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <div class="grid gap-10 md:grid-cols-[1.2fr_0.8fr_0.8fr]">
          <div>
            <BrandMark on-light />
            <p class="mt-4 max-w-sm text-[12.5px] leading-relaxed text-soft">
              Platform informasi sampah, fasilitas, dan kesiapsiagaan kebencanaan untuk warga Jakarta Barat.
            </p>
          </div>

          <div>
            <p class="section-title">Layanan</p>
            <ul class="mt-3 space-y-2 text-[12.5px]">
              <li>
                <RouterLink :to="{ name: 'deteksi' }" class="text-soft transition hover:text-brand-500">Deteksi Sampah</RouterLink>
              </li>
              <li>
                <RouterLink :to="{ name: 'pemilahan' }" class="text-soft transition hover:text-brand-500">Panduan Pemilahan</RouterLink>
              </li>
              <li>
                <RouterLink :to="{ name: 'peta' }" class="text-soft transition hover:text-brand-500">Peta Fasilitas</RouterLink>
              </li>
              <li>
                <RouterLink :to="{ name: 'kebakaran' }" class="text-soft transition hover:text-brand-500">Pencegahan Kebakaran</RouterLink>
              </li>
              <li>
                <RouterLink :to="{ name: 'banjir' }" class="text-soft transition hover:text-brand-500">Banjir Berulang</RouterLink>
              </li>
            </ul>
          </div>

          <div>
            <p class="section-title">Aplikasi</p>
            <ul class="mt-3 space-y-2 text-[12.5px]">
              <li>
                <RouterLink :to="{ name: 'landing', hash: '#tabungan' }" class="text-soft transition hover:text-brand-500">Tabungan Sampah</RouterLink>
              </li>
              <li>
                <RouterLink :to="{ name: 'dashboard' }" class="text-soft transition hover:text-brand-500">Dashboard</RouterLink>
              </li>
              <li>
                <RouterLink :to="{ name: 'rekomendasi' }" class="text-soft transition hover:text-brand-500">Rekomendasi Fasilitas</RouterLink>
              </li>
              <li>
                <RouterLink :to="{ name: 'login' }" class="text-soft transition hover:text-brand-500">Masuk</RouterLink>
              </li>
              <li>
                <RouterLink :to="{ name: 'register' }" class="text-soft transition hover:text-brand-500">Daftar Nasabah</RouterLink>
              </li>
            </ul>
          </div>
        </div>

        <div class="mt-10 flex flex-col gap-2 border-t border-line pt-5 text-[11px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>&copy; {{ currentYear }} JAKSI — Jakarta Siaga.</p>
          <p>Data fasilitas, harga, dan batas wilayah berasal dari sumber terbuka Jakarta Barat.</p>
        </div>
      </div>
    </footer>
  </div>
</template>
