import { test, expect } from '@playwright/test';

test.describe('pencegahan kebakaran', () => {
  test('memuat ringkasan dan memfilter risiko', async ({ page }) => {
    await page.goto('/kebakaran');

    await expect(page.getByRole('heading', { name: 'Pencegahan Kebakaran' })).toBeVisible();
    await expect(
      page.getByText('Menampilkan 56 kelurahan, 225 titik hotspot, dan 21 pos pemadam.'),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Tinggi', exact: true }).click();
    await expect(
      page.getByText('Menampilkan 20 kelurahan, 225 titik hotspot, dan 21 pos pemadam.'),
    ).toBeVisible();

    await page.getByRole('button', { name: /DURI KOSAMBI/ }).click();
    await expect(page.getByRole('heading', { name: 'DURI KOSAMBI' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Rekomendasi pencegahan' })).toBeVisible();
    await expect(
      page.getByText('Jarak bukan jarak tempuh. Posisi pos merupakan perkiraan dari centroid kelurahan.'),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Tutup detail' }).click();
    await expect(page.getByRole('heading', { name: 'DURI KOSAMBI' })).toHaveCount(0);
  });

  test('menyembunyikan noise hotspot dan mereset filter', async ({ page }) => {
    await page.goto('/kebakaran');
    await expect(
      page.getByText('Menampilkan 56 kelurahan, 225 titik hotspot, dan 21 pos pemadam.'),
    ).toBeVisible();

    await page.getByLabel('Hanya klaster aktif').check();
    await expect(
      page.getByText('Menampilkan 56 kelurahan, 130 titik hotspot, dan 21 pos pemadam.'),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(
      page.getByText('Menampilkan 56 kelurahan, 225 titik hotspot, dan 21 pos pemadam.'),
    ).toBeVisible();
  });

  test('menampilkan hidran presisi, usulan, dan grafik analitik', async ({ page }) => {
    await page.goto('/kebakaran');

    await expect(page.getByText('Hidran layak damkar', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Blind spot', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Grafik dan analisis kebijakan')).toBeVisible();
    await expect(page.getByText('Intensitas kebakaran vs ketersediaan hidran')).toBeVisible();
    await expect(page.getByText('Cakupan jangkauan hidran')).toBeVisible();
    await expect(page.getByLabel('Objek vital')).toBeChecked();
    await expect(page.getByText(/166 objek vital/).first()).toBeVisible();

    await page.getByRole('button', { name: 'Usulan hidran' }).click();
    await expect(page.getByText('#1 PEGADUNGAN')).toBeVisible();
    await page.getByRole('button', { name: /#1 PEGADUNGAN/ }).click();
    await expect(page.getByRole('heading', { name: 'Usulan Hidran #1' })).toBeVisible();
    await expect(page.getByText('Snap jalan utama')).toBeVisible();
    await expect(page.getByText('Jalan Permata Taman Palem').first()).toBeVisible();
    await expect(page.getByText('Objek vital terdekat', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Tutup detail' }).click();
    await expect(page.getByRole('heading', { name: 'Usulan Hidran #1' })).toHaveCount(0);

    await page.getByLabel('Radius').check();
    await expect(page.getByLabel('Radius')).toBeChecked();
  });
});
