<script setup>
import { computed, onMounted, ref } from 'vue';
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import { getStatusPemodelan, jalankanUlangPemodelan } from '../../api/kebakaran.js';

const emit = defineEmits(['selesai', 'session-expired']);

const status = ref(null);
const loading = ref(false);
const running = ref(false);
const feedback = ref(null);

const isBusy = computed(() => running.value || Boolean(status.value?.sedang_berjalan));

const logLines = computed(() => {
  const lines = status.value?.ringkasan_log;
  return Array.isArray(lines) ? lines.slice(-10) : [];
});

const ringkasan = computed(() => status.value?.ringkasan ?? null);

function formatDate(value) {
  if (!value) {
    return 'Belum pernah dijalankan';
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

async function refresh() {
  loading.value = true;
  try {
    status.value = await getStatusPemodelan();
  } catch (error) {
    if (error.status === 401) {
      emit('session-expired');
      return;
    }
    feedback.value = { type: 'error', text: error.message };
  } finally {
    loading.value = false;
  }
}

async function jalankan() {
  running.value = true;
  feedback.value = { type: 'info', text: 'Pemodelan ulang sedang berjalan, mohon tunggu (biasanya kurang dari 1 menit).' };
  try {
    const result = await jalankanUlangPemodelan();
    const ringkas = result.ringkasan ?? {};
    feedback.value = {
      type: 'success',
      text: `${result.pesan} (${result.durasi_detik} detik) Titik kejadian: ${ringkas.titik_kejadian_jakbar ?? '-'} | Klaster: ${ringkas.jumlah_klaster ?? '-'} | Blind spot: ${ringkas.persen_blind_spot_gt200m ?? '-'}% | Usulan hidran: ${ringkas.jumlah_usulan_hidran_baru ?? '-'}.`,
    };
    emit('selesai', result);
  } catch (error) {
    if (error.status === 401) {
      emit('session-expired');
      return;
    }
    if (error.status === 409) {
      feedback.value = { type: 'warning', text: error.message };
    } else {
      const detailLog = Array.isArray(error.details?.log) ? error.details.log.slice(-5).join(' ') : '';
      feedback.value = { type: 'error', text: detailLog ? `${error.message} ${detailLog}` : error.message };
    }
  } finally {
    running.value = false;
    await refresh();
  }
}

onMounted(refresh);
defineExpose({ refresh });
</script>

<template>
  <div class="card">
    <div class="card-head">
      <div>
        <h2 class="card-title">Status pemodelan</h2>
        <p class="card-sub">Jalankan ulang ST-DBSCAN, Random Forest, cakupan hidran, dan MCLP setelah data berubah.</p>
      </div>
      <StatusPill :tone="isBusy ? 'warn' : status?.berhasil === false ? 'danger' : 'eco'">
        {{ isBusy ? 'Berjalan' : status?.berhasil === false ? 'Gagal terakhir' : 'Siap' }}
      </StatusPill>
    </div>

    <div class="card-body space-y-4">
      <div
        v-if="feedback"
        class="flex items-start gap-2 rounded-xl border p-3 text-[12px]"
        :class="feedback.type === 'success'
          ? 'border-eco-100 bg-eco-100/60 text-navy-700'
          : feedback.type === 'warning'
            ? 'border-warn-100 bg-warn-100/60 text-warn-500'
            : feedback.type === 'info'
              ? 'border-line bg-canvas text-navy-700'
              : 'border-danger-100 bg-danger-100/60 text-danger-500'"
      >
        <AppIcon :name="feedback.type === 'success' ? 'check' : feedback.type === 'error' ? 'alert' : 'info'" :size="15" class="mt-0.5 shrink-0" />
        <span>{{ feedback.text }}</span>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Kejadian belum dimodelkan</p>
          <p class="mt-1 text-[20px] font-semibold leading-none text-navy-700">{{ status?.kejadian_baru_belum_dimodelkan ?? 0 }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Durasi terakhir</p>
          <p class="mt-1 text-[20px] font-semibold leading-none text-navy-700">{{ status?.durasi_detik ?? '-' }}<span class="ml-1 text-[11px] font-normal text-soft">detik</span></p>
        </div>
      </div>

      <div class="space-y-1 text-[11.5px] text-soft">
        <p><span class="font-semibold text-navy-700">Terakhir selesai:</span> {{ formatDate(status?.terakhir_selesai) }}</p>
        <p v-if="status?.terakhir_mulai"><span class="font-semibold text-navy-700">Mulai:</span> {{ formatDate(status.terakhir_mulai) }}</p>
      </div>

      <div v-if="ringkasan" class="rounded-xl border border-line bg-paper p-3.5">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-muted">Ringkasan terakhir</p>
        <div class="mt-2 grid grid-cols-2 gap-2 text-[11.5px] text-soft">
          <p>Titik kejadian: <span class="font-semibold text-navy-700">{{ ringkasan.titik_kejadian_jakbar ?? '-' }}</span></p>
          <p>Klaster: <span class="font-semibold text-navy-700">{{ ringkasan.jumlah_klaster ?? '-' }}</span></p>
          <p>Blind spot: <span class="font-semibold text-navy-700">{{ ringkasan.persen_blind_spot_gt200m ?? '-' }}%</span></p>
          <p>Usulan hidran: <span class="font-semibold text-navy-700">{{ ringkasan.jumlah_usulan_hidran_baru ?? '-' }}</span></p>
          <p class="col-span-2">Proyeksi cakupan: <span class="font-semibold text-navy-700">{{ ringkasan.proyeksi_persen_tercakup_setelah_usulan ?? '-' }}%</span></p>
        </div>
      </div>

      <div v-if="logLines.length" class="rounded-xl border border-line bg-navy-900 p-3">
        <p class="text-[10.5px] font-semibold uppercase tracking-wide text-white/60">Log terakhir</p>
        <pre class="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-words text-[10.5px] leading-relaxed text-white/85">{{ logLines.join('\n') }}</pre>
      </div>

      <button type="button" class="btn btn-primary btn-sm w-full" :disabled="isBusy || loading" @click="jalankan">
        <AppIcon name="reset" :size="14" />
        {{ isBusy ? 'Pemodelan berjalan...' : 'Jalankan ulang pemodelan' }}
      </button>
      <p class="text-[11px] leading-relaxed text-muted">
        Proses memakai data kejadian yang belum dimodelkan dan seluruh hidran presisi terbaru. Data lama tetap dipakai bila proses gagal.
      </p>
    </div>
  </div>
</template>
