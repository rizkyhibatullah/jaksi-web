<script setup>
import { reactive } from 'vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatDateTime, formatNumber, formatPrice } from '../../utils/format.js';

defineProps({
  deposits: { type: Array, default: () => [] },
  showNasabah: { type: Boolean, default: false },
  allowVoid: { type: Boolean, default: false },
  busyId: { type: [Number, String], default: null },
  title: { type: String, default: 'Riwayat setoran' },
  subtitle: { type: String, default: 'Setoran sampah yang tercatat pada unit.' },
});

const emit = defineEmits(['void']);

const showVoidForm = reactive({});
const voidReasons = reactive({});
const voidErrors = reactive({});

const CONDITION_LABELS = {
  clean: 'Bersih',
  mixed: 'Campur',
  contaminated: 'Kotor',
};

function conditionLabel(value) {
  return CONDITION_LABELS[value] ?? value;
}

function submitVoid(deposit) {
  const reason = String(voidReasons[deposit.id] ?? '').trim();
  if (reason.length < 3) {
    voidErrors[deposit.id] = 'Alasan pembatalan minimal 3 karakter.';
    return;
  }
  voidErrors[deposit.id] = '';
  emit('void', { id: deposit.id, reason });
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">{{ title }}</h2>
        <p class="card-sub">{{ subtitle }}</p>
      </div>
    </div>
    <div class="card-body">
      <p v-if="deposits.length === 0" class="text-[12.5px] text-soft">
        Belum ada setoran tercatat.
      </p>

      <div v-else class="space-y-3">
        <details
          v-for="deposit in deposits"
          :key="deposit.id"
          class="rounded-xl border border-line p-4"
        >
          <summary class="flex cursor-pointer flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[12.5px] font-semibold text-navy-700">
                {{ formatDateTime(deposit.deposited_at) }}
                <span v-if="showNasabah" class="font-normal text-soft">
                  &middot; {{ deposit.nasabah_name }}
                </span>
              </p>
              <p class="mt-0.5 text-[11.5px] text-soft">
                {{ formatNumber(deposit.item_count) }} item &middot;
                {{ formatNumber(deposit.total_weight_kg) }} kg
                <span v-if="deposit.note">&middot; {{ deposit.note }}</span>
              </p>
              <p
                v-if="deposit.status === 'posted' && deposit.points_earned > 0"
                class="mt-0.5 text-[11px] font-medium text-eco-600"
              >
                +{{ formatNumber(deposit.points_earned) }} poin margin
              </p>
            </div>
            <div class="text-right">
              <p class="text-[13px] font-bold text-eco-600">
                {{ formatPrice(deposit.total_amount) }}
              </p>
              <StatusPill v-if="deposit.status === 'voided'" tone="danger" class="mt-1">
                Dibatalkan
              </StatusPill>
            </div>
          </summary>

          <div class="mt-3 overflow-x-auto border-t border-line pt-3">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Kondisi</th>
                  <th class="text-right">Berat</th>
                  <th class="text-right">Harga/kg</th>
                  <th class="text-right">Nilai</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in deposit.items" :key="item.id">
                  <td>{{ item.material_name }}</td>
                  <td>{{ conditionLabel(item.condition) }}</td>
                  <td class="text-right">{{ formatNumber(item.weight_kg) }} kg</td>
                  <td class="text-right">{{ formatPrice(item.unit_price) }}</td>
                  <td class="text-right font-semibold">{{ formatPrice(item.amount) }}</td>
                </tr>
              </tbody>
            </table>
            <p class="mt-2 text-[11px] text-soft">
              Dicatat oleh {{ deposit.recorded_by_name ?? 'pengelola unit' }}.
            </p>

            <div
              v-if="deposit.status === 'voided'"
              class="mt-3 rounded-xl border border-danger-100 bg-danger-100/50 p-3 text-[11.5px] text-danger-500"
            >
              Dibatalkan{{ deposit.voided_by_name ? ` oleh ${deposit.voided_by_name}` : '' }}.
              <span v-if="deposit.void_reason">Alasan: {{ deposit.void_reason }}</span>
            </div>

            <div v-else-if="allowVoid" class="mt-3 border-t border-line pt-3">
              <button
                v-if="!showVoidForm[deposit.id]"
                type="button"
                class="btn btn-secondary btn-sm text-danger-500"
                @click="showVoidForm[deposit.id] = true"
              >
                Batalkan setoran
              </button>
              <div v-else class="space-y-2">
                <label :for="`void-reason-${deposit.id}`" class="label">
                  Alasan pembatalan
                </label>
                <input
                  :id="`void-reason-${deposit.id}`"
                  v-model="voidReasons[deposit.id]"
                  class="input"
                  maxlength="500"
                  placeholder="Contoh: salah input berat atau harga"
                />
                <p v-if="voidErrors[deposit.id]" class="text-[11.5px] text-danger-500">
                  {{ voidErrors[deposit.id] }}
                </p>
                <div class="flex gap-2">
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    @click="showVoidForm[deposit.id] = false"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    class="btn btn-primary btn-sm"
                    :disabled="busyId === deposit.id"
                    @click="submitVoid(deposit)"
                  >
                    {{ busyId === deposit.id ? 'Memproses...' : 'Konfirmasi pembatalan' }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </details>
      </div>
    </div>
  </div>
</template>

