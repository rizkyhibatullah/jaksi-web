<script setup>
import AppIcon from '../ui/AppIcon.vue';
import StatusPill from '../ui/StatusPill.vue';
import {
  fireCoordinateStatusLabel,
  formatDistance,
  formatNumber,
  formatPercent,
  riskCategoryTone,
} from '../../utils/format.js';

defineProps({
  risiko: { type: Object, default: null },
  analisis: { type: Object, default: null },
  hidran: { type: Object, default: null },
  rekomendasi: { type: Object, default: null },
});

const emit = defineEmits(['close']);

function kondisiTone(kondisi) {
  if (kondisi === 'Rusak') {
    return 'danger';
  }
  if (kondisi === 'Perlu Verifikasi') {
    return 'warn';
  }
  return 'eco';
}

function streetViewUrl(row) {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${row.latitude},${row.longitude}`;
}

function mapsUrl(row) {
  return `https://www.google.com/maps/search/?api=1&query=${row.latitude},${row.longitude}`;
}
</script>

<template>
  <div v-if="hidran" class="card mt-5">
    <div class="card-head">
      <div class="min-w-0">
        <h2 class="card-title">{{ hidran.id_hidran }}</h2>
        <p class="card-sub">{{ hidran.nama_lokasi }} - {{ hidran.kelurahan }}, {{ hidran.kecamatan }}</p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Tutup detail" @click="emit('close')">
        <AppIcon name="close" :size="16" />
      </button>
    </div>
    <div class="card-body space-y-4">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Kondisi</p>
          <p class="mt-2"><StatusPill :tone="kondisiTone(hidran.kondisi)">{{ hidran.kondisi }}</StatusPill></p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Akses</p>
          <p class="mt-2 text-[13px] font-semibold text-navy-700">{{ hidran.kategori_akses ?? '-' }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Tipe</p>
          <p class="mt-2 text-[13px] font-semibold text-navy-700">{{ hidran.tipe_hidran ?? '-' }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Verifikasi</p>
          <p class="mt-2 text-[13px] font-semibold text-navy-700">{{ hidran.tanggal_verifikasi ?? '-' }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Akses mobil damkar</p>
          <p class="mt-2 text-[13px] font-semibold text-navy-700">{{ hidran.akses_jalan_damkar ?? 'Belum dihitung' }}</p>
          <p class="mt-1 text-[11px] text-soft">{{ formatDistance(hidran.jarak_ke_jalan_raya_m) }} ke jalan raya</p>
        </div>
      </div>
      <div class="rounded-xl border border-line p-4">
        <p class="text-[12px] font-semibold text-navy-700">Alamat</p>
        <p class="mt-1 text-[12.5px] leading-relaxed text-soft">{{ hidran.alamat ?? 'Belum tersedia' }}</p>
        <p class="mt-2 text-[11.5px] text-muted">Sumber: {{ hidran.sumber_data ?? 'Belum tersedia' }}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <a class="btn btn-secondary btn-sm" :href="streetViewUrl(hidran)" target="_blank" rel="noopener">
          <AppIcon name="map" :size="14" />
          Street View
        </a>
        <a class="btn btn-secondary btn-sm" :href="mapsUrl(hidran)" target="_blank" rel="noopener">
          <AppIcon name="pin" :size="14" />
          Google Maps
        </a>
      </div>
    </div>
  </div>

  <div v-else-if="rekomendasi" class="card mt-5">
    <div class="card-head">
      <div class="min-w-0">
        <h2 class="card-title">Usulan Hidran #{{ rekomendasi.peringkat_prioritas }}</h2>
        <p class="card-sub">{{ rekomendasi.id_rekomendasi }} - {{ rekomendasi.kelurahan }}, {{ rekomendasi.kecamatan }}</p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Tutup detail" @click="emit('close')">
        <AppIcon name="close" :size="16" />
      </button>
    </div>
    <div class="card-body space-y-4">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Skor urgensi</p>
          <p class="mt-1 text-[20px] font-semibold leading-none text-navy-700">{{ formatNumber(rekomendasi.skor_urgensi_100) }}/100</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Titik api tercakup</p>
          <p class="mt-1 text-[20px] font-semibold leading-none text-navy-700">{{ formatNumber(rekomendasi.titik_api_tercakup_200m) }}</p>
          <p class="mt-1 text-[11px] text-soft">radius 200 m</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Jarak hidran eksisting</p>
          <p class="mt-1 text-[14px] font-semibold text-navy-700">{{ formatDistance(rekomendasi.jarak_hidran_eksisting_m) }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Klaster</p>
          <p class="mt-1 text-[13px] font-semibold text-navy-700">{{ rekomendasi.klaster_st_dbscan ?? '-' }}</p>
        </div>
      </div>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Snap jalan utama</p>
          <p class="mt-1 text-[13px] font-semibold text-navy-700">{{ rekomendasi.nama_jalan_utama ?? '-' }}</p>
          <p class="mt-1 text-[11px] text-soft">{{ rekomendasi.kelas_jalan_utama ?? 'Kelas jalan belum tersedia' }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Permukiman ke jalan</p>
          <p class="mt-1 text-[14px] font-semibold text-navy-700">{{ formatDistance(rekomendasi.jarak_permukiman_ke_jalan_m) }}</p>
          <p class="mt-1 text-[11px] text-soft">Jarak garis lurus</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Objek vital terdekat</p>
          <p class="mt-1 text-[13px] font-semibold text-navy-700">{{ rekomendasi.objek_vital_terdekat ?? '-' }}</p>
          <p class="mt-1 text-[11px] text-soft">{{ formatDistance(rekomendasi.jarak_objek_vital_m) }} - {{ rekomendasi.kategori_objek_vital_terdekat ?? '-' }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Objek vital <=300 m</p>
          <p class="mt-1 text-[20px] font-semibold leading-none text-navy-700">{{ formatNumber(rekomendasi.jumlah_objek_vital_300m) }}</p>
          <p class="mt-1 text-[11px] text-soft">Dalam radius 300 m</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Kepadatan penduduk</p>
          <p class="mt-1 text-[13px] font-semibold text-navy-700">{{ rekomendasi.kategori_kepadatan ?? '-' }}</p>
          <p class="mt-1 text-[11px] text-soft">{{ formatNumber(rekomendasi.kepadatan_penduduk_jiwa_km2) }} jiwa/km&sup2;</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Faktor akses jalan</p>
          <p class="mt-1 text-[13px] font-semibold text-navy-700">{{ rekomendasi.faktor_akses_jalan ?? '-' }}</p>
          <p class="mt-1 text-[11px] text-soft">Pengali skor urgensi</p>
        </div>
      </div>
      <div class="rounded-xl border border-line p-4">
        <p class="text-[12px] font-semibold text-navy-700">Alasan rekomendasi</p>
        <p class="mt-1 text-[12.5px] leading-relaxed text-soft">{{ rekomendasi.alasan_rekomendasi ?? 'Belum tersedia' }}</p>
        <p class="mt-2 text-[11.5px] text-muted">Referensi lokasi: {{ rekomendasi.alamat_referensi ?? '-' }}</p>
      </div>
      <a class="btn btn-secondary btn-sm" :href="mapsUrl(rekomendasi)" target="_blank" rel="noopener">
        <AppIcon name="pin" :size="14" />
        Buka lokasi di Google Maps
      </a>
    </div>
  </div>

  <div v-else-if="risiko" class="card mt-5">
    <div class="card-head">
      <div class="min-w-0">
        <h2 class="card-title">{{ risiko.kelurahan }}</h2>
        <p class="card-sub">{{ risiko.kecamatan }} - {{ risiko.id_risiko }}</p>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" aria-label="Tutup detail" @click="emit('close')">
        <AppIcon name="close" :size="16" />
      </button>
    </div>
    <div class="card-body space-y-5">
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Probabilitas risiko tinggi</p>
          <p class="mt-1 text-[20px] font-semibold leading-none text-navy-700">{{ formatPercent(risiko.probabilitas_risiko_tinggi) }}</p>
          <p class="mt-1 text-[11px] text-soft">{{ risiko.status_validasi }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Kategori kerawanan</p>
          <p class="mt-2"><StatusPill :tone="riskCategoryTone(risiko.kategori_kerawanan)">{{ risiko.kategori_kerawanan }}</StatusPill></p>
          <p class="mt-2 text-[11px] text-soft">Kelas empiris: {{ risiko.kelas_empiris_aktual ?? '-' }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Skor risiko komposit</p>
          <p class="mt-1 text-[20px] font-semibold leading-none text-navy-700">{{ formatPercent(risiko.skor_risiko_komposit) }}</p>
          <p class="mt-1 text-[11px] text-soft">Periode {{ risiko.periode_data ?? '-' }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Riwayat kejadian</p>
          <p class="mt-1 text-[12.5px] leading-snug text-navy-700">{{ risiko.frekuensi_kebakaran_2025_2026 }} kejadian 2025-2026</p>
          <p class="mt-1 text-[11px] text-soft">{{ risiko.kasus_korsleting_listrik }} kasus korsleting listrik</p>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Hidran rekap 2024</p>
          <p class="mt-1 text-[18px] font-semibold leading-none text-navy-700">{{ formatNumber(risiko.jumlah_hidran_2024) }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Hidran presisi</p>
          <p class="mt-1 text-[18px] font-semibold leading-none text-navy-700">{{ formatNumber(risiko.jumlah_hidran_presisi_terpetakan) }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Blind spot >200 m</p>
          <p class="mt-1 text-[18px] font-semibold leading-none text-navy-700">{{ formatNumber(risiko.titik_api_di_luar_radius_200m) }}</p>
        </div>
        <div class="rounded-xl bg-canvas p-3.5">
          <p class="text-[10.5px] font-semibold uppercase tracking-wide text-muted">Usulan hidran</p>
          <p class="mt-1 text-[18px] font-semibold leading-none text-navy-700">{{ formatNumber(risiko.usulan_hidran_baru) }}</p>
          <p class="mt-1 text-[11px] text-soft">Rata jarak hidran {{ formatDistance(risiko.rata_jarak_hidran_m) }}</p>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div class="rounded-xl border border-line p-4">
          <h3 class="section-title">Rekomendasi pencegahan</h3>
          <ul v-if="(risiko.rekomendasi_pencegahan ?? []).length" class="mt-3 space-y-2">
            <li
              v-for="item in risiko.rekomendasi_pencegahan"
              :key="item"
              class="flex items-start gap-2 text-[12.5px] leading-relaxed text-navy-700"
            >
              <AppIcon name="check" :size="14" class="mt-0.5 shrink-0 text-eco-500" />
              <span>{{ item }}</span>
            </li>
          </ul>
          <p v-else class="mt-3 text-[12px] text-soft">Belum ada rekomendasi tercatat.</p>
        </div>

        <div class="rounded-xl border border-line p-4">
          <h3 class="section-title">Pos pemadam terdekat</h3>
          <template v-if="analisis">
            <p class="mt-3 text-[13px] font-semibold text-navy-700">{{ analisis.pos_damkar_terdekat ?? 'Belum tersedia' }}</p>
            <p class="mt-1 text-[12px] text-soft">Jarak garis lurus {{ formatDistance(analisis.jarak_ke_pos_meter) }}</p>
            <p class="mt-2">
              <StatusPill tone="warn">{{ fireCoordinateStatusLabel(analisis.pos_koordinat_status) }}</StatusPill>
            </p>
          </template>
          <p v-else class="mt-3 text-[12px] text-soft">Data jarak belum tersedia untuk kelurahan ini.</p>
          <p class="mt-3 text-[11px] leading-relaxed text-muted">
            Jarak bukan jarak tempuh. Posisi pos merupakan perkiraan dari centroid kelurahan.
          </p>
        </div>
      </div>

      <p v-if="risiko.batasan_operasional" class="rounded-xl border border-line bg-canvas p-3.5 text-[11.5px] leading-relaxed text-soft">
        {{ risiko.batasan_operasional }}
      </p>
    </div>
  </div>
</template>
