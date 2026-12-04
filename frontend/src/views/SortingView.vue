<script setup>
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import { useAsync } from '../composables/useAsync.js';
import { listWasteClasses } from '../api/wasteClasses.js';
import { useAuthStore } from '../stores/auth.js';
import { categoryBadgeClass, categoryTone, mappingBadgeClass, mappingStatusLabel } from '../utils/format.js';

const route = useRoute();
const auth = useAuthStore();
const showEstimation = computed(() => !auth.isNasabah);

const { data: wasteClasses, error, loading, run: loadWasteClasses } = useAsync(listWasteClasses);

const search = ref('');
const activeCategory = ref('Semua');

const highlightCode = computed(() => (typeof route.query.class === 'string' ? route.query.class : ''));

const categories = computed(() => {
  if (!wasteClasses.value) {
    return [];
  }
  return [...new Set(wasteClasses.value.map((item) => item.category))];
});

const filteredClasses = computed(() => {
  const keyword = search.value.trim().toLowerCase();
  return (wasteClasses.value ?? []).filter((item) => {
    if (activeCategory.value !== 'Semua' && item.category !== activeCategory.value) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    const haystack = [
      item.display_name,
      item.class_name,
      item.class_code,
      item.category,
      ...item.materials.map((material) => material.material_name),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(keyword);
  });
});

async function initialize() {
  const result = await loadWasteClasses();
  if (!result || !highlightCode.value) {
    return;
  }
  await nextTick();
  document.getElementById(`class-${highlightCode.value}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

onMounted(initialize);
</script>

<template>
  <div>
    <PageHeader
      title="Rekomendasi Pemilahan"
      subtitle="Panduan memilah dan menangani 15 kelas sampah berdasarkan data kelas dan pemetaan material pada sumber data."
    >
      <template #actions>
        <RouterLink v-if="showEstimation" :to="{ name: 'estimasi' }" class="btn btn-secondary">
          <AppIcon name="calc" :size="16" />
          Estimasi nilai
        </RouterLink>
      </template>
    </PageHeader>

    <div class="card mb-5 p-4">
      <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div class="flex flex-1 items-center gap-2 rounded-xl border border-line bg-canvas px-3.5 py-2.5 focus-within:border-brand-400 focus-within:bg-paper">
          <AppIcon name="search" :size="16" class="text-muted" />
          <input
            v-model="search"
            type="search"
            placeholder="Cari kelas, kode, atau material..."
            class="w-full bg-transparent text-[13px] text-navy-700 outline-none placeholder:text-muted"
            aria-label="Cari kelas sampah"
          />
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="badge cursor-pointer transition"
            :class="activeCategory === 'Semua' ? '' : 'badge-muted opacity-80 hover:opacity-100'"
            @click="activeCategory = 'Semua'"
          >
            Semua
          </button>
          <button
            v-for="category in categories"
            :key="category"
            type="button"
            class="badge cursor-pointer transition"
            :class="activeCategory === category ? categoryBadgeClass(category) : 'badge-muted opacity-80 hover:opacity-100'"
            @click="activeCategory = category"
          >
            {{ category }}
          </button>
        </div>
      </div>
    </div>

    <AsyncState
      :loading="loading"
      :error="error"
      :empty="!loading && !error && filteredClasses.length === 0"
      empty-title="Kelas tidak ditemukan"
      empty-text="Ubah kata kunci atau pilih kategori lain."
      @retry="loadWasteClasses"
    >
      <p class="mb-3 text-[12px] text-soft">Menampilkan {{ filteredClasses.length }} dari {{ wasteClasses?.length ?? 0 }} kelas sampah.</p>

      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <article
          v-for="wasteClass in filteredClasses"
          :id="`class-${wasteClass.class_code}`"
          :key="wasteClass.id"
          class="card flex flex-col transition"
          :class="highlightCode === wasteClass.class_code ? 'ring-2 ring-brand-300' : ''"
        >
          <div class="card-head">
            <div class="min-w-0">
              <h2 class="text-[15px] font-bold text-navy-700">{{ wasteClass.display_name }}</h2>
              <p class="mono mt-1 text-[11px] text-muted">{{ wasteClass.class_code }}</p>
            </div>
            <StatusPill :tone="categoryTone(wasteClass.category)">{{ wasteClass.category }}</StatusPill>
          </div>

          <div class="card-body flex-1 space-y-4">
            <div class="rounded-xl border border-line bg-canvas/70 p-3.5">
              <div class="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-brand-500">
                <AppIcon name="sort" :size="14" />
                Cara memilah
              </div>
              <p
                class="text-[12.5px] leading-relaxed"
                :class="wasteClass.sorting_instruction ? 'text-soft' : 'italic text-muted'"
              >
                {{
                  wasteClass.sorting_instruction ||
                  'Instruksi pemilahan belum tersedia. Administrator dapat menambahkannya melalui panel verifikasi.'
                }}
              </p>
            </div>

            <div class="rounded-xl border border-line bg-canvas/70 p-3.5">
              <div class="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-eco-500">
                <AppIcon name="trash" :size="14" />
                Penanganan
              </div>
              <p
                class="text-[12.5px] leading-relaxed"
                :class="wasteClass.handling_instruction ? 'text-soft' : 'italic text-muted'"
              >
                {{
                  wasteClass.handling_instruction ||
                  'Instruksi penanganan belum tersedia. Administrator dapat menambahkannya melalui panel verifikasi.'
                }}
              </p>
            </div>

            <div>
              <p class="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted">Material sumber</p>
              <div v-if="wasteClass.materials.length" class="flex flex-wrap gap-1.5">
                <span
                  v-for="material in wasteClass.materials"
                  :key="material.material_name"
                  class="badge"
                  :class="mappingBadgeClass(material.mapping_status)"
                  :title="mappingStatusLabel(material.mapping_status)"
                >
                  {{ material.material_name }}
                  <span class="font-normal opacity-70">- {{ mappingStatusLabel(material.mapping_status) }}</span>
                </span>
              </div>
              <p v-else class="text-[12px] text-soft">Belum ada pemetaan material untuk kelas ini.</p>
            </div>
          </div>

          <div class="flex flex-wrap gap-2 border-t border-line px-5 py-3.5">
            <RouterLink
              v-if="showEstimation"
              :to="{ name: 'estimasi', query: { class: wasteClass.class_code } }"
              class="btn btn-secondary btn-sm"
            >
              <AppIcon name="calc" :size="14" />
              Estimasi nilai
            </RouterLink>
            <RouterLink :to="{ name: 'rekomendasi', query: { class: wasteClass.class_code } }" class="btn btn-ghost btn-sm">
              <AppIcon name="route" :size="14" />
              Cari fasilitas
            </RouterLink>
          </div>
        </article>
      </div>
    </AsyncState>
  </div>
</template>
