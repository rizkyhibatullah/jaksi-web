<script setup>
import { computed, ref, watch } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatNumber, formatPrice } from '../../utils/format.js';

const props = defineProps({
  points: { type: Object, default: () => ({ available: 0, earned: 0, spent: 0 }) },
  settings: { type: Object, default: null },
  busy: { type: Boolean, default: false },
});

const emit = defineEmits(['submit']);

const pointsInput = ref('');
const note = ref('');
const formError = ref('');

const rate = computed(() => Number(props.settings?.rupiah_per_point ?? 0));
const minPoints = computed(() => Number(props.settings?.min_points ?? 1));
const maxPoints = computed(() => Number(props.settings?.max_points_per_request ?? 0));
const available = computed(() => Number(props.points?.available ?? 0));
const enabled = computed(
  () => Boolean(props.settings?.enabled) && rate.value > 0 && maxPoints.value > 0,
);
const upperBound = computed(() => Math.min(available.value, maxPoints.value));
const estimated = computed(() => {
  const points = Number(pointsInput.value);
  if (!Number.isInteger(points) || points <= 0 || rate.value <= 0) {
    return 0;
  }
  return points * rate.value;
});

watch(
  () => [enabled.value, minPoints.value, available.value],
  () => {
    if (enabled.value && !pointsInput.value && available.value >= minPoints.value) {
      pointsInput.value = String(Math.min(minPoints.value, available.value));
    }
  },
  { immediate: true },
);

function reset() {
  pointsInput.value =
    enabled.value && available.value >= minPoints.value
      ? String(Math.min(minPoints.value, available.value))
      : '';
  note.value = '';
  formError.value = '';
}

function submit() {
  formError.value = '';
  const points = Number(pointsInput.value);
  if (!enabled.value) {
    formError.value = 'Konversi poin ke saldo sedang tidak tersedia.';
    return;
  }
  if (!Number.isInteger(points) || points < minPoints.value || points > maxPoints.value) {
    formError.value = `Jumlah poin harus antara ${minPoints.value} dan ${maxPoints.value}.`;
    return;
  }
  if (points > available.value) {
    formError.value = `Poin tersedia hanya ${formatNumber(available.value)}.`;
    return;
  }
  emit('submit', {
    points,
    note: note.value.trim() || undefined,
  });
}

defineExpose({ reset });
</script>

<template>
  <section class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Tukar poin ke saldo</h2>
        <p class="card-sub">Konversi poin menjadi saldo tabungan setelah disetujui admin.</p>
      </div>
    </div>

    <div class="card-body space-y-4">
      <div v-if="!enabled" class="rounded-xl border border-line bg-canvas p-4">
        <p class="text-[12.5px] font-semibold text-navy-700">Konversi belum tersedia</p>
        <p class="mt-1 text-[11.5px] leading-relaxed text-soft">
          Administrator belum mengaktifkan konversi poin ke saldo.
        </p>
      </div>

      <template v-else>
        <div class="grid gap-3 rounded-xl border border-brand-100 bg-brand-50/60 p-4 sm:grid-cols-3">
          <div>
            <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-soft">Rate</p>
            <p class="mt-1 text-[13px] font-semibold text-navy-700">
              1 poin = {{ formatPrice(rate) }}
            </p>
          </div>
          <div>
            <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-soft">Minimum</p>
            <p class="mt-1 text-[13px] font-semibold text-navy-700">
              {{ formatNumber(minPoints) }} poin
            </p>
          </div>
          <div>
            <p class="text-[10px] font-semibold uppercase tracking-[0.12em] text-soft">Maksimum</p>
            <p class="mt-1 text-[13px] font-semibold text-navy-700">
              {{ formatNumber(maxPoints) }} poin
            </p>
          </div>
        </div>

        <form class="space-y-4" data-testid="point-conversion-form" @submit.prevent="submit">
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label for="conversion-points" class="label">Jumlah poin</label>
              <input
                id="conversion-points"
                v-model="pointsInput"
                type="number"
                :min="minPoints"
                :max="upperBound"
                step="1"
                class="input"
                :disabled="busy"
                data-testid="conversion-points"
              />
              <p class="mt-1 text-[11px] text-soft">
                Tersedia {{ formatNumber(available) }} poin. Maksimal per pengajuan
                {{ formatNumber(upperBound) }} poin.
              </p>
            </div>
            <div>
              <label for="conversion-note" class="label">Catatan (opsional)</label>
              <input
                id="conversion-note"
                v-model="note"
                class="input"
                maxlength="500"
                :disabled="busy"
                placeholder="Contoh: tambah ke saldo tabungan"
              />
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
            <div>
              <p class="text-[11px] text-soft">Perkiraan saldo diterima</p>
              <p class="text-[17px] font-semibold text-navy-700">
                {{ formatPrice(estimated) }}
              </p>
            </div>
            <button
              type="submit"
              class="btn btn-primary btn-sm"
              :disabled="busy"
              data-testid="submit-conversion"
            >
              <AppIcon name="money" :size="14" />
              {{ busy ? 'Mengajukan...' : 'Ajukan konversi' }}
            </button>
          </div>

          <p
            v-if="formError"
            class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
          >
            {{ formError }}
          </p>

          <p class="text-[11.5px] leading-relaxed text-soft">
            Poin langsung dihitung terpakai saat pengajuan. Jika ditolak, poin dikembalikan. Saldo
            baru bertambah setelah admin menyetujui.
          </p>
        </form>
      </template>
    </div>
  </section>
</template>
