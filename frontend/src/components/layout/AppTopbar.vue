<script setup>
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppIcon from '../ui/AppIcon.vue';
import NotificationBell from './NotificationBell.vue';

defineEmits(['toggle-sidebar']);

const route = useRoute();
const router = useRouter();
const search = ref('');

function submitSearch() {
  const query = search.value.trim();
  if (!query) {
    return;
  }
  router.push({ name: 'peta', query: { q: query } });
}
</script>

<template>
  <header class="sticky top-0 z-30 border-b border-line bg-canvas/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
    <div class="flex items-center gap-3">
      <button
        class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line text-brand-500 transition hover:bg-brand-50 lg:hidden"
        aria-label="Buka menu"
        @click="$emit('toggle-sidebar')"
      >
        <AppIcon name="menu" :size="17" />
      </button>

      <nav class="min-w-0 flex-1" aria-label="Breadcrumb">
        <ol class="flex items-center gap-2 text-[12.5px]">
          <li v-for="(crumb, index) in route.meta.breadcrumb ?? []" :key="crumb" class="flex items-center gap-2">
            <span v-if="index > 0" class="text-[#c2bdb0]" aria-hidden="true">/</span>
            <RouterLink
              v-if="index === 0"
              :to="{ name: 'landing' }"
              class="truncate text-muted transition hover:text-brand-500"
            >
              {{ crumb }}
            </RouterLink>
            <span
              v-else
              class="truncate"
              :class="index === (route.meta.breadcrumb?.length ?? 0) - 1 ? 'font-medium text-navy-700' : 'text-muted'"
              :aria-current="index === (route.meta.breadcrumb?.length ?? 0) - 1 ? 'page' : undefined"
            >
              {{ crumb }}
            </span>
          </li>
        </ol>
      </nav>

      <NotificationBell />

      <form
        v-if="route.name !== 'kebakaran'"
        class="hidden w-[260px] items-center gap-2 rounded-md border border-line bg-paper px-3 py-2 text-muted transition focus-within:border-brand-400 md:flex"
        @submit.prevent="submitSearch"
      >
        <AppIcon name="search" :size="15" />
        <input
          v-model="search"
          type="search"
          placeholder="Cari fasilitas"
          class="w-full border-none bg-transparent text-[12.5px] text-navy-700 outline-none placeholder:text-muted"
          aria-label="Cari fasilitas"
        />
      </form>
    </div>
  </header>
</template>