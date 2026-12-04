<script setup>
import { computed } from 'vue';
import { formatConfidence } from '../../utils/format.js';

const props = defineProps({
  value: { type: Number, required: true },
});

const barClass = computed(() => {
  if (props.value >= 0.7) {
    return 'bg-eco-500';
  }
  if (props.value >= 0.5) {
    return 'bg-warn-500';
  }
  return 'bg-danger-500';
});
</script>

<template>
  <div class="flex items-center gap-2">
    <div class="progress h-1.5 w-24">
      <div class="h-full rounded-full" :class="barClass" :style="{ width: `${Math.min(value * 100, 100)}%` }"></div>
    </div>
    <span class="mono text-[11px] text-soft">{{ formatConfidence(value) }}</span>
  </div>
</template>
