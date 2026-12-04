<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import ConfidenceBar from '../components/ui/ConfidenceBar.vue';
import DetectionEstimationPanel from '../components/detection/DetectionEstimationPanel.vue';
import DetectionImageViewer from '../components/detection/DetectionImageViewer.vue';
import DetectionRecommendations from '../components/detection/DetectionRecommendations.vue';
import { useDetectionStore } from '../stores/detection.js';
import { useAuthStore } from '../stores/auth.js';
import { createDetection } from '../api/detections.js';
import { listWasteClasses } from '../api/wasteClasses.js';
import { useAsync } from '../composables/useAsync.js';
import { categoryBadgeClass, formatDateTime, formatConfidence, formatNumber } from '../utils/format.js';

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png'];

const store = useDetectionStore();
const auth = useAuthStore();
const showEstimation = computed(() => !auth.isNasabah);

const {
  data: wasteClasses,
  error: classesError,
  loading: classesLoading,
  run: loadWasteClasses,
} = useAsync(listWasteClasses);

const uploadInput = ref(null);
const cameraInput = ref(null);
const selectedFile = ref(null);
const previewUrl = ref('');
const submitting = ref(false);
const submitError = ref(null);
const dragActive = ref(false);

const items = computed(() => store.result?.items ?? []);
const averageConfidence = computed(() => {
  if (items.value.length === 0) {
    return null;
  }
  return items.value.reduce((total, item) => total + item.confidence, 0) / items.value.length;
});
const reviewCount = computed(() => items.value.filter((item) => item.needs_review).length);

function releasePreview() {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value);
    previewUrl.value = '';
  }
}

function acceptFile(file) {
  submitError.value = null;
  if (!file) {
    return;
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    submitError.value = 'Format gambar harus JPG atau PNG.';
    return;
  }
  if (file.size > MAX_SIZE_BYTES) {
    submitError.value = 'Ukuran gambar melebihi 10 MB.';
    return;
  }
  releasePreview();
  selectedFile.value = file;
  previewUrl.value = URL.createObjectURL(file);
}

function onFileChange(event) {
  acceptFile(event.target.files?.[0]);
  event.target.value = '';
}

function openUpload() {
  uploadInput.value?.click();
}

function openCamera() {
  cameraInput.value?.click();
}

function onDragOver() {
  dragActive.value = true;
}

function onDragLeave() {
  dragActive.value = false;
}

function onDrop(event) {
  dragActive.value = false;
  acceptFile(event.dataTransfer?.files?.[0]);
}

async function submit() {
  if (!selectedFile.value || submitting.value) {
    return;
  }
  submitting.value = true;
  submitError.value = null;
  try {
    const result = await createDetection(selectedFile.value);
    store.setResult(result, selectedFile.value.name);
  } catch (error) {
    submitError.value = error.message;
  } finally {
    submitting.value = false;
  }
}

function clearSelectedFile() {
  releasePreview();
  selectedFile.value = null;
  submitError.value = null;
}

function reset() {
  clearSelectedFile();
  store.clear();
}

function syncWeights(updatedItems) {
  if (!store.result) {
    return;
  }
  const weightById = new Map(
    updatedItems.map((item) => [String(item.item_id), item.actual_weight_kg]),
  );
  store.setResult(
    {
      ...store.result,
      items: store.result.items.map((item) =>
        weightById.has(String(item.id))
          ? { ...item, actual_weight_kg: weightById.get(String(item.id)) }
          : item,
      ),
    },
    store.sourceName,
  );
}

onMounted(() => {
  loadWasteClasses();
});

onBeforeUnmount(() => {
  releasePreview();
});
</script>

<template>
  <div>
    <PageHeader
      title="Deteksi Sampah"
      subtitle="Unggah atau ambil foto sampah untuk dikenali oleh model YOLO11s. Hasil deteksi menyertakan rekomendasi pemilahan dari data kelas sampah."
    />

    <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Gambar sampah</h2>
            <p class="card-sub">Format JPG atau PNG, ukuran maksimum 10 MB.</p>
          </div>
          <StatusPill tone="muted">YOLO11s</StatusPill>
        </div>
        <div class="card-body">
          <input ref="uploadInput" type="file" accept="image/jpeg,image/png" class="hidden" @change="onFileChange" />
          <input ref="cameraInput" type="file" accept="image/jpeg,image/png" capture="environment" class="hidden" @change="onFileChange" />

          <div
            class="relative flex aspect-[16/10] cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition"
            :class="dragActive ? 'border-brand-400 bg-brand-50' : 'border-line bg-canvas hover:border-brand-300 hover:bg-brand-50/40'"
            role="button"
            tabindex="0"
            aria-label="Pilih gambar sampah"
            @click="openUpload"
            @keydown.enter.prevent="openUpload"
            @keydown.space.prevent="openUpload"
            @dragover.prevent="onDragOver"
            @dragleave.prevent="onDragLeave"
            @drop.prevent="onDrop"
          >
            <img v-if="previewUrl" :src="previewUrl" alt="Pratinjau gambar yang dipilih" class="h-full w-full object-contain" />
            <div v-else class="px-6 text-center">
              <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-500">
                <AppIcon :name="dragActive ? 'upload' : 'camera'" :size="22" />
              </div>
              <p class="text-[13px] font-semibold text-navy-700">
                {{ dragActive ? 'Lepaskan gambar di sini' : 'Klik atau seret gambar ke area ini' }}
              </p>
              <p class="mt-1 text-[12px] text-soft">JPG atau PNG, maksimum 10 MB.</p>
            </div>
            <button
              v-if="previewUrl"
              type="button"
              class="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-navy-700 shadow-sm transition hover:bg-white"
              aria-label="Hapus gambar"
              @click.stop="clearSelectedFile"
            >
              <AppIcon name="close" :size="15" />
            </button>
          </div>

          <p v-if="selectedFile" class="mt-3 truncate text-[11.5px] text-soft">
            {{ selectedFile.name }} - {{ (selectedFile.size / 1024 / 1024).toFixed(2) }} MB
          </p>

          <div v-if="submitError" class="mt-3 flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500">
            <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
            <span>{{ submitError }}</span>
          </div>

          <div class="mt-4 flex flex-wrap gap-2">
            <button type="button" class="btn btn-secondary" @click="openUpload">
              <AppIcon name="upload" :size="16" />
              Pilih file
            </button>
            <button type="button" class="btn btn-secondary" @click="openCamera">
              <AppIcon name="camera" :size="16" />
              Ambil foto
            </button>
            <button type="button" class="btn btn-primary" :disabled="!selectedFile || submitting" @click="submit">
              <span v-if="submitting" class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"></span>
              <AppIcon v-else name="detect" :size="16" />
              {{ submitting ? 'Memproses...' : 'Deteksi sekarang' }}
            </button>
            <button v-if="selectedFile || store.result" type="button" class="btn btn-ghost" @click="reset">
              <AppIcon name="reset" :size="15" />
              Bersihkan
            </button>
          </div>

          </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Kelas yang dikenali</h2>
            <p class="card-sub">15 kelas sampah pada model dan panduan pemilahan.</p>
          </div>
          <StatusPill tone="eco">{{ wasteClasses?.length ?? 0 }} kelas</StatusPill>
        </div>
        <div class="card-body">
          <AsyncState
            :loading="classesLoading"
            :error="classesError"
            :empty="!classesLoading && !classesError && (wasteClasses?.length ?? 0) === 0"
            empty-text="Daftar kelas sampah belum tersedia."
            @retry="loadWasteClasses"
          >
            <div class="grid max-h-[420px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              <div
                v-for="wasteClass in wasteClasses"
                :key="wasteClass.id"
                class="rounded-lg border border-line px-3 py-2.5"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-[12.5px] font-semibold text-navy-700">{{ wasteClass.display_name }}</span>
                  <span class="badge shrink-0 px-2 py-0.5 text-[10px]" :class="categoryBadgeClass(wasteClass.category)">
                    {{ wasteClass.category }}
                  </span>
                </div>
                <p class="mono mt-1 truncate text-[10.5px] text-muted">{{ wasteClass.class_code }}</p>
              </div>
            </div>
          </AsyncState>
        </div>
      </div>
    </div>

    <div v-if="store.result" class="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div class="card xl:col-span-2">
        <div class="card-head">
          <div>
            <h2 class="card-title">Hasil deteksi</h2>
            <p class="card-sub">{{ formatDateTime(store.result.detected_at) }} - {{ store.sourceName || 'Gambar yang diunggah' }}</p>
          </div>
          <StatusPill tone="eco">{{ store.result.detection_status }}</StatusPill>
        </div>
        <div class="card-body">
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div class="rounded-xl bg-canvas p-3">
              <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Objek</p>
              <p class="mt-1 text-lg font-bold text-navy-700">{{ formatNumber(store.result.detected_count) }}</p>
            </div>
            <div class="rounded-xl bg-canvas p-3">
              <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Kelas unik</p>
              <p class="mt-1 text-lg font-bold text-navy-700">{{ store.detectedClasses.length }}</p>
            </div>
            <div class="rounded-xl bg-canvas p-3">
              <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Rata-rata confidence</p>
              <p class="mt-1 text-lg font-bold text-navy-700">{{ averageConfidence === null ? '-' : formatConfidence(averageConfidence) }}</p>
            </div>
            <div class="rounded-xl bg-canvas p-3">
              <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Perlu ditinjau</p>
              <p class="mt-1 text-lg font-bold text-navy-700">{{ reviewCount }}</p>
            </div>
          </div>

          <div v-if="store.result.notes?.length" class="mt-4 space-y-2">
            <div v-for="note in store.result.notes" :key="note" class="flex items-start gap-2 rounded-xl border border-info-50 bg-info-50/60 p-3 text-[12px] text-navy-700">
              <AppIcon name="info" :size="15" class="mt-0.5 shrink-0 text-info-500" />
              <span>{{ note }}</span>
            </div>
          </div>

          <div class="mt-4 overflow-hidden rounded-xl border border-line">
            <div class="border-b border-line bg-canvas px-4 py-2.5">
              <span class="text-[12px] font-semibold text-navy-700">Objek terdeteksi</span>
            </div>
            <div v-if="items.length === 0" class="px-4 py-8 text-center text-[12.5px] text-soft">
              Tidak ada objek sampah yang terdeteksi pada gambar ini.
            </div>
            <div v-else class="overflow-x-auto">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Kelas</th>
                    <th>Kategori</th>
                    <th>Confidence</th>
                    <th>Status</th>
                    <th class="text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in items" :key="item.id">
                    <td>
                      <div class="font-semibold">{{ item.display_name }}</div>
                      <div class="mono text-[10.5px] text-muted">{{ item.class_code }}</div>
                    </td>
                    <td>
                      <span class="badge badge-muted whitespace-nowrap">{{ item.category }}</span>
                    </td>
                    <td><ConfidenceBar :value="item.confidence" /></td>
                    <td>
                      <StatusPill :tone="item.needs_review ? 'warn' : 'eco'">
                        {{ item.needs_review ? 'Perlu ditinjau' : 'Yakin' }}
                      </StatusPill>
                    </td>
                    <td>
                      <div class="flex justify-end gap-1.5">
                        <RouterLink
                          :to="{ name: 'pemilahan', query: { class: item.class_code } }"
                          class="btn btn-ghost btn-sm"
                        >
                          Pemilahan
                        </RouterLink>
                        <RouterLink
                          v-if="showEstimation"
                          :to="{ name: 'estimasi', query: { class: item.class_code } }"
                          class="btn btn-ghost btn-sm text-brand-500"
                        >
                          Estimasi
                        </RouterLink>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <DetectionImageViewer
        :image-url="store.result.image_url"
        :annotated-image-url="store.result.annotated_image_url"
      />
    </div>

    <DetectionRecommendations
      v-if="store.result && items.length"
      :items="items"
      :show-estimation-link="showEstimation"
    />

    <DetectionEstimationPanel
      v-if="store.result && items.length && showEstimation"
      :key="store.result.id"
      :detection="store.result"
      @updated="syncWeights"
    />
  </div>
</template>
