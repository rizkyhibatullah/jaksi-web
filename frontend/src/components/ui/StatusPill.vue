<script setup>
import { computed } from 'vue';

const props = defineProps({
  tone: { type: String, default: 'muted' },
});

const tones = {
  brand: '',
  eco: 'badge-eco',
  warn: 'badge-warn',
  danger: 'badge-danger',
  info: 'badge-info',
  muted: 'badge-muted',
};

const toneClass = computed(() => tones[props.tone] ?? tones.muted);
</script>

<template>
  <span class="badge" :class="toneClass"><slot /></span>
</template>
