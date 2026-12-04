<script setup>
import { computed, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { resolveMediaUrl } from '../../utils/media.js';

const props = defineProps({
  imageUrl: { type: String, default: null },
  annotatedImageUrl: { type: String, default: null },
});

const mode = ref('annotated');

const canShowOriginal = computed(() => Boolean(props.imageUrl));
const canShowAnnotated = computed(() => Boolean(props.annotatedImageUrl));

const activeMode = computed(() => {
  if (mode.value === 'original' && canShowOriginal.value) {
    return 'original';
  }
  if (canShowAnnotated.value) {
    return 'annotated';
  }
  return canShowOriginal.value ? 'original' : null;
});

const activeUrl = computed(() => {
  if (activeMode.value === 'original') {
    return props.imageUrl;
  }
  if (activeMode.value === 'annotated') {
    return props.annotatedImageUrl;
  }
  return null;
});

const activeAlt = computed(() =>
  activeMode.value === 'original' ? 'Gambar asli yang diunggah' : 'Gambar anotasi deteksi',
);
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Gambar deteksi</h2>
        <p class="card-sub">
          {{
            activeMode === 'original'
              ? 'Gambar asli yang diunggah.'
              : 'Bounding box hasil model pada gambar asli.'
          }}
        </p>
      </div>
      <div
        v-if="canShowOriginal && canShowAnnotated"
        class="flex gap-1 rounded-lg border border-line bg-canvas p-0.5"
        role="group"
        aria-label="Pilih tampilan gambar"
      >
        <button
          type="button"
          class="rounded-md px-2.5 py-1 text-[11px] font-semibold transition"
          :class="activeMode === 'original' ? 'bg-white text-navy-700 shadow-sm' : 'text-soft hover:text-navy-700'"
          @click="mode = 'original'"
        >
          Asli
        </button>
        <button
          type="button"
          class="rounded-md px-2.5 py-1 text-[11px] font-semibold transition"
          :class="activeMode === 'annotated' ? 'bg-white text-navy-700 shadow-sm' : 'text-soft hover:text-navy-700'"
          @click="mode = 'annotated'"
        >
          Anotasi
        </button>
      </div>
    </div>
    <div class="card-body">
      <div v-if="activeUrl" class="overflow-hidden rounded-xl border border-line bg-canvas">
        <img
          :src="resolveMediaUrl(activeUrl)"
          :alt="activeAlt"
          class="max-h-[420px] w-full object-contain"
        />
      </div>
      <p v-else class="rounded-xl bg-canvas px-4 py-8 text-center text-[12.5px] text-soft">
        Gambar tidak tersedia.
      </p>
      <div class="mt-3 flex items-start justify-between gap-2">
        <p class="text-[11px] leading-relaxed text-muted">
          Confidence di bawah 50% ditandai perlu ditinjau. Keputusan akhir tetap berada pada pengguna.
        </p>
        <a
          v-if="activeUrl"
          :href="resolveMediaUrl(activeUrl)"
          target="_blank"
          rel="noopener"
          class="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-brand-500 hover:underline"
        >
          Buka gambar
          <AppIcon name="external" :size="13" />
        </a>
      </div>
    </div>
  </div>
</template>
