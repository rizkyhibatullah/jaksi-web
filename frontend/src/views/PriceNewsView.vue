<script setup>
import { onMounted, ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import {
  categoryBadgeClass,
  formatDateTime,
  formatNumber,
  formatPrice,
} from '../utils/format.js';
import { listWastePriceNews } from '../api/wastePrices.js';

const CONDITIONS = {
  clean: 'Bersih',
  mixed: 'Campur',
  contaminated: 'Kotor',
};

const news = ref([]);
const loading = ref(true);
const error = ref(null);

function conditionLabel(value) {
  return CONDITIONS[value] ?? value ?? '-';
}

function changeLabel(item) {
  if (item.change_amount === null) {
    return 'Versi awal';
  }
  const sign = item.change_amount > 0 ? '+' : '-';
  return `${sign}${formatPrice(Math.abs(item.change_amount))}`;
}

async function load() {
  loading.value = true;
  error.value = null;
  try {
    news.value = await listWastePriceNews({ limit: 20 });
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div>
    <PageHeader
      title="Info Harga Sampah"
      subtitle="Perubahan terbaru harga acuan bank sampah per material dan kondisi. Harga berlaku global untuk seluruh unit."
    >
      <template #actions>
        <RouterLink :to="{ name: 'dashboard' }" class="btn btn-secondary btn-sm">
          <AppIcon name="dashboard" :size="14" />
          Dashboard
        </RouterLink>
      </template>
    </PageHeader>

    <AsyncState
      :loading="loading"
      :error="error"
      :empty="news.length === 0"
      empty-title="Belum ada berita harga"
      empty-text="Perubahan harga acuan akan muncul di sini setelah administrator mencatat versi baru."
      loading-text="Memuat berita harga..."
      error-title="Berita harga gagal dimuat"
      @retry="load"
    >
      <div class="space-y-3">
        <article
          v-for="item in news"
          :key="item.price_reference_id"
          class="card p-5"
        >
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-[16px] font-semibold text-navy-700">
                  {{ item.display_name }}
                </h3>
                <span class="badge" :class="categoryBadgeClass(item.category)">
                  {{ item.category }}
                </span>
                <span class="badge badge-muted">{{ conditionLabel(item.condition) }}</span>
              </div>
              <p class="mt-1 text-[12px] text-soft">
                {{ item.class_code }} &middot; Berlaku {{ item.effective_from }}
              </p>
            </div>

            <div class="shrink-0 sm:text-right">
              <p class="text-[20px] font-semibold text-navy-700">
                {{ formatPrice(item.price) }}<span class="text-[12px] font-normal text-soft">/kg</span>
              </p>
              <p class="text-[11.5px] text-soft">
                <template v-if="item.previous_price !== null">
                  Sebelumnya {{ formatPrice(item.previous_price) }}
                </template>
                <template v-else>Versi awal</template>
              </p>
              <p v-if="item.change_amount !== null" class="mt-1 text-[11.5px] font-semibold text-navy-700">
                {{ changeLabel(item) }}
                <span v-if="item.change_percentage !== null">
                  ({{ formatNumber(item.change_percentage) }}%)
                </span>
              </p>
            </div>
          </div>

          <p v-if="item.notes" class="mt-4 rounded-lg bg-canvas px-3 py-2 text-[12px] leading-relaxed text-soft">
            {{ item.notes }}
          </p>

          <p class="mt-3 text-[10.5px] text-soft">
            Dicatat {{ formatDateTime(item.created_at) }}
            <template v-if="item.created_by_name">oleh {{ item.created_by_name }}</template>
          </p>
        </article>
      </div>
    </AsyncState>
  </div>
</template>
