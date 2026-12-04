<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
});
</script>

<template>
  <div class="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
    <div class="min-w-0">
      <h2 class="text-[25px] font-semibold leading-tight tracking-tight text-navy-700 sm:text-[29px]">{{ title }}</h2>
      <p v-if="subtitle" class="mt-2 max-w-2xl text-[13px] leading-relaxed text-soft">{{ subtitle }}</p>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </div>
</template>