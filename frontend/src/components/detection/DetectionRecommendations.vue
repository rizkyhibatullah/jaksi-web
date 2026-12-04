<script setup>
import { computed } from 'vue';
import StatusPill from '../ui/StatusPill.vue';
import { categoryBadgeClass } from '../../utils/format.js';

const props = defineProps({
  items: { type: Array, required: true },
  showEstimationLink: { type: Boolean, default: true },
});

const groupedItems = computed(() => {
  const groups = new Map();
  for (const item of props.items) {
    const key = String(item.waste_class_id ?? item.class_code);
    const group = groups.get(key);
    if (group) {
      group.count += 1;
      continue;
    }
    groups.set(key, { ...item, count: 1 });
  }
  return [...groups.values()];
});
</script>

<template>
  <section class="card mt-5">
    <div class="card-head">
      <div>
        <h2 class="card-title">Rekomendasi pemilahan</h2>
        <p class="card-sub">
          Satu panduan per kelas sampah; jumlah objek yang terdeteksi ditampilkan pada setiap kartu.
        </p>
      </div>
      <StatusPill tone="muted">{{ groupedItems.length }} kelas unik</StatusPill>
    </div>
    <div class="card-body">
      <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <article
          v-for="group in groupedItems"
          :key="group.waste_class_id ?? group.class_code"
          class="rounded-xl border border-line p-4"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="truncate text-[13px] font-bold text-navy-700">{{ group.display_name }}</h3>
              <p class="mono mt-0.5 text-[10.5px] text-muted">{{ group.class_code }}</p>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-1">
              <span class="badge" :class="categoryBadgeClass(group.category)">
                {{ group.category }}
              </span>
              <span class="badge badge-muted">{{ group.count }} objek</span>
            </div>
          </div>

          <div class="mt-3 space-y-2.5">
            <div>
              <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Cara memilah</p>
              <p class="mt-0.5 text-[12px] leading-relaxed text-soft">
                {{ group.sorting_instruction || 'Instruksi pemilahan belum tersedia.' }}
              </p>
            </div>
            <div>
              <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Cara menangani</p>
              <p class="mt-0.5 text-[12px] leading-relaxed text-soft">
                {{ group.handling_instruction || 'Instruksi penanganan belum tersedia.' }}
              </p>
            </div>
          </div>

          <div class="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
            <RouterLink
              :to="{ name: 'pemilahan', query: { class: group.class_code } }"
              class="btn btn-ghost btn-sm"
            >
              Panduan lengkap
            </RouterLink>
            <RouterLink
              v-if="showEstimationLink"
              :to="{ name: 'estimasi', query: { class: group.class_code } }"
              class="btn btn-ghost btn-sm text-brand-500"
            >
              Estimasi nilai
            </RouterLink>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>
