<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatNumber, formatPrice } from '../../utils/format.js';

const props = defineProps({
  level: { type: Object, required: true },
});

const TONE_CLASSES = {
  bronze: 'badge-muted',
  silver: 'badge-info',
  gold: 'badge-warn',
  platinum: 'badge',
  diamond: 'badge-eco',
};

const toneClass = computed(() => TONE_CLASSES[props.level.current.key] ?? 'badge-muted');
const progress = computed(() =>
  Math.min(100, Math.max(0, Number(props.level.progress_percentage) || 0)),
);
</script>

<template>
  <section class="card p-5">
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <p class="text-[10px] font-semibold uppercase tracking-[0.16em] text-soft">
          Level keanggotaan
        </p>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <span class="badge" :class="toneClass">{{ level.current.label }}</span>
          <span class="text-[11.5px] text-soft">
            {{ formatNumber(level.deposit_count) }} setoran valid
          </span>
        </div>
      </div>
      <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
        <AppIcon name="medal" :size="20" />
      </span>
    </div>

    <div class="mt-5">
      <div class="flex items-end justify-between gap-3">
        <p class="text-[12px] text-soft">Total setoran valid</p>
        <p class="text-[16px] font-semibold text-navy-700">
          {{ formatPrice(level.total_amount) }}
        </p>
      </div>
      <div class="mt-2 h-2 overflow-hidden rounded-full bg-canvas">
        <div
          class="h-full rounded-full bg-brand-500 transition-[width] duration-300"
          :style="{ width: `${progress}%` }"
          role="progressbar"
          :aria-valuenow="progress"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="`Progres level ${level.current.label}`"
        ></div>
      </div>
      <p class="mt-2 text-[11.5px] leading-relaxed text-soft">
        <template v-if="level.next">
          {{ formatNumber(progress) }}% menuju {{ level.next.label }}.
          Sisa {{ formatPrice(level.remaining_amount) }} lagi.
        </template>
        <template v-else>Level tertinggi tercapai. Terima kasih atas kontribusi Anda.</template>
      </p>
    </div>

    <p class="mt-4 border-t border-line pt-3 text-[10.5px] leading-relaxed text-soft">
      Level dihitung dari total nilai setoran yang masih berlaku, bukan saldo tabungan.
    </p>
  </section>
</template>
