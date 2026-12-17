import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as kebakaranRepository from '../repositories/kebakaran.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import * as kebakaranModelingService from './kebakaran-modeling.service.js';
import { kebakaranPool } from '../database/kebakaran/pool.js';
import { env } from '../config/env.js';
import { ADMIN_ROLES } from '../constants/roles.js';
import { HttpError, notFoundError } from '../utils/httpError.js';

const HIDRAN_KONDISI = ['Aktif', 'Rusak', 'Perlu Verifikasi'];
const HIDRAN_AKSES = ['Umum', 'Kompleks/Privat', 'Perlu Cek'];
const DUPLICATE_RADIUS_METERS = 15;
const KEJADIAN_DUPLICATE_RADIUS_METERS = 10;
const KEBAKARAN_DATASET_FILES = {
  batasWilayah: 'batas_administrasi_jakbar.geojson',
};

function normalizeWilayah(value) {
  return value ? String(value).trim().toUpperCase() : null;
}

function canonicalValue(value, allowed, label) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const normalized = String(value).trim().toUpperCase();
  const match = allowed.find((item) => item.toUpperCase() === normalized);
  if (!match) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${label} tidak valid.`);
  }
  return match;
}

function metadataMap(rows) {
  return Object.fromEntries(
    rows.map((row) => [
      row.kunci,
      { nilai: row.nilai, sumber: row.sumber, updated_at: row.updated_at },
    ]),
  );
}

function distributionMap(rows) {
  return Object.fromEntries(rows.map((row) => [row.label, row.jumlah]));
}

function hidranCountsFromDistribution(distribusi) {
  const kondisi = distributionMap(distribusi.kondisi);
  const akses = distributionMap(distribusi.akses);
  const total = Object.values(kondisi).reduce((sum, count) => sum + count, 0);
  return {
    total,
    aktif: kondisi.Aktif ?? 0,
    rusak: kondisi.Rusak ?? 0,
    perlu_verifikasi: kondisi['Perlu Verifikasi'] ?? 0,
    layak_damkar: Math.max(total - (kondisi.Rusak ?? 0) - (akses['Kompleks/Privat'] ?? 0), 0),
    privat: akses['Kompleks/Privat'] ?? 0,
    perlu_cek: akses['Perlu Cek'] ?? 0,
    kondisi,
    akses,
  };
}

function buildCakupan(cakupanRow, hidranCounts, metadataCakupan = {}) {
  const totalTitik = Number(cakupanRow?.total ?? 0);
  const aman = Number(cakupanRow?.aman ?? 0);
  const darurat = Number(cakupanRow?.darurat ?? 0);
  const blindSpot = Number(cakupanRow?.blind_spot ?? 0);
  const median = cakupanRow?.median_jarak === null || cakupanRow?.median_jarak === undefined
    ? null
    : Number(cakupanRow.median_jarak);
  const totalHidran = Number(hidranCounts?.total ?? 0);
  const rusak = Number(hidranCounts?.rusak ?? 0);
  const layak = Number(hidranCounts?.layak_damkar ?? totalHidran - rusak);
  const privat = Number(hidranCounts?.privat ?? 0);
  const perluCek = Number(hidranCounts?.perlu_cek ?? 0);
  const dalamGang = Number(
    hidranCounts?.dalam_gang ?? metadataCakupan.hidran_dalam_gang_jalan_lingkungan ?? 0,
  );
  const tepiJalan = Number(
    hidranCounts?.tepi_jalan_raya ?? metadataCakupan.hidran_tepi_jalan_raya ?? 0,
  );

  return {
    ...metadataCakupan,
    total_hidran_presisi: totalHidran,
    hidran_non_rusak: Math.max(totalHidran - rusak, 0),
    hidran_layak_damkar: layak,
    hidran_privat_dikecualikan: privat,
    hidran_akses_perlu_cek_dihitung: perluCek,
    hidran_rusak: rusak,
    hidran_rusak_daftar: metadataCakupan.hidran_rusak_daftar ?? [],
    kejadian_aman_100m: aman,
    kejadian_darurat_200m: darurat,
    kejadian_blind_spot_gt200m: blindSpot,
    persen_blind_spot_gt200m:
      totalTitik > 0 ? Number(((blindSpot / totalTitik) * 100).toFixed(2)) : null,
    median_jarak_hidran_m: median,
    jumlah_usulan_hidran_baru: metadataCakupan.jumlah_usulan_hidran_baru ?? null,
    titik_api_baru_tercakup_200m: metadataCakupan.titik_api_baru_tercakup_200m ?? null,
    proyeksi_persen_tercakup_setelah_usulan:
      metadataCakupan.proyeksi_persen_tercakup_setelah_usulan ?? null,
    hidran_dalam_gang_jalan_lingkungan: dalamGang,
    hidran_tepi_jalan_raya: tepiJalan,
    aturan_hidran_dihitung: metadataCakupan.aturan_hidran_dihitung ?? null,
  };
}

async function recordAudit(actor, action, entityId, details, context = {}, entityType = 'kebakaran_hidran') {
  try {
    await auditRepository.record({
      actorUserId: actor?.id ?? null,
      action,
      entityType,
      entityId,
      details,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
  } catch (error) {
    console.error(`Audit ${action} untuk ${entityType} ${entityId} gagal: ${error.message}`);
  }
}

export async function getRingkasanEksekutif() {
  const [metadataRows, ringkasan] = await Promise.all([
    kebakaranRepository.getMetadata(),
    kebakaranRepository.getRingkasan(),
  ]);

  const metadata = metadataMap(metadataRows);
  const distribusi = { Tinggi: 0, Sedang: 0, Rendah: 0 };
  for (const row of ringkasan.kategori) {
    distribusi[row.kategori_kerawanan] = row.jumlah;
  }
  const cakupan = buildCakupan(
    ringkasan.cakupan,
    ringkasan.hidranPresisi,
    metadata.cakupan_radius_hidran?.nilai ?? {},
  );
  const evaluasiGrafik = metadata.evaluasi_grafik?.nilai ?? {};
  const infrastrukturMeta = metadata.infrastruktur_mitigasi?.nilai ?? {};
  const statistikKejadian = {
    ...(metadata.statistik_kejadian?.nilai ?? {}),
    total_kejadian_jakbar_2025_2026: Math.max(226, ringkasan.hotspot.total),
    titik_koordinat_valid_stdbscan: ringkasan.hotspot.total,
    jumlah_klaster_hotspot: ringkasan.hotspot.jumlah_klaster,
    jumlah_noise: ringkasan.hotspot.noise,
  };
  const rfMeta = metadata.evaluasi_random_forest?.nilai ?? null;
  const rfBinerGrafik = evaluasiGrafik.random_forest_biner_tinggi_jakbar ?? {};
  const evaluasiRandomForest = rfMeta
    ? {
        ...rfMeta,
        biner_risiko_tinggi: {
          ...(rfMeta.biner_risiko_tinggi ?? {}),
          ...(rfBinerGrafik.kappa !== undefined ? { kappa: rfBinerGrafik.kappa } : {}),
          ...(rfBinerGrafik.roc_auc !== undefined ? { roc_auc: rfBinerGrafik.roc_auc } : {}),
        },
      }
    : null;
  const infrastrukturMitigasi = {
    ...infrastrukturMeta,
    total_hidran_rekap_2024: ringkasan.hidran.total_unit,
    total_hidran_presisi_terpetakan: ringkasan.hidranPresisi.total,
    hidran_presisi_aktif: ringkasan.hidranPresisi.aktif,
    hidran_presisi_rusak: ringkasan.hidranPresisi.rusak,
    hidran_presisi_belum_verifikasi: ringkasan.hidranPresisi.perlu_verifikasi,
    hidran_layak_damkar_dihitung: ringkasan.hidranPresisi.layak_damkar,
    hidran_privat_dikecualikan: ringkasan.hidranPresisi.privat,
    hidran_akses_perlu_cek_dihitung: ringkasan.hidranPresisi.perlu_cek,
    hidran_tepi_jalan_raya: ringkasan.hidranPresisi.tepi_jalan_raya,
    hidran_dalam_gang_jalan_lingkungan: ringkasan.hidranPresisi.dalam_gang,
    usulan_hidran_baru_mclp: ringkasan.rekomendasi.total,
    pos_pemadam_aktif: ringkasan.pos.total,
    total_objek_vital_terpetakan:
      ringkasan.objekVital?.total ?? infrastrukturMeta.total_objek_vital_terpetakan ?? null,
  };

  return {
    versi_program: String(metadata.versi_program?.nilai ?? evaluasiGrafik.versi_program ?? '3.2.0'),
    cakupan_wilayah: 'Kota Administrasi Jakarta Barat (8 Kecamatan, 56 Kelurahan)',
    periode_data: '2024 sampai 2026 (Dinamis)',
    metodologi_validasi:
      '5-Fold Stratified CV Pipeline (Bebas Target Leakage) + Greedy MCLP 200m (Road-Snapped + Objek Vital)',
    metadata,
    statistik_kejadian: statistikKejadian,
    evaluasi_random_forest: evaluasiRandomForest,
    distribusi_kerawanan_kelurahan: distribusi,
    objek_vital_dan_road_snapping: metadata.objek_vital_dan_road_snapping?.nilai ?? null,
    infrastruktur_mitigasi: infrastrukturMitigasi,
    cakupan_radius_hidran: cakupan,
    ringkasan: {
      total_kelurahan: distribusi.Tinggi + distribusi.Sedang + distribusi.Rendah,
      distribusi_kategori: distribusi,
      distribusi_kerawanan_kelurahan: distribusi,
      total_hotspot: ringkasan.hotspot.total,
      hotspot_klaster: ringkasan.hotspot.klaster,
      hotspot_noise: ringkasan.hotspot.noise,
      jumlah_klaster: ringkasan.hotspot.jumlah_klaster,
      total_pos_pemadam: ringkasan.pos.total,
      pos_koordinat_perkiraan: ringkasan.pos.approx_centroid,
      pos_tanpa_koordinat: ringkasan.pos.missing,
      total_hidran_unit: ringkasan.hidran.total_unit,
      total_hidran_presisi: ringkasan.hidranPresisi.total,
      hidran_presisi_aktif: ringkasan.hidranPresisi.aktif,
      hidran_presisi_rusak: ringkasan.hidranPresisi.rusak,
      hidran_presisi_perlu_verifikasi: ringkasan.hidranPresisi.perlu_verifikasi,
      total_hidran_layak_damkar: ringkasan.hidranPresisi.layak_damkar,
      total_hidran_privat_dikecualikan: ringkasan.hidranPresisi.privat,
      hidran_akses_perlu_cek_dihitung: ringkasan.hidranPresisi.perlu_cek,
      hidran_tepi_jalan_raya: ringkasan.hidranPresisi.tepi_jalan_raya,
      hidran_dalam_gang_jalan_lingkungan: ringkasan.hidranPresisi.dalam_gang,
      total_usulan_hidran_baru: ringkasan.rekomendasi.total,
      total_objek_vital: ringkasan.objekVital?.total ?? null,
      total_objek_vital_pemerintahan: ringkasan.objekVital?.pemerintahan ?? null,
      total_objek_vital_cagar_budaya: ringkasan.objekVital?.cagar_budaya ?? null,
      total_blind_spot_200m: ringkasan.hotspot.blind_spot,
      persen_blind_spot_200m: cakupan.persen_blind_spot_gt200m,
      median_jarak_hidran_m: cakupan.median_jarak_hidran_m,
      proyeksi_persen_tercakup_setelah_usulan:
        cakupan.proyeksi_persen_tercakup_setelah_usulan,
    },
    kecamatan: ringkasan.kecamatan,
  };
}

export async function getRisikoKelurahan(filters) {
  const rows = await kebakaranRepository.findRisikoKelurahan({
    kecamatan: normalizeWilayah(filters.kecamatan),
    kategori: filters.kategori ?? null,
  });
  return { rows, meta: { total: rows.length, filter_kecamatan: filters.kecamatan ?? null } };
}

export async function getHotspot(filters) {
  const rows = await kebakaranRepository.findHotspot({
    kecamatan: normalizeWilayah(filters.kecamatan),
    kelurahan: normalizeWilayah(filters.kelurahan),
    clusterId: filters.clusterId ?? null,
    hanyaKlasterAktif: filters.hanyaKlasterAktif === true,
    hanyaBlindSpot: filters.hanyaBlindSpot === true,
  });
  const activeRows = rows.filter((row) => row.cluster_id !== -1);
  return {
    rows,
    meta: {
      total: rows.length,
      jumlah_klaster: new Set(activeRows.map((row) => row.cluster_id)).size,
      jumlah_titik_klaster: activeRows.length,
      jumlah_noise: rows.length - activeRows.length,
    },
  };
}

export async function getPosPemadam(filters) {
  const rows = await kebakaranRepository.findPosPemadam({
    kecamatan: normalizeWilayah(filters.kecamatan),
  });
  return { rows, meta: { total: rows.length } };
}

export async function getHidran(filters) {
  const rows = await kebakaranRepository.findHidran({
    kecamatan: normalizeWilayah(filters.kecamatan),
  });
  return { rows, meta: { total: rows.length } };
}

export async function getHidranPresisi(filters) {
  const rows = await kebakaranRepository.findHidranPresisi({
    kecamatan: normalizeWilayah(filters.kecamatan),
    kondisi: canonicalValue(filters.kondisi, HIDRAN_KONDISI, 'kondisi'),
    kategoriAkses: canonicalValue(filters.kategoriAkses, HIDRAN_AKSES, 'kategori_akses'),
    search: filters.search ? String(filters.search).trim() : null,
  });

  const ringkasanKondisi = {};
  const ringkasanAkses = {};
  const ringkasanAksesJalan = {};
  for (const row of rows) {
    ringkasanKondisi[row.kondisi] = (ringkasanKondisi[row.kondisi] ?? 0) + 1;
    const akses = row.kategori_akses ?? 'Tidak tercatat';
    ringkasanAkses[akses] = (ringkasanAkses[akses] ?? 0) + 1;
    const aksesJalan = row.akses_jalan_damkar ?? 'Belum Dihitung';
    ringkasanAksesJalan[aksesJalan] = (ringkasanAksesJalan[aksesJalan] ?? 0) + 1;
  }

  return {
    rows,
    meta: {
      total: rows.length,
      standar_radius_meter: { zona_aman: 100, batas_darurat: 200 },
      ringkasan_kondisi: ringkasanKondisi,
      ringkasan_akses: ringkasanAkses,
      ringkasan_akses_jalan_damkar: ringkasanAksesJalan,
    },
  };
}

export async function getRekomendasiHidran(filters) {
  const topN = filters.topN ?? 20;
  const rows = await kebakaranRepository.findRekomendasiHidran({
    kecamatan: normalizeWilayah(filters.kecamatan),
    topN,
  });
  return {
    rows,
    meta: {
      total: rows.length,
      top_n: topN,
      metode:
        'Greedy Spatial Coverage / MCLP v3.3 radius 200 m (road-snapped + bobot objek vital + kepadatan penduduk)',
    },
  };
}

export async function getObjekVital(filters) {
  const rows = await kebakaranRepository.findObjekVital({
    kecamatan: normalizeWilayah(filters.kecamatan),
    kategoriObjek: filters.kategoriObjek ? String(filters.kategoriObjek).trim() : null,
  });

  const ringkasanKategori = {};
  const ringkasanKecamatan = {};
  for (const row of rows) {
    ringkasanKategori[row.kategori_objek] = (ringkasanKategori[row.kategori_objek] ?? 0) + 1;
    ringkasanKecamatan[row.kecamatan] = (ringkasanKecamatan[row.kecamatan] ?? 0) + 1;
  }

  return {
    rows,
    meta: {
      total: rows.length,
      ringkasan_kategori: ringkasanKategori,
      ringkasan_kecamatan: ringkasanKecamatan,
    },
  };
}

export async function getStatistikGrafik() {
  const [metadataRows, distribusi, distribusiObjekVital, topBlindSpot, cakupanRow, hidranDbCounts] =
    await Promise.all([
      kebakaranRepository.getMetadata(),
      kebakaranRepository.getDistribusiHidranPresisi(),
      kebakaranRepository.getDistribusiObjekVital(),
      kebakaranRepository.getTopBlindSpot(10),
      kebakaranRepository.getCakupanHidran(),
      kebakaranRepository.getHidranPresisiCounts(),
    ]);

  const metadata = metadataMap(metadataRows);
  const evaluasi = metadata.evaluasi_grafik?.nilai ?? {};
  const counts = {
    ...hidranCountsFromDistribution(distribusi),
    ...hidranDbCounts,
  };
  const cakupan = buildCakupan(
    cakupanRow,
    counts,
    metadata.cakupan_radius_hidran?.nilai ?? {},
  );

  return {
    ...evaluasi,
    distribusi_hidran_presisi: {
      per_kondisi: counts.kondisi,
      per_akses: counts.akses,
      per_akses_jalan: distributionMap(distribusi.akses_jalan ?? []),
    },
    distribusi_objek_vital: distribusiObjekVital,
    top_10_kelurahan_blind_spot: topBlindSpot,
    cakupan_hidran: cakupan,
  };
}

export async function createHidranPresisi(actor, payload, context = {}) {
  const latitude = Number(payload.latitude);
  const longitude = Number(payload.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Koordinat hidran tidak valid.');
  }

  const client = await kebakaranPool.connect();
  let created;
  try {
    await client.query('BEGIN');
    const duplicate = await kebakaranRepository.findNearbyHidran(
      { latitude, longitude, radiusMeters: DUPLICATE_RADIUS_METERS },
      client,
    );
    if (duplicate) {
      throw new HttpError(
        409,
        'HYDRANT_DUPLICATE',
        `Titik hidran sudah terdaftar dalam radius ${DUPLICATE_RADIUS_METERS} meter.`,
        { id_hidran: duplicate.id_hidran, jarak_meter: duplicate.jarak_meter },
      );
    }

    const idHidran = await kebakaranRepository.nextHidranId(client);
    created = await kebakaranRepository.insertHidranPresisi(
      {
        idHidran,
        kecamatan: String(payload.kecamatan).trim().toUpperCase(),
        kelurahan: String(payload.kelurahan).trim().toUpperCase(),
        namaLokasi: String(payload.namaLokasi).trim(),
        alamat: payload.alamat ? String(payload.alamat).trim() : '-',
        tipeHidran: payload.tipeHidran ?? 'pillar',
        kategoriAkses: canonicalValue(payload.kategoriAkses ?? 'Umum', HIDRAN_AKSES, 'kategori_akses'),
        latitude,
        longitude,
        kondisi: canonicalValue(payload.kondisi ?? 'Aktif', HIDRAN_KONDISI, 'kondisi'),
        sumberData: payload.sumberData ?? 'Input Admin Kelurahan',
      },
      client,
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  await recordAudit(actor, 'kebakaran_hidran_created', created.id_hidran, {
    kecamatan: created.kecamatan,
    kelurahan: created.kelurahan,
    kondisi: created.kondisi,
  }, context);

  return created;
}

export async function updateHidranPresisi(actor, idHidran, payload, context = {}) {
  const updates = {};
  if (payload.kondisi !== undefined) {
    updates.kondisi = canonicalValue(payload.kondisi, HIDRAN_KONDISI, 'kondisi');
  }
  if (payload.kategoriAkses !== undefined) {
    updates.kategoriAkses = canonicalValue(payload.kategoriAkses, HIDRAN_AKSES, 'kategori_akses');
  }
  if (payload.namaLokasi !== undefined) {
    updates.namaLokasi = String(payload.namaLokasi).trim();
  }
  if (payload.alamat !== undefined) {
    updates.alamat = String(payload.alamat).trim() || null;
  }

  if (Object.keys(updates).length === 0) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Tidak ada field hidran yang diperbarui.');
  }

  const client = await kebakaranPool.connect();
  let updated;
  try {
    await client.query('BEGIN');
    updated = await kebakaranRepository.updateHidranPresisi(idHidran, updates, client);
    if (!updated) {
      throw notFoundError(`Hidran ${idHidran} tidak ditemukan.`);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  await recordAudit(actor, 'kebakaran_hidran_updated', idHidran, {
    fields: Object.keys(updates),
  }, context);

  return updated;
}

export async function getAnalisisJarak(filters) {
  const rows = await kebakaranRepository.findAnalisisJarak({
    kecamatan: normalizeWilayah(filters.kecamatan),
  });
  return { rows, meta: { total: rows.length } };
}

function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

export function getAksesSaya(user) {
  const admin = isAdminRole(user?.role);
  return {
    terautentikasi: Boolean(user),
    user: user
      ? {
          id: user.id,
          display_name: user.display_name,
          email: user.email,
          role: user.role,
          must_change_password: Boolean(user.must_change_password),
        }
      : null,
    hak_akses: {
      role: user?.role ?? 'publik',
      level: admin ? 'Admin/Petugas' : 'Pengguna Umum',
      boleh_input_hidran: admin,
      boleh_verifikasi_hidran: admin,
      boleh_input_kejadian: admin,
      boleh_pemodelan_ulang: admin,
    },
  };
}

export async function getBatasWilayah() {
  const filePath = path.join(env.dataGisDir, 'kebakaran', KEBAKARAN_DATASET_FILES.batasWilayah);
  try {
    const raw = await readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw notFoundError('Berkas batas wilayah Jakarta Barat tidak ditemukan.');
    }
    throw error;
  }
}

function jakartaTodayString() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function parseTanggalKejadian(value) {
  const text = value ? String(value).trim() : jakartaTodayString();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) {
    throw new HttpError(
      400,
      'VALIDATION_ERROR',
      'Format tanggal_kejadian harus YYYY-MM-DD (contoh: 2026-12-05).',
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Tanggal kejadian tidak valid.');
  }
  return { tanggal: text, year, month, day };
}

function statusJangkauanHidran(jarakMeter) {
  if (jarakMeter <= 100) {
    return 'Zona Aman (<=100m)';
  }
  if (jarakMeter <= 200) {
    return 'Batas Darurat (100-200m)';
  }
  return 'Di Luar Jangkauan (>200m)';
}

export async function createKejadianKebakaran(actor, payload, context = {}) {
  const latitude = Number(payload.latitude);
  const longitude = Number(payload.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Koordinat kejadian tidak valid.');
  }

  const { tanggal, year, month, day } = parseTanggalKejadian(payload.tanggalKejadian);
  const periodeData = year * 100 + month;
  const triwulan = Math.floor((month - 1) / 3) + 1;
  const latRounded = Number(latitude.toFixed(6));
  const lonRounded = Number(longitude.toFixed(6));
  const kecamatan = String(payload.kecamatan).trim().toUpperCase();
  const kelurahan = String(payload.kelurahan).trim().toUpperCase();
  const alamat = String(payload.alamat).trim();
  const penyebabBencana = String(payload.penyebabBencana ?? 'KORSLETING LISTRIK')
    .trim()
    .toUpperCase();
  const pelaporInput = payload.pelapor ? String(payload.pelapor).trim() : '';
  const pelapor =
    pelaporInput && pelaporInput !== 'Petugas Gulkarmat Jakarta Barat'
      ? pelaporInput
      : actor?.display_name || actor?.email || 'Petugas Gulkarmat Jakarta Barat';
  const jumlahSaranaYangRusak = [
    `${payload.rusakRumahTinggal} RUMAH TINGGAL`,
    `${payload.rusakSemiPermanen} SEMI PERMANEN`,
    `${payload.rusakGedung} GEDUNG`,
    `${payload.rusakGudang} GUDANG`,
    `${payload.rusakKiosRuko} KIOS/RUKO`,
    `${payload.rusakLainnya} LAINNYA`,
  ].join(', ');

  if (kebakaranModelingService.isPemodelanBerjalan()) {
    throw kebakaranModelingService.modelingBusyError();
  }

  const client = await kebakaranPool.connect();
  let createdHotspot;
  let createdInput;
  let totalKejadian;
  let jarakMeter;
  let idHidranTerdekat;
  try {
    await client.query('BEGIN');
    const lock = await client.query('SELECT pg_try_advisory_xact_lock($1) AS ok', [
      kebakaranModelingService.MODELING_ADVISORY_LOCK_KEY,
    ]);
    if (!lock.rows[0]?.ok) {
      throw kebakaranModelingService.modelingBusyError();
    }

    const duplicate = await kebakaranRepository.findNearbyDuplicateKejadian(
      {
        latitude: latRounded,
        longitude: lonRounded,
        periodeData,
        radiusMeters: KEJADIAN_DUPLICATE_RADIUS_METERS,
      },
      client,
    );
    if (duplicate) {
      throw new HttpError(
        409,
        'KEJADIAN_DUPLICATE',
        'Kejadian pada periode yang sama sudah tercatat dalam radius 10 meter dari koordinat tersebut.',
        { id_kejadian: duplicate.id_kejadian, sumber: duplicate.sumber },
      );
    }

    const nearest = await kebakaranRepository.findNearestLayakHidran(
      { latitude: latRounded, longitude: lonRounded },
      client,
    );
    jarakMeter = nearest ? Number(nearest.jarak_meter) : 9999;
    idHidranTerdekat = nearest?.id_hidran ?? '-';
    const statusJangkauan = statusJangkauanHidran(jarakMeter);
    const statusKlaster = 'Kejadian Baru (Input Dinamis)';

    const idHotspot = await kebakaranRepository.nextHotspotId(client);
    const idInput = await kebakaranRepository.nextKejadianInputId(client);
    createdHotspot = await kebakaranRepository.insertHotspotKejadian(
      {
        idKejadian: idHotspot,
        periodeData,
        bulan: month,
        kecamatan,
        kelurahan,
        alamat,
        penyebabBencana,
        statusKlaster,
        jarakHidranMeter: jarakMeter,
        idHidranTerdekat,
        statusJangkauan,
        latitude: latRounded,
        longitude: lonRounded,
      },
      client,
    );
    createdInput = await kebakaranRepository.insertKejadianInput(
      {
        idKejadian: idInput,
        tanggalKejadian: tanggal,
        periodeData,
        triwulan,
        bulan: month,
        tahun: year,
        wilayah: 'JAKARTA BARAT',
        kecamatan,
        kelurahan,
        alamat,
        latitude: latRounded,
        longitude: lonRounded,
        penyebabBencana,
        jumlahSaranaYangRusak,
        jumlahKorbanMeninggal: payload.jumlahKorbanMeninggal,
        jumlahKorbanLuka: payload.jumlahKorbanLuka,
        jumlahPengungsi: payload.jumlahPengungsi,
        jumlahNilaiKerugian: payload.jumlahNilaiKerugian,
        rusakRumahTinggal: payload.rusakRumahTinggal,
        rusakSemiPermanen: payload.rusakSemiPermanen,
        rusakGedung: payload.rusakGedung,
        rusakGudang: payload.rusakGudang,
        rusakKiosRuko: payload.rusakKiosRuko,
        rusakLainnya: payload.rusakLainnya,
        pelapor,
        createdByUserId: actor?.id ?? null,
        createdByName: actor?.display_name || actor?.email || pelapor,
      },
      client,
    );
    totalKejadian = await kebakaranRepository.countHotspot(client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const belumDimodelkan = await kebakaranRepository.countKejadianBelumDimodelkan();
  await recordAudit(
    actor,
    'kebakaran_kejadian_created',
    createdHotspot.id_kejadian,
    {
      id_kejadian_input: createdInput.id_kejadian,
      periode_data: periodeData,
      kecamatan,
      kelurahan,
      penyebab_bencana: penyebabBencana,
      jarak_hidran_terdekat_m: jarakMeter,
    },
    context,
    'kebakaran_kejadian',
  );

  return {
    pesan: `Kejadian kebakaran ${createdHotspot.id_kejadian} berhasil dicatat dan langsung tampil pada peta Web-GIS. Jalankan ulang pemodelan agar klaster, risiko kelurahan, dan usulan hidran ikut diperbarui.`,
    data: {
      id_kejadian: createdHotspot.id_kejadian,
      tanggal_kejadian: tanggal,
      periode_data: periodeData,
      triwulan,
      bulan: month,
      tahun: year,
      kecamatan,
      kelurahan,
      alamat,
      penyebab_bencana: penyebabBencana,
      cluster_id: -1,
      status_klaster: createdHotspot.status_klaster,
      jarak_hidran_terdekat_m: jarakMeter,
      id_hidran_terdekat: idHidranTerdekat,
      status_jangkauan_hidran: createdHotspot.status_jangkauan_hidran,
      pelapor,
      latitude: latRounded,
      longitude: lonRounded,
      id_input: createdInput.id_kejadian,
    },
    total_kejadian_sekarang: totalKejadian,
    kejadian_baru_belum_dimodelkan: belumDimodelkan,
  };
}

export async function getStatusPemodelan() {
  return kebakaranModelingService.getStatusPemodelan();
}

export async function jalankanUlangPemodelan(actor, context = {}) {
  return kebakaranModelingService.jalankanUlangPemodelan(actor, context);
}
