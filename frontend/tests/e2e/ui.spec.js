import { test, expect } from '@playwright/test';

test('dashboard menampilkan hero dan tombol mulai deteksi', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByText('Kelola sampah rumah tangga dengan data yang jelas.')).toBeVisible();
  await page.getByRole('link', { name: 'Mulai deteksi', exact: true }).click();
  await expect(page).toHaveURL(/\/deteksi$/);
  await expect(page.getByRole('heading', { name: 'Deteksi Sampah' })).toBeVisible();
});

test('filter material mempersempit daftar fasilitas', async ({ page }) => {
  await page.goto('/peta');
  const countText = page.getByText(/Menampilkan \d+ dari \d+ fasilitas berkoordinat/);
  await expect(countText).toContainText('Menampilkan 410 dari 410');

  const materialSelect = page.getByLabel('Filter material');
  const values = await materialSelect
    .locator('option')
    .evaluateAll((options) => options.map((option) => option.value));

  expect(values.length).toBeGreaterThan(1);
  await materialSelect.selectOption(values[1]);

  await expect
    .poll(async () => {
      const text = await countText.textContent();
      const match = text?.match(/Menampilkan (\d+) dari/);
      return match ? Number(match[1]) : null;
    })
    .toBeLessThan(410);
});
test('sidebar dapat diringkas menjadi ikon', async ({ page }) => {
  await page.goto('/dashboard');
  const aside = page.locator('aside');
  const initial = await aside.boundingBox();
  expect(initial.width).toBeGreaterThan(200);
  await expect(aside.getByText('Deteksi Sampah')).toBeVisible();

  await page.getByRole('button', { name: 'Ringkas sidebar' }).click();
  await expect.poll(async () => (await aside.boundingBox()).width).toBeLessThan(100);
  await expect(aside.getByText('Deteksi Sampah')).toBeHidden();

  await page.reload();
  await expect.poll(async () => (await page.locator('aside').boundingBox()).width).toBeLessThan(100);
  await page.getByRole('button', { name: 'Perluas sidebar' }).click();
  await expect.poll(async () => (await aside.boundingBox()).width).toBeGreaterThan(200);
});

test('sidebar mobile tetap menampilkan label dalam mode ringkas', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Ringkas sidebar' }).click();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Buka menu' }).click();

  const aside = page.locator('aside');
  await expect(aside.getByText('Deteksi Sampah')).toBeVisible();
  await expect(aside.getByText('Jakarta Siaga', { exact: true })).toBeVisible();
});
