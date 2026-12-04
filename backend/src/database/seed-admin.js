import bcrypt from 'bcryptjs';
import { pool } from './pool.js';
import * as adminRepository from '../repositories/admin.repository.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 12;
const BCRYPT_ROUNDS = 12;

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? '').trim();
  const password = process.env.ADMIN_PASSWORD ?? '';
  const displayName = (process.env.ADMIN_NAME ?? 'Administrator').trim();

  if (!email || !EMAIL_PATTERN.test(email)) {
    fail('ADMIN_EMAIL wajib diisi dan harus berupa email yang valid.');
    return;
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    fail(`ADMIN_PASSWORD wajib diisi minimal ${MIN_PASSWORD_LENGTH} karakter.`);
    return;
  }
  if (!displayName) {
    fail('ADMIN_NAME tidak boleh kosong.');
    return;
  }

  try {
    const existing = await adminRepository.findByEmail(email);
    if (existing) {
      fail(`Akun admin dengan email ${email} sudah ada. Seeder tidak menimpa akun.`);
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const admin = await adminRepository.createAdmin({ email, passwordHash, displayName });
    console.log(`Akun admin dibuat: ${admin.email} (id ${admin.id}).`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Seeder admin gagal: ${error.message}`);
  process.exitCode = 1;
  pool.end();
});