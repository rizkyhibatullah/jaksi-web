<script setup>
defineProps({
  index: { type: String, required: true },
  label: { type: String, required: true },
  tone: { type: String, default: 'light' },
});
</script>

<template>
  <p
    class="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.14em]"
    :class="tone === 'dark' ? 'text-brand-200' : 'text-muted'"
  >
    <span
      class="font-mono text-[10px] font-medium tracking-normal"
      :class="tone === 'dark' ? 'text-brand-200/60' : 'text-brand-400'"
    >
      {{ index }}
    </span>
    <span
      class="h-px w-6"
      :class="tone === 'dark' ? 'bg-brand-200/30' : 'bg-line'"
      aria-hidden="true"
    ></span>
    <span>{{ label }}</span>
  </p>
</template>
