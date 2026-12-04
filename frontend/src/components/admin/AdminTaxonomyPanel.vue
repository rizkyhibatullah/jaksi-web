<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import {
  listMaterialMappings,
  updateMaterialMapping,
  updateWasteClass,
} from '../../api/admin.js';
import { listWasteClasses } from '../../api/wasteClasses.js';
import { mappingBadgeClass, mappingStatusLabel } from '../../utils/format.js';

const emit = defineEmits(['session-expired']);

const mappings = ref([]);
const wasteClasses = ref([]);
const loading = ref(false);
const loadError = ref(null);
const saving = ref(null);
const feedback = ref(null);
const search = ref('');
const statusFilter = ref('');
const instructionClassId = ref('');
const sortingInstruction = ref('');
const handlingInstruction = ref('');

const mappingStatuses = ['verified', 'conditional', 'unmapped'];

const filteredMappings = computed(() => {
  const keyword = search.value.trim().toLowerCase();
  return mappings.value.filter((mapping) => {
    if (statusFilter.value && mapping.mapping_status !== statusFilter.value) {
      return false;
    }
    if (!keyword) {
      return true;
    }
    return (
      mapping.material_name.toLowerCase().includes(keyword) ||
      (mapping.waste_class_name ?? '').toLowerCase().includes(keyword)
    );
  });
});

const selectedClass = computed(
  () => wasteClasses.value.find((item) => String(item.id) === String(instructionClassId.value)) ?? null,
);

function handleError(error) {
  if (error.status === 401) {
    emit('session-expired');
    return;
  }
  const details = Array.isArray(error.details)
    ? error.details.map((detail) => `${detail.field}: ${detail.message}`).join('; ')
    : '';
  feedback.value = {
    type: 'error',
    text: details ? `${error.message} ${details}` : error.message,
  };
}

function toDraft(mapping) {
  return {
    ...mapping,
    draft_class: mapping.waste_class_id === null ? '' : String(mapping.waste_class_id),
    draft_status: mapping.mapping_status,
    draft_notes: mapping.verification_notes ?? '',
  };
}

async function load() {
  loading.value = true;
  loadError.value = null;
  feedback.value = null;
  try {
    const [mappingRows, classes] = await Promise.all([listMaterialMappings(), listWasteClasses()]);
    mappings.value = mappingRows.map(toDraft);
    wasteClasses.value = classes;
    if (!instructionClassId.value && classes.length > 0) {
      instructionClassId.value = String(classes[0].id);
    }
  } catch (error) {
    if (error.status === 401) {
      emit('session-expired');
      return;
    }
    loadError.value = error.message;
  } finally {
    loading.value = false;
  }
}

function onStatusChange(mapping) {
  if (mapping.draft_status === 'unmapped') {
    mapping.draft_class = '';
  }
}

async function saveMapping(mapping) {
  const key = `mapping-${mapping.id}`;
  saving.value = key;
  feedback.value = null;
  try {
    const row = await updateMaterialMapping(mapping.id, {
      waste_class_id:
        mapping.draft_status === 'unmapped' || !mapping.draft_class
          ? null
          : Number(mapping.draft_class),
      mapping_status: mapping.draft_status,
      verification_notes: mapping.draft_notes.trim() || null,
    });
    Object.assign(mapping, toDraft(row));
    feedback.value = {
      type: 'success',
      text: `Pemetaan ${mapping.material_name} disimpan dan diterapkan ke data fasilitas.`,
    };
  } catch (error) {
    handleError(error);
  } finally {
    saving.value = null;
  }
}

async function saveInstructions() {
  if (!selectedClass.value) {
    return;
  }
  saving.value = 'instructions';
  feedback.value = null;
  try {
    const row = await updateWasteClass(selectedClass.value.id, {
      sorting_instruction: sortingInstruction.value.trim() || null,
      handling_instruction: handlingInstruction.value.trim() || null,
    });
    Object.assign(selectedClass.value, row);
    feedback.value = {
      type: 'success',
      text: `Rekomendasi kelas ${row.display_name} disimpan.`,
    };
  } catch (error) {
    handleError(error);
  } finally {
    saving.value = null;
  }
}

watch(selectedClass, (value) => {
  sortingInstruction.value = value?.sorting_instruction ?? '';
  handlingInstruction.value = value?.handling_instruction ?? '';
});

onMounted(load);
</script>

<template>
  <section class="card mt-5">
    <div class="card-head">
      <div>
        <h2 class="card-title">Pemetaan material &amp; rekomendasi</h2>
        <p class="card-sub">
          Kelola pemetaan material sumber ke kelas sampah serta instruksi pemilahan dan penanganan.
        </p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" @click="load">
        <AppIcon name="refresh" :size="14" />
        Muat ulang
      </button>
    </div>

    <div class="card-body">
      <div v-if="loading" class="flex items-center gap-3 py-8 text-[13px] text-soft">
        <span class="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
        Memuat pemetaan material...
      </div>

      <div v-else-if="loadError" class="rounded-xl border border-danger-100 bg-danger-100/60 p-4">
        <p class="text-[12.5px] text-danger-500">{{ loadError }}</p>
        <button type="button" class="btn btn-secondary btn-sm mt-3" @click="load">Coba lagi</button>
      </div>

      <div v-else class="space-y-5">
        <div
          v-if="feedback"
          class="flex items-start gap-2 rounded-xl border p-3 text-[12px]"
          :class="feedback.type === 'success' ? 'border-eco-100 bg-eco-100/60 text-navy-700' : 'border-danger-100 bg-danger-100/60 text-danger-500'"
        >
          <AppIcon :name="feedback.type === 'success' ? 'check' : 'alert'" :size="15" class="mt-0.5 shrink-0" />
          <span>{{ feedback.text }}</span>
        </div>

        <div class="overflow-hidden rounded-xl border border-line">
          <div class="flex flex-col gap-2 border-b border-line bg-canvas px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p class="text-[12px] font-semibold text-navy-700">Pemetaan material</p>
              <p class="text-[11px] text-soft">{{ filteredMappings.length }} dari {{ mappings.length }} material</p>
            </div>
            <div class="flex flex-col gap-2 sm:flex-row">
              <input
                v-model="search"
                type="search"
                class="input sm:w-[220px]"
                placeholder="Cari material atau kelas..."
                aria-label="Cari pemetaan material"
              />
              <select v-model="statusFilter" class="select sm:w-[170px]" aria-label="Filter status pemetaan">
                <option value="">Semua status</option>
                <option v-for="status in mappingStatuses" :key="status" :value="status">
                  {{ mappingStatusLabel(status) }}
                </option>
              </select>
            </div>
          </div>

          <div v-if="filteredMappings.length === 0" class="px-4 py-6 text-center text-[12px] text-soft">
            Tidak ada material yang sesuai.
          </div>
          <div v-else class="max-h-[520px] overflow-auto">
            <table class="data-table" data-testid="mapping-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Kelas sampah</th>
                  <th>Status</th>
                  <th>Catatan</th>
                  <th class="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="mapping in filteredMappings" :key="mapping.id">
                  <td class="min-w-[150px]">
                    <div class="font-medium">{{ mapping.material_name }}</div>
                    <span class="badge mt-1" :class="mappingBadgeClass(mapping.mapping_status)">
                      {{ mappingStatusLabel(mapping.mapping_status) }}
                    </span>
                  </td>
                  <td class="min-w-[210px]">
                    <select
                      v-model="mapping.draft_class"
                      class="select"
                      :disabled="mapping.draft_status === 'unmapped'"
                      :aria-label="`Kelas sampah ${mapping.material_name}`"
                    >
                      <option value="">Belum dipetakan</option>
                      <option v-for="wasteClass in wasteClasses" :key="wasteClass.id" :value="String(wasteClass.id)">
                        {{ wasteClass.display_name }}
                      </option>
                    </select>
                  </td>
                  <td class="min-w-[160px]">
                    <select
                      v-model="mapping.draft_status"
                      class="select"
                      :aria-label="`Status pemetaan ${mapping.material_name}`"
                      @change="onStatusChange(mapping)"
                    >
                      <option v-for="status in mappingStatuses" :key="status" :value="status">
                        {{ mappingStatusLabel(status) }}
                      </option>
                    </select>
                  </td>
                  <td class="min-w-[200px]">
                    <input
                      v-model="mapping.draft_notes"
                      type="text"
                      maxlength="2000"
                      class="input"
                      placeholder="Catatan verifikasi"
                      :aria-label="`Catatan pemetaan ${mapping.material_name}`"
                    />
                  </td>
                  <td class="text-right">
                    <button
                      type="button"
                      class="btn btn-secondary btn-sm"
                      :disabled="saving === `mapping-${mapping.id}`"
                      @click="saveMapping(mapping)"
                    >
                      <span v-if="saving === `mapping-${mapping.id}`" class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
                      Simpan
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="rounded-xl border border-line p-4">
          <div class="mb-3">
            <p class="text-[12px] font-semibold text-navy-700">Rekomendasi pemilahan &amp; penanganan</p>
            <p class="text-[11px] text-soft">Perbarui instruksi yang tampil pada hasil deteksi dan halaman pemilahan.</p>
          </div>

          <div class="mb-3 max-w-[320px]">
            <label for="instruction-class" class="label">Kelas sampah</label>
            <select id="instruction-class" v-model="instructionClassId" class="select" data-testid="instruction-class">
              <option v-for="wasteClass in wasteClasses" :key="wasteClass.id" :value="String(wasteClass.id)">
                {{ wasteClass.display_name }} ({{ wasteClass.class_code }})
              </option>
            </select>
          </div>

          <div v-if="selectedClass" class="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div>
              <label for="sorting-instruction" class="label">Instruksi pemilahan</label>
              <textarea
                id="sorting-instruction"
                v-model="sortingInstruction"
                rows="5"
                maxlength="4000"
                class="input"
                placeholder="Pisahkan dari sampah basah, lipat, dan simpan dalam kondisi kering."
              ></textarea>
            </div>
            <div>
              <label for="handling-instruction" class="label">Instruksi penanganan</label>
              <textarea
                id="handling-instruction"
                v-model="handlingInstruction"
                rows="5"
                maxlength="4000"
                class="input"
                placeholder="Arahkan ke fasilitas yang sesuai."
              ></textarea>
            </div>
          </div>

          <div class="mt-3 flex items-center justify-between gap-3">
            <p class="text-[11px] text-soft">Kosongkan isi untuk menghapus instruksi.</p>
            <button
              type="button"
              class="btn btn-primary"
              :disabled="!selectedClass || saving === 'instructions'"
              @click="saveInstructions"
            >
              <span v-if="saving === 'instructions'" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
              <AppIcon v-else name="check" :size="15" />
              Simpan rekomendasi
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>