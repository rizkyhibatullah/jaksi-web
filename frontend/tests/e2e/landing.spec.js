import { test, expect } from '@playwright/test';

test('landing page publik tampil tanpa sidebar', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: /Kenali sampah Anda/i })).toBeVisible();
  await expect(page.locator('aside')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Buka Aplikasi', exact: true })).toBeVisible();
  await expect(page.getByText('Fasilitas tercatat', { exact: true })).toBeVisible();
});

test('CTA landing membuka dashboard dengan layout aplikasi', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Buka Aplikasi', exact: true }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.locator('aside')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Kelola sampah rumah tangga dengan data yang jelas.' })).toBeVisible();
});

test('kartu layanan landing membuka halaman deteksi', async ({ page }) => {
  await page.goto('/');
  await page.locator('#layanan').getByRole('link', { name: /Deteksi Sampah/ }).click();

  await expect(page).toHaveURL(/\/deteksi$/);
  await expect(page.getByRole('heading', { name: 'Deteksi Sampah' })).toBeVisible();
});

test('menu landing mobile dapat dibuka dan ditutup dengan Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await page.getByRole('button', { name: 'Buka menu' }).click();
  await expect(page.getByRole('link', { name: 'Layanan', exact: true })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'Layanan', exact: true })).toBeHidden();
});

test('landing menampilkan peta hero dan daftar layanan', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Yang bisa Anda lakukan.' })).toBeVisible();
  await expect(page.locator('#layanan').getByRole('link', { name: /Banjir Berulang/ })).toBeVisible();
  await expect(page.locator('footer').getByRole('link', { name: 'Banjir Berulang' })).toBeVisible();
});

test('landing menampilkan sorotan deteksi dan kesiapsiagaan kebakaran', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Satu foto, lima belas kelas.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Risiko kebakaran, per kelurahan.' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Lihat peta risiko/ })).toBeVisible();
});

test('popup peta hero dapat ditutup lewat tombol X dan klik di luar', async ({ page }) => {
  await page.goto('/');

  const map = page.locator('.leaflet-container');
  await expect(map).toBeVisible();

  const point = await page.evaluate(() => {
    const box = document.querySelector('.leaflet-container').getBoundingClientRect();
    const marker = [...document.querySelectorAll('.leaflet-marker-icon')].find((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.left >= box.left && rect.right <= box.right && rect.top >= box.top && rect.bottom <= box.bottom;
    });
    const rect = marker.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  });

  await page.mouse.click(point.x, point.y);
  await expect(page.locator('.leaflet-popup')).toBeVisible();

  await page.locator('.leaflet-popup-close-button').click();
  await expect(page.locator('.leaflet-popup')).toHaveCount(0);

  await page.mouse.click(point.x, point.y);
  await expect(page.locator('.leaflet-popup')).toBeVisible();

  await page.getByRole('heading', { level: 1 }).click();
  await expect(page.locator('.leaflet-popup')).toHaveCount(0);
});

test('label peta hero tidak menutupi navbar saat halaman di-scroll', async ({ page }) => {
  await page.goto('/');

  const chip = page.locator('.hero-map span', { hasText: 'Peta fasilitas' }).first();
  await expect(chip).toBeVisible();

  const chipTop = await chip.evaluate((element) => element.getBoundingClientRect().top + window.scrollY);
  await page.evaluate((top) => window.scrollTo(0, Math.max(0, top - 30)), chipTop);
  await page.waitForTimeout(200);

  const coveredByHeader = await chip.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, Math.max(rect.top + rect.height / 2, 1));
    return Boolean(hit?.closest('header'));
  });

  expect(coveredByHeader).toBe(true);
});

test('landing tetap rapi di layar kecil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await expect(page.locator('.leaflet-container')).toBeVisible();
  const layout = await page.evaluate(() => ({
    pageWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
  }));
  expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewportWidth);
});

test('landing menjelaskan alur bank sampah digital', async ({ page }) => {
  await page.goto('/');

  await expect(
    page.getByRole('heading', { name: 'Sampah rumah tangga, tercatat rapi seperti tabungan.' }),
  ).toBeVisible();

  const section = page.locator('#tabungan');
  await expect(section.getByRole('link', { name: 'Daftar sebagai nasabah' })).toBeVisible();
  await expect(section.getByText('Harga acuan tersimpan', { exact: true })).toBeVisible();
});

test('tanya jawab landing dapat dibuka', async ({ page }) => {
  await page.goto('/');

  const section = page.locator('#tanya');
  await section.getByText('Apakah jarak pada rekomendasi adalah jarak tempuh?').click();

  await expect(
    section.getByText(
      'Bukan. Jarak yang ditampilkan adalah garis lurus, bukan rute perjalanan. Fasilitas tanpa koordinat juga tidak muncul di peta.',
    ),
  ).toBeVisible();
});

test('landing menampilkan fallback saat ringkasan data gagal', async ({ page }) => {
  await page.route('**/api/v1/stats/overview', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'TEST_ERROR', message: 'Gagal memuat data uji.' } }),
    }),
  );

  await page.goto('/');

  await expect(page.getByText('Ringkasan data belum dapat dimuat.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Coba lagi' })).toBeVisible();
});

test('landing menampilkan fallback saat ringkasan kebakaran gagal', async ({ page }) => {
  await page.route('**/api/v1/kebakaran/ringkasan-eksekutif', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'TEST_ERROR', message: 'Gagal memuat data uji.' } }),
    }),
  );

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Risiko kebakaran, per kelurahan.' })).toBeVisible();
  await expect(page.getByText('Ringkasan risiko belum dapat dimuat.')).toBeVisible();
});
