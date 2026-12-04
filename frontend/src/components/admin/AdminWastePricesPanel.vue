<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import WastePriceTrendChart from './WastePriceTrendChart.vue';
import {
  createWastePrice,
  listAdminWastePrices,
  listWastePriceHistory,
} from '../../api/wastePrices.js';
import { jakartaDateString } from '../../utils/date.js';
import { formatDate, formatDateTime, formatNumber, formatPrice } from '../../utils/format.js';

const emit = defineEmits(['session-expired']);

const CONDITIONS = [
  { value: 'clean', label: 'Bersih' },
  { value: 'mixed', label: 'Campur' },
  { value: 'contaminated', label: 'Kotor' },
];

const today = jakartaDateString();
const date = ref(today);
const matrix = ref([]);
const loading = ref(false);
const loadError = ref('');
const saving = ref(false);
const feedback = ref(null);
const search = ref('');
const selected = ref(null);
const history = ref([]);
const historyLoading = ref(false);
const historyError = ref('');

const form = reactive({
  waste_class_id: '',
  condition: 'clean',
  price: '',
  effective_from: today,
  notes: '',
});

const classRows = computed(() => {
  const groups = new Map();
  for (const row of matrix.value) {
    const key = String(row.waste_class_id);
    if (!groups.has(key)) {
      groups.set(key, {
        waste_class_id: row.waste_class_id,
        class_code: row.class_code,
        class_name: row.class_name,
        display_name: row.display_name,
        category: row.category,
        prices: {},
      });
    }
    groups.get(key).prices[row.condition] = row;
  }
  return [...groups.values()];
});

const filteredClasses = computed(() => {
  const keyword = search.value.trim().toLowerCase();
  if (!keyword) {
    return classRows.value;
  }
  return classRows.value.filter(
    (row) =>
      row.display_name.toLowerCase().includes(keyword) ||
      row.class_code.toLowerCase().includes(keyword) ||
      (row.category ?? '').toLowerCase().includes(keyword),
  );
});

const filledCount = computed(
  () => matrix.value.filter((row) => row.price !== null).length,
);
const missingCount = computed(() => matrix.value.length - filledCount.value);

const selectedLabel = computed(() => {
  if (!selected.value) {
    return '';
  }
  return `${selected.value.display_name} · ${conditionLabel(selected.value.condition)}`;
});

function conditionLabel(value) {
  return CONDITIONS.find((condition) => condition.value === value)?.label ?? value;
}

function handleError(error, target = 'feedback') {
  if (error.status === 401) {
    emit('session-expired');
    return;
  }
  const details = Array.isArray(error.details)
    ? error.details.map((detail) => `${detail.field}: ${detail.message}`).join('; ')
    : '';
  const message = details ? `${error.message} ${details}` : error.message;
  if (target === 'load') {
    loadError.value = message;
  } else if (target === 'history') {
    historyError.value = message;
  } else {
    feedback.value = { type: 'error', text: message };
  }
}

async function loadMatrix() {
  loading.value = true;
  loadError.value = '';
  try {
    const data = await listAdminWastePrices({ date: date.value });
    matrix.value = data.prices;
    if (!form.waste_class_id && data.prices.length > 0) {
      form.waste_class_id = data.prices[0].waste_class_id;
    }
  } catch (error) {
    handleError(error, 'load');
  } finally {
    loading.value = false;
  }
}

async function loadHistory() {
  if (!selected.value) {
    return;
  }
  historyLoading.value = true;
  historyError.value = '';
  try {
    history.value = await listWastePriceHistory({
      waste_class_id: selected.value.waste_class_id,
      condition: selected.value.condition,
    });
  } catch (error) {
    handleError(error, 'history');
  } finally {
    historyLoading.value = false;
  }
}

function selectCell(row, condition) {
  selected.value = {
    waste_class_id: row.waste_class_id,
    display_name: row.display_name,
    condition,
  };
  loadHistory();
}

function isSelected(row, condition) {
  return (
    selected.value &&
    String(selected.value.waste_class_id) === String(row.waste_class_id) &&
    selected.value.condition === condition
  );
}

async function submitPrice() {
  feedback.value = null;
  const price = Number(form.price);
  if (!form.waste_class_id || !Number.isInteger(price) || price <= 0) {
    feedback.value = {
      type: 'error',
      text: 'Pilih material, kondisi, dan isi harga dalam rupiah bulat lebih dari 0.',
    };
    return;
  }

  saving.value = true;
  try {
    const created = await createWastePrice({
      waste_class_id: Number(form.waste_class_id),
      condition: form.condition,
      price,
      effective_from: form.effective_from,
      notes: form.notes.trim() || null,
    });
    feedback.value = {
      type: 'success',
      text: `Harga ${created.display_name} kondisi ${conditionLabel(created.condition)} disimpan mulai ${formatDate(created.effective_from)}.`,
    };
    form.price = '';
    form.notes = '';
    await loadMatrix();
    if (
      selected.value &&
      String(selected.value.waste_class_id) === String(created.waste_class_id) &&
      selected.value.condition === created.condition
    ) {
      await loadHistory();
    }
  } catch (error) {
    handleError(error);
  } finally {
    saving.value = false;
  }
}

onMounted(loadMatrix);
</script>

<template>
  <div class="space-y-5">
    <div class="grid gap-4 sm:grid-cols-3">
      <div class="card p-4">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Kombinasi</p>
        <p class="mt-1 text-2xl font-bold text-navy-700">{{ formatNumber(matrix.length) }}</p>
        <p class="mt-1 text-[11.5px] text-soft">Material × kondisi</p>
      </div>
      <div class="card p-4">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Sudah diatur</p>
        <p class="mt-1 text-2xl font-bold text-eco-600">{{ formatNumber(filledCount) }}</p>
        <p class="mt-1 text-[11.5px] text-soft">Harga aktif pada tanggal terpilih</p>
      </div>
      <div class="card p-4">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Belum diatur</p>
        <p class="mt-1 text-2xl font-bold" :class="missingCount > 0 ? 'text-danger-500' : 'text-navy-700'">
          {{ formatNumber(missingCount) }}
        </p>
        <p class="mt-1 text-[11.5px] text-soft">Setoran akan ditolak jika harga kosong</p>
      </div>
    </div>

    <section class="card">
      <div class="card-head flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 class="card-title">Harga acuan bank sampah</h2>
          <p class="card-sub">
            Harga berlaku global untuk seluruh unit. Riwayat disimpan sebagai versi baru; data lama
            tidak diubah.
          </p>
        </div>
        <div class="flex flex-wrap items-end gap-2">
          <div>
            <label for="waste-price-date" class="label">Lihat harga pada tanggal</label>
            <input
              id="waste-price-date"
              v-model="date"
              type="date"
              class="input"
              @change="loadMatrix"
            />
          </div>
          <button type="button" class="btn btn-secondary btn-sm" @click="loadMatrix">
            <AppIcon name="refresh" :size="14" />
            Muat
          </button>
        </div>
      </div>

      <div class="card-body space-y-5">
        <div v-if="loading" class="flex items-center gap-3 py-8 text-[13px] text-soft">
          <span class="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
          Memuat harga acuan...
        </div>

        <div v-else-if="loadError" class="rounded-xl border border-danger-100 bg-danger-100/60 p-4">
          <p class="text-[12.5px] text-danger-500">{{ loadError }}</p>
          <button type="button" class="btn btn-secondary btn-sm mt-3" @click="loadMatrix">
            Coba lagi
          </button>
        </div>

        <template v-else>
          <div
            v-if="feedback"
            class="flex items-start gap-2 rounded-xl border p-3 text-[12px]"
            :class="feedback.type === 'success' ? 'border-eco-100 bg-eco-100/60 text-navy-700' : 'border-danger-100 bg-danger-100/60 text-danger-500'"
          >
            <AppIcon :name="feedback.type === 'success' ? 'check' : 'alert'" :size="15" class="mt-0.5 shrink-0" />
            <span>{{ feedback.text }}</span>
          </div>

          <form class="rounded-xl border border-line bg-canvas p-4" @submit.prevent="submitPrice">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-[12.5px] font-semibold text-navy-700">Tambah versi harga</p>
                <p class="mt-1 text-[11.5px] text-soft">
                  Tanggal mulai berlaku tidak boleh sama dengan versi yang sudah ada.
                </p>
              </div>
              <AppIcon name="money" :size="18" class="mt-0.5 shrink-0 text-warn-500" />
            </div>

            <div class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-12">
              <div class="xl:col-span-3">
                <label for="price-material" class="label">Material</label>
                <select id="price-material" v-model="form.waste_class_id" class="select" required>
                  <option value="">Pilih material</option>
                  <option v-for="row in classRows" :key="row.waste_class_id" :value="row.waste_class_id">
                    {{ row.display_name }}
                  </option>
                </select>
              </div>
              <div class="xl:col-span-2">
                <label for="price-condition" class="label">Kondisi</label>
                <select id="price-condition" v-model="form.condition" class="select">
                  <option v-for="condition in CONDITIONS" :key="condition.value" :value="condition.value">
                    {{ condition.label }}
                  </option>
                </select>
              </div>
              <div class="xl:col-span-2">
                <label for="price-value" class="label">Harga/kg (Rp)</label>
                <input
                  id="price-value"
                  v-model="form.price"
                  type="number"
                  min="1"
                  step="1"
                  class="input"
                  required
                />
              </div>
              <div class="xl:col-span-2">
                <label for="price-effective-from" class="label">Mulai berlaku</label>
                <input
                  id="price-effective-from"
                  v-model="form.effective_from"
                  type="date"
                  class="input"
                  required
                />
              </div>
              <div class="xl:col-span-3">
                <label for="price-notes" class="label">Catatan (opsional)</label>
                <input id="price-notes" v-model="form.notes" class="input" maxlength="500" />
              </div>
            </div>

            <div class="mt-3 flex justify-end">
              <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
                {{ saving ? 'Menyimpan...' : 'Simpan versi harga' }}
              </button>
            </div>
          </form>

          <div class="overflow-hidden rounded-xl border border-line">
            <div class="flex flex-col gap-2 border-b border-line bg-canvas px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p class="text-[12px] font-semibold text-navy-700">Matriks harga</p>
                <p class="text-[11px] text-soft">
                  Klik salah satu sel untuk melihat riwayat versi harga.
                </p>
              </div>
              <input
                v-model="search"
                type="search"
                class="input sm:w-[240px]"
                placeholder="Cari material..."
                aria-label="Cari material harga"
              />
            </div>

            <div v-if="filteredClasses.length === 0" class="px-4 py-6 text-center text-[12px] text-soft">
              Tidak ada material yang sesuai.
            </div>
            <div v-else class="max-h-[560px] overflow-auto">
              <table class="data-table" data-testid="waste-price-table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th v-for="condition in CONDITIONS" :key="condition.value" class="min-w-[150px]">
                      {{ condition.label }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in filteredClasses" :key="row.waste_class_id">
                    <td class="min-w-[180px]">
                      <div class="font-medium">{{ row.display_name }}</div>
                      <span class="badge badge-muted mt-1">{{ row.class_code }}</span>
                    </td>
                    <td v-for="condition in CONDITIONS" :key="condition.value">
                      <button
                        type="button"
                        class="w-full rounded-lg border p-2 text-left transition"
                        :class="isSelected(row, condition.value) ? 'border-brand-400 bg-brand-50' : 'border-line hover:border-brand-300 hover:bg-canvas'"
                        :aria-label="`Riwayat harga ${row.display_name} ${condition.label}`"
                        @click="selectCell(row, condition.value)"
                      >
                        <template v-if="row.prices[condition.value] && row.prices[condition.value].price !== null">
                          <span class="block text-[12.5px] font-semibold text-navy-700">
                            {{ formatPrice(row.prices[condition.value].price) }}
                          </span>
                          <span class="mt-0.5 block text-[10.5px] text-soft">
                            Berlaku {{ formatDate(row.prices[condition.value].effective_from) }}
                          </span>
                        </template>
                        <span v-else class="badge badge-danger">Belum diatur</span>
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
      </div>
    </section>

    <section class="card">
      <div class="card-head flex items-center justify-between gap-3">
        <div>
          <h2 class="card-title">Riwayat versi harga</h2>
          <p class="card-sub">
            {{ selectedLabel || 'Pilih salah satu sel pada matriks untuk melihat riwayat.' }}
          </p>
        </div>
        <button
          v-if="selected"
          type="button"
          class="btn btn-ghost btn-sm"
          @click="loadHistory"
        >
          <AppIcon name="refresh" :size="14" />
          Muat ulang
        </button>
      </div>
      <div class="card-body">
        <div v-if="!selected" class="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[12px] text-soft">
          Riwayat harga akan tampil setelah Anda memilih material dan kondisi.
        </div>
        <div v-else-if="historyLoading" class="py-6 text-center text-[12px] text-soft">
          Memuat riwayat...
        </div>
        <div v-else-if="historyError" class="rounded-xl border border-danger-100 bg-danger-100/60 p-4">
          <p class="text-[12.5px] text-danger-500">{{ historyError }}</p>
          <button type="button" class="btn btn-secondary btn-sm mt-3" @click="loadHistory">
            Coba lagi
          </button>
        </div>
        <div v-else-if="history.length === 0" class="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[12px] text-soft">
          Belum ada versi harga untuk kombinasi ini.
        </div>
        <div v-else class="space-y-4">
          <div class="rounded-xl border border-line bg-canvas p-4" data-testid="waste-price-trend">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 class="text-[12.5px] font-semibold text-navy-700">Tren versi harga</h3>
                <p class="mt-1 text-[11.5px] text-soft">
                  Garis mengikuti harga yang berlaku sejak tanggal mulai setiap versi.
                </p>
              </div>
              <span class="badge badge-muted">{{ history.length }} versi</span>
            </div>
            <div class="mt-3 h-[240px]">
              <WastePriceTrendChart :history="history" />
            </div>
          </div>

          <div class="overflow-x-auto rounded-xl border border-line">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Mulai berlaku</th>
                  <th>Sampai</th>
                  <th class="text-right">Harga/kg</th>
                  <th>Catatan</th>
                  <th>Dicatat oleh</th>
                  <th>Waktu</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in history" :key="row.price_reference_id">
                  <td class="whitespace-nowrap">{{ formatDate(row.effective_from) }}</td>
                  <td class="whitespace-nowrap">
                    {{ row.effective_to ? formatDate(row.effective_to) : 'Berlaku sekarang' }}
                  </td>
                  <td class="text-right font-semibold">{{ formatPrice(row.price) }}</td>
                  <td class="min-w-[180px]">{{ row.notes || '-' }}</td>
                  <td class="whitespace-nowrap">{{ row.created_by_name || '-' }}</td>
                  <td class="whitespace-nowrap text-soft">{{ formatDateTime(row.created_at) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
