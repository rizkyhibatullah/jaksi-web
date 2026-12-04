<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { formatNumber } from '../../utils/format.js';
import * as adminApi from '../../api/admin.js';

const emit = defineEmits(['changed']);

const data = ref(null);
const loading = ref(true);
const error = ref(null);
const actionError = ref('');
const actionMessage = ref('');
const saving = ref(false);
const showForm = ref(false);
const editingId = ref(null);

const form = reactive({
  name: '',
  description: '',
  points_cost: '',
  stock: '',
  is_active: true,
});

const summary = computed(
  () =>
    data.value?.summary ?? {
      total: 0,
      active: 0,
      inactive: 0,
      out_of_stock: 0,
      redemptions: { pending: 0, fulfilled: 0, rejected: 0, total: 0 },
    },
);

const rewards = computed(() => data.value?.rewards ?? []);

async function load() {
  if (!data.value) {
    loading.value = true;
  }
  error.value = null;
  try {
    data.value = await adminApi.listRewards();
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

function resetForm() {
  form.name = '';
  form.description = '';
  form.points_cost = '';
  form.stock = '';
  form.is_active = true;
}

function startCreate() {
  editingId.value = null;
  resetForm();
  actionError.value = '';
  actionMessage.value = '';
  showForm.value = true;
}

function startEdit(reward) {
  editingId.value = reward.id;
  form.name = reward.name;
  form.description = reward.description ?? '';
  form.points_cost = String(reward.points_cost);
  form.stock = reward.stock === null ? '' : String(reward.stock);
  form.is_active = reward.is_active;
  actionError.value = '';
  actionMessage.value = '';
  showForm.value = true;
}

function cancelForm() {
  showForm.value = false;
  editingId.value = null;
  resetForm();
  actionError.value = '';
}

async function submit() {
  const name = form.name.trim();
  const pointsCost = Number(form.points_cost);
  const stock = form.stock === '' ? null : Number(form.stock);

  if (name.length < 2) {
    actionError.value = 'Nama reward minimal 2 karakter.';
    return;
  }
  if (!Number.isInteger(pointsCost) || pointsCost < 1) {
    actionError.value = 'Biaya poin harus bilangan bulat positif.';
    return;
  }
  if (stock !== null && (!Number.isInteger(stock) || stock < 0)) {
    actionError.value = 'Stok harus bilangan bulat nol atau lebih.';
    return;
  }

  const payload = {
    name,
    description: form.description.trim() || null,
    points_cost: pointsCost,
    stock,
    is_active: form.is_active,
  };

  saving.value = true;
  actionError.value = '';
  actionMessage.value = '';
  try {
    if (editingId.value) {
      await adminApi.updateReward(editingId.value, payload);
      actionMessage.value = `Reward "${name}" diperbarui.`;
    } else {
      await adminApi.createReward(payload);
      actionMessage.value = `Reward "${name}" ditambahkan.`;
    }
    showForm.value = false;
    editingId.value = null;
    resetForm();
    await load();
    emit('changed');
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    saving.value = false;
  }
}

function stockLabel(reward) {
  if (reward.stock === null) {
    return 'Tidak terbatas';
  }
  return `${formatNumber(reward.stock)} tersisa`;
}

onMounted(load);

defineExpose({ load });
</script>

<template>
  <section class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Katalog reward</h2>
        <p class="card-sub">Atur reward, biaya poin, dan ketersediaan stok.</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm" @click="startCreate">
        <AppIcon name="plus" :size="14" />
        Tambah reward
      </button>
    </div>

    <div class="card-body space-y-4">
      <div class="flex flex-wrap gap-2">
        <span class="badge badge-muted">{{ formatNumber(summary.total) }} reward</span>
        <span class="badge badge-eco">{{ formatNumber(summary.active) }} aktif</span>
        <span v-if="summary.out_of_stock > 0" class="badge badge-danger">
          {{ formatNumber(summary.out_of_stock) }} stok habis
        </span>
        <span v-if="summary.redemptions.pending > 0" class="badge badge-warn">
          {{ formatNumber(summary.redemptions.pending) }} penukaran menunggu
        </span>
      </div>

      <div
        v-if="actionError"
        class="rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
      >
        {{ actionError }}
      </div>
      <div
        v-if="actionMessage"
        class="rounded-xl border border-eco-100 bg-eco-100/50 p-3 text-[12px] text-eco-600"
      >
        {{ actionMessage }}
      </div>

      <div v-if="loading" class="py-8 text-center text-[12.5px] text-soft">
        Memuat katalog reward...
      </div>
      <div v-else-if="error" class="rounded-xl border border-danger-100 bg-danger-100/60 p-4">
        <p class="text-[12px] text-danger-500">{{ error.message }}</p>
        <button type="button" class="btn btn-secondary btn-sm mt-3" @click="load">
          Coba lagi
        </button>
      </div>

      <form
        v-if="showForm"
        class="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-2"
        @submit.prevent="submit"
      >
        <div class="sm:col-span-2">
          <p class="text-[13px] font-semibold text-navy-700">
            {{ editingId ? 'Ubah reward' : 'Tambah reward' }}
          </p>
        </div>
        <div>
          <label for="reward-name" class="label">Nama reward</label>
          <input
            id="reward-name"
            v-model="form.name"
            class="input"
            maxlength="120"
            required
          />
        </div>
        <div>
          <label for="reward-points" class="label">Biaya poin</label>
          <input
            id="reward-points"
            v-model="form.points_cost"
            class="input"
            type="number"
            min="1"
            required
          />
        </div>
        <div>
          <label for="reward-stock" class="label">Stok</label>
          <input
            id="reward-stock"
            v-model="form.stock"
            class="input"
            type="number"
            min="0"
            placeholder="Kosongkan untuk tidak terbatas"
          />
        </div>
        <div class="flex items-end">
          <label class="flex items-center gap-2 text-[12.5px] text-navy-700">
            <input v-model="form.is_active" type="checkbox" class="h-4 w-4" />
            Reward aktif
          </label>
        </div>
        <div class="sm:col-span-2">
          <label for="reward-description" class="label">Deskripsi</label>
          <textarea
            id="reward-description"
            v-model="form.description"
            class="input min-h-20"
            maxlength="2000"
            placeholder="Keterangan singkat reward"
          ></textarea>
        </div>
        <div class="flex justify-end gap-2 sm:col-span-2">
          <button type="button" class="btn btn-secondary btn-sm" :disabled="saving" @click="cancelForm">
            Batal
          </button>
          <button type="submit" class="btn btn-primary btn-sm" :disabled="saving">
            {{ saving ? 'Menyimpan...' : editingId ? 'Simpan perubahan' : 'Simpan reward' }}
          </button>
        </div>
      </form>

      <div v-if="!loading && !error && rewards.length === 0" class="py-8 text-center">
        <p class="text-[13px] font-semibold text-navy-700">Belum ada reward</p>
        <p class="mt-1 text-[12px] text-soft">Tambahkan reward pertama untuk nasabah.</p>
      </div>

      <div v-else-if="!loading && !error" class="space-y-3" data-testid="reward-catalog-list">
        <div
          v-for="reward in rewards"
          :key="reward.id"
          class="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line p-4"
          data-testid="reward-row"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-[13px] font-semibold text-navy-700">{{ reward.name }}</p>
              <StatusPill :tone="reward.is_active ? 'eco' : 'muted'">
                {{ reward.is_active ? 'Aktif' : 'Nonaktif' }}
              </StatusPill>
              <StatusPill v-if="reward.stock !== null && reward.stock <= 0" tone="danger">
                Stok habis
              </StatusPill>
            </div>
            <p class="mt-1 text-[11.5px] leading-relaxed text-soft">
              {{ reward.description || 'Tanpa deskripsi.' }}
            </p>
            <p class="mt-1 text-[11.5px] text-soft">
              {{ formatNumber(reward.points_cost) }} poin · {{ stockLabel(reward) }}
            </p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" @click="startEdit(reward)">
            Ubah
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
