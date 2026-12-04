import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATE_PATH } from './state.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../backend');

function cleanupFacilityFormData() {
  spawnSync(process.execPath, ['tests/e2e-crud-cleanup.js'], {
    cwd: backendDir,
    encoding: 'utf8',
  });
}

const state = JSON.parse(readFileSync(STATE_PATH, 'utf8'));

test.describe.configure({ mode: 'serial' });

test.describe('administrator', () => {
  test('halaman admin meminta login', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Masuk ke JAKSI' })).toBeVisible();
    await expect(page.getByLabel('Email atau nomor HP')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
  });

  test('login dengan password salah menampilkan pesan', async ({ page }) => {
    await page.goto('/admin');
    await page.getByLabel('Email atau nomor HP').fill(state.email);
    await page.getByLabel('Password').fill('password-salah-e2e');
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByText('Identitas atau password salah.')).toBeVisible();
  });

  test('admin dapat login dan memverifikasi data', async ({ page }) => {
    await page.goto('/admin');
    await page.getByLabel('Email atau nomor HP').fill(state.email);
    await page.getByLabel('Password').fill(state.password);
    await page.getByRole('button', { name: 'Masuk' }).click();

    await expect(page.getByText('Sesi administrator aktif')).toBeVisible();

    await page.locator('aside').getByRole('link', { name: 'Daftar Fasilitas' }).click();
    await expect(page).toHaveURL(/\/admin\/fasilitas$/);
    await expect(page.getByRole('heading', { name: 'Daftar Fasilitas' })).toBeVisible();

    await page.getByPlaceholder('Cari nama atau alamat...').fill(state.facilityName);
    await page.getByRole('button', { name: 'Terapkan' }).click();
    await expect(page.getByText(state.facilityName)).toBeVisible();

    await page.getByRole('button', { name: 'Kelola' }).click();
    await expect(page).toHaveURL(/\/admin\/fasilitas\/\d+\/verifikasi$/);
    await expect(page.getByText('Verifikasi data fasilitas')).toBeVisible();

    await page.getByTestId('facility-status').selectOption('inactive');
    await page.getByRole('button', { name: 'Simpan status' }).click();
    await expect(page.getByText('Status operasional fasilitas disimpan.')).toBeVisible();

    const materialRow = page
      .getByTestId('material-table')
      .getByRole('row', { name: new RegExp(state.materialName) });
    await materialRow.getByLabel(`Status penerimaan ${state.materialName}`).selectOption('accepted');
    await materialRow.getByLabel(`Status verifikasi ${state.materialName}`).selectOption('verified');
    await materialRow.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByText(`Data material ${state.materialName} diperbarui.`)).toBeVisible();

    const priceRow = page
      .getByTestId('price-table')
      .getByRole('row', { name: new RegExp(state.materialName) });
    await priceRow.getByLabel(`Satuan harga ${state.materialName}`).fill('kg');
    await priceRow.getByLabel(`Status verifikasi harga ${state.materialName}`).selectOption('verified');
    await priceRow.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByText(`Data harga ${state.materialName} diperbarui.`)).toBeVisible();
    await expect(priceRow.getByLabel(`Satuan harga ${state.materialName}`)).toHaveValue('kg');

    await page.locator('aside').getByRole('link', { name: 'Pemetaan Material' }).click();
    await expect(page).toHaveURL(/\/admin\/taksonomi$/);
    await expect(page.getByRole('heading', { name: /Pemetaan material/ })).toBeVisible();
    await page.getByLabel('Cari pemetaan material').fill(state.materialName);
    const mappingRow = page
      .getByTestId('mapping-table')
      .getByRole('row', { name: new RegExp(state.materialName) });
    await mappingRow.getByLabel(`Status pemetaan ${state.materialName}`).selectOption('verified');
    await mappingRow.getByLabel(`Kelas sampah ${state.materialName}`).selectOption({ label: 'Kardus' });
    await mappingRow.getByLabel(`Catatan pemetaan ${state.materialName}`).fill('Catatan E2E diperbarui');
    await mappingRow.getByRole('button', { name: 'Simpan' }).click();
    await expect(page.getByText(`Pemetaan ${state.materialName} disimpan dan diterapkan ke data fasilitas.`)).toBeVisible();
    await expect(mappingRow.locator('span.badge', { hasText: 'Terverifikasi' })).toBeVisible();

    await page.getByRole('main').getByRole('button', { name: 'Keluar' }).click();
    await expect(page.getByRole('heading', { name: 'Masuk ke JAKSI' })).toBeVisible();
  });

  test('admin dapat membuat dan mengubah fasilitas', async ({ page }) => {
    const stamp = Date.now();
    const facilityCode = `E2E-FORM-${stamp}`;
    const facilityName = `Fasilitas Form E2E ${stamp}`;

    await page.goto('/admin');
    await page.getByLabel('Email atau nomor HP').fill(state.email);
    await page.getByLabel('Password').fill(state.password);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page.getByText('Sesi administrator aktif')).toBeVisible();

    await page.goto('/admin/fasilitas');
    await expect(page.getByRole('heading', { name: 'Daftar Fasilitas' })).toBeVisible();

    await page.getByRole('button', { name: 'Tambah' }).click();
    await expect(page.getByRole('heading', { name: 'Tambah fasilitas' })).toBeVisible();
    await page.getByLabel('Kode fasilitas').fill(facilityCode);
    await page.getByLabel('Nama fasilitas').fill(facilityName);
    await page.getByLabel('Kecamatan').fill('Kecamatan Uji');
    await page.getByLabel('Kelurahan').fill('Kelurahan Uji');
    await page.getByLabel('Latitude').fill('-6.2');
    await page.getByLabel('Longitude').fill('106.8');
    await page.getByRole('button', { name: 'Buat fasilitas' }).click();
    await expect(page.getByRole('heading', { name: 'Tambah fasilitas' })).toBeHidden();

    try {
      await page.getByPlaceholder('Cari nama atau alamat...').fill(facilityName);
      await page.getByRole('button', { name: 'Terapkan' }).click();
    const row = page.getByRole('row', { name: new RegExp(facilityName) });
    await expect(row).toBeVisible();
      await row.getByRole('button', { name: 'Ubah' }).click();

      await expect(page.getByRole('heading', { name: 'Ubah data fasilitas' })).toBeVisible();
      await expect(page.getByLabel('Kode fasilitas')).toBeDisabled();
      await page.getByLabel('Nama fasilitas').fill(`${facilityName} Diperbarui`);
      await page.getByRole('button', { name: 'Simpan perubahan' }).click();
      await expect(page.getByText('Data fasilitas diperbarui.')).toBeVisible();
    } finally {
      cleanupFacilityFormData();
    }

    await page.getByRole('main').getByRole('button', { name: 'Keluar' }).click();
    await expect(page.getByRole('heading', { name: 'Masuk ke JAKSI' })).toBeVisible();
  });

  test('super admin melihat pengawasan transaksi dan audit log', async ({ page }) => {
    await page.goto('/masuk');
    await page.getByLabel('Email atau nomor HP').fill(state.email);
    await page.getByLabel('Password').fill(state.password);
    await page.getByRole('button', { name: 'Masuk' }).click();

    await expect(page.getByRole('link', { name: 'Transaksi' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Audit Log' })).toBeVisible();

    await page.getByRole('link', { name: 'Transaksi' }).click();
    await expect(page).toHaveURL(/\/admin\/transaksi$/);
    await expect(page.getByRole('heading', { name: 'Pengawasan Transaksi' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Rekap per unit' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'CSV setoran' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'CSV pencairan' })).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('link', { name: 'CSV rekap' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('pengawasan-rekap-unit');

    await page.getByRole('link', { name: 'Audit Log' }).click();
    await expect(page).toHaveURL(/\/admin\/audit$/);
    await expect(page.getByRole('heading', { name: 'Audit Log' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Riwayat audit' })).toBeVisible();
    await expect(page.getByLabel('Dari tanggal')).toBeVisible();
    await expect(page.getByLabel('Sampai tanggal')).toBeVisible();

    await page.getByRole('link', { name: 'Email Notifikasi' }).click();
    await expect(page).toHaveURL(/\/admin\/email$/);
    await expect(page.getByRole('heading', { name: 'Email Notifikasi' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Riwayat pengiriman email' })).toBeVisible();
    await expect(page.getByLabel('Status')).toBeVisible();
  });
});

