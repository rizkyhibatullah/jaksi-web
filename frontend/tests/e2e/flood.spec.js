import { test, expect } from '@playwright/test';

test.describe('banjir berulang', () => {
  test('memuat peta, ringkasan, dan rincian awal tanpa memilih kelurahan', async ({ page }) => {
    await page.goto('/banjir');

    await expect(page.getByRole('heading', { level: 2, name: 'Banjir Berulang' })).toBeVisible();
    await expect(page.getByText('Data statis · 4 periode')).toBeVisible();
    await expect(page.locator('.flood-map-path')).toHaveCount(56);
    await expect(page.locator('.flood-map-river').first()).toBeVisible();
    await expect(page.locator('.flood-map-point')).toHaveCount(30);
    await expect(page.locator('.data-table tbody tr')).toHaveCount(56);
    await expect(page.getByLabel('Filter kecamatan')).toHaveValue('Semua');
    await expect(page.getByRole('heading', { name: 'Rincian kelurahan' })).toBeVisible();
    await expect(page.getByText('Pilih sebuah kelurahan pada peta atau tabel peringkat')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Rawa Buaya/ })).toHaveCount(0);
    await expect(page.locator('.flood-map-path.is-selected')).toHaveCount(0);
    await expect(page.getByText('14 dari 56')).toBeVisible();
    await expect(page.getByText('4 dari 14')).toBeVisible();
  });

  test('layout banjir tidak melebar di layar kecil', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/banjir');

    const layout = await page.evaluate(() => {
      const wrap = document.querySelector('.data-table').parentElement;
      const cards = [...document.querySelectorAll('main .card')].map((card) => card.getBoundingClientRect().width);
      return {
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        widestCard: Math.max(...cards),
        tableScrollWidth: wrap.scrollWidth,
        tableClientWidth: wrap.clientWidth,
        tableOverflow: getComputedStyle(wrap).overflowX,
      };
    });

    expect(layout.pageWidth).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.widestCard).toBeLessThan(layout.viewportWidth);
    expect(layout.tableOverflow).toBe('auto');
    expect(layout.tableScrollWidth).toBeGreaterThan(layout.tableClientWidth);
  });

  test('memilih kelurahan dari peta dan tabel memperbarui rincian', async ({ page }) => {
    await page.goto('/banjir');

    await page.getByRole('button', { name: 'Grogol, Grogol Petamburan' }).click();
    await expect(page.getByRole('heading', { name: 'Grogol · Grogol Petamburan' })).toBeVisible();

    await page.getByRole('row', { name: /Sukabumi Selatan/ }).click();
    await expect(page.getByRole('heading', { name: 'Sukabumi Selatan · Kebon Jeruk' })).toBeVisible();
  });

  test('menampilkan rincian titik rawan dan mitigasi kelurahan', async ({ page }) => {
    await page.goto('/banjir');

    await page.getByRole('button', { name: 'Cengkareng Barat, Cengkareng' }).click();
    const detail = page.locator('section.card').filter({
      has: page.getByRole('heading', { name: 'Cengkareng Barat · Cengkareng' }),
    });
    await expect(detail.getByText('Jarak titik tengah kelurahan ke sungai/kanal')).toBeVisible();
    await expect(detail.getByText('Sal. Phb Palem Lestari')).toBeVisible();
    await expect(detail.getByText('Indikasi prioritas kajian sungai/kanal', { exact: true })).toBeVisible();
    await expect(detail.getByText('Indikasi prioritas kajian drainase lokal', { exact: true })).toBeVisible();
    await expect(detail.getByText('Arah kajian mitigasi awal', { exact: true })).toBeVisible();
    await expect(detail.getByText('Diarahkan ke kajian sungai (pompa)')).toBeVisible();
    await expect(detail.getByText('Titik rawan banjir 2024')).toBeVisible();
  });

  test('memfilter kecamatan, mencari kelurahan, dan mengatur ulang', async ({ page }) => {
    await page.goto('/banjir');

    await page.getByLabel('Filter kecamatan').selectOption('Grogol Petamburan');
    await expect(page.getByText('7 kelurahan')).toBeVisible();
    await expect(page.locator('.data-table tbody tr')).toHaveCount(7);
    await expect(page.locator('.flood-map-path.is-dim')).toHaveCount(49);

    await page.getByLabel('Cari kelurahan').fill('Jelambar');
    await expect(page.locator('.data-table tbody tr')).toHaveCount(2);
    await page.getByRole('row', { name: /Jelambar/ }).first().click();
    await expect(page.locator('.flood-map-path.is-selected')).toHaveCount(1);

    await page.getByRole('button', { name: 'Atur ulang' }).click();
    await expect(page.getByLabel('Cari kelurahan')).toHaveValue('');
    await expect(page.getByLabel('Filter kecamatan')).toHaveValue('Semua');
    await expect(page.locator('.data-table tbody tr')).toHaveCount(56);
    await expect(page.locator('.flood-map-path.is-dim')).toHaveCount(0);
    await expect(page.locator('.flood-map-path.is-selected')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Rincian kelurahan' })).toBeVisible();
  });

  test('mengganti lapisan dan menampilkan titik rawan', async ({ page }) => {
    await page.goto('/banjir');

    await expect(page.locator('.flood-map-point.is-warning')).toHaveCount(12);

    await page.getByLabel('Titik rawan 2024').uncheck();
    await expect(page.locator('.flood-map-point').first()).toBeHidden();
    await page.getByLabel('Titik rawan 2024').check();
    await expect(page.locator('.flood-map-point')).toHaveCount(30);

    await page.getByLabel('Sungai/kanal').uncheck();
    await expect(page.locator('.flood-map-river').first()).toBeHidden();
    await page.getByLabel('Sungai/kanal').check();
    await expect(page.locator('.flood-map-river').first()).toBeVisible();

    await page.getByRole('button', { name: 'Skor kekambuhan' }).click();
    await expect(page.getByRole('button', { name: 'Skor kekambuhan' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/Skor 0–1 menggabungkan/)).toBeVisible();

    await page.getByRole('button', { name: 'Jarak ke sungai' }).click();
    await expect(page.getByRole('button', { name: 'Jarak ke sungai' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/Hijau = dekat/)).toBeVisible();

    await page.getByRole('button', { name: 'Prioritas kajian drainase lokal' }).click();
    await expect(page.getByRole('button', { name: 'Prioritas kajian drainase lokal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText(/kajian drainase lokal \(biopori/)).toBeVisible();
  });

  test('kartu banjir pada landing membuka halaman banjir', async ({ page }) => {
    await page.goto('/');
    await page.locator('#layanan').getByRole('link', { name: /Banjir Berulang/ }).click();

    await expect(page).toHaveURL(/\/banjir$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Banjir Berulang' })).toBeVisible();
  });
});
