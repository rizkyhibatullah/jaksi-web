<script setup>
import { computed } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatNumber } from '../../utils/format.js';

const props = defineProps({
  reward: { type: Object, required: true },
  availablePoints: { type: Number, default: 0 },
  busy: { type: Boolean, default: false },
});

defineEmits(['redeem']);

const inStock = computed(
  () => props.reward.stock === null || Number(props.reward.stock) > 0,
);

const canRedeem = computed(
  () =>
    props.reward.is_active &&
    inStock.value &&
    Number(props.availablePoints) >= Number(props.reward.points_cost),
);

const stockLabel = computed(() => {
  if (props.reward.stock === null) {
    return 'Stok tidak terbatas';
  }
  if (Number(props.reward.stock) <= 0) {
    return 'Stok habis';
  }
  return `${formatNumber(props.reward.stock)} tersisa`;
});

const hint = computed(() => {
  if (!props.reward.is_active) {
    return 'Reward tidak aktif';
  }
  if (!inStock.value) {
    return 'Stok habis';
  }
  if (Number(props.availablePoints) < Number(props.reward.points_cost)) {
    const missing = Number(props.reward.points_cost) - Number(props.availablePoints);
    return `Kurang ${formatNumber(missing)} poin`;
  }
  return 'Siap ditukar';
});
</script>

<template>
  <article class="card flex h-full flex-col p-5" data-testid="reward-card">
    <div class="flex items-start justify-between gap-3">
      <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500">
        <AppIcon name="medal" :size="19" />
      </span>
      <span
        class="badge"
        :class="inStock && reward.is_active ? 'badge-eco' : 'badge-muted'"
      >
        {{ stockLabel }}
      </span>
    </div>

    <h3 class="mt-4 text-[15px] font-semibold leading-snug text-navy-700">
      {{ reward.name }}
    </h3>
    <p class="mt-1.5 flex-1 text-[12px] leading-relaxed text-soft">
      {{ reward.description || 'Tanpa deskripsi.' }}
    </p>

    <div class="mt-4 flex items-end justify-between gap-3 border-t border-line pt-4">
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-soft">Biaya</p>
        <p class="mt-1 text-[20px] font-semibold leading-none text-navy-700">
          {{ formatNumber(reward.points_cost) }}
          <span class="text-[11.5px] font-medium text-soft">poin</span>
        </p>
      </div>
      <button
        type="button"
        class="btn btn-primary btn-sm"
        :disabled="!canRedeem || busy"
        @click="$emit('redeem', reward)"
      >
        {{ busy ? 'Memproses...' : 'Tukar poin' }}
      </button>
    </div>
    <p class="mt-2 text-right text-[10.5px] text-soft">{{ hint }}</p>
  </article>
</template>
