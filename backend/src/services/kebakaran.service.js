import * as kebakaranRepository from '../repositories/kebakaran.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import { kebakaranPool } from '../database/kebakaran/pool.js';
import { HttpError, notFoundError } from '../utils/httpError.js';

const HIDRAN_KONDISI = ['Aktif', 'Rusak', 'Perlu Verifikasi'];
const HIDRAN_AKSES = ['Umum', 'Kompleks/Privat', 'Perlu Cek'];
const DUPLICATE_RADIUS_METERS = 15;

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

  return {
    total_hidran_presisi: totalHidran,
    hidran_non_rusak: Math.max(totalHidran - rusak, 0),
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
  };
}

async function recordAudit(actor, action, entityId, details, context = {}) {
  try {
    await auditRepository.record({
      actorUserId: actor?.id ?? null,
      action,
      entityType: 'kebakaran_hidran',
      entityId,
      details,
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? null,
    });
  } catch (error) {
    console.error(`Audit ${action} untuk hidran ${entityId} gagal: ${error.message}`);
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

  return {
    metadata,
    statistik_kejadian: metadata.statistik_kejadian?.nilai ?? null,
    evaluasi_random_forest: metadata.evaluasi_random_forest?.nilai ?? null,
    objek_vital_dan_road_snapping: metadata.objek_vital_dan_road_snapping?.nilai ?? null,
    infrastruktur_mitigasi: metadata.infrastruktur_mitigasi?.nilai ?? null,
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
      total_usulan_hidran_baru: ringkasan.rekomendasi.total,
      total_objek_vital:
        metadata.infrastruktur_mitigasi?.nilai?.total_objek_vital_terpetakan ?? null,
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
  for (const row of rows) {
    ringkasanKondisi[row.kondisi] = (ringkasanKondisi[row.kondisi] ?? 0) + 1;
    const akses = row.kategori_akses ?? 'Tidak tercatat';
    ringkasanAkses[akses] = (ringkasanAkses[akses] ?? 0) + 1;
  }

  return {
    rows,
    meta: {
      total: rows.length,
      standar_radius_meter: { zona_aman: 100, batas_darurat: 200 },
      ringkasan_kondisi: ringkasanKondisi,
      ringkasan_akses: ringkasanAkses,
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
        'Greedy Spatial Coverage / MCLP v3.1.0 radius 200 m (road-snapped + bobot objek vital)',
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
  const [metadataRows, distribusi, distribusiObjekVital, topBlindSpot, cakupanRow] =
    await Promise.all([
      kebakaranRepository.getMetadata(),
      kebakaranRepository.getDistribusiHidranPresisi(),
      kebakaranRepository.getDistribusiObjekVital(),
      kebakaranRepository.getTopBlindSpot(10),
      kebakaranRepository.getCakupanHidran(),
    ]);

  const metadata = metadataMap(metadataRows);
  const evaluasi = metadata.evaluasi_grafik?.nilai ?? {};
  const counts = hidranCountsFromDistribution(distribusi);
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
