<script setup>
import { computed, reactive } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import { formatPrice } from '../../utils/format.js';

const props = defineProps({
  nasabahOptions: { type: Array, default: () => [] },
  wasteClasses: { type: Array, default: () => [] },
  wastePrices: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
});

const emit = defineEmits(['submit', 'cancel']);

const form = reactive({
  nasabah_user_id: '',
  note: '',
  items: [newItem()],
});

function newItem() {
  return {
    waste_class_id: '',
    condition: 'clean',
    weight_kg: '',
  };
}

const priceMap = computed(
  () =>
    new Map(
      props.wastePrices.map((price) => [
        `${price.waste_class_id}:${price.condition}`,
        Number(price.price),
      ]),
    ),
);

function priceFor(item) {
  return priceMap.value.get(`${item.waste_class_id}:${item.condition}`) ?? null;
}

const missingPrice = computed(() =>
  form.items.some(
    (item) => item.waste_class_id !== '' && priceFor(item) === null,
  ),
);

const estimatedTotal = computed(() =>
  form.items.reduce((total, item) => {
    const weight = Number(item.weight_kg);
    const price = priceFor(item);
    if (!Number.isFinite(weight) || price === null) {
      return total;
    }
    return total + Math.round(weight * price);
  }, 0),
);

function addItem() {
  form.items.push(newItem());
}

function removeItem(index) {
  if (form.items.length === 1) {
    return;
  }
  form.items.splice(index, 1);
}

function submit() {
  const nasabahUserId = Number(form.nasabah_user_id);
  if (!Number.isInteger(nasabahUserId) || nasabahUserId <= 0 || missingPrice.value) {
    return;
  }
  const items = form.items.map((item) => ({
    waste_class_id: Number(item.waste_class_id),
    condition: item.condition,
    weight_kg: Number(item.weight_kg),
  }));
  if (items.some((item) => !Number.isInteger(item.waste_class_id) || !(item.weight_kg > 0))) {
    return;
  }
  emit('submit', {
    nasabah_user_id: nasabahUserId,
    note: form.note.trim() || undefined,
    items,
  });
}
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Catat setoran sampah</h2>
        <p class="card-sub">
          Harga acuan per kg diambil otomatis dari master harga dan disimpan sebagai snapshot.
        </p>
      </div>
    </div>
    <div class="card-body">
      <div
        v-if="error"
        class="mb-4 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ error }}
      </div>
      <div
        v-if="missingPrice"
        class="mb-4 rounded-xl border border-warn-100 bg-warn-100/50 p-3 text-[12px] text-navy-700"
      >
        Harga acuan untuk kombinasi material dan kondisi yang dipilih belum diatur admin. Pilih
        kombinasi lain atau hubungi admin sebelum menyimpan setoran.
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label for="deposit-nasabah" class="label">Nasabah</label>
            <select id="deposit-nasabah" v-model="form.nasabah_user_id" class="select" required>
              <option value="">Pilih nasabah aktif</option>
              <option v-for="nasabah in nasabahOptions" :key="nasabah.id" :value="nasabah.id">
                {{ nasabah.display_name }} — {{ nasabah.phone }}
              </option>
            </select>
          </div>
          <div>
            <label for="deposit-note" class="label">Catatan (opsional)</label>
            <input id="deposit-note" v-model="form.note" class="input" maxlength="500" />
          </div>
        </div>

        <div class="space-y-3">
          <div
            v-for="(item, index) in form.items"
            :key="index"
            class="grid gap-3 rounded-xl border border-line bg-canvas p-3 sm:grid-cols-12"
          >
            <div class="sm:col-span-4">
              <label :for="`deposit-class-${index}`" class="label">Material</label>
              <select
                :id="`deposit-class-${index}`"
                v-model="item.waste_class_id"
                class="select"
                required
              >
                <option value="">Pilih material</option>
                <option v-for="wasteClass in wasteClasses" :key="wasteClass.id" :value="wasteClass.id">
                  {{ wasteClass.display_name }}
                </option>
              </select>
            </div>
            <div class="sm:col-span-2">
              <label :for="`deposit-condition-${index}`" class="label">Kondisi</label>
              <select :id="`deposit-condition-${index}`" v-model="item.condition" class="select">
                <option value="clean">Bersih</option>
                <option value="mixed">Campur</option>
                <option value="contaminated">Kotor</option>
              </select>
            </div>
            <div class="sm:col-span-2">
              <label :for="`deposit-weight-${index}`" class="label">Berat (kg)</label>
              <input
                :id="`deposit-weight-${index}`"
                v-model="item.weight_kg"
                type="number"
                min="0.001"
                step="0.001"
                class="input"
                required
              />
            </div>
            <div class="sm:col-span-3">
              <span class="label">Harga acuan/kg</span>
              <div
                class="flex min-h-[38px] items-center justify-between gap-2 rounded-lg border px-3 text-[12.5px]"
                :class="priceFor(item) === null ? 'border-danger-100 bg-danger-100/30' : 'border-line bg-canvas'"
              >
                <span v-if="priceFor(item) !== null" class="font-semibold text-navy-700">
                  {{ formatPrice(priceFor(item)) }}
                </span>
                <span v-else class="text-danger-500">Belum diatur</span>
                <span class="text-[10.5px] text-soft">per kg</span>
              </div>
            </div>
            <div class="flex items-end justify-end sm:col-span-1">
              <button
                type="button"
                class="btn btn-secondary btn-sm text-danger-500"
                aria-label="Hapus item"
                :disabled="form.items.length === 1"
                @click="removeItem(index)"
              >
                <AppIcon name="trash" :size="14" />
              </button>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" class="btn btn-secondary btn-sm" @click="addItem">
            <AppIcon name="plus" :size="14" />
            Tambah item
          </button>
          <p class="text-[12.5px] text-soft">
            Estimasi total: <span class="font-bold text-navy-700">{{ formatPrice(estimatedTotal) }}</span>
          </p>
        </div>

        <div class="flex justify-end gap-2">
          <button type="button" class="btn btn-secondary btn-sm" @click="$emit('cancel')">
            Batal
          </button>
          <button
            type="submit"
            class="btn btn-primary btn-sm"
            :disabled="loading || missingPrice"
          >
            {{ loading ? 'Menyimpan...' : 'Simpan setoran' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
