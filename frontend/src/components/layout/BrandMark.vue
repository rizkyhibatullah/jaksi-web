<script setup>
defineProps({
  compact: { type: Boolean, default: false },
  onLight: { type: Boolean, default: false },
});
</script>

<template>
  <span
    class="inline-flex min-w-0 items-center gap-2"
    role="img"
    aria-label="JAKSI — Jakarta Siaga"
  >
    <img
      src="/jaksi_logo.svg"
      alt=""
      class="h-8 w-8 shrink-0"
      aria-hidden="true"
    />

    <span class="flex min-w-0 flex-col justify-center" :class="compact ? 'lg:hidden' : ''">
      <span
        class="whitespace-nowrap font-serif text-[17px] font-semibold leading-none tracking-[-0.01em]"
        :class="onLight ? 'text-navy-700' : 'text-paper'"
      >
        <span class="text-[24px]">J</span><span>AK</span><span :class="onLight ? 'text-brand-500' : 'text-brand-300'">SI</span>
      </span>
      <span
        class="mt-[3px] whitespace-nowrap text-[7px] font-semibold uppercase leading-none tracking-[0.26em]"
        :class="onLight ? 'text-muted' : 'text-brand-200'"
      >
        Jakarta Siaga
      </span>
    </span>
  </span>
</template>
