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

const mode = ref('grouped');
const weights = reactive({});
const selectedOptions = reactive({});
const optionCache = reactive({});
const groupedWeights = reactive({});
const groupedOptions = reactive({});
const submitting = ref(false);
const error = ref(null);
const result = ref(null);

const items = computed(() => props.detection?.items ?? []);

function groupKeyForItem(item) {
  return String(item.waste_class_id ?? item.class_code);
}

const groups = computed(() => {
  const map = new Map();
  for (const item of items.value) {
    const key = groupKeyForItem(item);
    let group = map.get(key);
    if (!group) {
      group = {
        key,
        wasteClassId: item.waste_class_id,
        classCode: item.class_code,
        displayName: item.display_name,
        category: item.category,
        items: [],
      };
      map.set(key, group);
    }
    group.items.push(item);
  }
  return [...map.values()];
});

const resultByItem = computed(
  () => new Map((result.value?.items ?? []).map((row) => [String(row.item_id), row])),
);

const resultByGroup = computed(() => {
  const map = new Map();
  for (const row of result.value?.items ?? []) {
    const key = groupKeyForItem(row);
    const list = map.get(key) ?? [];
    list.push(row);
    map.set(key, list);
  }
  return map;
});

const rows = computed(() =>
  items.value.map((item) => {
    const estimationRow = resultByItem.value.get(String(item.id));
    return {
      item,
      estimation: estimationRow?.estimation ?? null,
    };
  }),
);

function normalizedWeight(item) {
  const value = Number(weights[item.id]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function normalizedGroupWeight(group) {
  const value = Number(groupedWeights[group.key]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function formatWeightInput(value) {
  if (!Number.isFinite(value)) {
    return '';
  }
  return String(Number(value.toFixed(3)));
}

function formatWeight(value) {
  if (!Number.isFinite(value)) {
    return '-';
  }
  return `${Number(value.toFixed(3))} kg`;
}

const groupedRows = computed(() =>
  groups.value.map((group) => {
    const resultRows = resultByGroup.value.get(group.key) ?? [];
    const estimation = resultRows.find((row) => row.estimation)?.estimation ?? null;
    const computedRows = resultRows.filter(
      (row) =>
        row.estimation?.estimation_status === 'computed' &&
        row.estimation.estimated_value !== null,
    );
    const estimatedValue =
      computedRows.length > 0
        ? Number(
            computedRows
              .reduce((sum, row) => sum + Number(row.estimation.estimated_value), 0)
              .toFixed(2),
          )
        : null;
    const savedTotalWeight =
      resultRows.length > 0
        ? Number(
            resultRows
              .reduce((sum, row) => sum + Number(row.actual_weight_kg ?? 0), 0)
              .toFixed(3),
          )
        : null;
    const inputWeight = normalizedGroupWeight(group);
    return {
      ...group,
      estimation,
      estimatedValue,
      computedCount: computedRows.length,
      savedTotalWeight,
      averageWeight: inputWeight === null ? null : inputWeight / group.items.length,
    };
  }),
);

const detailStale = computed(() => {
  if (!result.value) {
    return false;
  }
  const savedWeights = new Map(
    result.value.items.map((row) => [String(row.item_id), Number(row.actual_weight_kg)]),
  );
  return items.value.some((item) => {
    const weight = normalizedWeight(item);
    const saved = savedWeights.get(String(item.id));
    if (weight === null) {
      return saved !== undefined;
    }
    return saved === undefined || saved !== weight;
  });
});

const groupedStale = computed(() => {
  if (!result.value) {
    return false;
  }
  return groupedRows.value.some((group) => {
    const weight = normalizedGroupWeight(group);
    const saved = group.savedTotalWeight;
    if (weight === null) {
      return saved !== null;
    }
    return saved === null || Math.abs(saved - weight) > 0.001;
  });
});

const stale = computed(() => (mode.value === 'grouped' ? groupedStale.value : detailStale.value));

const totalLabel = computed(() => {
  if (!result.value || result.value.total_estimated_value === null) {
    return 'Belum dapat dihitung';
  }
  return formatPrice(result.value.total_estimated_value);
});

function clearObject(target) {
  for (const key of Object.keys(target)) {
    delete target[key];
  }
}

watch(
  () => props.detection?.id,
  () => {
    result.value = null;
    error.value = null;
    clearObject(weights);
    clearObject(selectedOptions);
    clearObject(optionCache);
    clearObject(groupedWeights);
    clearObject(groupedOptions);
    for (const item of items.value) {
      weights[item.id] = item.actual_weight_kg ?? '';
      selectedOptions[item.id] = '';
    }
    for (const group of groups.value) {
      const savedTotal = group.items.reduce(
        (sum, item) => sum + (Number(item.actual_weight_kg) || 0),
        0,
      );
      groupedWeights[group.key] = savedTotal > 0 ? String(savedTotal) : '';
      groupedOptions[group.key] = '';
    }
  },
  { immediate: true },
);

watch(mode, (next) => {
  if (next === 'detail') {
    seedDetailFromState();
  } else {
    seedGroupedFromState();
  }
});

function facilityOptions(itemId, estimation) {
  const cached = optionCache[itemId];
  const options = cached?.length ? cached : (estimation?.price_options ?? []);
  return options.filter((option) => option.facility_id !== null && option.facility_id !== undefined);
}

function selectedOption(itemId, estimation) {
  const selectedId = selectedOptions[itemId];
  if (!selectedId) {
    return null;
  }
  return (
    facilityOptions(itemId, estimation).find(
      (option) => String(option.id) === String(selectedId),
    ) ?? null
  );
}

function groupFacilityOptions(group) {
  return (group.estimation?.price_options ?? []).filter(
    (option) => option.facility_id !== null && option.facility_id !== undefined,
  );
}

function selectedGroupOption(group) {
  const selectedId = groupedOptions[group.key];
  if (!selectedId) {
    return null;
  }
  return (
    groupFacilityOptions(group).find((option) => String(option.id) === String(selectedId)) ?? null
  );
}

function optionIdFromEstimation(estimation) {
  if (!estimation?.facility) {
    return '';
  }
  const options = estimation.price_options ?? [];
  const matchesFacilityAndPrice = (candidate) =>
    String(candidate.facility_id) === String(estimation.facility.id) &&
    Number(candidate.price) === Number(estimation.price_reference);
  const option =
    options.find(
      (candidate) =>
        matchesFacilityAndPrice(candidate) &&
        candidate.material_name === estimation.material,
    ) ?? options.find(matchesFacilityAndPrice);
  return option ? String(option.id) : '';
}

function seedDetailFromState() {
  for (const group of groups.value) {
    const groupedRow = groupedRows.value.find((row) => row.key === group.key);
    const total = normalizedGroupWeight(group);
    const groupOption = groupedRow ? selectedGroupOption(groupedRow) : null;
    for (const item of group.items) {
      const savedRow = resultByItem.value.get(String(item.id));
      if (savedRow) {
        weights[item.id] = savedRow.actual_weight_kg ?? '';
        selectedOptions[item.id] = optionIdFromEstimation(savedRow.estimation);
        continue;
      }
      weights[item.id] = total === null ? '' : formatWeightInput(total / group.items.length);
      selectedOptions[item.id] = groupOption ? String(groupOption.id) : '';
    }
  }
}

function seedGroupedFromState() {
  for (const group of groups.value) {
    const resultRows = group.items
      .map((item) => resultByItem.value.get(String(item.id)))
      .filter(Boolean);
    if (resultRows.length > 0) {
      groupedWeights[group.key] = formatWeightInput(
        resultRows.reduce((sum, row) => sum + Number(row.actual_weight_kg ?? 0), 0),
      );
      groupedOptions[group.key] = optionIdFromEstimation(resultRows[0].estimation);
      continue;
    }

    const detailWeights = group.items
      .map((item) => normalizedWeight(item))
      .filter((value) => value !== null);
    if (detailWeights.length > 0) {
      groupedWeights[group.key] = formatWeightInput(
        detailWeights.reduce((sum, value) => sum + value, 0),
      );
      const firstItem = group.items.find((item) => normalizedWeight(item) !== null);
      const estimation = resultByItem.value.get(String(firstItem.id))?.estimation ?? null;
      const option = selectedOption(firstItem.id, estimation);
      groupedOptions[group.key] = option ? String(option.id) : '';
    }
  }
}

function rememberOptions(payload) {
  for (const row of payload.items) {
    const key = String(row.item_id);
    if (!selectedOptions[key] || !optionCache[key]?.length) {
      optionCache[key] = row.estimation.price_options ?? [];
    }
  }
}

function buildDetailPayload() {
  return items.value
    .map((item) => ({ item, weight: normalizedWeight(item) }))
    .filter((row) => row.weight !== null)
    .map(({ item, weight }) => {
      const estimation = resultByItem.value.get(String(item.id))?.estimation ?? null;
      const option = selectedOption(item.id, estimation);
      return {
        item_id: Number(item.id),
        actual_weight_kg: weight,
        facility_id: option === null ? null : Number(option.facility_id),
        material_name: option?.material_name ?? null,
      };
    });
}

function buildGroupedPayload() {
  const payload = [];
  for (const group of groupedRows.value) {
    const total = normalizedGroupWeight(group);
    if (total === null) {
      continue;
    }
    const option = selectedGroupOption(group);
    const count = group.items.length;
    const baseWeight = Math.floor((total / count) * 1000) / 1000;
    let assigned = 0;
    group.items.forEach((item, index) => {
      const weight =
        index === count - 1 ? Number((total - assigned).toFixed(3)) : baseWeight;
      assigned = Number((assigned + weight).toFixed(3));
      payload.push({
        item_id: Number(item.id),
        actual_weight_kg: weight,
        facility_id: option === null ? null : Number(option.facility_id),
        material_name: option?.material_name ?? null,
      });
    });
  }
  return payload;
}

async function submit() {
  if (submitting.value) {
    return;
  }
  error.value = null;

  if (mode.value === 'grouped') {
    const savedKeys = new Set(
      (result.value?.items ?? []).map((row) => groupKeyForItem(row)),
    );
    const cleared = groupedRows.value.find(
      (group) => savedKeys.has(group.key) && normalizedGroupWeight(group) === null,
    );
    if (cleared) {
      error.value = `Berat total ${cleared.displayName} yang sudah tersimpan tidak boleh dikosongkan.`;
      return;
    }

    const tooSmall = groupedRows.value.find((group) => {
      const total = normalizedGroupWeight(group);
      return total !== null && total / group.items.length < 0.001;
    });
    if (tooSmall) {
      error.value = `Berat total ${tooSmall.displayName} terlalu kecil untuk ${tooSmall.items.length} objek. Gunakan mode rinci per objek atau masukkan berat total yang lebih besar.`;
      return;
    }
  } else {
    const savedIds = new Set((result.value?.items ?? []).map((row) => String(row.item_id)));
    const cleared = items.value.find(
      (item) => savedIds.has(String(item.id)) && normalizedWeight(item) === null,
    );
    if (cleared) {
      error.value = `Berat ${cleared.display_name} yang sudah tersimpan tidak boleh dikosongkan.`;
      return;
    }
  }

  const payload = mode.value === 'grouped' ? buildGroupedPayload() : buildDetailPayload();
  if (payload.length === 0) {
    error.value =
      mode.value === 'grouped'
        ? 'Isi berat total minimal satu kelas sebelum menghitung estimasi.'
        : 'Isi berat aktual minimal satu objek sebelum menghitung estimasi.';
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
        <h2 class="card-title">Estimasi nilai sampah</h2>
        <p class="card-sub">
          Masukkan berat total per kelas. Sistem membagi rata ke semua objek dalam kelas tersebut.
        </p>
      </div>
      <StatusPill tone="muted">{{ groups.length }} kelas / {{ items.length }} objek</StatusPill>
    </div>

    <div class="card-body">
      <div v-if="error" class="mb-4 flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500">
        <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
        <span>{{ error }}</span>
      </div>

      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div class="flex gap-1 rounded-lg border border-line bg-canvas p-0.5" role="group" aria-label="Mode input berat">
          <button
            type="button"
            class="rounded-md px-2.5 py-1 text-[11px] font-semibold transition"
            :class="mode === 'grouped' ? 'bg-white text-navy-700 shadow-sm' : 'text-soft hover:text-navy-700'"
            :aria-pressed="mode === 'grouped'"
            @click="mode = 'grouped'"
          >
            Per kelas
          </button>
          <button
            type="button"
            class="rounded-md px-2.5 py-1 text-[11px] font-semibold transition"
            :class="mode === 'detail' ? 'bg-white text-navy-700 shadow-sm' : 'text-soft hover:text-navy-700'"
            :aria-pressed="mode === 'detail'"
            @click="mode = 'detail'"
          >
            Rinci per objek
          </button>
        </div>
        <p class="text-[11.5px] text-soft">
          {{
            mode === 'grouped'
              ? 'Satu input berat total untuk setiap kelas.'
              : 'Satu input berat untuk setiap objek.'
          }}
        </p>
      </div>

      <div v-if="mode === 'grouped'" class="overflow-x-auto rounded-xl border border-line">
        <table class="data-table">
          <thead>
            <tr>
              <th>Kelas</th>
              <th>Jumlah</th>
              <th>Berat total (kg)</th>
              <th>Fasilitas referensi</th>
              <th>Status</th>
              <th class="text-right">Estimasi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="group in groupedRows" :key="group.key">
              <td class="min-w-[180px]">
                <div class="font-semibold">{{ group.displayName }}</div>
                <div class="mono text-[10.5px] text-muted">{{ group.classCode }}</div>
              </td>
              <td class="whitespace-nowrap">{{ group.items.length }} objek</td>
              <td class="min-w-[150px]">
                <label class="sr-only" :for="`group-weight-${group.key}`">
                  Berat total {{ group.displayName }} dalam kilogram
                </label>
                <input
                  :id="`group-weight-${group.key}`"
                  v-model="groupedWeights[group.key]"
                  type="number"
                  min="0.001"
                  max="999999.99"
                  step="0.001"
                  inputmode="decimal"
                  class="input"
                  placeholder="0.000"
                  :disabled="submitting"
                />
                <p v-if="group.averageWeight !== null" class="mt-0.5 text-[10.5px] text-muted">
                  Rata-rata {{ formatWeight(group.averageWeight) }} per objek
                </p>
              </td>
              <td class="min-w-[240px]">
                <label class="sr-only" :for="`group-facility-${group.key}`">
                  Fasilitas referensi harga {{ group.displayName }}
                </label>
                <select
                  v-if="groupFacilityOptions(group).length"
                  :id="`group-facility-${group.key}`"
                  v-model="groupedOptions[group.key]"
                  class="select"
                  :disabled="submitting"
                  @change="submit"
                >
                  <option value="">Tanpa preferensi fasilitas</option>
                  <option
                    v-for="option in groupFacilityOptions(group)"
                    :key="option.id"
                    :value="String(option.id)"
                  >
                    {{ option.facility_name ?? 'Tanpa nama' }} - {{ option.material_name }} -
                    {{ formatPrice(option.price) }}
                    {{ option.unit ? `/${option.unit}` : '(satuan belum tersedia)' }}
                  </option>
                </select>
                <span v-else-if="!group.estimation" class="text-[11.5px] text-muted">
                  Hitung untuk melihat opsi
                </span>
                <span
                  v-else-if="group.estimation.price_options?.length"
                  class="text-[11.5px] text-muted"
                >
                  Harga belum terhubung ke fasilitas
                </span>
                <span v-else class="text-[11.5px] text-muted">Harga belum tersedia</span>
              </td>
              <td class="min-w-[170px]">
                <template v-if="group.estimation">
                  <StatusPill :tone="estimationStatusTone(group.estimation.estimation_status)">
                    {{ estimationStatusLabel(group.estimation.estimation_status) }}
                  </StatusPill>
                  <p
                    v-if="group.estimation.notes?.length"
                    class="mt-1 max-w-[240px] text-[10.5px] leading-relaxed text-muted"
                    :title="group.estimation.notes.join(' ')"
                  >
                    {{ group.estimation.notes[0] }}
                  </p>
                </template>
                <span v-else class="text-[11.5px] text-muted">Belum dihitung</span>
              </td>
              <td class="min-w-[150px] text-right">
                <template v-if="group.estimation">
                  <div class="font-semibold">
                    {{
                      group.estimatedValue === null
                        ? 'Tidak dihitung'
                        : formatPrice(group.estimatedValue)
                    }}
                  </div>
                  <div class="text-[10.5px] text-soft">
                    {{ group.computedCount }}/{{ group.items.length }} objek dihitung
                  </div>
                </template>
                <span v-else class="text-[11.5px] text-muted">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="overflow-x-auto rounded-xl border border-line">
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
                  min="0.001"
                  max="999999.99"
                  step="0.001"
                  inputmode="decimal"
                  class="input"
                  placeholder="0.000"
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
                  v-model="selectedOptions[row.item.id]"
                  class="select"
                  :disabled="submitting"
                  @change="submit"
                >
                  <option value="">Tanpa preferensi fasilitas</option>
                  <option
                    v-for="option in facilityOptions(row.item.id, row.estimation)"
                    :key="option.id"
                    :value="String(option.id)"
                  >
                    {{ option.facility_name ?? 'Tanpa nama' }} - {{ option.material_name }} -
                    {{ formatPrice(option.price) }}
                    {{ option.unit ? `/${option.unit}` : '(satuan belum tersedia)' }}
                  </option>
                </select>
                <span v-else-if="!row.estimation" class="text-[11.5px] text-muted">
                  Hitung untuk melihat opsi
                </span>
                <span
                  v-else-if="row.estimation.price_options?.length"
                  class="text-[11.5px] text-muted"
                >
                  Harga belum terhubung ke fasilitas
                </span>
                <span v-else class="text-[11.5px] text-muted">Harga belum tersedia</span>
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
              {{ result.computed_count }} dari {{ result.items.length }} objek yang diisi berhasil
              dihitung; {{ result.pending_count }} perlu tindakan.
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
        <span>
          Estimasi bukan penawaran harga. Nilai tidak dihitung bila harga belum terverifikasi,
          satuan harga belum tersedia, atau satuan bukan satuan berat.
          <template v-if="mode === 'grouped'">
            Berat total dibagi rata ke setiap objek dalam kelas; nilai per objek adalah estimasi
            rata-rata.
          </template>
        </span>
      </p>
    </div>
  </div>
</template>
