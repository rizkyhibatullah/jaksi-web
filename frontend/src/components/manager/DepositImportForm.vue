<script setup>
import { computed, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatDateTime, formatNumber, formatPrice } from '../../utils/format.js';

const props = defineProps({
  wasteClasses: { type: Array, default: () => [] },
  previewing: { type: Boolean, default: false },
  previewError: { type: String, default: '' },
  preview: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  result: { type: Object, default: null },
});

const emit = defineEmits(['preview', 'submit', 'cancel', 'reset']);

const file = ref(null);
const localError = ref('');

const CONDITION_LABELS = {
  clean: 'Bersih',
  mixed: 'Campur',
  contaminated: 'Kotor',
};

const materialHint = computed(() =>
  props.wasteClasses
    .map((wasteClass) => `${wasteClass.class_code} (${wasteClass.display_name})`)
    .join(', '),
);

function conditionLabel(value) {
  return CONDITION_LABELS[value] ?? value;
}

function onFileChange(event) {
  file.value = event.target.files?.[0] ?? null;
  localError.value = '';
  emit('reset');
}

function validateFile() {
  if (!file.value) {
    localError.value = 'Pilih berkas CSV terlebih dahulu.';
    return false;
  }
  if (!/\.csv$/i.test(file.value.name)) {
    localError.value = 'Berkas harus berekstensi .csv.';
    return false;
  }
  return true;
}

function requestPreview() {
  if (!validateFile()) {
    return;
  }
  emit('preview', file.value);
}

function confirmImport() {
  if (!validateFile()) {
    return;
  }
  emit('submit', file.value);
}

function downloadTemplate() {
  const header = 'telepon,tanggal,material,kondisi,berat_kg,catatan';
  const blob = new Blob([`\ufeff${header}\r\n`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'template-impor-setoran.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Impor setoran massal</h2>
        <p class="card-sub">
          Pratinjau berkas terlebih dahulu. Seluruh baris valid disimpan sekaligus; jika ada satu
          baris tidak valid, tidak ada setoran yang dibuat.
        </p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" @click="downloadTemplate">
        Unduh template
      </button>
    </div>
    <div class="card-body space-y-4">
      <div
        v-if="error"
        class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ error }}
      </div>
      <div
        v-if="previewError"
        class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ previewError }}
      </div>
      <div
        v-if="localError"
        class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ localError }}
      </div>

      <div class="rounded-xl border border-line bg-canvas p-4 text-[12px] leading-relaxed text-soft">
        <p class="font-semibold text-navy-700">Kolom wajib</p>
        <p class="mt-1">
          <code class="font-semibold text-navy-700">telepon</code>,
          <code class="font-semibold text-navy-700">material</code>,
          <code class="font-semibold text-navy-700">berat_kg</code>.
        </p>
        <p class="mt-2 font-semibold text-navy-700">Kolom opsional</p>
        <p class="mt-1">
          <code class="font-semibold text-navy-700">tanggal</code> (YYYY-MM-DD, default hari ini),
          <code class="font-semibold text-navy-700">kondisi</code> (bersih/campur/kotor, default
          bersih), <code class="font-semibold text-navy-700">harga_per_kg</code> (jika diisi harus
          sama dengan harga acuan), <code class="font-semibold text-navy-700">catatan</code>.
        </p>
        <p class="mt-2">
          Harga per kg dihitung dari master harga pada tanggal setoran. Baris tanpa harga acuan akan
          ditolak.
        </p>
        <p v-if="materialHint" class="mt-2">
          Material yang dikenali: {{ materialHint }}.
        </p>
        <p class="mt-2">
          Satu baris berisi satu item. Baris dengan telepon, tanggal, dan catatan yang sama digabung
          menjadi satu setoran.
        </p>
      </div>

      <form class="space-y-4" @submit.prevent="requestPreview">
        <div>
          <label for="deposit-import-file" class="label">Berkas CSV</label>
          <input
            id="deposit-import-file"
            type="file"
            accept=".csv,text/csv"
            class="input"
            @change="onFileChange"
          />
        </div>

        <div class="flex flex-wrap justify-end gap-2">
          <button type="button" class="btn btn-secondary btn-sm" @click="$emit('cancel')">
            Batal
          </button>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            :disabled="previewing || loading"
            @click="requestPreview"
          >
            <AppIcon name="upload" :size="14" />
            {{ previewing ? 'Memeriksa...' : 'Pratinjau impor' }}
          </button>
          <button
            v-if="preview?.valid"
            type="button"
            class="btn btn-primary btn-sm"
            :disabled="loading"
            @click="confirmImport"
          >
            {{ loading ? 'Menyimpan...' : 'Simpan impor' }}
          </button>
        </div>
      </form>

      <div
        v-if="preview"
        class="rounded-xl border p-4"
        :class="preview.valid ? 'border-eco-100 bg-eco-100/30' : 'border-danger-100 bg-danger-100/30'"
      >
        <p
          class="text-[12.5px] font-semibold"
          :class="preview.valid ? 'text-eco-600' : 'text-danger-500'"
        >
          {{ preview.valid ? 'Pratinjau valid' : 'Pratinjau belum valid' }}
        </p>
        <p class="mt-1 text-[12px] text-soft">
          {{ formatNumber(preview.summary.deposit_count) }} setoran,
          {{ formatNumber(preview.summary.item_count) }} item,
          {{ formatNumber(preview.summary.total_weight_kg) }} kg,
          total {{ formatPrice(preview.summary.total_amount) }}.
        </p>

        <ul v-if="preview.errors.length" class="mt-2 list-disc space-y-1 pl-5 text-[11.5px] text-danger-500">
          <li v-for="(item, index) in preview.errors" :key="index">
            {{ item.field }}: {{ item.message }}
          </li>
        </ul>

        <div v-if="preview.deposits.length" class="mt-3 space-y-2">
          <div
            v-for="deposit in preview.deposits"
            :key="`${deposit.nasabah_user_id}-${deposit.deposited_at}-${deposit.note ?? ''}`"
            class="rounded-lg border border-line bg-paper p-3"
          >
            <p class="text-[12.5px] font-semibold text-navy-700">
              {{ deposit.nasabah_name }} &middot; {{ formatPrice(deposit.total_amount) }}
            </p>
            <p class="mt-0.5 text-[11.5px] text-soft">
              {{ formatDateTime(deposit.deposited_at) }} &middot;
              {{ formatNumber(deposit.item_count) }} item &middot;
              {{ formatNumber(deposit.total_weight_kg) }} kg
              <span v-if="deposit.note">&middot; {{ deposit.note }}</span>
            </p>
            <ul class="mt-1 space-y-0.5 text-[11px] text-soft">
              <li v-for="item in deposit.items" :key="item.row_number">
                {{ item.material }} ({{ item.waste_class_code }}) &middot;
                {{ conditionLabel(item.condition) }} &middot;
                {{ formatNumber(item.weight_kg) }} kg &times; {{ formatPrice(item.unit_price) }} =
                {{ formatPrice(item.amount) }}
              </li>
            </ul>
          </div>
        </div>

        <p v-if="!preview.valid" class="mt-2 text-[11.5px] text-danger-500">
          Perbaiki berkas lalu lakukan pratinjau ulang. Tidak ada setoran yang disimpan.
        </p>
      </div>

      <div
        v-if="result"
        class="rounded-xl border border-eco-100 bg-eco-100/50 p-4 text-[12.5px] text-navy-700"
      >
        <p class="font-semibold">Impor berhasil</p>
        <p class="mt-1 text-soft">
          {{ formatNumber(result.imported_deposits) }} setoran,
          {{ formatNumber(result.imported_items) }} item,
          {{ formatNumber(result.total_weight_kg) }} kg,
          total {{ formatPrice(result.total_amount) }}.
        </p>
        <ul v-if="result.deposits.length > 0" class="mt-2 space-y-1 text-soft">
          <li v-for="deposit in result.deposits" :key="deposit.id">
            #{{ deposit.id }} — {{ deposit.nasabah_name }} —
            {{ formatPrice(deposit.total_amount) }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
