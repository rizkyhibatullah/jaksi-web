<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import WastePriceMarginChart from './WastePriceMarginChart.vue';
import {
  createSellWastePrice,
  getAdminWastePriceMargins,
  getUnitWastePriceMargins,
} from '../../api/wastePrices.js';
import { jakartaDateString } from '../../utils/date.js';
import { categoryBadgeClass, formatNumber, formatPrice } from '../../utils/format.js';

const props = defineProps({
  scope: {
    type: String,
    default: 'admin',
    validator: (value) => ['admin', 'unit'].includes(value),
  },
});

const emit = defineEmits(['session-expired']);

const CONDITIONS = [
  { value: 'clean', label: 'Bersih' },
  { value: 'mixed', label: 'Campur' },
  { value: 'contaminated', label: 'Kotor' },
];

const today = jakartaDateString();
const firstOfMonth = `${today.slice(0, 7)}-01`;
const date = ref(today);
const dateFrom = ref(firstOfMonth);
const dateTo = ref(today);
const dashboard = ref(null);
const loading = ref(false);
const loadError = ref('');
const search = ref('');
const saving = ref(false);
const feedback = ref(null);

const form = reactive({
  waste_class_id: '',
  condition: 'clean',
  price: '',
  effective_from: today,
  notes: '',
});

const isAdmin = computed(() => props.scope === 'admin');

const classRows = computed(() => {
  const groups = new Map();
  for (const row of dashboard.value?.margins ?? []) {
    if (!groups.has(row.waste_class_id)) {
      groups.set(row.waste_class_id, {
        waste_class_id: row.waste_class_id,
        display_name: row.display_name,
        class_code: row.class_code,
      });
    }
  }
  return [...groups.values()];
});

const filteredRows = computed(() => {
  const rows = dashboard.value?.margins ?? [];
  const keyword = search.value.trim().toLowerCase();
  if (!keyword) {
    return rows;
  }
  return rows.filter(
    (row) =>
      row.display_name.toLowerCase().includes(keyword) ||
      row.class_code.toLowerCase().includes(keyword) ||
      (row.category ?? '').toLowerCase().includes(keyword),
  );
});

const chartableRows = computed(
  () =>
    dashboard.value?.margins?.filter(
      (row) => row.buy_price !== null && row.sell_price !== null,
    ) ?? [],
);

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
  } else {
    feedback.value = { type: 'error', text: message };
  }
}

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    const params = {
      date: date.value,
      date_from: dateFrom.value || undefined,
      date_to: dateTo.value || undefined,
    };
    dashboard.value = isAdmin.value
      ? await getAdminWastePriceMargins(params)
      : await getUnitWastePriceMargins(params);
    if (!form.waste_class_id && classRows.value.length > 0) {
      form.waste_class_id = classRows.value[0].waste_class_id;
    }
  } catch (error) {
    handleError(error, 'load');
  } finally {
    loading.value = false;
  }
}

function resetRange() {
  dateFrom.value = firstOfMonth;
  dateTo.value = today;
  load();
}

async function submitSellPrice() {
  feedback.value = null;
  const price = Number(form.price);
  if (!form.waste_class_id || !Number.isInteger(price) || price <= 0) {
    feedback.value = {
      type: 'error',
      text: 'Pilih material, kondisi, dan isi harga jual dalam rupiah bulat lebih dari 0.',
    };
    return;
  }

  saving.value = true;
  try {
    const created = await createSellWastePrice({
      waste_class_id: Number(form.waste_class_id),
      condition: form.condition,
      price,
      effective_from: form.effective_from,
      notes: form.notes.trim() || null,
    });
    feedback.value = {
      type: 'success',
      text: `Harga jual ${created.display_name} kondisi ${conditionLabel(created.condition)} disimpan mulai ${created.effective_from}.`,
    };
    form.price = '';
    form.notes = '';
    await load();
  } catch (error) {
    handleError(error);
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="space-y-5">
    <section class="card">
      <div class="card-head flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 class="card-title">Filter periode margin</h2>
          <p class="card-sub">
            Margin terealisasi dihitung dari snapshot harga beli dan harga jual pada setoran valid.
          </p>
        </div>
        <div class="flex flex-wrap items-end gap-2">
          <div>
            <label for="margin-price-date" class="label">Harga berlaku</label>
            <input id="margin-price-date" v-model="date" type="date" class="input" />
          </div>
          <div>
            <label for="margin-date-from" class="label">Dari tanggal</label>
            <input id="margin-date-from" v-model="dateFrom" type="date" class="input" />
          </div>
          <div>
            <label for="margin-date-to" class="label">Sampai tanggal</label>
            <input id="margin-date-to" v-model="dateTo" type="date" class="input" />
          </div>
          <button type="button" class="btn btn-primary btn-sm" :disabled="loading" @click="load">
            <AppIcon name="refresh" :size="14" />
            Muat
          </button>
          <button type="button" class="btn btn-secondary btn-sm" :disabled="loading" @click="resetRange">
            Bulan ini
          </button>
        </div>
      </div>
    </section>

    <div v-if="loading" class="card flex items-center gap-3 px-6 py-10 text-[13px] text-soft">
      <span class="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand-400"></span>
      Memuat dasbor margin...
    </div>

    <div v-else-if="loadError" class="card px-6 py-10 text-center">
      <p class="text-sm font-semibold text-navy-700">Dasbor margin gagal dimuat</p>
      <p class="mt-1 text-[12.5px] text-soft">{{ loadError }}</p>
      <button type="button" class="btn btn-secondary btn-sm mt-4" @click="load">Coba lagi</button>
    </div>

    <template v-else-if="dashboard">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div class="card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Margin terealisasi</p>
          <p class="mt-1 text-2xl font-bold text-eco-600">
            {{ formatPrice(dashboard.summary.realized.margin_amount) }}
          </p>
          <p class="mt-1 text-[11.5px] text-soft">
            {{ formatNumber(dashboard.summary.realized.deposit_with_margin_count) }} setoran dengan harga jual
          </p>
        </div>
        <div class="card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Nilai beli</p>
          <p class="mt-1 text-2xl font-bold text-navy-700">
            {{ formatPrice(dashboard.summary.realized.buy_amount) }}
          </p>
          <p class="mt-1 text-[11.5px] text-soft">Total dibayarkan ke nasabah</p>
        </div>
        <div class="card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Nilai jual</p>
          <p class="mt-1 text-2xl font-bold text-navy-700">
            {{ formatPrice(dashboard.summary.realized.sell_amount) }}
          </p>
          <p class="mt-1 text-[11.5px] text-soft">Total nilai ke offtaker</p>
        </div>
        <div class="card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Poin nasabah</p>
          <p class="mt-1 text-2xl font-bold text-warn-500">
            {{ formatNumber(dashboard.summary.realized.points) }}
          </p>
          <p class="mt-1 text-[11.5px] text-soft">1 poin per Rp1.000 margin</p>
        </div>
      </div>

      <div
        v-if="dashboard.summary.realized.deposit_without_margin_count > 0"
        class="rounded-xl border border-warn-100 bg-warn-100/50 p-3 text-[12px] text-navy-700"
      >
        {{ formatNumber(dashboard.summary.realized.deposit_without_margin_count) }} setoran valid belum
        memiliki harga jual, sehingga tidak dihitung ke margin dan poin.
      </div>

      <div class="grid gap-4 sm:grid-cols-3">
        <div class="card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Kombinasi lengkap</p>
          <p class="mt-1 text-xl font-bold text-navy-700">
            {{ formatNumber(dashboard.summary.both_price_count) }}
            <span class="text-[12px] font-normal text-soft">/ {{ formatNumber(dashboard.summary.combination_count) }}</span>
          </p>
          <p class="mt-1 text-[11.5px] text-soft">Material × kondisi memiliki harga beli & jual</p>
        </div>
        <div class="card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Harga jual belum diatur</p>
          <p class="mt-1 text-xl font-bold" :class="dashboard.summary.missing_sell_count > 0 ? 'text-danger-500' : 'text-navy-700'">
            {{ formatNumber(dashboard.summary.missing_sell_count) }}
          </p>
          <p class="mt-1 text-[11.5px] text-soft">Setoran tetap bisa dicatat tanpa margin</p>
        </div>
        <div class="card p-4">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-soft">Rata-rata margin/kg</p>
          <p class="mt-1 text-xl font-bold text-navy-700">
            {{ formatPrice(dashboard.summary.average_margin_per_kg) }}
          </p>
          <p class="mt-1 text-[11.5px] text-soft">Dari kombinasi yang memiliki kedua harga</p>
        </div>
      </div>

      <section v-if="isAdmin" class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Tambah versi harga jual</h2>
            <p class="card-sub">
              Harga jual dipakai untuk menghitung margin dan poin. Versi baru tidak mengubah data lama.
            </p>
          </div>
        </div>
        <div class="card-body">
          <div
            v-if="feedback"
            class="flex items-start gap-2 rounded-xl border p-3 text-[12px]"
            :class="feedback.type === 'success' ? 'border-eco-100 bg-eco-100/60 text-navy-700' : 'border-danger-100 bg-danger-100/60 text-danger-500'"
          >
            <AppIcon :name="feedback.type === 'success' ? 'check' : 'alert'" :size="15" class="mt-0.5 shrink-0" />
            <span>{{ feedback.text }}</span>
          </div>

          <form class="mt-3 rounded-xl border border-line bg-canvas p-4" @submit.prevent="submitSellPrice">
            <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-12">
              <div class="xl:col-span-3">
                <label for="sell-material" class="label">Material</label>
                <select id="sell-material" v-model="form.waste_class_id" class="select" required>
                  <option value="">Pilih material</option>
                  <option v-for="row in classRows" :key="row.waste_class_id" :value="row.waste_class_id">
                    {{ row.display_name }}
                  </option>
                </select>
              </div>
              <div class="xl:col-span-2">
                <label for="sell-condition" class="label">Kondisi</label>
                <select id="sell-condition" v-model="form.condition" class="select">
                  <option v-for="condition in CONDITIONS" :key="condition.value" :value="condition.value">
                    {{ condition.label }}
                  </option>
                </select>
              </div>
              <div class="xl:col-span-2">
                <label for="sell-price" class="label">Harga jual/kg (Rp)</label>
                <input id="sell-price" v-model="form.price" type="number" min="1" step="1" class="input" required />
              </div>
              <div class="xl:col-span-2">
                <label for="sell-effective-from" class="label">Mulai berlaku</label>
                <input id="sell-effective-from" v-model="form.effective_from" type="date" class="input" required />
              </div>
              <div class="xl:col-span-3">
                <label for="sell-notes" class="label">Catatan (opsional)</label>
                <input id="sell-notes" v-model="form.notes" class="input" maxlength="500" />
              </div>
            </div>
            <div class="mt-3 flex justify-end">
              <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
                {{ saving ? 'Menyimpan...' : 'Simpan harga jual' }}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section v-if="chartableRows.length > 0" class="card">
        <div class="card-head flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 class="card-title">Perbandingan harga beli vs harga jual</h2>
            <p class="card-sub">Delapan kombinasi dengan margin per kg tertinggi pada tanggal terpilih.</p>
          </div>
          <span class="badge badge-muted">per kg</span>
        </div>
        <div class="card-body">
          <WastePriceMarginChart :rows="chartableRows" />
        </div>
      </section>

      <section class="card">
        <div class="card-head flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="card-title">Matriks margin</h2>
            <p class="card-sub">
              Harga pada {{ dashboard.date }}. Margin terealisasi mengikuti periode filter.
            </p>
          </div>
          <input
            v-model="search"
            type="search"
            class="input sm:w-[240px]"
            placeholder="Cari material..."
            aria-label="Cari material margin"
          />
        </div>
        <div class="card-body">
          <div
            v-if="filteredRows.length === 0"
            class="rounded-xl border border-dashed border-line px-4 py-8 text-center text-[12px] text-soft"
          >
            Tidak ada kombinasi material yang sesuai.
          </div>
          <div v-else class="overflow-x-auto rounded-xl border border-line">
            <table class="data-table" data-testid="waste-price-margin-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Kondisi</th>
                  <th class="text-right">Harga beli/kg</th>
                  <th class="text-right">Harga jual/kg</th>
                  <th class="text-right">Margin/kg</th>
                  <th class="text-right">Margin %</th>
                  <th class="text-right">Berat terealisasi</th>
                  <th class="text-right">Margin terealisasi</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in filteredRows" :key="`${row.waste_class_id}:${row.condition}`">
                  <td class="min-w-[170px]">
                    <div class="font-medium">{{ row.display_name }}</div>
                    <span class="badge mt-1" :class="categoryBadgeClass(row.category)">
                      {{ row.class_code }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap">{{ conditionLabel(row.condition) }}</td>
                  <td class="text-right">
                    <span v-if="row.buy_price !== null">{{ formatPrice(row.buy_price) }}</span>
                    <span v-else class="badge badge-danger">Belum diatur</span>
                  </td>
                  <td class="text-right">
                    <span v-if="row.sell_price !== null">{{ formatPrice(row.sell_price) }}</span>
                    <span v-else class="badge badge-danger">Belum diatur</span>
                  </td>
                  <td class="text-right font-semibold" :class="row.margin_per_kg !== null && row.margin_per_kg < 0 ? 'text-danger-500' : 'text-navy-700'">
                    {{ row.margin_per_kg === null ? '-' : formatPrice(row.margin_per_kg) }}
                  </td>
                  <td class="text-right">
                    {{ row.margin_percentage === null ? '-' : `${formatNumber(row.margin_percentage)}%` }}
                  </td>
                  <td class="text-right">
                    {{ row.realized.item_count === 0 ? '-' : `${formatNumber(row.realized.margin_weight_kg)} kg` }}
                  </td>
                  <td class="text-right font-semibold">
                    {{ row.realized.item_count === 0 ? '-' : formatPrice(row.realized.margin_amount) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3 text-[11px] leading-relaxed text-soft">
            Margin = nilai jual - nilai beli. Angka ini belum memperhitungkan biaya operasional,
            penyusutan, atau biaya pengangkutan.
          </p>
        </div>
      </section>
    </template>
  </div>
</template>
