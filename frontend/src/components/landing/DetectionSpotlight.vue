<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import LandingSectionLabel from './LandingSectionLabel.vue';
import { categoryTone } from '../../utils/format.js';

const props = defineProps({
  classes: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: Object, default: null },
});

defineEmits(['retry']);

const CATEGORY_ORDER = [
  'Organik',
  'Daur ulang',
  'Daur ulang bersyarat',
  'Residu/penanganan khusus',
  'Residu',
  'Limbah elektronik/B3 khusus',
];

const toneDot = {
  brand: 'bg-brand-500',
  eco: 'bg-eco-500',
  warn: 'bg-warn-500',
  danger: 'bg-danger-500',
  info: 'bg-info-500',
};

const groups = computed(() => {
  const map = new Map();

  for (const item of props.classes) {
    const category = item.category ?? 'Lainnya';
    const list = map.get(category) ?? [];
    list.push(item);
    map.set(category, list);
  }

  return [...map.entries()]
    .map(([category, items]) => ({
      category,
      tone: categoryTone(category),
      items: [...items].sort((a, b) =>
        (a.display_name ?? a.class_name ?? '').localeCompare(b.display_name ?? b.class_name ?? '', 'id'),
      ),
    }))
    .sort((a, b) => {
      const aIndex = CATEGORY_ORDER.indexOf(a.category);
      const bIndex = CATEGORY_ORDER.indexOf(b.category);
      return (aIndex === -1 ? 99 : aIndex) - (bIndex === -1 ? 99 : bIndex);
    });
});
</script>

<template>
  <section class="border-b border-line bg-paper">
    <div class="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:gap-16 lg:px-8 lg:py-20">
      <div v-reveal>
        <LandingSectionLabel index="03" label="Deteksi sampah" />
        <h2 class="mt-2 max-w-md font-serif text-[31px] leading-tight tracking-tight text-navy-700 sm:text-[38px]">
          Satu foto, lima belas kelas.
        </h2>
        <p class="mt-4 max-w-md text-[13.5px] leading-relaxed text-soft">
          Model pengenalan gambar memetakan jenis sampah pada foto ke kelas yang sama dengan panduan pemilahan dan fasilitas penerima.
        </p>
        <div class="mt-6 flex flex-wrap gap-3">
          <RouterLink :to="{ name: 'deteksi' }" class="btn btn-primary">
            <AppIcon name="camera" :size="16" />
            Coba deteksi
          </RouterLink>
          <RouterLink :to="{ name: 'pemilahan' }" class="btn btn-secondary">
            Lihat panduan
          </RouterLink>
        </div>
      </div>

      <div v-reveal class="rounded-card border border-line bg-canvas/60 p-4 sm:p-5">
        <div class="flex items-start justify-between gap-3 border-b border-line pb-3">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Kelas yang dikenali</p>
            <p class="mt-0.5 text-[11.5px] leading-relaxed text-soft">Dikelompokkan per kategori penanganan.</p>
          </div>
          <span v-if="classes.length" class="badge shrink-0">{{ classes.length }} kelas</span>
          <span v-else-if="loading" class="mt-1 block h-5 w-16 shrink-0 animate-pulse rounded bg-line"></span>
        </div>

        <div v-if="loading" class="mt-4 space-y-4" aria-live="polite">
          <div v-for="index in 3" :key="index">
            <span class="block h-2.5 w-24 animate-pulse rounded bg-line"></span>
            <div class="mt-2 flex flex-wrap gap-2">
              <span v-for="chip in 4" :key="chip" class="h-6 w-20 animate-pulse rounded-md bg-line"></span>
            </div>
          </div>
        </div>

        <div v-else-if="error" class="mt-4 rounded-lg border border-line bg-paper px-4 py-5 text-center">
          <p class="text-[12.5px] text-soft">Kelas sampah belum dapat dimuat.</p>
          <div class="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" class="btn btn-secondary btn-sm" @click="$emit('retry')">Coba lagi</button>
            <RouterLink :to="{ name: 'pemilahan' }" class="btn btn-ghost btn-sm">Buka panduan</RouterLink>
          </div>
        </div>

        <div v-else-if="groups.length" class="mt-4 space-y-4">
          <div v-for="group in groups" :key="group.category">
            <div class="flex items-center gap-2">
              <span class="h-1.5 w-1.5 rounded-full" :class="toneDot[group.tone]" aria-hidden="true"></span>
              <span class="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">{{ group.category }}</span>
              <span class="font-mono text-[10px] text-muted">{{ group.items.length }}</span>
            </div>
            <div class="mt-1.5 flex flex-wrap gap-1.5">
              <span
                v-for="item in group.items"
                :key="item.id ?? item.class_code"
                class="rounded-md border border-line bg-paper px-2 py-1 text-[11px] leading-none text-soft"
              >
                {{ item.display_name ?? item.class_name }}
              </span>
            </div>
          </div>
        </div>

        <p v-else class="mt-4 text-[12.5px] text-soft">Kelas sampah belum tersedia.</p>
      </div>
    </div>
  </section>
</template>