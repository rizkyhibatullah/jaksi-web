import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REWARDS_STATE_PATH } from './state.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../backend');

test.describe.configure({ mode: 'serial' });

let state;

test.beforeAll(() => {
  const result = spawnSync(process.execPath, ['tests/e2e-rewards-fixtures.js'], {
    cwd: backendDir,
    env: { ...process.env, TEST_STATE_PATH: REWARDS_STATE_PATH },
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`Gagal menyiapkan reward E2E.\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }

  state = JSON.parse(readFileSync(REWARDS_STATE_PATH, 'utf8'));
});

test.afterAll(() => {
  const result = spawnSync(process.execPath, ['tests/e2e-rewards-cleanup.js'], {
    cwd: backendDir,
    env: { ...process.env, TEST_STATE_PATH: REWARDS_STATE_PATH },
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`Gagal membersihkan reward E2E.\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }
});

async function login(page, identifier, password, pathPattern) {
  await page.goto('/masuk');
  await page.getByLabel('Email atau nomor HP').fill(identifier);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).toHaveURL(pathPattern);
}

test('alur katalog reward, penukaran, persetujuan, dan penolakan', async ({ browser }) => {
  const managerContext = await browser.newContext();
  const adminContext = await browser.newContext();
  const nasabahContext = await browser.newContext();
  const stamp = Date.now();
  const rewardName = `E2E Reward ${stamp}`;
  const customerNote = `Ambil di kantor unit ${stamp}`;
  const approveNote = `Siap diambil ${stamp}`;
  const rejectNote = `Stok habis ${stamp}`;
  const conversionNote = `Konversi E2E ${stamp}`;

  try {
    const managerPage = await managerContext.newPage();
    const adminPage = await adminContext.newPage();
    const nasabahPage = await nasabahContext.newPage();

    await test.step('pengelola mencatat setoran bermargin', async () => {
      await login(managerPage, state.manager.phone, state.manager.password, /\/pengelola$/);
      await managerPage.getByRole('button', { name: 'Catat setoran' }).click();
      await expect(managerPage).toHaveURL(/\/pengelola\/setoran$/);
      await managerPage.locator('#deposit-nasabah').selectOption(String(state.nasabah.id));
      await managerPage.locator('#deposit-class-0').selectOption(String(state.wasteClass.id));
      await managerPage.locator('#deposit-condition-0').selectOption('contaminated');
      await managerPage.locator('#deposit-weight-0').fill('10');
      await managerPage.getByRole('button', { name: 'Simpan setoran' }).click();
      await expect(managerPage.getByText(/Setoran .* berhasil dicatat/)).toBeVisible();
    });

    await test.step('admin membuat dan mengubah reward', async () => {
      await login(adminPage, state.moduleAdmin.email, state.moduleAdmin.password, /\/admin$/);
      await adminPage.goto('/admin/reward');
      await expect(
        adminPage.getByRole('heading', { name: 'Reward Nasabah', exact: true }),
      ).toBeVisible();

      await adminPage.getByRole('button', { name: 'Tambah reward' }).click();
      await adminPage.getByLabel('Nama reward').fill(rewardName);
      await adminPage.getByLabel('Biaya poin').fill('10');
      await adminPage.getByLabel('Stok').fill('2');
      await adminPage.getByLabel('Deskripsi').fill('Reward pengujian E2E');
      await adminPage.getByRole('button', { name: 'Simpan reward' }).click();

      await expect(adminPage.getByText(`Reward "${rewardName}" ditambahkan.`)).toBeVisible();
      const row = adminPage.getByTestId('reward-row').filter({ hasText: rewardName });
      await expect(row).toContainText('10 poin');
      await expect(row).toContainText('2 tersisa');

      await row.getByRole('button', { name: 'Ubah' }).click();
      await adminPage.getByLabel('Stok').fill('3');
      await adminPage.getByRole('button', { name: 'Simpan perubahan' }).click();
      await expect(adminPage.getByText(`Reward "${rewardName}" diperbarui.`)).toBeVisible();
      await expect(row).toContainText('3 tersisa');
    });

    await test.step('nasabah menukar reward dengan poin', async () => {
      await login(nasabahPage, state.nasabah.phone, state.nasabah.password, /\/nasabah$/);
      await nasabahPage.goto('/nasabah/reward');
      await expect(
        nasabahPage.getByRole('heading', { name: 'Reward Nasabah', exact: true }),
      ).toBeVisible();

      const pointsCard = nasabahPage.locator('.card').filter({ hasText: 'Poin tersedia' }).first();
      await expect(pointsCard).toContainText('15');

      const card = nasabahPage.getByTestId('reward-card').filter({ hasText: rewardName });
      await expect(card).toContainText('10');
      await card.getByRole('button', { name: 'Tukar poin' }).click();

      await expect(nasabahPage.getByRole('dialog')).toBeVisible();
      await nasabahPage.getByLabel('Catatan (opsional)').fill(customerNote);
      await nasabahPage.getByRole('button', { name: 'Konfirmasi penukaran', exact: true }).click();

      await expect(
        nasabahPage.getByText(`Penukaran "${rewardName}" berhasil diajukan.`),
      ).toBeVisible();
      await expect(nasabahPage.getByText('Menunggu', { exact: true })).toBeVisible();
      await expect(nasabahPage.getByText(`Catatan Anda: ${customerNote}`)).toBeVisible();
      await expect(pointsCard).toContainText('5');
    });

    await test.step('admin menyetujui penukaran', async () => {
      await adminPage.goto('/admin/reward');
      const row = adminPage.getByTestId('redemption-row').filter({ hasText: rewardName });
      await expect(row).toBeVisible();
      await expect(row).toContainText('Menunggu');

      await row.getByRole('button', { name: 'Setujui' }).click();
      const dialog = adminPage.getByRole('dialog');
      await dialog.getByLabel('Catatan admin (opsional)').fill(approveNote);
      await dialog.getByRole('button', { name: 'Setujui' }).click();

      await expect(
        adminPage.getByText(`Penukaran ${rewardName} disetujui.`),
      ).toBeVisible();

      await adminPage.locator('#redemption-status').selectOption('fulfilled');
      await adminPage
        .locator('#redemption-status')
        .locator('xpath=ancestor::form')
        .getByRole('button', { name: 'Terapkan' })
        .click();
      const fulfilledRow = adminPage.getByTestId('redemption-row').filter({ hasText: rewardName });
      await expect(fulfilledRow.getByText('Disetujui', { exact: true })).toBeVisible();
      await expect(fulfilledRow).toContainText(`Catatan admin: ${approveNote}`);
    });

    await test.step('nasabah melihat penukaran disetujui', async () => {
      await nasabahPage.goto('/nasabah/reward');
      const historyRow = nasabahPage
        .locator('div.rounded-xl.border')
        .filter({ hasText: rewardName })
        .filter({ hasText: approveNote });
      await expect(historyRow.getByText('Disetujui', { exact: true })).toBeVisible();

      const pointsCard = nasabahPage.locator('.card').filter({ hasText: 'Poin tersedia' }).first();
      await expect(pointsCard).toContainText('5');

      const card = nasabahPage.getByTestId('reward-card').filter({ hasText: rewardName });
      await expect(card).toContainText('2 tersisa');
    });

    await test.step('admin mengubah biaya poin dan menolak penukaran', async () => {
      await adminPage.goto('/admin/reward');
      const catalogRow = adminPage.getByTestId('reward-row').filter({ hasText: rewardName });
      await catalogRow.getByRole('button', { name: 'Ubah' }).click();
      await adminPage.getByLabel('Biaya poin').fill('5');
      await adminPage.getByRole('button', { name: 'Simpan perubahan' }).click();
      await expect(adminPage.getByText(`Reward "${rewardName}" diperbarui.`)).toBeVisible();

      await nasabahPage.goto('/nasabah/reward');
      const card = nasabahPage.getByTestId('reward-card').filter({ hasText: rewardName });
      await expect(card).toContainText('5');
      await card.getByRole('button', { name: 'Tukar poin' }).click();
      await nasabahPage.getByRole('button', { name: 'Konfirmasi penukaran', exact: true }).click();
      await expect(
        nasabahPage.getByText(`Penukaran "${rewardName}" berhasil diajukan.`),
      ).toBeVisible();

      await adminPage.goto('/admin/reward');
      const row = adminPage.getByTestId('redemption-row').filter({ hasText: rewardName });
      await expect(row).toBeVisible();
      await row.getByRole('button', { name: 'Tolak' }).click();
      const dialog = adminPage.getByRole('dialog');
      await dialog.getByLabel('Catatan admin (opsional)').fill(rejectNote);
      await dialog.getByRole('button', { name: 'Tolak' }).click();
      await expect(
        adminPage.getByText(`Penukaran ${rewardName} ditolak dan stok dikembalikan.`),
      ).toBeVisible();

      await adminPage.locator('#redemption-status').selectOption('rejected');
      await adminPage
        .locator('#redemption-status')
        .locator('xpath=ancestor::form')
        .getByRole('button', { name: 'Terapkan' })
        .click();
      const rejectedRow = adminPage.getByTestId('redemption-row').filter({ hasText: rewardName });
      await expect(rejectedRow.getByText('Ditolak', { exact: true })).toBeVisible();
      await expect(rejectedRow).toContainText(`Catatan admin: ${rejectNote}`);
    });

    await test.step('penolakan mengembalikan poin dan stok nasabah', async () => {
      await nasabahPage.goto('/nasabah/reward');
      await expect(nasabahPage.getByText('Ditolak', { exact: true }).first()).toBeVisible();
      await expect(nasabahPage.getByText(`Catatan admin: ${rejectNote}`).first()).toBeVisible();

      const pointsCard = nasabahPage.locator('.card').filter({ hasText: 'Poin tersedia' }).first();
      await expect(pointsCard).toContainText('5');

      const card = nasabahPage.getByTestId('reward-card').filter({ hasText: rewardName });
      await expect(card).toContainText('2 tersisa');

      await nasabahPage.getByRole('button', { name: 'Notifikasi' }).click();
      await expect(nasabahPage.getByText('Penukaran reward ditolak')).toBeVisible();
    });

    await test.step('admin mengaktifkan konversi poin ke saldo', async () => {
      await adminPage.goto('/admin/reward');
      const form = adminPage.getByTestId('conversion-settings-form');
      await expect(form).toBeVisible();
      await form.getByLabel('Aktifkan konversi poin ke saldo').check();
      await form.getByLabel('Rupiah per poin').fill('50');
      await form.getByLabel('Minimum poin').fill('5');
      await form.getByLabel('Maksimum poin / pengajuan').fill('100');
      await form.getByRole('button', { name: 'Simpan pengaturan' }).click();
      await expect(adminPage.getByText('Pengaturan konversi disimpan.')).toBeVisible();
    });

    await test.step('nasabah mengajukan konversi sisa poin', async () => {
      await nasabahPage.goto('/nasabah/reward');
      const form = nasabahPage.getByTestId('point-conversion-form');
      await expect(form).toBeVisible();
      await nasabahPage.getByTestId('conversion-points').fill('5');
      await nasabahPage.getByTestId('submit-conversion').click();
      await expect(
        nasabahPage.getByText('Pengajuan konversi poin berhasil dikirim.'),
      ).toBeVisible();

      const row = nasabahPage.getByTestId('conversion-row').filter({ hasText: '250' });
      await expect(row).toBeVisible();
      await expect(row.getByText('Menunggu', { exact: true })).toBeVisible();
    });

    await test.step('admin menyetujui konversi poin', async () => {
      await adminPage.goto('/admin/reward');
      const row = adminPage.getByTestId('conversion-admin-row').filter({ hasText: '250' });
      await expect(row).toBeVisible();
      await row.getByRole('button', { name: 'Setujui' }).click();
      const dialog = adminPage.getByRole('dialog');
      await dialog.getByLabel('Catatan admin (opsional)').fill(conversionNote);
      await dialog.getByRole('button', { name: 'Setujui' }).click();
      await expect(
        adminPage.getByTestId('conversion-action-message'),
      ).toContainText('disetujui dan saldo ditambahkan');
    });

    await test.step('nasabah melihat konversi disetujui dan notifikasinya', async () => {
      await nasabahPage.goto('/nasabah/reward');
      const row = nasabahPage
        .getByTestId('conversion-row')
        .filter({ hasText: '250' })
        .filter({ hasText: conversionNote });
      await expect(row.getByText('Disetujui', { exact: true })).toBeVisible();

      const pointsCard = nasabahPage.locator('.card').filter({ hasText: 'Poin tersedia' }).first();
      await expect(pointsCard).toContainText('0');

      await nasabahPage.getByRole('button', { name: 'Notifikasi' }).click();
      await expect(nasabahPage.getByText('Konversi poin disetujui')).toBeVisible();
    });
  } finally {
    await managerContext.close();
    await adminContext.close();
    await nasabahContext.close();
  }
});

