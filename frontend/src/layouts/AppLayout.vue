<script setup>
import { ref, watch } from 'vue';
import AppSidebar from '../components/layout/AppSidebar.vue';
import AppTopbar from '../components/layout/AppTopbar.vue';

const STORAGE_KEY = 'pilahin-sidebar-collapsed';

function readCollapsed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

const sidebarOpen = ref(false);
const sidebarCollapsed = ref(readCollapsed());

watch(sidebarCollapsed, (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // Penyimpanan lokal tidak tersedia; mode tetap berlaku pada sesi ini.
  }
});
</script>

<template>
  <div
    class="min-h-screen lg:grid"
    :class="sidebarCollapsed ? 'lg:grid-cols-[76px_1fr]' : 'lg:grid-cols-[272px_1fr]'"
  >
    <AppSidebar
      :open="sidebarOpen"
      :collapsed="sidebarCollapsed"
      @close="sidebarOpen = false"
      @toggle-collapse="sidebarCollapsed = !sidebarCollapsed"
    />
    <div
      v-if="sidebarOpen"
      class="fixed inset-0 z-40 bg-navy-900/50 lg:hidden"
      @click="sidebarOpen = false"
    ></div>

    <div class="flex min-w-0 flex-col">
      <AppTopbar @toggle-sidebar="sidebarOpen = !sidebarOpen" />
      <main class="mx-auto w-full max-w-[1500px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <slot />
      </main>
    </div>
  </div>
</template>
