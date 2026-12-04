import { test, expect } from '@playwright/test';

test.describe('dashboard data', () => {
  test('menampilkan komposisi, kesiapan data, dan sebaran kecamatan', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByText('Kelola sampah rumah tangga dengan data yang jelas.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Komposisi fasilitas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Kesiapan data' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fasilitas per kecamatan' })).toBeVisible();

    const composition = page.locator('section.card', { hasText: 'Komposisi fasilitas' });
    await expect(composition.getByText('Bank Sampah Unit')).toBeVisible();
    await expect(composition.getByText('TPS3R')).toBeVisible();
    await expect(composition.getByText('Bank Sampah Induk')).toBeVisible();
    await expect(composition.getByText(/\d+ total/)).toBeVisible();

    const readiness = page.locator('section.card', { hasText: 'Kesiapan data' });
    await expect(readiness.getByText(/^410 \/ \d+$/)).toBeVisible();
    await expect(readiness.getByText(/^\d+ \/ [\d.]+$/)).toHaveCount(3);

    const districts = page.locator('section.card', { hasText: 'Fasilitas per kecamatan' });
    await expect(districts.getByText('Belum terisi')).toBeVisible();
    await expect(districts.getByText('Tambora')).toBeVisible();
  });

  test('kartu peta ringkas membuka halaman peta', async ({ page }) => {
    await page.goto('/dashboard');

    const mapCard = page.locator('section.card', { hasText: 'Sebaran fasilitas' });
    await expect(mapCard.getByText(/410 \/ \d+ titik/)).toBeVisible();

    await mapCard.getByRole('link', { name: 'Peta' }).click();
    await expect(page).toHaveURL(/\/peta$/);
    await expect(page.getByRole('heading', { name: 'Peta Fasilitas' })).toBeVisible();
  });

  test('dashboard tidak melebar di layar kecil', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Komposisi fasilitas' })).toBeVisible();

    const layout = await page.evaluate(() => ({
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    }));

    expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewportWidth);
  });
});