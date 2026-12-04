<script setup>
import { computed, onMounted, ref } from 'vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatCard from '../components/ui/StatCard.vue';
import RewardCard from '../components/rewards/RewardCard.vue';
import RedemptionHistory from '../components/rewards/RedemptionHistory.vue';
import PointConversionPanel from '../components/rewards/PointConversionPanel.vue';
import PointConversionHistory from '../components/rewards/PointConversionHistory.vue';
import * as nasabahApi from '../api/nasabah.js';
import { formatNumber } from '../utils/format.js';

const loading = ref(true);
const error = ref(null);
const catalog = ref(null);
const pointOverview = ref(null);
const history = ref({ rows: [], meta: null });
const historyLoading = ref(false);
const historyError = ref(null);
const conversionHistory = ref({ rows: [], meta: null });
const conversionHistoryLoading = ref(false);
const conversionHistoryError = ref(null);
const selectedReward = ref(null);
const note = ref('');
const redeeming = ref(false);
const converting = ref(false);
const conversionPanel = ref(null);
const conversionMessage = ref('');
const conversionError = ref('');
const actionError = ref('');
const actionMessage = ref('');

const points = computed(
  () =>
    pointOverview.value?.points ??
    catalog.value?.points ?? { available: 0, earned: 0, spent: 0 },
);
const conversionSettings = computed(() => pointOverview.value?.conversion ?? null);
const rewards = computed(() => catalog.value?.rewards ?? []);
const remainingPoints = computed(() => {
  if (!selectedReward.value) {
    return points.value.available;
  }
  return Math.max(0, points.value.available - Number(selectedReward.value.points_cost));
});

function canRedeem(reward) {
  const inStock = reward.stock === null || Number(reward.stock) > 0;
  return reward.is_active && inStock && points.value.available >= Number(reward.points_cost);
}

async function loadAll() {
  loading.value = true;
  error.value = null;
  try {
    const [catalogData, historyData, pointsData, conversionData] = await Promise.all([
      nasabahApi.listRewards(),
      nasabahApi.listRewardRedemptions({ page: 1, limit: 10 }),
      nasabahApi.getPoints(),
      nasabahApi.listPointConversions({ page: 1, limit: 10 }),
    ]);
    catalog.value = catalogData;
    history.value = historyData;
    pointOverview.value = pointsData;
    conversionHistory.value = conversionData;
  } catch (caught) {
    error.value = caught;
  } finally {
    loading.value = false;
  }
}

async function loadHistory(page = 1) {
  historyLoading.value = true;
  historyError.value = null;
  try {
    history.value = await nasabahApi.listRewardRedemptions({ page, limit: 10 });
  } catch (caught) {
    historyError.value = caught;
  } finally {
    historyLoading.value = false;
  }
}

async function loadConversionHistory(page = 1) {
  conversionHistoryLoading.value = true;
  conversionHistoryError.value = null;
  try {
    conversionHistory.value = await nasabahApi.listPointConversions({
      page,
      limit: 10,
    });
  } catch (caught) {
    conversionHistoryError.value = caught;
  } finally {
    conversionHistoryLoading.value = false;
  }
}

function openRedeem(reward) {
  selectedReward.value = reward;
  note.value = '';
  actionError.value = '';
  actionMessage.value = '';
}

function closeRedeem() {
  if (redeeming.value) {
    return;
  }
  selectedReward.value = null;
  note.value = '';
  actionError.value = '';
}

async function submitRedeem() {
  if (!selectedReward.value) {
    return;
  }
  redeeming.value = true;
  actionError.value = '';
  actionMessage.value = '';
  try {
    await nasabahApi.redeemReward(selectedReward.value.id, {
      note: note.value.trim() || undefined,
    });
    actionMessage.value = `Penukaran "${selectedReward.value.name}" berhasil diajukan.`;
    selectedReward.value = null;
    note.value = '';
    const [catalogData, historyData, pointsData] = await Promise.all([
      nasabahApi.listRewards(),
      nasabahApi.listRewardRedemptions({ page: 1, limit: 10 }),
      nasabahApi.getPoints(),
    ]);
    catalog.value = catalogData;
    history.value = historyData;
    pointOverview.value = pointsData;
  } catch (caught) {
    actionError.value = caught.message;
  } finally {
    redeeming.value = false;
  }
}

async function submitConversion(payload) {
  converting.value = true;
  conversionError.value = '';
  conversionMessage.value = '';
  try {
    await nasabahApi.createPointConversion(payload);
    conversionMessage.value = 'Pengajuan konversi poin berhasil dikirim.';
    conversionPanel.value?.reset();
    const [catalogData, pointsData, conversionData] = await Promise.all([
      nasabahApi.listRewards(),
      nasabahApi.getPoints(),
      nasabahApi.listPointConversions({ page: 1, limit: 10 }),
    ]);
    catalog.value = catalogData;
    pointOverview.value = pointsData;
    conversionHistory.value = conversionData;
  } catch (caught) {
    conversionError.value = caught.message;
  } finally {
    converting.value = false;
  }
}

onMounted(loadAll);
</script>

<template>
  <div>
    <AsyncState
      :loading="loading"
      :error="error"
      loading-text="Memuat katalog reward..."
      error-title="Reward gagal dimuat"
      @retry="loadAll"
    >
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Poin tersedia"
          :value="formatNumber(points.available)"
          icon="medal"
          tone="warn"
          hint="Siap ditukar reward atau saldo"
        />
        <StatCard
          label="Total poin diperoleh"
          :value="formatNumber(points.earned)"
          icon="chart"
          tone="eco"
        />
        <StatCard
          label="Poin digunakan"
          :value="formatNumber(points.spent)"
          icon="money"
          tone="info"
          hint="Termasuk penukaran dan konversi yang menunggu"
        />
        <StatCard
          label="Reward tersedia"
          :value="formatNumber(rewards.length)"
          icon="layers"
          tone="brand"
        />
      </div>

      <div class="mt-5 flex items-start gap-3 rounded-card border border-brand-100 bg-brand-50/60 p-4">
        <AppIcon name="info" :size="18" class="mt-0.5 shrink-0 text-brand-500" />
        <p class="text-[12px] leading-relaxed text-soft">
          Poin diperoleh dari margin setoran sampah. Poin pada penukaran atau konversi yang masih
          menunggu konfirmasi dihitung sebagai terpakai. Penolakan akan mengembalikan poin dan
          stok reward.
        </p>
      </div>

      <div
        v-if="actionMessage"
        class="mt-3 flex items-start gap-2 rounded-xl border border-eco-100 bg-eco-100/50 p-3 text-[12px] text-eco-600"
      >
        <AppIcon name="check" :size="15" class="mt-0.5 shrink-0" />
        <span>{{ actionMessage }}</span>
      </div>

      <section class="mt-6">
        <div class="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 class="text-[15px] font-semibold text-navy-700">Katalog reward</h3>
            <p class="mt-0.5 text-[12px] text-soft">
              Pilih reward yang ingin ditukar dengan poin Anda.
            </p>
          </div>
        </div>

        <div v-if="rewards.length === 0" class="card px-6 py-10 text-center">
          <p class="text-sm font-semibold text-navy-700">Belum ada reward</p>
          <p class="mt-1 text-[12.5px] text-soft">
            Administrator belum menambahkan reward yang dapat ditukar.
          </p>
        </div>

        <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <RewardCard
            v-for="reward in rewards"
            :key="reward.id"
            :reward="reward"
            :available-points="points.available"
            :busy="redeeming && selectedReward?.id === reward.id"
            @redeem="openRedeem"
          />
        </div>
      </section>

      <div class="mt-6">
        <PointConversionPanel
          ref="conversionPanel"
          :points="points"
          :settings="conversionSettings"
          :busy="converting"
          @submit="submitConversion"
        />
        <p
          v-if="conversionMessage"
          class="mt-3 flex items-start gap-2 rounded-xl border border-eco-100 bg-eco-100/50 p-3 text-[12px] text-eco-600"
        >
          <AppIcon name="check" :size="15" class="mt-0.5 shrink-0" />
          <span>{{ conversionMessage }}</span>
        </p>
        <p
          v-if="conversionError"
          class="mt-3 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
        >
          {{ conversionError }}
        </p>
      </div>

      <div class="mt-6">
        <RedemptionHistory
          :rows="history.rows"
          :meta="history.meta"
          :loading="historyLoading"
          :error="historyError"
          @retry="loadHistory(history.meta?.page ?? 1)"
          @page="loadHistory"
        />
      </div>

      <div class="mt-6">
        <PointConversionHistory
          :rows="conversionHistory.rows"
          :meta="conversionHistory.meta"
          :loading="conversionHistoryLoading"
          :error="conversionHistoryError"
          @retry="loadConversionHistory(conversionHistory.meta?.page ?? 1)"
          @page="loadConversionHistory"
        />
      </div>
    </AsyncState>

    <div
      v-if="selectedReward"
      class="fixed inset-0 z-[60] flex items-center justify-center bg-navy-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="redeem-title"
    >
      <div class="card w-full max-w-md p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-[10px] font-semibold uppercase tracking-[0.14em] text-soft">
              Konfirmasi penukaran
            </p>
            <h2 id="redeem-title" class="mt-1 text-[17px] font-semibold text-navy-700">
              {{ selectedReward.name }}
            </h2>
          </div>
          <button
            type="button"
            class="btn btn-secondary btn-sm"
            aria-label="Tutup konfirmasi penukaran"
            :disabled="redeeming"
            @click="closeRedeem"
          >
            <AppIcon name="close" :size="13" />
          </button>
        </div>

        <p class="mt-3 text-[12.5px] leading-relaxed text-soft">
          Tukarkan
          <span class="font-semibold text-navy-700">{{ formatNumber(selectedReward.points_cost) }} poin</span>
          untuk reward ini? Poin akan dihitung terpakai sampai pengajuan diproses admin.
        </p>
        <p class="mt-1 text-[11.5px] text-soft">
          Sisa poin setelah pengajuan: {{ formatNumber(remainingPoints) }} poin.
        </p>

        <form class="mt-4" @submit.prevent="submitRedeem">
          <label for="redeem-note" class="label">Catatan (opsional)</label>
          <textarea
            id="redeem-note"
            v-model="note"
            class="input min-h-20"
            maxlength="500"
            placeholder="Contoh: ambil di kantor unit"
          ></textarea>

          <p
            v-if="actionError"
            class="mt-3 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
          >
            {{ actionError }}
          </p>

          <div class="mt-4 flex justify-end gap-2">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              :disabled="redeeming"
              @click="closeRedeem"
            >
              Batal
            </button>
            <button
              type="submit"
              class="btn btn-primary btn-sm"
              :disabled="redeeming || !canRedeem(selectedReward)"
            >
              {{ redeeming ? 'Mengajukan...' : 'Konfirmasi penukaran' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
