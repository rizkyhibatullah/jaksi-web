import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATE_PATH } from './state.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../backend');

export default function globalSetup() {
  const email = `e2e-admin-${Date.now()}@example.test`;
  const password = randomBytes(16).toString('hex');

  const result = spawnSync(process.execPath, ['tests/e2e-fixtures.js'], {
    cwd: backendDir,
    env: {
      ...process.env,
      TEST_ADMIN_EMAIL: email,
      TEST_ADMIN_PASSWORD: password,
      TEST_STATE_PATH: STATE_PATH,
    },
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`Gagal menyiapkan data uji E2E.\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }
}