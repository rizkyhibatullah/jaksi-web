<script setup>
import { inject } from 'vue';
import AppIcon from '../components/ui/AppIcon.vue';
import NasabahListCard from '../components/manager/NasabahListCard.vue';
import { MANAGER_UNIT_KEY } from '../composables/useManagerUnit.js';

const manager = inject(MANAGER_UNIT_KEY);
</script>

<template>
  <div>
    <div
      v-if="manager.state.createdCredentials"
      class="mb-5 flex items-start gap-3 rounded-card border border-eco-100 bg-eco-100/50 p-4"
    >
      <AppIcon name="check" :size="18" class="mt-0.5 shrink-0 text-eco-500" />
      <div class="text-[12.5px] leading-relaxed text-soft">
        <p class="font-semibold text-navy-700">Nasabah berhasil dibuat</p>
        <p class="mt-1">
          Password sementara untuk
          <span class="font-semibold text-navy-700">
            {{ manager.state.createdCredentials.user.display_name }}
          </span>
          :
          <code class="rounded bg-paper px-1.5 py-0.5 font-semibold text-navy-700">
            {{ manager.state.createdCredentials.temporary_password }}
          </code>
        </p>
        <p class="mt-1">
          Sampaikan password ini secara langsung. Nasabah wajib menggantinya saat masuk
          pertama.
        </p>
      </div>
    </div>

    <div
      v-if="manager.state.actionError"
      class="mb-4 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
    >
      {{ manager.state.actionError }}
    </div>

    <NasabahListCard
      :key="manager.state.createFormKey"
      :rows="manager.state.rows"
      :filters="manager.state.filters"
      :creating="manager.state.creating"
      @apply-filters="manager.applyFilters"
      @create="manager.createNasabah"
      @verify="manager.verify"
      @change-status="manager.changeStatus"
    />
  </div>
</template>
