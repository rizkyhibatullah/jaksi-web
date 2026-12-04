import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { STATE_PATH } from './state.js';

const state = JSON.parse(readFileSync(STATE_PATH, 'utf8'));
const priceDate = '2099-12-31';
const priceValue = 4500;
const note = 'Harga uji E2E';

test.describe.configure({ mode: 'serial' });

test.describe('administrator harga acuan', () => {
  test('membuat versi harga dan melihat riwayat', async ({ page }) => {
    await page.goto('/admin');
    await page.getByLabel('Email atau nomor HP').fill(state.email);
    await page.getByLabel('Password').fill(state.password);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByText('Sesi administrator aktif')).toBeVisible();

    await page.locator('aside').getByRole('link', { name: 'Harga Acuan' }).click();
    await expect(page).toHaveURL(/\/admin\/harga-sampah$/);
    await expect(page.getByRole('heading', { name: 'Harga Acuan Sampah' })).toBeVisible();

    const table = page.getByTestId('waste-price-table');
    await expect(table).toBeVisible();
    const row = table.locator('tbody tr').filter({ hasText: state.priceClass.display_name });
    await expect(row).toBeVisible();

    await page.locator('#price-material').selectOption(String(state.priceClass.id));
    await page.locator('#price-condition').selectOption('contaminated');
    await page.locator('#price-value').fill(String(priceValue));
    await page.locator('#price-effective-from').fill(priceDate);
    await page.locator('#price-notes').fill(note);
    await page.getByRole('button', { name: 'Simpan versi harga' }).click();
    await expect(page.getByText(/disimpan mulai/)).toBeVisible();

    await page.locator('#waste-price-date').fill(priceDate);
    await page.locator('#waste-price-date').press('Tab');
    await expect(row.getByText(/Rp\s*4\.500/)).toBeVisible();

    await row.getByRole('button', { name: `Riwayat harga ${state.priceClass.display_name} Kotor` }).click();
    const history = page.locator('section').filter({
      has: page.getByRole('heading', { name: 'Riwayat versi harga', exact: true }),
    });
    await expect(history.getByText(note)).toBeVisible();
    await expect(history.getByText('Berlaku sekarang')).toBeVisible();
    await expect(history.getByText(/Rp\s*4\.500/)).toBeVisible();
    await expect(history.getByRole('heading', { name: 'Tren versi harga' })).toBeVisible();
    const trend = history.getByTestId('waste-price-trend');
    await expect(trend).toBeVisible();
    await expect(trend.getByText('1 versi', { exact: true })).toBeVisible();
    await expect(trend.locator('canvas')).toBeVisible();

    await page.locator('#price-value').fill(String(priceValue));
    await page.getByRole('button', { name: 'Simpan versi harga' }).click();
    await expect(
      page.getByText('Harga untuk material, kondisi, dan tanggal tersebut sudah ada.'),
    ).toBeVisible();

    await page.locator('aside').getByRole('link', { name: 'Info Harga' }).click();
    await expect(page).toHaveURL(/\/info-harga$/);
    await expect(page.getByRole('heading', { name: 'Info Harga Sampah' })).toBeVisible();
    const newsItem = page.locator('article').filter({ hasText: note });
    await expect(newsItem).toBeVisible();
    await expect(newsItem).toContainText(state.priceClass.display_name);
    await expect(newsItem).toContainText('Kotor');
    await expect(newsItem).toContainText(/Rp\s*4\.500/);
  });
});
