<script setup>
import { computed, reactive, ref, watch } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { estimateDetection } from '../../api/detections.js';
import {
  estimationStatusLabel,
  estimationStatusTone,
  formatConfidence,
  formatPrice,
} from '../../utils/format.js';

const props = defineProps({
  detection: { type: Object, required: true },
});

const emit = defineEmits(['updated']);

const weights = reactive({});
const facilities = reactive({});
const optionCache = reactive({});
const submitting = ref(false);
const error = ref(null);
const result = ref(null);

const items = computed(() => props.detection?.items ?? []);
const resultByItem = computed(
  () => new Map((result.value?.items ?? []).map((row) => [String(row.item_id), row])),
);
const rows = computed(() =>
  items.value.map((item) => {
    const estimationRow = resultByItem.value.get(String(item.id));
    return {
      item,
      estimation: estimationRow?.estimation ?? null,
    };
  }),
);

const stale = computed(() => {
  if (!result.value) {
    return false;
  }
  const savedWeights = new Map(
    result.value.items.map((row) => [String(row.item_id), Number(row.actual_weight_kg)]),
  );
  return items.value.some((item) => {
    const raw = weights[item.id];
    const hasWeight = raw !== '' && raw !== null && raw !== undefined && Number(raw) > 0;
    const saved = savedWeights.get(String(item.id));
    if (hasWeight && saved === undefined) {
      return true;
    }
    if (hasWeight && saved !== Number(raw)) {
      return true;
    }
    return !hasWeight && saved !== undefined;
  });
});

const totalLabel = computed(() => {
  if (!result.value || result.value.total_estimated_value === null) {
    return 'Belum dapat dihitung';
  }
  return formatPrice(result.value.total_estimated_value);
});

watch(
  () => props.detection?.id,
  () => {
    result.value = null;
    error.value = null;
    for (const key of Object.keys(weights)) {
      delete weights[key];
    }
    for (const key of Object.keys(facilities)) {
      delete facilities[key];
    }
    for (const key of Object.keys(optionCache)) {
      delete optionCache[key];
    }
    for (const item of items.value) {
      weights[item.id] = item.actual_weight_kg ?? '';
      facilities[item.id] = '';
    }
  },
  { immediate: true },
);

function facilityOptions(itemId, estimation) {
  const cached = optionCache[itemId];
  if (cached?.length) {
    return cached;
  }
  return estimation?.price_options ?? [];
}

function rememberOptions(payload) {
  for (const row of payload.items) {
    const key = String(row.item_id);
    if (!facilities[key] || !optionCache[key]?.length) {
      optionCache[key] = row.estimation.price_options ?? [];
    }
  }
}

function buildPayload() {
  return items.value
    .filter((item) => {
      const value = weights[item.id];
      return value !== '' && value !== null && value !== undefined && Number(value) > 0;
    })
    .map((item) => ({
      item_id: item.id,
      actual_weight_kg: Number(weights[item.id]),
      facility_id: facilities[item.id] ? Number(facilities[item.id]) : null,
    }));
}

async function submit() {
  if (submitting.value) {
    return;
  }
  error.value = null;
  const payload = buildPayload();
  if (payload.length === 0) {
    error.value = 'Isi berat aktual minimal satu objek sebelum menghitung estimasi.';
    return;
  }

  submitting.value = true;
  try {
    const response = await estimateDetection(props.detection.id, payload);
    result.value = response;
    rememberOptions(response);
    emit('updated', payload);
  } catch (submitError) {
    error.value = submitError.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="card mt-5">
    <div class="card-head">
      <div>
        <h2 class="card-title">Estimasi nilai per objek</h2>
        <p class="card-sub">
          Isi berat aktual hasil timbangan untuk setiap objek. Nilai hanya dihitung bila harga dan
          satuannya tersedia.
        </p>
      </div>
      <StatusPill tone="muted">{{ items.length }} objek</StatusPill>
    </div>

    <div class="card-body">
      <div v-if="error" class="mb-4 flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500">
        <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
        <span>{{ error }}</span>
      </div>

      <div class="overflow-x-auto rounded-xl border border-line">
        <table class="data-table">
          <thead>
            <tr>
              <th>Objek</th>
              <th>Berat aktual (kg)</th>
              <th>Fasilitas referensi</th>
              <th>Status</th>
              <th class="text-right">Estimasi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.item.id">
              <td class="min-w-[180px]">
                <div class="font-semibold">{{ row.item.display_name }}</div>
                <div class="mono text-[10.5px] text-muted">
                  {{ row.item.class_code }} - {{ formatConfidence(row.item.confidence) }}
                </div>
              </td>
              <td class="min-w-[130px]">
                <label class="sr-only" :for="`weight-${row.item.id}`">
                  Berat aktual {{ row.item.display_name }} dalam kilogram
                </label>
                <input
                  :id="`weight-${row.item.id}`"
                  v-model="weights[row.item.id]"
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputmode="decimal"
                  class="input"
                  placeholder="0.00"
                  :disabled="submitting"
                />
              </td>
              <td class="min-w-[220px]">
                <label class="sr-only" :for="`facility-${row.item.id}`">
                  Fasilitas referensi harga {{ row.item.display_name }}
                </label>
                <select
                  v-if="facilityOptions(row.item.id, row.estimation).length"
                  :id="`facility-${row.item.id}`"
                  v-model="facilities[row.item.id]"
                  class="select"
                  :disabled="submitting"
                  @change="submit"
                >
                  <option value="">Tanpa preferensi fasilitas</option>
                  <option
                    v-for="option in facilityOptions(row.item.id, row.estimation)"
                    :key="option.id"
                    :value="String(option.facility_id)"
                  >
                    {{ option.facility_name ?? 'Tanpa nama' }} - {{ formatPrice(option.price) }}
                    {{ option.unit ? `/${option.unit}` : '(satuan belum tersedia)' }}
                  </option>
                </select>
                <span v-else class="text-[11.5px] text-muted">Belum ada harga</span>
              </td>
              <td class="min-w-[170px]">
                <template v-if="row.estimation">
                  <StatusPill :tone="estimationStatusTone(row.estimation.estimation_status)">
                    {{ estimationStatusLabel(row.estimation.estimation_status) }}
                  </StatusPill>
                  <p
                    v-if="row.estimation.notes?.length"
                    class="mt-1 max-w-[240px] text-[10.5px] leading-relaxed text-muted"
                    :title="row.estimation.notes.join(' ')"
                  >
                    {{ row.estimation.notes[0] }}
                  </p>
                </template>
                <span v-else class="text-[11.5px] text-muted">Belum dihitung</span>
              </td>
              <td class="min-w-[150px] text-right">
                <template v-if="row.estimation">
                  <div class="font-semibold">
                    {{
                      row.estimation.estimated_value === null
                        ? 'Tidak dihitung'
                        : formatPrice(row.estimation.estimated_value)
                    }}
                  </div>
                  <div v-if="row.estimation.unit" class="text-[10.5px] text-soft">
                    per {{ row.estimation.unit }}
                  </div>
                </template>
                <span v-else class="text-[11.5px] text-muted">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="text-[12px] text-soft">
          <template v-if="result">
            <p class="font-semibold text-navy-700">Total estimasi: {{ totalLabel }}</p>
            <p class="mt-0.5 text-[11.5px]">
              {{ result.computed_count }} objek dihitung, {{ result.pending_count }} objek perlu
              tindakan.
            </p>
            <p v-if="result.is_partial" class="mt-0.5 text-[11.5px] text-warn-500">
              Sebagian objek belum dapat dihitung, total hanya mencakup objek yang berhasil dihitung.
            </p>
          </template>
          <p v-else class="text-[11.5px]">
            Model tidak memprediksi berat. Masukkan hasil timbangan agar estimasi dapat dihitung.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <span v-if="stale" class="text-[11.5px] text-warn-500">Berat berubah, hitung ulang.</span>
          <button type="button" class="btn btn-primary" :disabled="submitting" @click="submit">
            <span v-if="submitting" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
            <AppIcon v-else name="calc" :size="16" />
            {{ submitting ? 'Menghitung...' : result ? 'Hitung ulang' : 'Hitung estimasi' }}
          </button>
        </div>
      </div>

      <p class="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-muted">
        <AppIcon name="info" :size="14" class="mt-0.5 shrink-0 text-brand-500" />
        Estimasi bukan penawaran harga. Nilai tidak dihitung bila satuan harga belum tersedia atau
        bukan satuan berat.
      </p>
    </div>
  </div>
</template>
