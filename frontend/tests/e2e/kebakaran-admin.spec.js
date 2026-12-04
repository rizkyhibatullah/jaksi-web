import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { STATE_PATH } from './state.js';

const state = JSON.parse(readFileSync(STATE_PATH, 'utf8'));

test.describe('admin hidran kebakaran', () => {
  test('admin dapat membuka halaman dan formulir hidran', async ({ page }) => {
    await page.goto('/masuk');
    await page.getByLabel('Email atau nomor HP').fill(state.email);
    await page.getByLabel('Password').fill(state.password);
    await page.getByRole('button', { name: 'Masuk' }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await page.locator('aside').getByRole('link', { name: 'Hidran Kebakaran' }).click();
    await expect(page).toHaveURL(/\/admin\/kebakaran$/);
    await expect(page.getByRole('heading', { name: 'Hidran Kebakaran' })).toBeVisible();
    await expect(page.getByText('Total hidran', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Titik hidran presisi' })).toBeVisible();
    await expect(page.getByText('HDR-JB-001', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Tambah hidran' }).click();
    await expect(page.getByRole('heading', { name: 'Tambah hidran presisi' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pilih koordinat dari peta' })).toBeVisible();
    await page.getByRole('button', { name: 'Batal' }).click();
    await expect(page.getByRole('heading', { name: 'Tambah hidran presisi' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Ubah' }).first().click();
    await expect(page.getByRole('heading', { name: 'Ubah hidran presisi' })).toBeVisible();
    await page.getByRole('button', { name: 'Batal' }).click();
    await expect(page.getByRole('heading', { name: 'Ubah hidran presisi' })).toHaveCount(0);
  });
});
