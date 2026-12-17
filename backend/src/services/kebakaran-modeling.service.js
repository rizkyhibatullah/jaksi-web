import { spawn } from 'node:child_process';
import { access, copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { env } from '../config/env.js';
import { kebakaranPool } from '../database/kebakaran/pool.js';
import * as kebakaranRepository from '../repositories/kebakaran.repository.js';
import * as auditRepository from '../repositories/audit.repository.js';
import { refreshKebakaranModelOutputs } from '../database/kebakaran/import.js';
import { HttpError } from '../utils/httpError.js';

export const MODELING_ADVISORY_LOCK_KEY = 918273645;

const BUSY_MESSAGE =
  'Pemodelan ulang atau penyimpanan data lain sedang berjalan. Coba lagi beberapa saat.';

let pemodelanBerjalan = false;
let pemodelanMulai = null;

export function isPemodelanBerjalan() {
  return pemodelanBerjalan;
}

export function modelingBusyError() {
  return new HttpError(409, 'CONFLICT', BUSY_MESSAGE);
}

function isoNow() {
  return new Date().toISOString();
}

function roundDuration(startMs) {
  return Number(((Date.now() - startMs) / 1000).toFixed(1));
}

function modelTimeoutSeconds() {
  const value = Number(env.kebakaranModelTimeoutSeconds);
  return Number.isFinite(value) && value > 0 ? value : 900;
}

function lines(text) {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

function runPython(scriptPath, args, cwd, timeoutSeconds) {
  return new Promise((resolve) => {
    const child = spawn(env.kebakaranPython, [scriptPath, ...args], {
      cwd,
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    let timedOut = false;
    const timeoutMs = Math.max(1, timeoutSeconds) * 1000;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);

    const finish = (result) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    child.stdout?.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr?.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    child.on('error', (error) => {
      finish({
        success: false,
        code: null,
        stdout,
        stderr: `${stderr}${error.message}`,
        timedOut,
      });
    });
    child.on('close', (code) => {
      finish({
        success: !timedOut && code === 0,
        code,
        stdout,
        stderr,
        timedOut,
      });
    });
  });
}

async function persistStatus(status) {
  await kebakaranRepository.upsertMetadataEntry({
    kunci: 'pemodelan_terakhir',
    nilai: status,
    sumber: 'Pemodelan ulang JAKSI',
  });
}

function modelingFailureLog(syncResult, modelResult, timeoutSeconds) {
  if (syncResult && !syncResult.success) {
    if (syncResult.timedOut) {
      return [
        ...lines(syncResult.stdout).slice(-10),
        `Sinkronisasi data melebihi batas waktu ${timeoutSeconds} detik.`,
        ...lines(syncResult.stderr).slice(-10),
      ];
    }
    return [...lines(syncResult.stdout).slice(-10), ...lines(syncResult.stderr).slice(-15)];
  }
  if (modelResult?.timedOut) {
    return [
      ...lines(modelResult.stdout).slice(-10),
      `Pemodelan melebihi batas waktu ${timeoutSeconds} detik.`,
      ...lines(modelResult.stderr).slice(-10),
    ];
  }
  if (modelResult) {
    return [...lines(modelResult.stdout).slice(-10), ...lines(modelResult.stderr).slice(-15)];
  }
  return [];
}

async function exportDataToWorkspace(modelDir, stagingDir, unmodeled, hidranRows) {
  const kejadianPath = path.join(stagingDir, 'kejadian_baru.json');
  const hidranPath = path.join(stagingDir, 'hidran_presisi.json');
  await writeFile(kejadianPath, JSON.stringify(unmodeled), 'utf8');
  await writeFile(hidranPath, JSON.stringify(hidranRows), 'utf8');
  return { kejadianPath, hidranPath };
}

async function stageModelOutputs(modelDir, stagingDir) {
  const baseDir = path.join(modelDir, 'modul_kebakaran_clean');
  const outDir = path.join(baseDir, '04_models_and_reports');
  const postgisDir = path.join(baseDir, '03_postgis');
  const files = [
    [outDir, 'skema_risiko_kebakaran_standar_api.json'],
    [outDir, 'hotspot_clusters_jakbar.geojson'],
    [outDir, 'ringkasan_evaluasi_dan_grafik.json'],
    [outDir, 'rekomendasi_titik_hidran_baru.csv'],
    [postgisDir, 'objek_vital_jakbar.csv'],
    [postgisDir, 'titik_hidran_jakbar_presisi.csv'],
    [postgisDir, 'pos_pemadam_aktif_jakbar_21_lokasi.csv'],
    [postgisDir, 'rekap_hidran_jakbar_2024.csv'],
  ];

  for (const [sourceDir, fileName] of files) {
    const sourcePath = path.join(sourceDir, fileName);
    if (!(await fileExists(sourcePath))) {
      throw new Error(`Berkas hasil pemodelan tidak ditemukan: ${fileName}`);
    }
    await copyFile(sourcePath, path.join(stagingDir, fileName));
  }
}

function buildModelingSummary(evaluasi) {
  const st = evaluasi.st_dbscan ?? {};
  const cakupan = evaluasi.cakupan_hidran ?? {};
  return {
    titik_kejadian_jakbar: st.jumlah_titik_valid ?? null,
    jumlah_klaster: st.jumlah_klaster ?? null,
    silhouette_coefficient: st.silhouette_coefficient ?? null,
    persen_blind_spot_gt200m: cakupan.persen_blind_spot_gt200m ?? null,
    jumlah_usulan_hidran_baru: cakupan.jumlah_usulan_hidran_baru ?? null,
    proyeksi_persen_tercakup_setelah_usulan:
      cakupan.proyeksi_persen_tercakup_setelah_usulan ?? null,
  };
}

async function recordModelingAudit(actor, entityId, details, context) {
  try {
    await auditRepository.record({
      actorUserId: actor?.id ?? null,
      action: 'kebakaran_pemodelan_dijalankan',
      entityType: 'kebakaran_pemodelan',
      entityId,
      details,
      ip: context?.ip ?? null,
      userAgent: context?.userAgent ?? null,
    });
  } catch (error) {
    console.error(`Audit pemodelan kebakaran gagal: ${error.message}`);
  }
}

export async function getStatusPemodelan() {
  const [metadataRows, belumDimodelkan] = await Promise.all([
    kebakaranRepository.getMetadata(),
    kebakaranRepository.countKejadianBelumDimodelkan(),
  ]);
  const saved =
    metadataRows.find((row) => row.kunci === 'pemodelan_terakhir')?.nilai ?? {};

  return {
    sedang_berjalan: pemodelanBerjalan,
    terakhir_mulai: pemodelanBerjalan ? pemodelanMulai : saved.terakhir_mulai ?? null,
    terakhir_selesai: saved.terakhir_selesai ?? null,
    berhasil: saved.berhasil ?? null,
    durasi_detik: saved.durasi_detik ?? null,
    ringkasan_log: Array.isArray(saved.ringkasan_log) ? saved.ringkasan_log : [],
    ringkasan: saved.ringkasan ?? null,
    kejadian_baru_belum_dimodelkan: belumDimodelkan,
  };
}

export async function jalankanUlangPemodelan(actor, context = {}) {
  if (pemodelanBerjalan) {
    throw modelingBusyError();
  }

  pemodelanBerjalan = true;
  const mulaiMs = Date.now();
  const mulaiIso = isoNow();
  pemodelanMulai = mulaiIso;
  let lockClient = null;
  let lockAcquired = false;
  let syncResult = null;
  let modelResult = null;

  try {
    lockClient = await kebakaranPool.connect();
    const lock = await lockClient.query('SELECT pg_try_advisory_lock($1) AS ok', [
      MODELING_ADVISORY_LOCK_KEY,
    ]);
    if (!lock.rows[0]?.ok) {
      throw modelingBusyError();
    }
    lockAcquired = true;

    const modelDir = env.kebakaranModelDir;
    const jalankanScript = path.join(modelDir, 'jalankan_pemodelan.py');
    const syncScript = path.join(modelDir, 'sinkron_data_jaksi.py');
    if (!(await fileExists(jalankanScript))) {
      throw new Error('Berkas jalankan_pemodelan.py tidak ditemukan di folder kebakaran-model.');
    }
    if (!(await fileExists(syncScript))) {
      throw new Error('Berkas sinkron_data_jaksi.py tidak ditemukan di folder kebakaran-model.');
    }

    const timeoutSeconds = modelTimeoutSeconds();
    const [unmodeled, hidranRows] = await Promise.all([
      kebakaranRepository.findKejadianInputBelumDimodelkan(),
      kebakaranRepository.findHidranPresisi({}),
    ]);

    const stagingDir = await mkdtemp(path.join(os.tmpdir(), 'kebakaran-jaksi-'));
    try {
      const { kejadianPath, hidranPath } = await exportDataToWorkspace(
        modelDir,
        stagingDir,
        unmodeled,
        hidranRows,
      );

      const syncTimeout = Math.min(120, timeoutSeconds);
      syncResult = await runPython(
        syncScript,
        ['--kejadian-json', kejadianPath, '--hidran-json', hidranPath],
        modelDir,
        syncTimeout,
      );
      if (!syncResult.success) {
        const error = new Error('Sinkronisasi dataset pemodelan gagal.');
        error.modelingLog = modelingFailureLog(syncResult, null, timeoutSeconds);
        throw error;
      }

      const elapsedSeconds = (Date.now() - mulaiMs) / 1000;
      const remaining = Math.max(1, Math.ceil(timeoutSeconds - elapsedSeconds));
      modelResult = await runPython(jalankanScript, [], modelDir, remaining);
      if (!modelResult.success) {
        if (modelResult.timedOut) {
          throw new Error(`Pemodelan melebihi batas waktu ${timeoutSeconds} detik.`);
        }
        const error = new Error('Proses pemodelan gagal dijalankan.');
        error.modelingLog = modelingFailureLog(syncResult, modelResult, timeoutSeconds);
        throw error;
      }

      await stageModelOutputs(modelDir, stagingDir);
      const evaluasi = JSON.parse(
        await readFile(path.join(stagingDir, 'ringkasan_evaluasi_dan_grafik.json'), 'utf8'),
      );
      await refreshKebakaranModelOutputs({
        dataDir: stagingDir,
        modeledKejadianIds: unmodeled.map((row) => row.id_kejadian),
      });

      const durasi = roundDuration(mulaiMs);
      const log = [
        ...lines(syncResult.stdout),
        ...lines(modelResult.stdout),
      ].slice(-25);
      const ringkasan = buildModelingSummary(evaluasi);
      const selesaiIso = isoNow();
      await persistStatus({
        terakhir_mulai: mulaiIso,
        terakhir_selesai: selesaiIso,
        berhasil: true,
        durasi_detik: durasi,
        ringkasan_log: log,
        ringkasan,
      });

      await recordModelingAudit(
        actor,
        `model-${selesaiIso}`,
        { durasi_detik: durasi, ringkasan, jumlah_kejadian_input: unmodeled.length },
        context,
      );

      return {
        pesan:
          'Pemodelan ulang selesai. Peta, risiko kelurahan, dan usulan hidran baru sudah diperbarui.',
        durasi_detik: durasi,
        ringkasan,
        log,
      };
    } finally {
      await rm(stagingDir, { recursive: true, force: true }).catch(() => {});
    }
  } catch (error) {
    if (error instanceof HttpError && error.status === 409) {
      throw error;
    }

    const durasi = roundDuration(mulaiMs);
    const log =
      error.modelingLog?.length > 0
        ? error.modelingLog
        : modelingFailureLog(syncResult, modelResult, modelTimeoutSeconds());
    const finalLog = [...log, error.message].filter((line, index, lines) => lines.indexOf(line) === index);
    const selesaiIso = isoNow();
    await persistStatus({
      terakhir_mulai: mulaiIso,
      terakhir_selesai: selesaiIso,
      berhasil: false,
      durasi_detik: durasi,
      ringkasan_log: finalLog,
    }).catch((persistError) => {
      console.error(`Gagal menyimpan status pemodelan: ${persistError.message}`);
    });

    const details = {
      pesan: 'Pemodelan ulang gagal. Data lama tetap dipakai.',
      berhasil: false,
      durasi_detik: durasi,
      log: finalLog,
    };
    throw new HttpError(500, 'MODELING_FAILED', details.pesan, details);
  } finally {
    if (lockAcquired && lockClient) {
      await lockClient
        .query('SELECT pg_advisory_unlock($1)', [MODELING_ADVISORY_LOCK_KEY])
        .catch(() => {});
    }
    if (lockClient) {
      lockClient.release();
    }
    pemodelanBerjalan = false;
    pemodelanMulai = null;
  }
}


