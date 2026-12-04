import { defineConfig } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  globalSetup: './tests/e2e/global-setup.js',
  globalTeardown: './tests/e2e/global-teardown.js',
  use: {
    baseURL: 'http://127.0.0.1:5273',
    channel: 'msedge',
    headless: true,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command:
        'set PORT=3100&& set RATE_LIMIT_MAX=10000&& set LOGIN_RATE_LIMIT_MAX=1000&& set REGISTER_RATE_LIMIT_MAX=100&& node src/server.js',
      cwd: path.resolve(rootDir, '../backend'),
      url: 'http://127.0.0.1:3100/api/v1/health',
      reuseExistingServer: false,
      timeout: 60000,
    },
    {
      command: 'set VITE_PROXY_TARGET=http://127.0.0.1:3100&& npm run dev -- --host 127.0.0.1 --port 5273',
      cwd: rootDir,
      url: 'http://127.0.0.1:5273',
      reuseExistingServer: false,
      timeout: 90000,
    },
  ],
});