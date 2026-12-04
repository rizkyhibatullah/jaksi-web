import { test, expect } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RECOMMENDATION_STATE_PATH } from './state.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../backend');
let recommendation;

test.beforeAll(() => {
  const result = spawnSync(process.execPath, ['tests/e2e-recommendation-fixtures.js'], {
    cwd: backendDir,
    env: { ...process.env, TEST_STATE_PATH: RECOMMENDATION_STATE_PATH },
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`Gagal menyiapkan data rekomendasi E2E.\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }
  recommendation = JSON.parse(readFileSync(RECOMMENDATION_STATE_PATH, 'utf8'));
});

test.afterAll(() => {
  const result = spawnSync(process.execPath, ['tests/e2e-recommendation-cleanup.js'], {
    cwd: backendDir,
    env: { ...process.env, TEST_STATE_PATH: RECOMMENDATION_STATE_PATH },
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(`Gagal membersihkan data rekomendasi E2E.\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }
});

test('memilih titik pada peta mengisi koordinat dan mencari fasilitas', async ({ page }) => {
  await page.goto('/rekomendasi');
  await expect(page.getByText('Belum diatur', { exact: true })).toBeVisible();

  await page.getByLabel('Kelas sampah').selectOption({ index: 1 });
  await page.getByLabel('Radius').selectOption('10000');

  await page.getByRole('button', { name: 'Pilih titik di peta' }).click();
  await expect(page.getByText('Klik peta atau geser marker untuk memilih titik.')).toBeVisible();
  await expect
    .poll(async () =>
      page.locator('.leaflet-tile-loaded').evaluateAll((tiles) =>
        tiles.filter((tile) => tile.complete && tile.naturalWidth > 0).length,
      ),
    )
    .toBeGreaterThan(0);

  const map = page.getByTestId('recommendation-map');
  await map.click({ position: { x: 260, y: 210 } });

  await expect(page.getByText('Siap', { exact: true })).toBeVisible();
  await expect(page.getByTestId('picked-coordinates')).toContainText(',');

  await page.getByRole('button', { name: 'Cari fasilitas' }).click();
  await expect(page.getByText(/Jarak berupa garis lurus, bukan jarak tempuh\./)).toBeVisible();
});

test('menampilkan status material dan menyaring fasilitas terverifikasi', async ({ page }) => {
  await page.goto('/rekomendasi');
  await page.getByLabel('Kelas sampah').selectOption(String(recommendation.wasteClassId));
  await page.getByLabel('Radius').selectOption('1000');

  await page.getByText('Masukkan koordinat manual').click();
  await page.getByLabel('Latitude').fill(String(recommendation.latitude));
  await page.getByLabel('Longitude').fill(String(recommendation.longitude));
  await page.getByRole('button', { name: 'Gunakan koordinat' }).click();
  await expect(page.getByText('Siap', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Cari fasilitas' }).click();

  const verifiedCard = page.locator('article', { hasText: recommendation.verifiedFacilityName });
  const unknownCard = page.locator('article', { hasText: recommendation.unknownFacilityName });

  await expect(verifiedCard).toBeVisible();
  await expect(unknownCard).toBeVisible();
  await expect(page.getByText(recommendation.rejectedFacilityName)).toHaveCount(0);
  await expect(page.locator('article').first()).toContainText(recommendation.verifiedFacilityName);
  await expect(verifiedCard.getByText('Terverifikasi', { exact: true })).toBeVisible();
  await expect(unknownCard.getByText('Belum terverifikasi', { exact: true })).toBeVisible();

  await page.getByLabel('Hanya material terverifikasi').check();
  await expect(verifiedCard).toBeVisible();
  await expect(unknownCard).toHaveCount(0);

  await page.getByLabel('Hanya material terverifikasi').uncheck();
  await expect(unknownCard).toBeVisible();
});