<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import PageHeader from '../components/ui/PageHeader.vue';
import AsyncState from '../components/ui/AsyncState.vue';
import StatCard from '../components/ui/StatCard.vue';
import StatusPill from '../components/ui/StatusPill.vue';
import AppIcon from '../components/ui/AppIcon.vue';
import FireRiskMap from '../components/map/FireRiskMap.vue';
import KebakaranPriorityPanel from '../components/kebakaran/KebakaranPriorityPanel.vue';
import KebakaranDetailPanel from '../components/kebakaran/KebakaranDetailPanel.vue';
import KebakaranCharts from '../components/kebakaran/KebakaranCharts.vue';
import { useAsync } from '../composables/useAsync.js';
import { getBoundaries } from '../api/gis.js';
import {
  getAnalisisJarakMitigasi,
  getHidranPresisi,
  getHotspotStdbscan,
  getObjekVital,
  getPosPemadam,
  getRekomendasiHidranBaru,
  getRingkasanKebakaran,
  getRisikoKelurahan,
  getStatistikKebakaran,
} from '../api/kebakaran.js';
import {
  formatDistance,
  formatNumber,
  formatPercent,
  riskCategoryTone,
} from '../utils/format.js';

const {
  data,
  error,
  loading,
  run: load,
} = useAsync(async () => {
  const [
    overview,
    risiko,
    hotspots,
    pos,
    analisis,
    boundaries,
    hidranPresisi,
    rekomendasi,
    objekVital,
    statistik,
  ] = await Promise.all([
    getRingkasanKebakaran(),
    getRisikoKelurahan(),
    getHotspotStdbscan(),
    getPosPemadam(),
    getAnalisisJarakMitigasi(),
    getBoundaries({ simplify: 30 }),
    getHidranPresisi(),
    getRekomendasiHidranBaru({ top_n: 20 }),
    getObjekVital(),
    getStatistikKebakaran(),
  ]);
  return {
    overview,
    risiko,
    hotspots,
    pos,
    analisis,
    boundaries,
    hidranPresisi,
    rekomendasi,
    objekVital,
    statistik,
  };
});

const kecamatan = ref('ALL');
const kategori = ref('ALL');
const onlyActiveClusters = ref(false);
const onlyBlindSpot = ref(false);
const showBoundaries = ref(true);
const showHotspots = ref(true);
const showPos = ref(true);
const showHidran = ref(true);
const showRekomendasi = ref(true);
const showObjekVital = ref(true);
const showRadius = ref(false);
const selectedId = ref(null);
const selectedHidranId = ref(null);
const selectedRekomendasiId = ref(null);

const allRisiko = computed(() => data.value?.risiko ?? []);
const allHotspots = computed(() => data.value?.hotspots ?? []);
const allPos = computed(() => data.value?.pos ?? []);
const allAnalisis = computed(() => data.value?.analisis ?? []);
const allHidran = computed(() => data.value?.hidranPresisi ?? []);
const allRekomendasi = computed(() => data.value?.rekomendasi ?? []);
const allObjekVital = computed(() => data.value?.objekVital ?? []);
const stats = computed(() => data.value?.overview?.ringkasan ?? null);

const kecamatanOptions = computed(() => {
  const values = new Set(allRisiko.value.map((row) => row.kecamatan).filter(Boolean));
  return [...values].sort((a, b) => a.localeCompare(b, 'id'));
});

const filteredRisiko = computed(() =>
  allRisiko.value.filter((row) => {
    if (kecamatan.value !== 'ALL' && row.kecamatan !== kecamatan.value) {
      return false;
    }
    if (kategori.value !== 'ALL' && row.kategori_kerawanan !== kategori.value) {
      return false;
    }
    return true;
  }),
);

const filteredHotspots = computed(() =>
  allHotspots.value.filter((row) => {
    if (kecamatan.value !== 'ALL' && row.kecamatan !== kecamatan.value) {
      return false;
    }
    if (onlyActiveClusters.value && row.cluster_id === -1) {
      return false;
    }
    if (
      onlyBlindSpot.value &&
      row.jarak_hidran_terdekat_m !== null &&
      row.jarak_hidran_terdekat_m !== undefined &&
      Number(row.jarak_hidran_terdekat_m) <= 200
    ) {
      return false;
    }
    return true;
  }),
);

const filteredPos = computed(() =>
  allPos.value.filter((row) => kecamatan.value === 'ALL' || row.kecamatan === kecamatan.value),
);

const filteredHidran = computed(() =>
  allHidran.value.filter((row) => kecamatan.value === 'ALL' || row.kecamatan === kecamatan.value),
);

const filteredRekomendasi = computed(() =>
  allRekomendasi.value.filter((row) => kecamatan.value === 'ALL' || row.kecamatan === kecamatan.value),
);

const filteredObjekVital = computed(() =>
  allObjekVital.value.filter((row) => kecamatan.value === 'ALL' || row.kecamatan === kecamatan.value),
);

const filteredAnalisis = computed(() =>
  allAnalisis.value.filter((row) => {
    if (kecamatan.value !== 'ALL' && row.kecamatan !== kecamatan.value) {
      return false;
    }
    if (kategori.value !== 'ALL' && row.kategori_kerawanan !== kategori.value) {
      return false;
    }
    return true;
  }),
);

const analysisById = computed(
  () => new Map(allAnalisis.value.map((row) => [row.id_risiko, row])),
);

const selectedRisiko = computed(
  () => allRisiko.value.find((row) => row.id_risiko === selectedId.value) ?? null,
);
const selectedAnalisis = computed(() =>
  selectedRisiko.value ? analysisById.value.get(selectedRisiko.value.id_risiko) ?? null : null,
);
const selectedHidran = computed(
  () => allHidran.value.find((row) => row.id_hidran === selectedHidranId.value) ?? null,
);
const selectedRekomendasi = computed(
  () => allRekomendasi.value.find((row) => row.id_rekomendasi === selectedRekomendasiId.value) ?? null,
);

const topPrioritas = computed(() => filteredRisiko.value.slice(0, 10));

const averageDistance = computed(() => {
  const values = allAnalisis.value
    .map((row) => row.jarak_ke_pos_meter)
    .filter((value) => Number.isFinite(value));
  if (values.length === 0) {
    return null;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
});

function clearSelection() {
  selectedId.value = null;
  selectedHidranId.value = null;
  selectedRekomendasiId.value = null;
}

function selectRisiko(id) {
  selectedHidranId.value = null;
  selectedRekomendasiId.value = null;
  selectedId.value = id;
}

function selectHidran(id) {
  selectedId.value = null;
  selectedRekomendasiId.value = null;
  selectedHidranId.value = id;
}

function selectRekomendasi(id) {
  selectedId.value = null;
  selectedHidranId.value = null;
  selectedRekomendasiId.value = id;
}

function resetFilters() {
  kecamatan.value = 'ALL';
  kategori.value = 'ALL';
  onlyActiveClusters.value = false;
  onlyBlindSpot.value = false;
  showBoundaries.value = true;
  showHotspots.value = true;
  showPos.value = true;
  showHidran.value = true;
  showRekomendasi.value = true;
  showObjekVital.value = true;
  showRadius.value = false;
  clearSelection();
}

function kategoriBadgeClass(value) {
  if (value === 'Tinggi') {
    return 'badge-danger';
  }
  if (value === 'Sedang') {
    return 'badge-warn';
  }
  if (value === 'Rendah') {
    return 'badge-eco';
  }
  return '';
}

watch(filteredRisiko, (rows) => {
  if (selectedId.value && !rows.some((row) => row.id_risiko === selectedId.value)) {
    selectedId.value = null;
  }
});

watch(filteredHidran, (rows) => {
  if (selectedHidranId.value && !rows.some((row) => row.id_hidran === selectedHidranId.value)) {
    selectedHidranId.value = null;
  }
});

watch(filteredRekomendasi, (rows) => {
  if (
    selectedRekomendasiId.value &&
    !rows.some((row) => row.id_rekomendasi === selectedRekomendasiId.value)
  ) {
    selectedRekomendasiId.value = null;
  }
});

onMounted(load);
</script>

<template>
  <div>
    <PageHeader
      title="Pencegahan Kebakaran"
      subtitle="Peta risiko kebakaran kelurahan, klaster hotspot ST-DBSCAN, pos pemadam, hidran presisi, objek vital, dan usulan hidran baru Jakarta Barat."
    >
      <template #actions>
        <StatusPill tone="muted">Pemodelan dinamis v3.3</StatusPill>
      </template>
    </PageHeader>

    <AsyncState
      :loading="loading"
      :error="error"
      loading-text="Memuat data kebakaran Jakarta Barat..."
      @retry="load"
    >
      <div v-if="data && stats" class="space-y-5">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Kelurahan"
            :value="formatNumber(stats.total_kelurahan)"
            hint="8 kecamatan Jakarta Barat"
            icon="pin"
            tone="brand"
          />
          <StatCard
            label="Risiko tinggi"
            :value="formatNumber(stats.distribusi_kategori.Tinggi)"
            hint="Kategori Random Forest"
            icon="flame"
            tone="danger"
          />
          <StatCard
            label="Hotspot"
            :value="formatNumber(stats.total_hotspot)"
            :hint="`${stats.jumlah_klaster} klaster, ${stats.hotspot_noise} noise`"
            icon="alert"
            tone="warn"
          />
          <StatCard
            label="Pos pemadam"
            :value="formatNumber(stats.total_pos_pemadam)"
            :hint="`${stats.pos_koordinat_perkiraan} koordinat perkiraan`"
            icon="building"
            tone="info"
          />
          <StatCard
            label="Hidran layak damkar"
            :value="formatNumber(stats.total_hidran_layak_damkar)"
            :hint="`${formatNumber(stats.total_hidran_privat_dikecualikan)} privat dikecualikan`"
            icon="droplet"
            tone="eco"
          />
          <StatCard
            label="Akses jalan damkar"
            :value="formatNumber(stats.hidran_tepi_jalan_raya)"
            :hint="`${formatNumber(stats.hidran_dalam_gang_jalan_lingkungan)} dalam gang / lingkungan`"
            icon="route"
            tone="info"
          />
          <StatCard
            label="Blind spot"
            :value="formatNumber(stats.total_blind_spot_200m)"
            :hint="`${stats.persen_blind_spot_200m}% di luar 200 m`"
            icon="route"
            tone="danger"
          />
          <StatCard
            label="Usulan hidran"
            :value="formatNumber(stats.total_usulan_hidran_baru)"
            :hint="`Proyeksi cakupan ${stats.proyeksi_persen_tercakup_setelah_usulan}%`"
            icon="layers"
            tone="navy"
          />
          <StatCard
            label="Objek vital"
            :value="formatNumber(stats.total_objek_vital)"
            :hint="`${formatNumber(stats.total_objek_vital_pemerintahan)} pemerintahan, ${formatNumber(stats.total_objek_vital_cagar_budaya)} cagar budaya`"
            icon="building"
            tone="warn"
          />
        </div>

        <div class="card p-4">
          <div class="flex flex-col gap-3 xl:flex-row xl:items-center">
            <select v-model="kecamatan" class="select sm:max-w-[210px]" aria-label="Filter kecamatan">
              <option value="ALL">Semua kecamatan</option>
              <option v-for="item in kecamatanOptions" :key="item" :value="item">{{ item }}</option>
            </select>

            <div class="flex flex-wrap gap-2">
              <button
                v-for="item in ['ALL', 'Tinggi', 'Sedang', 'Rendah']"
                :key="item"
                type="button"
                class="badge cursor-pointer"
                :class="kategori === item ? kategoriBadgeClass(item) : 'badge-muted opacity-80 hover:opacity-100'"
                @click="kategori = item"
              >
                {{ item === 'ALL' ? 'Semua kategori' : item }}
              </button>
            </div>

            <div class="flex flex-wrap items-center gap-4 xl:ml-auto">
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="showHotspots" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Hotspot
              </label>
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="showPos" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Pos
              </label>
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="showHidran" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Hidran
              </label>
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="showRekomendasi" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Usulan
              </label>
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="showObjekVital" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Objek vital
              </label>
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="showRadius" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Radius
              </label>
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="showBoundaries" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Batas kelurahan
              </label>
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="onlyActiveClusters" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Hanya klaster aktif
              </label>
              <label class="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-navy-700">
                <input v-model="onlyBlindSpot" type="checkbox" class="h-4 w-4 rounded border-line text-brand-500 focus:ring-brand-400" />
                Hanya blind spot
              </label>
              <button type="button" class="btn btn-ghost btn-sm" @click="resetFilters">
                <AppIcon name="reset" :size="14" />
                Reset
              </button>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div class="card xl:col-span-2">
            <div class="card-head">
              <div>
                <h2 class="card-title">Peta risiko, hidran, dan usulan</h2>
                <p class="card-sub">
                  Menampilkan {{ formatNumber(filteredRisiko.length) }} kelurahan,
                  {{ formatNumber(filteredHotspots.length) }} titik hotspot, dan
                  {{ formatNumber(filteredPos.length) }} pos pemadam.
                </p>
                <p class="card-sub">
                  {{ formatNumber(filteredHidran.length) }} hidran presisi,
                  {{ formatNumber(filteredObjekVital.length) }} objek vital, dan
                  {{ formatNumber(filteredRekomendasi.length) }} usulan hidran baru.
                </p>
              </div>
              <StatusPill tone="muted">{{ formatNumber(filteredRisiko.length) }} kelurahan</StatusPill>
            </div>
            <div class="p-4">
              <FireRiskMap
                :boundaries="data.boundaries"
                :risiko="filteredRisiko"
                :hotspots="filteredHotspots"
                :pos="filteredPos"
                :hidran-presisi="filteredHidran"
                :rekomendasi-hidran="filteredRekomendasi"
                :objek-vital="filteredObjekVital"
                :show-boundaries="showBoundaries"
                :show-hotspots="showHotspots"
                :show-pos="showPos"
                :show-hidran="showHidran"
                :show-rekomendasi="showRekomendasi"
                :show-objek-vital="showObjekVital"
                :show-radius="showRadius"
                :selected-id="selectedId"
                :selected-hidran-id="selectedHidranId"
                :selected-rekomendasi-id="selectedRekomendasiId"
                @select="selectRisiko"
                @select-hidran="selectHidran"
                @select-rekomendasi="selectRekomendasi"
              />
            </div>
          </div>

          <KebakaranPriorityPanel
            :prioritas="topPrioritas"
            :rekomendasi="filteredRekomendasi"
            :selected-id="selectedId"
            :selected-rekomendasi-id="selectedRekomendasiId"
            @select-risiko="selectRisiko"
            @select-rekomendasi="selectRekomendasi"
          />
        </div>

        <KebakaranDetailPanel
          v-if="selectedRisiko || selectedHidran || selectedRekomendasi"
          :risiko="selectedRisiko"
          :analisis="selectedAnalisis"
          :hidran="selectedHidran"
          :rekomendasi="selectedRekomendasi"
          @close="clearSelection"
        />

        <div class="card overflow-hidden">
          <div class="card-head">
            <div>
              <h2 class="card-title">Analisis jarak mitigasi</h2>
              <p class="card-sub">Jarak garis lurus dari centroid kelurahan ke pos pemadam perkiraan terdekat, serta blind spot hidran.</p>
            </div>
            <StatusPill tone="muted">{{ formatNumber(filteredAnalisis.length) }} kelurahan</StatusPill>
          </div>
          <div class="max-h-[420px] overflow-auto">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Kelurahan</th>
                  <th>Kategori</th>
                  <th>Probabilitas</th>
                  <th>Hidran</th>
                  <th>Pos terdekat</th>
                  <th>Jarak pos</th>
                  <th>Blind spot</th>
                  <th>Usulan</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in filteredAnalisis"
                  :key="row.id_risiko"
                  class="cursor-pointer"
                  :class="selectedId === row.id_risiko ? 'bg-brand-50' : ''"
                  @click="selectRisiko(row.id_risiko)"
                >
                  <td>
                    <p class="font-medium">{{ row.kelurahan }}</p>
                    <p class="text-[10.5px] text-muted">{{ row.kecamatan }}</p>
                  </td>
                  <td>
                    <StatusPill :tone="riskCategoryTone(row.kategori_kerawanan)">{{ row.kategori_kerawanan }}</StatusPill>
                  </td>
                  <td class="whitespace-nowrap">{{ formatPercent(row.probabilitas_risiko_tinggi) }}</td>
                  <td>
                    <p>{{ row.jumlah_hidran_2024 }} rekap</p>
                    <p class="text-[10.5px] text-muted">{{ row.jumlah_hidran_presisi_terpetakan }} presisi</p>
                  </td>
                  <td class="min-w-[180px] text-[12px]">{{ row.pos_damkar_terdekat ?? 'Belum tersedia' }}</td>
                  <td class="whitespace-nowrap">{{ formatDistance(row.jarak_ke_pos_meter) }}</td>
                  <td>{{ row.titik_api_di_luar_radius_200m }}</td>
                  <td>{{ row.usulan_hidran_baru }}</td>
                </tr>
              </tbody>
            </table>
            <div v-if="filteredAnalisis.length === 0" class="px-4 py-10 text-center text-[12.5px] text-soft">
              Tidak ada data jarak yang sesuai dengan filter.
            </div>
          </div>
        </div>

        <KebakaranCharts v-if="data.statistik" :statistik="data.statistik" />

        <div class="flex items-start gap-2 rounded-xl border border-line bg-paper p-4 text-[11.5px] leading-relaxed text-soft">
          <AppIcon name="info" :size="15" class="mt-0.5 shrink-0 text-brand-500" />
          <p>
            Data risiko berasal dari pemodelan Random Forest bebas target leakage dan klaster hotspot ST-DBSCAN yang dapat
            diperbarui Admin/Petugas melalui pemodelan ulang. 141 hidran presisi berasal dari OSM dan verifikasi Street View;
            53 titik masih perlu verifikasi lapangan dan 1 titik rusak. Sebanyak 103 hidran dihitung sebagai sumber air layak
            damkar, sedangkan 37 hidran Kompleks/Privat dikecualikan. Jarak pada modul ini bukan jarak tempuh; posisi pos
            merupakan perkiraan dari centroid kelurahan. Radius 100 m/200 m juga dihitung sebagai jarak garis lurus. Usulan
            hidran baru v3.3 berasal dari Greedy MCLP radius 200 m yang di-snap ke jalan utama, diberi bobot 166 objek vital,
            dan mempertimbangkan kepadatan penduduk serta akses jalan damkar.
          </p>
        </div>
      </div>
    </AsyncState>
  </div>
</template>
