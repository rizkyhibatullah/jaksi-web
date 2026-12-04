import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { notFoundError } from './httpError.js';

async function ensureStorageDir() {
  await mkdir(env.detectionStorageDir, { recursive: true });
}

export async function saveDetectionFile(filename, data) {
  await ensureStorageDir();
  const target = path.join(env.detectionStorageDir, filename);
  await writeFile(target, data, { flag: 'wx' });
  return target;
}

export async function removeDetectionFile(filePath) {
  if (!filePath) {
    return;
  }
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

export async function resolveStoredFile(filePath) {
  const baseDir = path.resolve(env.detectionStorageDir);
  const resolved = path.resolve(filePath);
  if (resolved !== baseDir && !resolved.startsWith(`${baseDir}${path.sep}`)) {
    throw notFoundError('File deteksi tidak ditemukan.');
  }
  try {
    await access(resolved);
  } catch {
    throw notFoundError('File deteksi tidak ditemukan.');
  }
  return resolved;
}

async function ensureWithdrawalStorageDir() {
  await mkdir(env.withdrawalStorageDir, { recursive: true });
}

export async function saveWithdrawalProof(filename, data) {
  await ensureWithdrawalStorageDir();
  const target = path.join(env.withdrawalStorageDir, filename);
  await writeFile(target, data, { flag: 'wx' });
  return target;
}

export async function removeWithdrawalProof(filePath) {
  if (!filePath) {
    return;
  }
  try {
    await unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }
}

export async function resolveWithdrawalProof(filePath) {
  const baseDir = path.resolve(env.withdrawalStorageDir);
  const resolved = path.resolve(filePath);
  if (resolved !== baseDir && !resolved.startsWith(`${baseDir}${path.sep}`)) {
    throw notFoundError('Bukti transfer tidak ditemukan.');
  }
  try {
    await access(resolved);
  } catch {
    throw notFoundError('Bukti transfer tidak ditemukan.');
  }
  return resolved;
}
