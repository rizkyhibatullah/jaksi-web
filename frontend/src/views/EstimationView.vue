<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import { useAsync } from '../composables/useAsync.js';
import { useDetectionStore } from '../stores/detection.js';
import { listWasteClasses } from '../api/wasteClasses.js';
import { createEstimation } from '../api/estimations.js';
import {
  estimationStatusLabel,
  estimationStatusTone,
  formatDateTime,
  formatPrice,
  verificationStatusLabel,
} from '../utils/format.js';

const route = useRoute();
const detectionStore = useDetectionStore();

const { data: wasteClasses, error: classesError, loading: classesLoading, run: loadWasteClasses } = useAsync(listWasteClasses);

const wasteClassId = ref('');
const weightInput = ref('');
const selectedFacilityId = ref(null);
const selectedMaterialName = ref(null);
const submitting = ref(false);
const formError = ref(null);
const result = ref(null);

const selectableOptions = computed(() => (result.value?.price_options ?? []).filter((option) => option.facility_id !== null));

watch(wasteClassId, () => {
  selectedFacilityId.value = null;
  selectedMaterialName.value = null;
});

async function submitEstimation() {
  formError.value = null;

  const weight = Number(weightInput.value);
  if (!wasteClassId.value) {
    formError.value = 'Pilih kelas sampah terlebih dahulu.';
    return;
  }
  if (!Number.isFinite(weight) || weight <= 0) {
    formError.value = 'Berat aktual harus berupa angka lebih dari 0 kg.';
    return;
  }

  submitting.value = true;
  try {
    result.value = await createEstimation({
      wasteClassId: Number(wasteClassId.value),
      actualWeightKg: weight,
      facilityId: selectedFacilityId.value,
      materialName: selectedMaterialName.value,
    });
  } catch (error) {
    formError.value = error.message;
  } finally {
    submitting.value = false;
  }
}

function chooseOption(option) {
  selectedFacilityId.value = option.facility_id;
  selectedMaterialName.value = option.material_name;
  submitEstimation();
}

function useDetectedClass(detected) {
  wasteClassId.value = String(detected.id);
  selectedFacilityId.value = null;
  selectedMaterialName.value = null;
  result.value = null;
}

async function initialize() {
  const classes = await loadWasteClasses();
  if (!classes) {
    return;
  }
  const requestedCode = typeof route.query.class === 'string' ? route.query.class : '';
  const requested = classes.find((item) => item.class_code === requestedCode);
  if (requested) {
    wasteClassId.value = String(requested.id);
  }
}

onMounted(initialize);
</script>

<template>
  <div>
    <PageHeader
      title="Estimasi Nilai Ekonomi"
      subtitle="Hitung estimasi nilai sampah dari berat aktual dan harga yang tercatat. Nilai hanya dihitung bila harga sudah terverifikasi dan satuannya berupa satuan berat."
    />

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div class="card xl:col-span-1">
        <div class="card-head">
          <div>
            <h2 class="card-title">Data estimasi</h2>
            <p class="card-sub">Berat aktual diisi manual karena model tidak memprediksi berat.</p>
          </div>
        </div>
        <div class="card-body">
          <AsyncState
            :loading="classesLoading"
            :error="classesError"
            :empty="!classesLoading && !classesError && (wasteClasses?.length ?? 0) === 0"
            empty-text="Kelas sampah belum tersedia."
            @retry="loadWasteClasses"
          >
            <form class="space-y-4" @submit.prevent="submitEstimation">
              <div>
                <label for="waste-class" class="label">Kelas sampah</label>
                <select id="waste-class" v-model="wasteClassId" class="select" required>
                  <option value="" disabled>Pilih kelas sampah</option>
                  <option v-for="wasteClass in wasteClasses" :key="wasteClass.id" :value="String(wasteClass.id)">
                    {{ wasteClass.display_name }} ({{ wasteClass.class_code }})
                  </option>
                </select>
              </div>

              <div>
                <label for="weight" class="label">Berat aktual (kg)</label>
                <input
                  id="weight"
                  v-model="weightInput"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputmode="decimal"
                  class="input"
                  placeholder="Contoh: 2.5"
                  required
                />
                <span class="hint">Masukkan berat yang benar-benar ditimbang, bukan perkiraan model.</span>
              </div>

              <div v-if="detectionStore.detectedClasses.length" class="rounded-xl border border-info-50 bg-info-50/60 p-3">
                <p class="mb-2 text-[11px] font-bold uppercase tracking-wide text-info-500">Kelas dari deteksi terakhir</p>
                <div class="flex flex-wrap gap-1.5">
                  <button
                    v-for="detected in detectionStore.detectedClasses"
                    :key="detected.id"
                    type="button"
                    class="badge cursor-pointer"
                    :class="String(wasteClassId) === String(detected.id) ? '' : 'badge-muted'"
                    @click="useDetectedClass(detected)"
                  >
                    {{ detected.display_name }}
                  </button>
                </div>
              </div>

              <div v-if="formError" class="flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500">
                <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
                <span>{{ formError }}</span>
              </div>

              <button type="submit" class="btn btn-primary w-full" :disabled="submitting">
                <span v-if="submitting" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
                <AppIcon v-else name="calc" :size="16" />
                {{ submitting ? 'Menghitung...' : 'Hitung estimasi' }}
              </button>
            </form>
          </AsyncState>
        </div>
      </div>

      <div class="xl:col-span-2">
        <div v-if="!result" class="card flex h-full flex-col items-center justify-center px-6 py-16 text-center">
          <div class="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-500">
            <AppIcon name="money" :size="22" />
          </div>
          <p class="text-sm font-semibold text-navy-700">Belum ada estimasi</p>
          <p class="mt-1 max-w-md text-[12.5px] leading-relaxed text-soft">
            Pilih kelas sampah dan isi berat aktual. Jika harga tersedia dari beberapa fasilitas, pilih salah satu referensi harga.
          </p>
        </div>

        <div v-else class="space-y-5">
          <div class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Hasil estimasi</h2>
                <p class="card-sub">{{ result.waste_class.display_name }} - {{ result.actual_weight_kg }} kg</p>
              </div>
              <StatusPill :tone="estimationStatusTone(result.estimation_status)">
                {{ estimationStatusLabel(result.estimation_status) }}
              </StatusPill>
            </div>
            <div class="card-body">
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div class="rounded-xl bg-canvas p-4">
                  <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Estimasi nilai</p>
                  <p class="mt-1 text-xl font-bold text-navy-700">
                    {{ result.estimated_value === null ? 'Tidak dihitung' : formatPrice(result.estimated_value) }}
                  </p>
                </div>
                <div class="rounded-xl bg-canvas p-4">
                  <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Harga referensi</p>
                  <p class="mt-1 text-xl font-bold text-navy-700">
                    {{ result.price_reference === null ? 'Belum dipilih' : formatPrice(result.price_reference) }}
                  </p>
                  <p class="mt-1 text-[11px] text-soft">{{ result.unit ? `per ${result.unit}` : 'Satuan belum tersedia' }}</p>
                </div>
                <div class="rounded-xl bg-canvas p-4">
                  <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Fasilitas</p>
                  <p class="mt-1 text-[13px] font-bold text-navy-700">{{ result.facility?.name ?? 'Belum dipilih' }}</p>
                  <p class="mt-1 text-[11px] text-soft">{{ result.source_type ?? 'Sumber belum tersedia' }}</p>
                </div>
              </div>

              <div v-if="result.price_range" class="mt-4 rounded-xl border border-line p-3.5">
                <p class="text-[11px] font-bold uppercase tracking-wide text-muted">Rentang harga kandidat</p>
                <p class="mt-1 text-[13px] font-semibold text-navy-700">
                  {{ formatPrice(result.price_range.min) }} - {{ formatPrice(result.price_range.max) }}
                  <span class="font-normal text-soft">({{ result.price_range.unit ?? 'satuan belum tersedia' }})</span>
                </p>
                <p v-if="result.estimation_status === 'price_unverified'" class="mt-1 text-[10.5px] text-[#8a5a1c]">
                  Rentang dapat memuat harga yang belum diverifikasi dan bukan dasar nilai final.
                </p>
              </div>

              <div v-if="result.notes.length" class="mt-4 space-y-2">
                <div
                  v-for="note in result.notes"
                  :key="note"
                  class="flex items-start gap-2 rounded-xl border p-3 text-[12px]"
                  :class="result.estimation_status === 'computed' ? 'border-eco-100 bg-eco-100/50 text-navy-700' : 'border-warn-100 bg-warn-100/50 text-[#8a5a06]'"
                >
                  <AppIcon :name="result.estimation_status === 'computed' ? 'check' : 'alert'" :size="15" class="mt-0.5 shrink-0" />
                  <span>{{ note }}</span>
                </div>
              </div>

              <div v-if="result.source_url" class="mt-3">
                <a :href="result.source_url" target="_blank" rel="noopener" class="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-500 hover:underline">
                  Buka sumber harga
                  <AppIcon name="external" :size="13" />
                </a>
              </div>
            </div>
          </div>

          <div v-if="result.price_options.length" class="card">
            <div class="card-head">
              <div>
                <h2 class="card-title">Opsi harga</h2>
                <p class="card-sub">
                  {{ result.estimation_status === 'price_selection_required' ? 'Pilih satu fasilitas sebagai referensi harga.' : 'Daftar harga kandidat untuk kelas ini.' }}
                </p>
              </div>
              <StatusPill tone="muted">{{ result.price_options.length }} opsi</StatusPill>
            </div>
            <div class="overflow-x-auto">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Fasilitas</th>
                    <th>Material</th>
                    <th>Harga</th>
                    <th>Satuan</th>
                    <th>Status</th>
                    <th class="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="option in result.price_options" :key="option.id">
                    <td class="max-w-[220px]">
                      <div class="truncate font-semibold">{{ option.facility_name ?? 'Tanpa fasilitas' }}</div>
                      <div class="mono text-[10.5px] text-muted">{{ formatDateTime(option.scraped_at) }}</div>
                    </td>
                    <td>{{ option.material_name }}</td>
                    <td class="whitespace-nowrap font-semibold">{{ formatPrice(option.price) }}</td>
                    <td>
                      <span v-if="option.unit" class="mono">{{ option.unit }}</span>
                      <span v-else class="badge badge-warn">Belum tersedia</span>
                    </td>
                    <td>
                      <StatusPill :tone="option.verification_status === 'verified' ? 'eco' : 'muted'">
                        {{ verificationStatusLabel(option.verification_status) }}
                      </StatusPill>
                    </td>
                    <td class="text-right">
                      <button
                        v-if="option.facility_id !== null && (String(option.facility_id) !== String(selectedFacilityId) || option.material_name !== selectedMaterialName)"
                        type="button"
                        class="btn btn-secondary btn-sm"
                        :disabled="submitting"
                        @click="chooseOption(option)"
                      >
                        Pilih
                      </button>
                      <span v-else class="text-[11px] text-muted">-</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-if="result.estimation_status === 'price_selection_required' && selectableOptions.length === 0" class="border-t border-line px-5 py-3 text-[11.5px] text-soft">
              Tidak ada opsi harga yang terhubung ke fasilitas sehingga harga belum dapat dipilih otomatis.
            </div>
          </div>

          <div class="card p-4">
            <div class="flex items-start gap-2 text-[11.5px] leading-relaxed text-soft">
              <AppIcon name="info" :size="15" class="mt-0.5 shrink-0 text-brand-500" />
              <p>
                Estimasi bukan penawaran harga. Nilai hanya dihitung bila harga sudah terverifikasi dan satuannya
                berupa satuan berat.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
