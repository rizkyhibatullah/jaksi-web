<script setup>
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';

const props = defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], required: true },
  hint: { type: String, default: '' },
  icon: { type: String, default: 'database' },
  tone: { type: String, default: 'brand' },
});

const tones = {
  brand: 'text-brand-500',
  eco: 'text-eco-500',
  warn: 'text-warn-500',
  info: 'text-info-500',
  navy: 'text-navy-700',
  danger: 'text-danger-500',
};

const toneClass = computed(() => tones[props.tone] ?? tones.brand);
</script>

<template>
  <div class="card p-5">
    <div class="flex items-center justify-between gap-2">
      <p class="section-title">{{ label }}</p>
      <AppIcon :name="icon" :size="16" :class="toneClass" />
    </div>
    <p class="mt-3 text-[27px] font-semibold leading-none tracking-tight text-navy-700">{{ value }}</p>
    <p v-if="hint" class="mt-2 text-[11.5px] leading-snug text-soft">{{ hint }}</p>
  </div>
</template>