import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATE_PATH } from './state.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../backend');

export default function globalTeardown() {
  const result = spawnSync(process.execPath, ['tests/e2e-cleanup.js'], {
    cwd: backendDir,
    env: { ...process.env, TEST_STATE_PATH: STATE_PATH },
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`Gagal membersihkan data uji E2E.\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }
}