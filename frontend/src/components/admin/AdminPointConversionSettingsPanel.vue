<script setup>
import { onMounted, reactive, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatNumber, formatPrice } from '../../utils/format.js';
import * as adminApi from '../../api/admin.js';

const emit = defineEmits(['changed']);

const loading = ref(true);
const saving = ref(false);
const error = ref(null);
const actionError = ref('');
const actionMessage = ref('');
const settings = ref(null);

const form = reactive({
  is_enabled: false,
  rupiah_per_point: '',
  min_points: '10',
  max_points_per_request: '1000',
});

function applySettings(value) {
  settings.value = value;
  form.is_enabled = Boolean(value?.is_enabled);
  form.rupiah_per_point =
    value?.rupiah_per_point === null || value?.rupiah_per_point === undefined
      ? ''
      : String(value.rupiah_per_point);
  form.min_points = String(value?.min_points ?? 10);
  form.max_points_per_request = String(value?.max_points_per_request ?? 1000);
}

async function load() {
  loading.value = true;
  error.value = null;
  try {
    applySettings(await adminApi.getPointConversionSettings());
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

async function save() {
  actionError.value = '';
  actionMessage.value = '';
  const rate = Number(form.rupiah_per_point);
  const minPoints = Number(form.min_points);
  const maxPoints = Number(form.max_points_per_request);

  if (form.is_enabled && (!Number.isInteger(rate) || rate < 1)) {
    actionError.value = 'Isi nilai rupiah per poin sebelum mengaktifkan konversi.';
    return;
  }
  if (!Number.isInteger(minPoints) || minPoints < 1) {
    actionError.value = 'Minimum poin harus bilangan bulat positif.';
    return;
  }
  if (!Number.isInteger(maxPoints) || maxPoints < minPoints) {
    actionError.value = 'Maksimum poin harus lebih besar atau sama dengan minimum.';
    return;
  }

  saving.value = true;
  try {
    const payload = {
      is_enabled: form.is_enabled,
      min_points: minPoints,
      max_points_per_request: maxPoints,
    };
    if (form.rupiah_per_point !== '') {
      payload.rupiah_per_point = rate;
    }
    applySettings(await adminApi.updatePointConversionSettings(payload));
    actionMessage.value = 'Pengaturan konversi disimpan.';
    emit('changed');
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    saving.value = false;
  }
}

onMounted(load);

defineExpose({ load });
</script>

<template>
  <section class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Pengaturan konversi saldo</h2>
        <p class="card-sub">Atur rate dan batas konversi poin menjadi saldo rupiah.</p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" :disabled="loading" @click="load">
        <AppIcon name="reset" :size="13" />
        Muat ulang
      </button>
    </div>

    <div class="card-body space-y-4">
      <div v-if="loading" class="py-8 text-center text-[12.5px] text-soft">
        Memuat pengaturan konversi...
      </div>
      <div v-else-if="error" class="rounded-xl border border-danger-100 bg-danger-100/60 p-4">
        <p class="text-[12px] text-danger-500">{{ error.message }}</p>
        <button type="button" class="btn btn-secondary btn-sm mt-3" @click="load">
          Coba lagi
        </button>
      </div>

      <template v-else>
        <div class="flex flex-wrap gap-2">
          <span class="badge" :class="settings?.is_enabled ? 'badge-eco' : 'badge-muted'">
            {{ settings?.is_enabled ? 'Aktif' : 'Nonaktif' }}
          </span>
          <span v-if="settings?.rupiah_per_point" class="badge badge-brand">
            1 poin = {{ formatPrice(settings.rupiah_per_point) }}
          </span>
          <span class="badge badge-muted">
            Min {{ formatNumber(settings?.min_points) }} · Maks
            {{ formatNumber(settings?.max_points_per_request) }} poin
          </span>
        </div>

        <div
          v-if="actionMessage"
          class="rounded-xl border border-eco-100 bg-eco-100/50 p-3 text-[12px] text-eco-600"
        >
          {{ actionMessage }}
        </div>

        <form class="space-y-4" data-testid="conversion-settings-form" @submit.prevent="save">
          <label class="flex items-center gap-2 text-[12.5px] font-medium text-navy-700">
            <input v-model="form.is_enabled" type="checkbox" :disabled="saving" />
            Aktifkan konversi poin ke saldo
          </label>

          <div class="grid gap-4 sm:grid-cols-3">
            <div>
              <label for="conversion-rate" class="label">Rupiah per poin</label>
              <input
                id="conversion-rate"
                v-model="form.rupiah_per_point"
                type="number"
                min="1"
                step="1"
                class="input"
                :disabled="saving"
                placeholder="Contoh: 50"
                data-testid="conversion-rate"
              />
            </div>
            <div>
              <label for="conversion-min" class="label">Minimum poin</label>
              <input
                id="conversion-min"
                v-model="form.min_points"
                type="number"
                min="1"
                step="1"
                class="input"
                :disabled="saving"
              />
            </div>
            <div>
              <label for="conversion-max" class="label">Maksimum poin / pengajuan</label>
              <input
                id="conversion-max"
                v-model="form.max_points_per_request"
                type="number"
                min="1"
                step="1"
                class="input"
                :disabled="saving"
              />
            </div>
          </div>

          <p v-if="actionError" class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500">
            {{ actionError }}
          </p>

          <div class="flex justify-end">
            <button type="submit" class="btn btn-primary btn-sm" :disabled="saving" data-testid="save-conversion-settings">
              {{ saving ? 'Menyimpan...' : 'Simpan pengaturan' }}
            </button>
          </div>
        </form>

        <p class="text-[11.5px] leading-relaxed text-soft">
          Rate disimpan sebagai snapshot pada setiap pengajuan. Perubahan rate tidak mengubah
          pengajuan yang sudah dibuat. Konversi yang disetujui menambah saldo tabungan melalui
          ledger; penolakan mengembalikan poin.
        </p>
      </template>
    </div>
  </section>
</template>
