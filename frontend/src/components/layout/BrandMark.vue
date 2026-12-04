<script setup>
defineProps({
  compact: { type: Boolean, default: false },
  onLight: { type: Boolean, default: false },
});
</script>

<template>
  <svg
    viewBox="0 0 128 32"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="JAKSI — Jakarta Siaga"
    class="h-8 w-auto shrink-0"
    :class="compact ? 'lg:hidden' : ''"
  >
    <title>JAKSI — Jakarta Siaga</title>

    <g>
      <rect width="32" height="32" rx="9" :fill="onLight ? '#20392b' : '#2f5540'" />
      <path
        d="M16 5.4c-4.6 2.2-6.9 5.4-6.9 9.3 0 3.4 2.1 6.2 5.4 7.3v-6.2c0-2.3.8-4.2 2.4-5.7"
        fill="none"
        stroke="#fffdf8"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path
        d="M16 5.4c4.6 2.2 6.9 5.4 6.9 9.3 0 3.4-2.1 6.2-5.4 7.3"
        fill="none"
        stroke="#84ab8d"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="16" cy="24.6" r="2.1" fill="#84ab8d" />
    </g>

    <text
      x="41"
      y="22.5"
      font-family="Inter, ui-sans-serif, system-ui, sans-serif"
      font-size="19"
      font-weight="700"
      letter-spacing="0.2"
    >
      <tspan :fill="onLight ? '#1c2a22' : '#fffdf8'">JAK</tspan>
      <tspan fill="#84ab8d">SI</tspan>
    </text>
    <text
      x="41"
      y="29"
      font-family="Inter, ui-sans-serif, system-ui, sans-serif"
      font-size="6"
      font-weight="600"
      letter-spacing="1.4"
      :fill="onLight ? '#686b61' : '#b8d1bd'"
    >
      JAKARTA SIAGA
    </text>
  </svg>

  <svg
    v-if="compact"
    viewBox="0 0 32 32"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="JAKSI — Jakarta Siaga"
    class="hidden h-9 w-9 shrink-0 lg:block"
  >
    <title>JAKSI — Jakarta Siaga</title>
    <rect width="32" height="32" rx="9" fill="#2f5540" />
    <path
      d="M16 5.4c-4.6 2.2-6.9 5.4-6.9 9.3 0 3.4 2.1 6.2 5.4 7.3v-6.2c0-2.3.8-4.2 2.4-5.7"
      fill="none"
      stroke="#fffdf8"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <path
      d="M16 5.4c4.6 2.2 6.9 5.4 6.9 9.3 0 3.4-2.1 6.2-5.4 7.3"
      fill="none"
      stroke="#84ab8d"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle cx="16" cy="24.6" r="2.1" fill="#84ab8d" />
  </svg>
</template>