<script setup>
import { onMounted, ref } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import AdminKejadianForm from '../components/kebakaran/AdminKejadianForm.vue';
import { getBatasWilayah, getRisikoKelurahan } from '../api/kebakaran.js';
import { useAuthStore } from '../stores/auth.js';
import { useRouter } from 'vue-router';

const router = useRouter();
const auth = useAuthStore();
const risiko = ref([]);
const boundaries = ref(null);
const loadError = ref(null);
const lastSaved = ref(null);

async function loadData() {
  loadError.value = null;
  try {
    const [risikoRows, batas] = await Promise.all([
      getRisikoKelurahan(),
      getBatasWilayah().catch(() => null),
    ]);
    risiko.value = risikoRows;
    boundaries.value = batas;
  } catch (error) {
    loadError.value = error.message;
  }
}

function handleSaved(result) {
  lastSaved.value = result;
}

function handleSessionExpired() {
  auth.clearSession();
  router.replace({ name: 'login' });
}

onMounted(loadData);
</script>

<template>
  <div>
    <PageHeader
      title="Input Kejadian Kebakaran"
      subtitle="Catat kejadian baru agar langsung tampil pada peta Web-GIS Jakarta Barat."
    >
      <template #actions>
        <RouterLink :to="{ name: 'adminKebakaran' }" class="btn btn-secondary btn-sm">
          <AppIcon name="flame" :size="14" />
          Kelola hidran
        </RouterLink>
        <RouterLink :to="{ name: 'kebakaran' }" class="btn btn-secondary btn-sm">
          <AppIcon name="map" :size="14" />
          Lihat peta
        </RouterLink>
      </template>
    </PageHeader>

    <div
      v-if="loadError"
      class="mb-5 flex items-start gap-2 rounded-xl border border-danger-100 bg-danger-100/60 p-3 text-[12px] text-danger-500"
    >
      <AppIcon name="alert" :size="15" class="mt-0.5 shrink-0" />
      <span>Daftar wilayah gagal dimuat: {{ loadError }}. Muat ulang halaman sebelum menyimpan kejadian.</span>
    </div>

    <div
      v-if="lastSaved"
      class="mb-5 flex items-start gap-2 rounded-xl border border-eco-100 bg-eco-100/60 p-3 text-[12px] text-navy-700"
    >
      <AppIcon name="check" :size="15" class="mt-0.5 shrink-0" />
      <div>
        <p class="font-semibold">Kejadian {{ lastSaved.data?.id_kejadian }} tersimpan.</p>
        <p class="mt-1 text-soft">
          Jarak hidran layak terdekat {{ lastSaved.data?.jarak_hidran_terdekat_m ?? '-' }} m
          ({{ lastSaved.data?.status_jangkauan_hidran ?? '-' }}).
          Jalankan pemodelan ulang agar klaster, risiko, dan usulan hidran ikut diperbarui.
        </p>
        <RouterLink :to="{ name: 'adminKebakaranPemodelan' }" class="btn btn-primary btn-sm mt-3">
          <AppIcon name="reset" :size="14" />
          Buka halaman pemodelan
        </RouterLink>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div class="xl:col-span-2">
        <AdminKejadianForm
          :risiko="risiko"
          :boundaries="boundaries"
          @saved="handleSaved"
          @session-expired="handleSessionExpired"
        />
      </div>

      <div class="card h-fit">
        <div class="card-head">
          <div>
            <h2 class="card-title">Alur pencatatan</h2>
            <p class="card-sub">Ikuti urutan ini agar data analitik tetap konsisten.</p>
          </div>
          <AppIcon name="info" :size="18" class="text-brand-500" />
        </div>
        <div class="card-body space-y-4 text-[12px] leading-relaxed text-soft">
          <div class="flex gap-3">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-600">1</span>
            <p>Isi lokasi, waktu, penyebab, dan dampak kejadian. Koordinat harus berada di Jakarta Barat.</p>
          </div>
          <div class="flex gap-3">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-600">2</span>
            <p>Kejadian langsung tercatat sebagai hotspot baru dan tampil pada peta publik.</p>
          </div>
          <div class="flex gap-3">
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-600">3</span>
            <p>Jalankan pemodelan ulang di halaman pemodelan agar klaster ST-DBSCAN, risiko kelurahan, dan usulan hidran diperbarui.</p>
          </div>
          <p class="rounded-xl border border-line bg-canvas p-3 text-[11px] text-muted">
            Kejadian dengan periode sama dan jarak kurang dari 10 meter dari kejadian yang sudah ada ditolak sebagai duplikat.
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
