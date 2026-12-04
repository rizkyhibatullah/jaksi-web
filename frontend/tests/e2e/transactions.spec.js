import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRANSACTIONS_STATE_PATH } from './state.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../backend');

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64',
);

test.describe.configure({ mode: 'serial' });

let state;

test.beforeAll(() => {
  const result = spawnSync(process.execPath, ['tests/e2e-transactions-fixtures.js'], {
    cwd: backendDir,
    env: { ...process.env, TEST_STATE_PATH: TRANSACTIONS_STATE_PATH },
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`Gagal menyiapkan transaksi E2E.\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }

  state = JSON.parse(readFileSync(TRANSACTIONS_STATE_PATH, 'utf8'));
});

test.afterAll(() => {
  const result = spawnSync(process.execPath, ['tests/e2e-transactions-cleanup.js'], {
    cwd: backendDir,
    env: { ...process.env, TEST_STATE_PATH: TRANSACTIONS_STATE_PATH },
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`Gagal membersihkan transaksi E2E.\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }
});

async function login(page, identifier, password, pathPattern) {
  await page.goto('/masuk');
  await page.getByLabel('Email atau nomor HP').fill(identifier);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Masuk' }).click();
  await expect(page).toHaveURL(pathPattern);
}

test('pengelola mencatat setoran dan membayar pencairan nasabah', async ({ browser }) => {
  const managerContext = await browser.newContext();
  const nasabahContext = await browser.newContext();

  try {
    const managerPage = await managerContext.newPage();
    const nasabahPage = await nasabahContext.newPage();

    await test.step('pengelola mencatat setoran sampah', async () => {
      await login(managerPage, state.manager.phone, state.manager.password, /\/pengelola$/);

      await managerPage.getByRole('button', { name: 'Catat setoran' }).click();
      await expect(managerPage).toHaveURL(/\/pengelola\/setoran$/);
      await managerPage.locator('#deposit-nasabah').selectOption(String(state.nasabah.id));
      await managerPage.locator('#deposit-class-0').selectOption(String(state.wasteClass.id));
      await managerPage.locator('#deposit-weight-0').fill('2.5');
      await managerPage.getByRole('button', { name: 'Simpan setoran' }).click();

      await expect(managerPage.getByText(/Setoran .* berhasil dicatat/)).toBeVisible();
      await expect(managerPage.getByText(/2,5 kg/).first()).toBeVisible();

      await managerPage.goto('/pengelola/laporan');
      await expect(managerPage.getByRole('link', { name: 'CSV setoran' })).toHaveAttribute(
        'href',
        /\/unit\/reports\/export\?type=deposits/,
      );
    });

    await test.step('nasabah melihat saldo dan mengajukan pencairan', async () => {
      await login(nasabahPage, state.nasabah.phone, state.nasabah.password, /\/nasabah$/);

      await expect(nasabahPage.getByText('Saldo tabungan', { exact: true })).toBeVisible();
      await expect(nasabahPage.getByText(/Rp\s*5\.000/).first()).toBeVisible();
      await expect(nasabahPage.getByText('Level keanggotaan')).toBeVisible();
      await expect(nasabahPage.getByText('Bronze', { exact: true })).toBeVisible();
      await expect(nasabahPage.getByText(/1 setoran valid/)).toBeVisible();
      await expect(nasabahPage.getByRole('heading', { name: 'Pertumbuhan setoran' })).toBeVisible();
      await expect(
        nasabahPage.locator(
          'canvas[aria-label="Grafik pertumbuhan setoran nasabah 12 bulan terakhir"]',
        ),
      ).toBeVisible();

      const growthResponse = nasabahPage.waitForResponse(
        (response) =>
          response.url().includes('/api/v1/nasabah/growth') &&
          new URL(response.url()).searchParams.get('months') === '24',
      );
      await nasabahPage.locator('#growth-range').selectOption('24');
      await growthResponse;
      await expect(
        nasabahPage.locator(
          'canvas[aria-label="Grafik pertumbuhan setoran nasabah 24 bulan terakhir"]',
        ),
      ).toBeVisible();

      await nasabahPage.goto('/nasabah/setoran');
      await expect(nasabahPage.getByText(/2,5 kg/).first()).toBeVisible();

      await nasabahPage.goto('/nasabah');
      await nasabahPage.getByRole('button', { name: 'Tambah', exact: true }).click();
      await nasabahPage.getByLabel('Nama bank').fill('BCA');
      await nasabahPage.getByLabel('Nomor rekening').fill('1234567890');
      await nasabahPage.getByLabel('Nama pemilik').fill('Nasabah Transaksi E2E');
      await nasabahPage.getByRole('button', { name: 'Simpan', exact: true }).click();
      await expect(nasabahPage.getByText(/BCA/).first()).toBeVisible();

      await nasabahPage.goto('/nasabah/pencairan');
      await nasabahPage.getByLabel('Jumlah pencairan (Rp)').fill('2000');
      await nasabahPage.getByRole('button', { name: 'Ajukan pencairan' }).click();
      await expect(nasabahPage.getByText('Menunggu diproses')).toBeVisible();
    });

    await test.step('pengelola mengunggah bukti transfer', async () => {
      await managerPage.goto('/pengelola/pencairan');
      await managerPage
        .getByLabel('Bukti transfer')
        .setInputFiles({ name: 'bukti.png', mimeType: 'image/png', buffer: PNG_1X1 });
      await managerPage.getByRole('button', { name: 'Tandai dibayar' }).click();

      await expect(managerPage.getByText('Pencairan ditandai sudah dibayar.')).toBeVisible();
      await expect(managerPage.getByText('Sudah dibayar', { exact: true })).toBeVisible();
    });

    await test.step('nasabah melihat status dan bukti transfer', async () => {
      await nasabahPage.goto('/nasabah/pencairan');
      await expect(nasabahPage.getByText('Sudah dibayar', { exact: true })).toBeVisible();
      await expect(nasabahPage.getByRole('link', { name: 'Lihat bukti' })).toHaveAttribute(
        'href',
        /\/nasabah\/withdrawals\/\d+\/proof$/,
      );

      await nasabahPage.getByRole('button', { name: 'Notifikasi' }).click();
      await expect(nasabahPage.getByText('Pencairan dibayar')).toBeVisible();

      await nasabahPage.getByRole('button', { name: 'Matikan' }).click();
      await expect(nasabahPage.getByText(/Nonaktif\. Anda tetap menerima/)).toBeVisible();
      await nasabahPage.getByRole('button', { name: 'Aktifkan' }).click();
      await expect(nasabahPage.getByText(/Aktif\. Email dikirim/)).toBeVisible();
    });

    await test.step('pengelola mengunduh template dan mengimpor setoran massal CSV', async () => {
      await managerPage.getByRole('button', { name: 'Impor CSV' }).click();

      const [download] = await Promise.all([
        managerPage.waitForEvent('download'),
        managerPage.getByRole('button', { name: 'Unduh template' }).click(),
      ]);
      expect(download.suggestedFilename()).toBe('template-impor-setoran.csv');
      const template = readFileSync(await download.path(), 'utf8');
      expect(template).toContain('telepon,tanggal,material,kondisi,berat_kg,catatan');

      const importDate = '2026-11-23';
      const csv = [
        'telepon,tanggal,material,kondisi,berat_kg,catatan',
        `${state.nasabah.phone},${importDate},${state.wasteClass.class_code},bersih,1,Impor E2E`,
        `${state.nasabah.phone},${importDate},${state.wasteClass.class_code},campur,0.5,Impor E2E`,
      ].join('\r\n');

      await managerPage.getByLabel('Berkas CSV').setInputFiles({
        name: 'setoran.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(`\ufeff${csv}\r\n`, 'utf8'),
      });
      await managerPage.getByRole('button', { name: 'Pratinjau impor' }).click();
      await expect(managerPage.getByText('Pratinjau valid')).toBeVisible();
      await expect(managerPage.getByRole('button', { name: 'Simpan impor' })).toBeVisible();
      await managerPage.getByRole('button', { name: 'Simpan impor' }).click();

      const importResult = managerPage.getByText('Impor berhasil').locator('..');
      await expect(importResult).toBeVisible();
      await expect(importResult).toContainText('1 setoran');
      await expect(importResult).toContainText('2 item');
      await expect(importResult).toContainText(/total Rp\s*2\.000/);
      await expect(managerPage.getByText('Impor E2E').first()).toBeVisible();
    });

    await test.step('impor CSV tidak valid ditolak tanpa menambah setoran', async () => {
      const invalidCsv = [
        'telepon,tanggal,material,kondisi,berat_kg,catatan',
        `${state.nasabah.phone},2026-11-24,Material-Tidak-Ada,bersih,1,Impor gagal`,
      ].join('\r\n');

      await managerPage.getByLabel('Berkas CSV').setInputFiles({
        name: 'setoran-invalid.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(invalidCsv, 'utf8'),
      });
      await managerPage.getByRole('button', { name: 'Pratinjau impor' }).click();

      await expect(managerPage.getByText('Pratinjau belum valid')).toBeVisible();
      await expect(managerPage.getByText(/Material-Tidak-Ada/)).toBeVisible();
      await expect(managerPage.getByRole('button', { name: 'Simpan impor' })).toHaveCount(0);
      await expect(managerPage.getByText('Impor berhasil')).toHaveCount(0);

      const deposits = await managerPage.request.get('/api/v1/unit/deposits?limit=50');
      expect(deposits.ok()).toBe(true);
      const payload = await deposits.json();
      expect(payload.data.some((row) => row.note === 'Impor gagal')).toBe(false);
      expect(payload.data.some((row) => row.note === 'Impor E2E')).toBe(true);
    });
  } finally {
    await managerContext.close();
    await nasabahContext.close();
  }
});

test('pengelola membuat, memverifikasi nasabah, dan membatalkan setoran', async ({ browser }) => {
  const managerContext = await browser.newContext();

  try {
    const managerPage = await managerContext.newPage();
    await login(managerPage, state.manager.phone, state.manager.password, /\/pengelola$/);

    const stamp = Date.now();
    const createdNik = `${String(stamp).slice(-13)}${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
    const createdPhone = `08${String(Math.floor(Math.random() * 1e10)).padStart(10, '0')}`;
    const createdEmail = `e2e-created-${stamp}@example.test`;
    const createdName = `Nasabah Baru E2E ${stamp}`;
    const pendingNik = `${String(stamp + 1).slice(-13)}${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;
    const pendingPhone = `08${String(Math.floor(Math.random() * 1e10)).padStart(10, '0')}`;
    const pendingEmail = `e2e-created-pending-${stamp}@example.test`;
    const pendingName = `Nasabah Pending E2E ${stamp}`;
    let pendingUserId;

    await test.step('membuat nasabah baru', async () => {
      await managerPage.goto('/pengelola/nasabah');
      await managerPage.getByRole('button', { name: 'Tambah nasabah' }).click();
      await managerPage.locator('#m-name').fill(createdName);
      await managerPage.locator('#m-nik').fill(createdNik);
      await managerPage.locator('#m-phone').fill(createdPhone);
      await managerPage.locator('#m-email').fill(createdEmail);
      await managerPage.locator('#m-address').fill('Jalan Uji E2E');
      await managerPage.locator('#m-rw').fill('05');
      await managerPage.locator('#m-rt').fill('03');

      const [response] = await Promise.all([
        managerPage.waitForResponse(
          (res) =>
            res.url().endsWith('/api/v1/unit/nasabah') && res.request().method() === 'POST',
        ),
        managerPage.getByRole('button', { name: 'Simpan nasabah' }).click(),
      ]);
      expect(response.ok()).toBeTruthy();
      const payload = await response.json();
      expect(payload.data.user.id).toBeTruthy();

      await expect(managerPage.getByText('Nasabah berhasil dibuat')).toBeVisible();
      await expect(managerPage.getByText(payload.data.temporary_password)).toBeVisible();

      const search = managerPage.getByPlaceholder('Cari nama, HP, atau 4 digit NIK');
      await search.fill(createdPhone);
      await search.press('Enter');

      const row = managerPage.locator('div.rounded-xl.border').filter({ hasText: createdPhone });
      await expect(row.getByText(createdName)).toBeVisible();
      await expect(row.getByText('Aktif', { exact: true })).toBeVisible();
    });

    await test.step('memverifikasi nasabah yang mendaftar mandiri', async () => {
      const registerResponse = await managerPage.request.post('/api/v1/auth/register', {
        data: {
          display_name: pendingName,
          nik: pendingNik,
          phone: pendingPhone,
          email: pendingEmail,
          password: 'PendingPass123',
          unit_id: state.unit.id,
        },
      });
      expect(registerResponse.ok()).toBeTruthy();
      const registerPayload = await registerResponse.json();
      pendingUserId = registerPayload.data.user.id;

      await managerPage.goto('/pengelola/nasabah');
      const search = managerPage.getByPlaceholder('Cari nama, HP, atau 4 digit NIK');
      await search.fill(pendingPhone);
      await search.press('Enter');

      const row = managerPage.locator('div.rounded-xl.border').filter({ hasText: pendingPhone });
      await expect(row.getByText('Menunggu verifikasi', { exact: true })).toBeVisible();
      await row.getByRole('button', { name: 'Verifikasi' }).click();
      await expect(row.getByText('Aktif', { exact: true })).toBeVisible();

      await row.getByRole('button', { name: 'Tangguhkan' }).click();
      await expect(row.getByText('Ditangguhkan', { exact: true })).toBeVisible();

      await row.getByRole('button', { name: 'Aktifkan' }).click();
      await expect(row.getByText('Aktif', { exact: true })).toBeVisible();
    });

    await test.step('mencatat dan membatalkan setoran', async () => {
      const note = `Setoran batal E2E ${stamp}`;
      await managerPage.getByRole('button', { name: 'Catat setoran' }).click();
      await expect(managerPage).toHaveURL(/\/pengelola\/setoran$/);
      await managerPage.locator('#deposit-nasabah').selectOption(String(pendingUserId));
      await managerPage.locator('#deposit-class-0').selectOption(String(state.wasteClass.id));
      await managerPage.locator('#deposit-weight-0').fill('1');
      await managerPage.locator('#deposit-note').fill(note);
      await managerPage.getByRole('button', { name: 'Simpan setoran' }).click();
      await expect(managerPage.getByText(/Setoran .* berhasil dicatat/)).toBeVisible();

      const details = managerPage.locator('details').filter({ hasText: note });
      await expect(details).toBeVisible();
      await details.locator('summary').click();
      await details.getByRole('button', { name: 'Batalkan setoran' }).click();
      await details.getByLabel('Alasan pembatalan').fill('Salah input berat E2E');
      await details.getByRole('button', { name: 'Konfirmasi pembatalan' }).click();

      await expect(
        managerPage.getByText('Setoran berhasil dibatalkan dan saldo nasabah disesuaikan.'),
      ).toBeVisible();
      await expect(details.getByText('Dibatalkan', { exact: true })).toBeVisible();
      await details.locator('summary').click();
      await expect(details.getByText('Alasan: Salah input berat E2E')).toBeVisible();
    });
  } finally {
    await managerContext.close();
  }
});

test('pengelola menolak dan mengoreksi pencairan nasabah', async ({ browser }) => {
  const managerContext = await browser.newContext();
  const nasabahContext = await browser.newContext();

  try {
    const managerPage = await managerContext.newPage();
    const nasabahPage = await nasabahContext.newPage();
    const stamp = Date.now();
    const rejectNote = `Pencairan tolak E2E ${stamp}`;
    const reverseNote = `Pencairan koreksi E2E ${stamp}`;
    const rejectReason = 'Rekening tujuan tidak valid E2E';
    const reverseReason = 'Transfer gagal di bank E2E';

    await login(nasabahPage, state.nasabah.phone, state.nasabah.password, /\/nasabah$/);

    await test.step('nasabah mengajukan pencairan yang akan ditolak', async () => {
      await nasabahPage.goto('/nasabah/pencairan');
      await nasabahPage.getByLabel('Jumlah pencairan (Rp)').fill('1000');
      await nasabahPage.getByLabel('Catatan (opsional)', { exact: true }).fill(rejectNote);
      await nasabahPage.getByRole('button', { name: 'Ajukan pencairan' }).click();
      await expect(nasabahPage.getByText('Menunggu diproses')).toBeVisible();
    });

    await test.step('pengelola menolak pencairan', async () => {
      await login(managerPage, state.manager.phone, state.manager.password, /\/pengelola$/);
      await managerPage.goto('/pengelola/pencairan');

      const row = managerPage.locator('div.rounded-xl.border').filter({ hasText: rejectNote });
      await expect(row).toBeVisible();
      await row.getByRole('button', { name: 'Tolak' }).click();
      await row.getByLabel('Alasan penolakan').fill(rejectReason);
      await row.getByRole('button', { name: 'Kirim penolakan' }).click();

      await expect(
        managerPage.getByText('Pencairan ditolak dan saldo nasabah dikembalikan.'),
      ).toBeVisible();
      const rejectedRow = managerPage
        .locator('div.rounded-xl.border')
        .filter({ hasText: rejectNote });
      await expect(rejectedRow.getByText('Ditolak', { exact: true })).toBeVisible();
      await expect(rejectedRow.getByText(new RegExp(`Alasan: ${rejectReason}`))).toBeVisible();
    });

    await test.step('nasabah melihat pencairan ditolak', async () => {
      await nasabahPage.goto('/nasabah/pencairan');
      const row = nasabahPage.locator('div.rounded-xl.border').filter({ hasText: rejectNote });
      await expect(row.getByText('Ditolak', { exact: true })).toBeVisible();
      await expect(row.getByText(new RegExp(`Alasan penolakan: ${rejectReason}`))).toBeVisible();
    });

    await test.step('nasabah mengajukan pencairan yang akan dikoreksi', async () => {
      await nasabahPage.getByLabel('Jumlah pencairan (Rp)').fill('1500');
      await nasabahPage.getByLabel('Catatan (opsional)', { exact: true }).fill(reverseNote);
      await nasabahPage.getByRole('button', { name: 'Ajukan pencairan' }).click();
      await expect(
        nasabahPage
          .locator('div.rounded-xl.border')
          .filter({ hasText: reverseNote })
          .getByText('Menunggu diproses'),
      ).toBeVisible();
    });

    await test.step('pengelola membayar lalu mengoreksi pencairan', async () => {
      await managerPage.goto('/pengelola/pencairan');
      const row = managerPage.locator('div.rounded-xl.border').filter({ hasText: reverseNote });
      await expect(row).toBeVisible();
      await row.getByLabel('Bukti transfer').setInputFiles({
        name: 'bukti-pencairan.png',
        mimeType: 'image/png',
        buffer: PNG_1X1,
      });
      await row.getByRole('button', { name: 'Tandai dibayar' }).click();
      await expect(managerPage.getByText('Pencairan ditandai sudah dibayar.')).toBeVisible();

      const paidRow = managerPage
        .locator('div.rounded-xl.border')
        .filter({ hasText: reverseNote });
      await expect(paidRow.getByText('Sudah dibayar', { exact: true })).toBeVisible();
      await paidRow.getByRole('button', { name: 'Koreksi pembayaran' }).click();
      await paidRow.getByLabel('Alasan koreksi').fill(reverseReason);
      await paidRow.getByRole('button', { name: 'Koreksi & kembalikan saldo' }).click();

      await expect(
        managerPage.getByText('Pencairan dikoreksi dan saldo nasabah dikembalikan.'),
      ).toBeVisible();
      const reversedRow = managerPage
        .locator('div.rounded-xl.border')
        .filter({ hasText: reverseNote });
      await expect(reversedRow.getByText('Dikoreksi', { exact: true })).toBeVisible();
      await expect(reversedRow.getByText(new RegExp(`Alasan koreksi: ${reverseReason}`))).toBeVisible();
    });

    await test.step('nasabah melihat pencairan dikoreksi dan saldo kembali', async () => {
      await nasabahPage.goto('/nasabah/pencairan');
      const row = nasabahPage.locator('div.rounded-xl.border').filter({ hasText: reverseNote });
      await expect(row.getByText('Dikoreksi', { exact: true })).toBeVisible();
      await expect(row.getByText(new RegExp(`Alasan koreksi: ${reverseReason}`))).toBeVisible();

      await nasabahPage.goto('/nasabah');
      await expect(nasabahPage.getByText('Saldo tabungan', { exact: true })).toBeVisible();
      await expect(nasabahPage.getByText(/Rp\s*5\.000/).first()).toBeVisible();
    });
  } finally {
    await managerContext.close();
    await nasabahContext.close();
  }
});

test('nasabah membatalkan pencairan dan pengelola membatalkan setoran impor', async ({
  browser,
}) => {
  const managerContext = await browser.newContext();
  const nasabahContext = await browser.newContext();

  try {
    const managerPage = await managerContext.newPage();
    const nasabahPage = await nasabahContext.newPage();
    const stamp = Date.now();
    const cancelNote = `Pencairan batal E2E ${stamp}`;
    const voidReason = 'Salah input hasil impor E2E';

    await login(nasabahPage, state.nasabah.phone, state.nasabah.password, /\/nasabah$/);

    await test.step('nasabah mengajukan lalu membatalkan pencairan', async () => {
      await nasabahPage.goto('/nasabah/pencairan');
      await nasabahPage.getByLabel('Jumlah pencairan (Rp)').fill('1000');
      await nasabahPage.getByLabel('Catatan (opsional)', { exact: true }).fill(cancelNote);
      await nasabahPage.getByRole('button', { name: 'Ajukan pencairan' }).click();

      const row = nasabahPage.locator('div.rounded-xl.border').filter({ hasText: cancelNote });
      await expect(row.getByText('Menunggu diproses')).toBeVisible();
      await row.getByRole('button', { name: 'Batalkan' }).click();
      await expect(row.getByText('Dibatalkan', { exact: true })).toBeVisible();

      await nasabahPage.goto('/nasabah');
      await expect(nasabahPage.getByText('Saldo tabungan', { exact: true })).toBeVisible();
      await expect(nasabahPage.getByText(/Rp\s*5\.000/).first()).toBeVisible();
    });

    await test.step('pengelola membatalkan setoran hasil impor', async () => {
      await login(managerPage, state.manager.phone, state.manager.password, /\/pengelola$/);
      await managerPage.goto('/pengelola/setoran');

      const details = managerPage.locator('details').filter({ hasText: 'Impor E2E' });
      await expect(details).toBeVisible();
      await details.locator('summary').click();
      await details.getByRole('button', { name: 'Batalkan setoran' }).click();
      await details.getByLabel('Alasan pembatalan').fill(voidReason);
      await details.getByRole('button', { name: 'Konfirmasi pembatalan' }).click();

      await expect(
        managerPage.getByText('Setoran berhasil dibatalkan dan saldo nasabah disesuaikan.'),
      ).toBeVisible();

      const voidedDetails = managerPage.locator('details').filter({ hasText: 'Impor E2E' });
      await expect(voidedDetails.getByText('Dibatalkan', { exact: true })).toBeVisible();
      await voidedDetails.locator('summary').click();
      await expect(voidedDetails.getByText(new RegExp(`Alasan: ${voidReason}`))).toBeVisible();
    });

    await test.step('saldo nasabah menyesuaikan setelah void', async () => {
      await nasabahPage.goto('/nasabah');
      await expect(nasabahPage.getByText(/Rp\s*3\.000/).first()).toBeVisible();
    });
  } finally {
    await managerContext.close();
    await nasabahContext.close();
  }
});

test('sidebar menampilkan menu sesuai peran', async ({ browser }) => {
  const managerContext = await browser.newContext();
  const nasabahContext = await browser.newContext();
  const moduleAdminContext = await browser.newContext();

  try {
    const managerPage = await managerContext.newPage();
    const nasabahPage = await nasabahContext.newPage();
    const moduleAdminPage = await moduleAdminContext.newPage();

    await test.step('pengelola hanya melihat menu unit', async () => {
      await login(managerPage, state.manager.phone, state.manager.password, /\/pengelola$/);
      const aside = managerPage.locator('aside');
      await expect(aside.getByText('Ringkasan')).toBeVisible();
      await expect(aside.getByText('Nasabah', { exact: true })).toBeVisible();
      await expect(aside.getByText('Setoran', { exact: true })).toBeVisible();
      await expect(aside.getByText('Pencairan', { exact: true })).toBeVisible();
      await expect(aside.getByText('Laporan', { exact: true })).toBeVisible();
      await expect(aside.getByText('Deteksi Sampah')).toHaveCount(0);
      await expect(aside.getByText('Tabungan Sampah')).toHaveCount(0);
      await expect(aside.getByText('Harga Acuan')).toHaveCount(0);
      await expect(aside.getByText('Peta Fasilitas')).toHaveCount(0);

      const ringkasan = aside.getByRole('link', { name: 'Ringkasan' });
      await expect(ringkasan).toHaveClass(/router-link-active/);

      const nasabahLink = aside.getByRole('link', { name: 'Nasabah' });
      await nasabahLink.click();
      await expect(managerPage).toHaveURL(/\/pengelola\/nasabah$/);
      await expect(nasabahLink).toHaveClass(/router-link-active/);
      await expect(ringkasan).not.toHaveClass(/router-link-active/);

      const setoranLink = aside.getByRole('link', { name: 'Setoran' });
      await setoranLink.click();
      await expect(managerPage).toHaveURL(/\/pengelola\/setoran$/);
      await expect(
        managerPage.getByRole('heading', { name: 'Setoran Sampah', exact: true }),
      ).toBeVisible();
      await expect(setoranLink).toHaveClass(/router-link-active/);
      await expect(ringkasan).not.toHaveClass(/router-link-active/);

      const laporanLink = aside.getByRole('link', { name: 'Laporan' });
      await laporanLink.click();
      await expect(managerPage).toHaveURL(/\/pengelola\/laporan$/);
      await expect(
        managerPage.getByRole('heading', { name: 'Laporan Unit', exact: true }),
      ).toBeVisible();
      await expect(laporanLink).toHaveClass(/router-link-active/);
      await expect(ringkasan).not.toHaveClass(/router-link-active/);
    });

    await test.step('nasabah melihat tabungan dan edukasi', async () => {
      await login(nasabahPage, state.nasabah.phone, state.nasabah.password, /\/nasabah$/);
      const aside = nasabahPage.locator('aside');
      await expect(aside.getByText('Ringkasan')).toBeVisible();
      await expect(aside.getByText('Setoran', { exact: true })).toBeVisible();
      await expect(aside.getByText('Pencairan', { exact: true })).toBeVisible();
      await expect(aside.getByText('Deteksi Sampah')).toBeVisible();
      await expect(aside.getByText('Panduan Pemilahan')).toBeVisible();
      await expect(aside.getByText('Estimasi Nilai')).toHaveCount(0);
      await expect(aside.getByText('Kelola Nasabah')).toHaveCount(0);
      await expect(aside.getByText('Peta Fasilitas')).toHaveCount(0);
      await expect(aside.getByText('Tabungan Sampah')).toHaveCount(0);
      await expect(aside.getByText('Harga Acuan')).toHaveCount(0);

      const ringkasan = aside.getByRole('link', { name: 'Ringkasan' });
      await expect(ringkasan).toHaveClass(/router-link-active/);

      const setoranLink = aside.getByRole('link', { name: 'Setoran' });
      await setoranLink.click();
      await expect(nasabahPage).toHaveURL(/\/nasabah\/setoran$/);
      await expect(
        nasabahPage.getByRole('heading', { name: 'Riwayat Setoran', exact: true }),
      ).toBeVisible();
      await expect(setoranLink).toHaveClass(/router-link-active/);
      await expect(ringkasan).not.toHaveClass(/router-link-active/);

      const pencairanLink = aside.getByRole('link', { name: 'Pencairan' });
      await pencairanLink.click();
      await expect(nasabahPage).toHaveURL(/\/nasabah\/pencairan$/);
      await expect(
        nasabahPage.getByRole('heading', { name: 'Pencairan Saldo', exact: true }),
      ).toBeVisible();
      await expect(pencairanLink).toHaveClass(/router-link-active/);
      await expect(ringkasan).not.toHaveClass(/router-link-active/);
    });

    await test.step('module admin melihat administrasi tanpa menu super admin', async () => {
      await login(moduleAdminPage, state.moduleAdmin.email, state.moduleAdmin.password, /\/admin$/);
      const aside = moduleAdminPage.locator('aside');
      await expect(aside.getByText('Administrator')).toBeVisible();
      await expect(aside.getByText('Pengguna', { exact: true })).toBeVisible();
      await expect(aside.getByText('Unit RT/RW')).toBeVisible();
      await expect(aside.getByText('Peta Fasilitas')).toBeVisible();
      await expect(aside.getByText('Rekomendasi Fasilitas')).toBeVisible();
      await expect(aside.getByText('Bank Sampah')).toBeVisible();
      await expect(aside.getByText('Harga Acuan')).toBeVisible();
      await expect(aside.getByText('Transaksi')).toHaveCount(0);
      await expect(aside.getByText('Email Notifikasi')).toHaveCount(0);
      await expect(aside.getByText('Audit Log')).toHaveCount(0);
      await expect(aside.getByText('Pencegahan Kebakaran')).toHaveCount(0);
      await expect(aside.getByText('Tabungan Sampah')).toHaveCount(0);
    });
  } finally {
    await managerContext.close();
    await nasabahContext.close();
    await moduleAdminContext.close();
  }
});

test('nasabah tidak melihat estimasi pada alur deteksi dan pemilahan', async ({ browser }) => {
  const nasabahContext = await browser.newContext();
  const detection = {
    id: '22222222-2222-4222-8222-222222222222',
    detected_at: '2026-11-26T10:00:00.000Z',
    detection_status: 'completed',
    detected_count: 1,
    notes: [],
    annotated_image_url: null,
    items: [
      {
        id: 1,
        waste_class_id: '5',
        class_code: 'ldpe_containers',
        display_name: 'Botol Plastik PET',
        category: 'Plastik',
        confidence: 0.92,
        needs_review: false,
        actual_weight_kg: null,
      },
    ],
  };

  try {
    const nasabahPage = await nasabahContext.newPage();
    await login(nasabahPage, state.nasabah.phone, state.nasabah.password, /\/nasabah$/);

    await nasabahPage.route('**/api/v1/detections', async (route) => {
      if (route.request().method() !== 'POST') {
        return route.continue();
      }
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: detection }),
      });
    });

    await nasabahPage.goto('/deteksi');
    await nasabahPage.locator('input[type="file"]').first().setInputFiles({
      name: 'sampah.png',
      mimeType: 'image/png',
      buffer: PNG_1X1,
    });
    await nasabahPage.getByRole('button', { name: 'Deteksi sekarang' }).click();

    await expect(nasabahPage.getByRole('heading', { name: 'Rekomendasi pemilahan' })).toBeVisible();
    await expect(nasabahPage.getByRole('heading', { name: 'Estimasi nilai sampah' })).toHaveCount(0);
    await expect(nasabahPage.getByRole('link', { name: 'Estimasi nilai' })).toHaveCount(0);
    await expect(nasabahPage.getByRole('link', { name: 'Estimasi', exact: true })).toHaveCount(0);

    await nasabahPage.goto('/pemilahan');
    await expect(nasabahPage.getByRole('heading', { name: 'Rekomendasi Pemilahan' })).toBeVisible();
    await expect(nasabahPage.getByRole('link', { name: 'Estimasi nilai' })).toHaveCount(0);
  } finally {
    await nasabahContext.close();
  }
});




