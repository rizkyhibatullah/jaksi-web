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

  const map = page.getByTestId('hero-map');
  await expect(map).toBeVisible();
  await expect(map.locator('.hero-boundary')).toHaveCount(56);
  await expect.poll(() => map.locator('.hero-facility').count()).toBeGreaterThan(0);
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

test('peta hero menampilkan tooltip fasilitas dan kelurahan', async ({ page }) => {
  await page.goto('/');

  const map = page.getByTestId('hero-map');
  const facility = map.locator('.hero-facility').first();
  await expect(facility).toBeVisible();

  await facility.dispatchEvent('mousemove');
  const tooltip = map.getByRole('tooltip');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText(/Bank Sampah|TPS3R/);

  await facility.dispatchEvent('mouseleave');
  await expect(tooltip).toBeHidden();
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

  await expect(page.getByTestId('hero-map')).toBeVisible();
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

test('landing menampilkan papan harga acuan terbaru', async ({ page }) => {
  await page.route('**/api/v1/waste-prices/news*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          news: [
            {
              price_reference_id: 101,
              waste_class_id: 9,
              class_code: 'HDPE',
              display_name: 'HDPE',
              category: 'Plastik',
              condition: 'clean',
              unit: 'kg',
              price: 4500,
              effective_from: '2026-12-01',
              notes: null,
              created_at: '2026-12-01T10:00:00.000Z',
              created_by_name: 'Pengelola Unit',
              previous_price: 4000,
              previous_effective_from: '2026-11-01',
              change_amount: 500,
              change_percentage: 12.5,
            },
            {
              price_reference_id: 102,
              waste_class_id: 10,
              class_code: 'PET',
              display_name: 'PET',
              category: 'Plastik',
              condition: 'mixed',
              unit: 'kg',
              price: 3200,
              effective_from: '2026-12-01',
              notes: null,
              created_at: '2026-12-01T09:00:00.000Z',
              created_by_name: 'Pengelola Unit',
              previous_price: 3400,
              previous_effective_from: '2026-11-01',
              change_amount: -200,
              change_percentage: -5.88,
            },
          ],
        },
      }),
    }),
  );

  await page.goto('/');
  const section = page.locator('#harga');
  await section.scrollIntoViewIfNeeded();

  await expect(
    section.getByRole('heading', { name: 'Harga acuan, dari catatan pengelola.' }),
  ).toBeVisible();
  await expect(section.getByText('HDPE', { exact: true }).first()).toBeVisible();
  await expect(section.getByText('PET', { exact: true }).first()).toBeVisible();
  await expect(section.getByRole('link', { name: /Lihat semua info harga/ })).toBeVisible();
  await expect(section.getByRole('button', { name: 'Jeda ticker harga' })).toBeVisible();
});

test('landing menampilkan fallback saat harga acuan gagal', async ({ page }) => {
  await page.route('**/api/v1/waste-prices/news*', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'TEST_ERROR', message: 'Gagal memuat harga uji.' } }),
    }),
  );

  await page.goto('/');
  const section = page.locator('#harga');
  await section.scrollIntoViewIfNeeded();

  await expect(section.getByText('Harga acuan belum dapat dimuat.')).toBeVisible();
  await expect(section.getByRole('button', { name: 'Coba lagi' })).toBeVisible();
});
