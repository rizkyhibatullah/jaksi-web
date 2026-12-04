<script setup>
import { computed } from 'vue';
import { facilityTypeLabel } from '../../utils/format.js';

const props = defineProps({
  type: { type: String, required: true },
  short: { type: Boolean, default: false },
});

const tone = computed(() => {
  if (props.type === 'BSI') {
    return 'badge-eco';
  }
  if (props.type === 'TPS3R') {
    return 'badge-warn';
  }
  return '';
});
</script>

<template>
  <span class="badge" :class="tone">{{ short ? type : facilityTypeLabel(type) }}</span>
</template>
