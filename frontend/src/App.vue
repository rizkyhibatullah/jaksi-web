<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppLayout from './layouts/AppLayout.vue';
import PublicLayout from './layouts/PublicLayout.vue';
import { useSessionGuard } from './composables/useSessionGuard.js';

const route = useRoute();
useSessionGuard();
const layout = computed(() => (route.meta.layout === 'public' ? PublicLayout : AppLayout));
</script>

<template>
  <component :is="layout">
    <RouterView />
  </component>
</template>
