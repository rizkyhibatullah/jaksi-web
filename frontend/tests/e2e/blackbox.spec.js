import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRANSACTIONS_STATE_PATH, REWARDS_STATE_PATH } from './state.js';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../backend');
const API = '/api/v1';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64',
);
const PDF_FILE = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');

test.describe.configure({ mode: 'serial' });

let tx;
let rwd;
let unique;
let pendingPhone;
let checkoutUserId;
let checkoutPassword = 'TempPass123';
let depositId;
let pendingWithdrawalId;

function runBackendScript(script, statePath, label) {
  const result = spawnSync(process.execPath, [script], {
    cwd: backendDir,
    env: { ...process.env, TEST_STATE_PATH: statePath },
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(`${label}\n${result.stdout ?? ''}\n${result.stderr ?? ''}`);
  }
}

function phoneFromOffset(offset) {
  return `08${String(unique + offset).slice(-10)}`;
}

function nikFromOffset(offset) {
  return `3271${String(unique + offset).slice(-12)}`;
}

async function newSession(browser, identifier, password) {
  const context = await browser.newContext();
  const response = await context.request.post(`${API}/auth/login`, {
    data: { identifier, password },
  });
  expect(response.status(), `login ${identifier}`).toBe(200);
  return context;
}

async function expectApiError(response, status, code) {
  expect(response.status()).toBe(status);
  const body = await response.json();
  expect(body.error?.code, JSON.stringify(body)).toBe(code);
  return body.error;
}

function detailsText(error) {
  const details = Array.isArray(error.details) ? error.details : [];
  return details.map((item) => item.message).join(' ');
}

test.beforeAll(() => {
  runBackendScript(
    'tests/e2e-transactions-fixtures.js',
    TRANSACTIONS_STATE_PATH,
    'Gagal menyiapkan transaksi E2E black box.',
  );
  runBackendScript(
    'tests/e2e-rewards-fixtures.js',
    REWARDS_STATE_PATH,
    'Gagal menyiapkan reward E2E black box.',
  );

  tx = JSON.parse(readFileSync(TRANSACTIONS_STATE_PATH, 'utf8'));
  rwd = JSON.parse(readFileSync(REWARDS_STATE_PATH, 'utf8'));
  unique = Date.now();
});

test.afterAll(() => {
  runBackendScript(
    'tests/e2e-rewards-cleanup.js',
    REWARDS_STATE_PATH,
    'Gagal membersihkan reward E2E black box.',
  );
  runBackendScript(
    'tests/e2e-transactions-cleanup.js',
    TRANSACTIONS_STATE_PATH,
    'Gagal membersihkan transaksi E2E black box.',
  );
});

test('BB-AUTH: registrasi, login, dan status nasabah pending', async ({ browser }) => {
  const context = await browser.newContext();
  const request = context.request;
  const validPayload = {
    display_name: 'Nasabah Black Box',
    nik: nikFromOffset(0),
    phone: phoneFromOffset(0),
    password: 'Password123',
    unit_id: tx.unit.id,
  };
  pendingPhone = validPayload.phone;

  try {
    await test.step('BB-AUTH-01 registrasi valid → 201', async () => {
      const response = await request.post(`${API}/auth/register`, { data: validPayload });
      expect(response.status()).toBe(201);
    });

    await test.step('BB-AUTH-02 NIK 15 digit → 400', async () => {
      const response = await request.post(`${API}/auth/register`, {
        data: { ...validPayload, nik: validPayload.nik.slice(0, 15), phone: phoneFromOffset(1) },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('NIK');
    });

    await test.step('BB-AUTH-03 NIK 17 digit → 400', async () => {
      const response = await request.post(`${API}/auth/register`, {
        data: { ...validPayload, nik: `${validPayload.nik}9`, phone: phoneFromOffset(2) },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('NIK');
    });

    await test.step('BB-AUTH-04 nomor HP tidak valid → 400', async () => {
      const response = await request.post(`${API}/auth/register`, {
        data: { ...validPayload, nik: nikFromOffset(3), phone: '12345' },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('nomor HP');
    });

    await test.step('BB-AUTH-05 password 7 karakter → 400', async () => {
      const response = await request.post(`${API}/auth/register`, {
        data: {
          ...validPayload,
          nik: nikFromOffset(4),
          phone: phoneFromOffset(4),
          password: '1234567',
        },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('Password');
    });

    await test.step('BB-AUTH-07 nomor HP duplikat → 409', async () => {
      const response = await request.post(`${API}/auth/register`, {
        data: { ...validPayload, nik: nikFromOffset(5) },
      });
      const error = await expectApiError(response, 409, 'CONFLICT');
      expect(error.message).toContain('Nomor HP');
    });

    await test.step('BB-AUTH-11 login password salah → 401', async () => {
      const response = await request.post(`${API}/auth/login`, {
        data: { identifier: pendingPhone, password: 'PasswordSalah123' },
      });
      await expectApiError(response, 401, 'AUTH_INVALID');
    });

    await test.step('BB-AUTH-12 login nasabah pending: sesi boleh, fitur aktif ditolak', async () => {
      const loginResponse = await request.post(`${API}/auth/login`, {
        data: { identifier: pendingPhone, password: validPayload.password },
      });
      expect(loginResponse.status()).toBe(200);

      const meResponse = await request.get(`${API}/nasabah/me`);
      expect(meResponse.status()).toBe(200);

      const rewardResponse = await request.get(`${API}/nasabah/rewards`);
      await expectApiError(rewardResponse, 403, 'NASABAH_NOT_ACTIVE');

      const withdrawalResponse = await request.post(`${API}/nasabah/withdrawals`, {
        data: { amount: 1000 },
      });
      await expectApiError(withdrawalResponse, 403, 'NASABAH_NOT_ACTIVE');
    });

    await test.step('akses tanpa sesi ke endpoint terproteksi → 401', async () => {
      const anonymous = await browser.newContext();
      try {
        const response = await anonymous.request.get(`${API}/nasabah/me`);
        await expectApiError(response, 401, 'AUTH_REQUIRED');
      } finally {
        await anonymous.close();
      }
    });
  } finally {
    await context.close();
  }
});

test('BB-AUTH: ganti password nasabah buatan pengelola', async ({ browser }) => {
  const managerContext = await newSession(browser, tx.manager.phone, tx.manager.password);
  const nasabahContext = await browser.newContext();

  try {
    await test.step('pengelola menambah nasabah dengan password sementara', async () => {
      const response = await managerContext.request.post(`${API}/unit/nasabah`, {
        data: {
          display_name: 'Nasabah Ganti Password',
          nik: nikFromOffset(10),
          phone: phoneFromOffset(10),
          temporary_password: checkoutPassword,
        },
      });
      expect(response.status()).toBe(201);
      const body = await response.json();
      checkoutUserId = body.data.user.id;
      expect(checkoutUserId).toBeTruthy();
    });

    await test.step('login password sementara wajib ganti password', async () => {
      const response = await nasabahContext.request.post(`${API}/auth/login`, {
        data: { identifier: phoneFromOffset(10), password: checkoutPassword },
      });
      expect(response.status()).toBe(200);

      const meResponse = await nasabahContext.request.get(`${API}/nasabah/me`);
      await expectApiError(meResponse, 403, 'PASSWORD_CHANGE_REQUIRED');
    });

    await test.step('BB-AUTH-16 password lama salah → 400', async () => {
      const response = await nasabahContext.request.post(`${API}/auth/change-password`, {
        data: { current_password: 'SalahPass123', new_password: 'PasswordBaru123' },
      });
      await expectApiError(response, 400, 'AUTH_INVALID');
    });

    await test.step('BB-AUTH-17 password baru sama → 400', async () => {
      const response = await nasabahContext.request.post(`${API}/auth/change-password`, {
        data: { current_password: checkoutPassword, new_password: checkoutPassword },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('berbeda');
    });

    await test.step('BB-AUTH-15 ganti password valid → 200 dan sesi aktif', async () => {
      const response = await nasabahContext.request.post(`${API}/auth/change-password`, {
        data: { current_password: checkoutPassword, new_password: 'PasswordBaru123' },
      });
      expect(response.status()).toBe(200);

      const meResponse = await nasabahContext.request.get(`${API}/nasabah/me`);
      expect(meResponse.status()).toBe(200);
    });
  } finally {
    await managerContext.close();
    await nasabahContext.close();
  }
});

test('BB-ROLE: kontrol akses endpoint per peran', async ({ browser }) => {
  const managerContext = await newSession(browser, tx.manager.phone, tx.manager.password);
  const nasabahContext = await newSession(browser, tx.nasabah.phone, tx.nasabah.password);
  const adminContext = await newSession(browser, tx.moduleAdmin.email, tx.moduleAdmin.password);

  try {
    await test.step('nasabah tidak dapat membuka endpoint pengelola → 403', async () => {
      const response = await nasabahContext.request.get(`${API}/unit/deposits`);
      await expectApiError(response, 403, 'FORBIDDEN');
    });

    await test.step('pengelola tidak dapat membuka endpoint nasabah → 403', async () => {
      const response = await managerContext.request.get(`${API}/nasabah/me`);
      await expectApiError(response, 403, 'FORBIDDEN');
    });

    await test.step('pengelola tidak dapat membuka endpoint admin → 403', async () => {
      const response = await managerContext.request.get(`${API}/admin/audit`);
      await expectApiError(response, 403, 'FORBIDDEN');
    });

    await test.step('module admin tidak dapat membuka endpoint pengelola → 403', async () => {
      const response = await adminContext.request.get(`${API}/unit/deposits`);
      await expectApiError(response, 403, 'FORBIDDEN');
    });
  } finally {
    await managerContext.close();
    await nasabahContext.close();
    await adminContext.close();
  }
});

test('BB-MGR: isolasi data antar unit', async ({ browser }) => {
  const otherManagerContext = await newSession(
    browser,
    rwd.manager.phone,
    rwd.manager.password,
  );

  try {
    await test.step('BB-MGR-04 pengelola unit lain tidak dapat membaca nasabah → 404', async () => {
      const response = await otherManagerContext.request.get(
        `${API}/unit/nasabah/${tx.nasabah.id}`,
      );
      await expectApiError(response, 404, 'NOT_FOUND');
    });

    await test.step('BB-MGR-04 pengelola unit lain tidak dapat mencatat setoran → 404', async () => {
      const response = await otherManagerContext.request.post(`${API}/unit/deposits`, {
        data: {
          nasabah_user_id: tx.nasabah.id,
          deposited_at: '2026-11-25T00:00:00.000Z',
          items: [{ waste_class_id: tx.wasteClass.id, condition: 'clean', weight_kg: 1 }],
        },
      });
      await expectApiError(response, 404, 'NOT_FOUND');
    });
  } finally {
    await otherManagerContext.close();
  }
});

test('BB-MGR: batas validasi setoran dan setoran valid', async ({ browser }) => {
  const managerContext = await newSession(browser, tx.manager.phone, tx.manager.password);
  const baseItem = { waste_class_id: tx.wasteClass.id, condition: 'clean', weight_kg: 1 };
  const basePayload = {
    nasabah_user_id: tx.nasabah.id,
    deposited_at: '2026-11-25T00:00:00.000Z',
  };

  try {
    await test.step('BB-MGR-08 berat 0 → 400', async () => {
      const response = await managerContext.request.post(`${API}/unit/deposits`, {
        data: { ...basePayload, items: [{ ...baseItem, weight_kg: 0 }] },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('Berat');
    });

    await test.step('BB-MGR-09 berat negatif → 400', async () => {
      const response = await managerContext.request.post(`${API}/unit/deposits`, {
        data: { ...basePayload, items: [{ ...baseItem, weight_kg: -1 }] },
      });
      await expectApiError(response, 400, 'VALIDATION_ERROR');
    });

    await test.step('BB-MGR-11 lebih dari 50 item → 400', async () => {
      const response = await managerContext.request.post(`${API}/unit/deposits`, {
        data: {
          ...basePayload,
          items: Array.from({ length: 51 }, () => baseItem),
        },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('50');
    });

    await test.step('kondisi material tidak dikenal → 400', async () => {
      const response = await managerContext.request.post(`${API}/unit/deposits`, {
        data: { ...basePayload, items: [{ ...baseItem, condition: 'dirty' }] },
      });
      await expectApiError(response, 400, 'VALIDATION_ERROR');
    });

    await test.step('BB-MGR-10 setoran untuk nasabah pending → 409', async () => {
      const listResponse = await managerContext.request.get(
        `${API}/unit/nasabah?search=${encodeURIComponent(pendingPhone)}`,
      );
      expect(listResponse.status()).toBe(200);
      const listBody = await listResponse.json();
      const pendingNasabah = listBody.data.find((row) => row.phone === pendingPhone);
      expect(pendingNasabah).toBeTruthy();

      const response = await managerContext.request.post(`${API}/unit/deposits`, {
        data: { ...basePayload, nasabah_user_id: pendingNasabah.id, items: [baseItem] },
      });
      await expectApiError(response, 409, 'INVALID_STATE');
    });

    await test.step('BB-MGR-05 setoran satu item valid → 201', async () => {
      const response = await managerContext.request.post(`${API}/unit/deposits`, {
        data: { ...basePayload, items: [baseItem] },
      });
      expect(response.status()).toBe(201);
      const body = await response.json();
      depositId = body.data.deposit.id;
      expect(depositId).toBeTruthy();
    });
  } finally {
    await managerContext.close();
  }
});

test('BB-NAS: batas pencairan, pembatalan, dan pemrosesan pengelola', async ({ browser }) => {
  const nasabahContext = await newSession(browser, tx.nasabah.phone, tx.nasabah.password);
  let withdrawalId;

  try {
    await test.step('BB-NAS-08 pencairan melebihi saldo → 400', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/withdrawals`, {
        data: { amount: 2001 },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(error.message).toContain('Saldo tidak mencukupi');
    });

    await test.step('BB-NAS-09 pencairan nominal 0 → 400', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/withdrawals`, {
        data: { amount: 0 },
      });
      await expectApiError(response, 400, 'VALIDATION_ERROR');
    });

    await test.step('BB-NAS-10 pencairan tanpa rekening → 400', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/withdrawals`, {
        data: { amount: 1 },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('rekening');
    });

    await test.step('BB-NAS-04 nomor rekening 4 digit → 400', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/bank-accounts`, {
        data: { bank_name: 'Bank Uji', account_number: '1234', account_holder: 'Nasabah Uji' },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('5 sampai 32');
    });

    await test.step('BB-NAS-03 tambah rekening valid → 201', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/bank-accounts`, {
        data: { bank_name: 'Bank Uji', account_number: '1234567890', account_holder: 'Nasabah Uji' },
      });
      expect(response.status()).toBe(201);
    });

    await test.step('BB-NAS-07 pengajuan pencairan valid → 201', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/withdrawals`, {
        data: { amount: 1000 },
      });
      expect(response.status()).toBe(201);
      const body = await response.json();
      withdrawalId = body.data.withdrawal.id;
      expect(withdrawalId).toBeTruthy();
    });

    await test.step('BB-NAS-11 pengajuan pending kedua → 409', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/withdrawals`, {
        data: { amount: 500 },
      });
      await expectApiError(response, 409, 'CONFLICT');
    });

    await test.step('BB-NAS-12 batalkan pengajuan → saldo kembali', async () => {
      const response = await nasabahContext.request.post(
        `${API}/nasabah/withdrawals/${withdrawalId}/cancel`,
      );
      expect(response.status()).toBe(200);

      const meResponse = await nasabahContext.request.get(`${API}/nasabah/me`);
      const body = await meResponse.json();
      expect(Number(body.data.profile.balance)).toBe(2000);
    });

    await test.step('pengajuan ulang untuk uji pemrosesan pengelola', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/withdrawals`, {
        data: { amount: 500 },
      });
      expect(response.status()).toBe(201);
      const body = await response.json();
      pendingWithdrawalId = body.data.withdrawal.id;
      expect(pendingWithdrawalId).toBeTruthy();
    });

    await test.step('BB-MGR-24 pengelola unit lain tidak dapat memproses pencairan → 404', async () => {
      const otherManagerContext = await newSession(
        browser,
        rwd.manager.phone,
        rwd.manager.password,
      );
      try {
        const response = await otherManagerContext.request.post(
          `${API}/unit/withdrawals/${pendingWithdrawalId}/reject`,
          { data: { reason: 'Uji isolasi unit' } },
        );
        await expectApiError(response, 404, 'NOT_FOUND');
      } finally {
        await otherManagerContext.close();
      }
    });

    const managerContext = await newSession(browser, tx.manager.phone, tx.manager.password);

    try {
      await test.step('BB-MGR-21 bukti PDF ditolak → 415, tetap pending', async () => {
        const response = await managerContext.request.post(
          `${API}/unit/withdrawals/${pendingWithdrawalId}/pay`,
          {
            multipart: {
              proof: { name: 'bukti.pdf', mimeType: 'application/pdf', buffer: PDF_FILE },
            },
          },
        );
        await expectApiError(response, 415, 'UNSUPPORTED_IMAGE_TYPE');

        const detailResponse = await managerContext.request.get(
          `${API}/unit/withdrawals/${pendingWithdrawalId}`,
        );
        expect(detailResponse.status()).toBe(200);
        const body = await detailResponse.json();
        expect(body.data.withdrawal.status).toBe('pending');
      });

      await test.step('BB-MGR-22 alasan penolakan 2 karakter → 400', async () => {
        const response = await managerContext.request.post(
          `${API}/unit/withdrawals/${pendingWithdrawalId}/reject`,
          { data: { reason: 'ab' } },
        );
        await expectApiError(response, 400, 'VALIDATION_ERROR');
      });

      await test.step('BB-MGR-22 tolak pencairan valid → refund saldo', async () => {
        const response = await managerContext.request.post(
          `${API}/unit/withdrawals/${pendingWithdrawalId}/reject`,
          { data: { reason: 'Data rekening tidak valid' } },
        );
        expect(response.status()).toBe(200);

        const meResponse = await nasabahContext.request.get(`${API}/nasabah/me`);
        const body = await meResponse.json();
        expect(Number(body.data.profile.balance)).toBe(2000);
      });

      await test.step('pembayaran ulang setelah ditolak → 409', async () => {
        const response = await managerContext.request.post(
          `${API}/unit/withdrawals/${pendingWithdrawalId}/pay`,
          { multipart: { proof: { name: 'bukti.png', mimeType: 'image/png', buffer: PNG_1X1 } } },
        );
        await expectApiError(response, 409, 'INVALID_STATE');
      });
    } finally {
      await managerContext.close();
    }
  } finally {
    await nasabahContext.close();
  }
});

test('BB-MGR: validasi void setoran', async ({ browser }) => {
  const managerContext = await newSession(browser, tx.manager.phone, tx.manager.password);

  try {
    await test.step('BB-MGR-17 alasan 2 karakter → 400', async () => {
      const response = await managerContext.request.post(
        `${API}/unit/deposits/${depositId}/void`,
        { data: { reason: 'ab' } },
      );
      await expectApiError(response, 400, 'VALIDATION_ERROR');
    });

    await test.step('BB-MGR-16 void valid → 200', async () => {
      const response = await managerContext.request.post(
        `${API}/unit/deposits/${depositId}/void`,
        { data: { reason: 'Kesalahan input berat setoran' } },
      );
      expect(response.status()).toBe(200);
    });

    await test.step('void kedua pada setoran yang sama → 409', async () => {
      const response = await managerContext.request.post(
        `${API}/unit/deposits/${depositId}/void`,
        { data: { reason: 'Percobaan void ulang' } },
      );
      await expectApiError(response, 409, 'INVALID_STATE');
    });

    await test.step('saldo nasabah kembali 0 setelah void', async () => {
      const nasabahContext = await newSession(
        browser,
        tx.nasabah.phone,
        tx.nasabah.password,
      );
      try {
        const response = await nasabahContext.request.get(`${API}/nasabah/me`);
        const body = await response.json();
        expect(Number(body.data.profile.balance)).toBe(0);
      } finally {
        await nasabahContext.close();
      }
    });
  } finally {
    await managerContext.close();
  }
});

test('BB-NAS: batas penukaran reward', async ({ browser }) => {
  const adminContext = await newSession(browser, rwd.moduleAdmin.email, rwd.moduleAdmin.password);
  const nasabahContext = await newSession(browser, rwd.nasabah.phone, rwd.nasabah.password);
  const stamp = unique;

  try {
    let activeRewardId;
    let inactiveRewardId;
    let emptyRewardId;

    await test.step('reward aktif dibuat → 201', async () => {
      const response = await adminContext.request.post(`${API}/admin/rewards`, {
        data: { name: `BB Reward Aktif ${stamp}`, points_cost: 10, stock: 2 },
      });
      expect(response.status()).toBe(201);
      const body = await response.json();
      activeRewardId = body.data.reward.id;
    });

    await test.step('nama reward duplikat → 409', async () => {
      const response = await adminContext.request.post(`${API}/admin/rewards`, {
        data: { name: `BB Reward Aktif ${stamp}`, points_cost: 10, stock: 2 },
      });
      await expectApiError(response, 409, 'CONFLICT');
    });

    await test.step('biaya poin 0 → 400', async () => {
      const response = await adminContext.request.post(`${API}/admin/rewards`, {
        data: { name: `BB Reward Nol ${stamp}`, points_cost: 0 },
      });
      await expectApiError(response, 400, 'VALIDATION_ERROR');
    });

    await test.step('reward nonaktif dan stok 0 dibuat → 201', async () => {
      const inactiveResponse = await adminContext.request.post(`${API}/admin/rewards`, {
        data: { name: `BB Reward Nonaktif ${stamp}`, points_cost: 1, stock: 5, is_active: false },
      });
      expect(inactiveResponse.status()).toBe(201);
      inactiveRewardId = (await inactiveResponse.json()).data.reward.id;

      const emptyResponse = await adminContext.request.post(`${API}/admin/rewards`, {
        data: { name: `BB Reward Kosong ${stamp}`, points_cost: 1, stock: 0 },
      });
      expect(emptyResponse.status()).toBe(201);
      emptyRewardId = (await emptyResponse.json()).data.reward.id;
    });

    await test.step('BB-NAS-16 tukar reward nonaktif → 409', async () => {
      const response = await nasabahContext.request.post(
        `${API}/nasabah/rewards/${inactiveRewardId}/redeem`,
        { data: {} },
      );
      await expectApiError(response, 409, 'REWARD_INACTIVE');
    });

    await test.step('BB-NAS-15 tukar reward stok habit → 409', async () => {
      const response = await nasabahContext.request.post(
        `${API}/nasabah/rewards/${emptyRewardId}/redeem`,
        { data: {} },
      );
      await expectApiError(response, 409, 'OUT_OF_STOCK');
    });

    await test.step('BB-NAS-14 tukar reward dengan poin kurang → 409', async () => {
      const response = await nasabahContext.request.post(
        `${API}/nasabah/rewards/${activeRewardId}/redeem`,
        { data: {} },
      );
      await expectApiError(response, 409, 'INSUFFICIENT_POINTS');
    });
  } finally {
    await adminContext.close();
    await nasabahContext.close();
  }
});

test('BB-NAS: batas konversi poin', async ({ browser }) => {
  const adminContext = await newSession(browser, rwd.moduleAdmin.email, rwd.moduleAdmin.password);
  const nasabahContext = await newSession(browser, rwd.nasabah.phone, rwd.nasabah.password);

  try {
    await test.step('konversi dinonaktifkan → 409', async () => {
      const disableResponse = await adminContext.request.patch(
        `${API}/admin/points/conversion-settings`,
        { data: { is_enabled: false } },
      );
      expect(disableResponse.status()).toBe(200);

      const response = await nasabahContext.request.post(`${API}/nasabah/points/conversions`, {
        data: { points: 100 },
      });
      await expectApiError(response, 409, 'CONVERSION_DISABLED');
    });

    await test.step('pengaturan batas konversi diaktifkan → 200', async () => {
      const response = await adminContext.request.patch(
        `${API}/admin/points/conversion-settings`,
        {
          data: {
            is_enabled: true,
            rupiah_per_point: 10,
            min_points: 100,
            max_points_per_request: 500,
          },
        },
      );
      expect(response.status()).toBe(200);
    });

    await test.step('BB-NAS-18 poin di bawah minimum → 400', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/points/conversions`, {
        data: { points: 99 },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('Minimum konversi 100');
    });

    await test.step('BB-NAS-19 poin di atas maksimum → 400', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/points/conversions`, {
        data: { points: 501 },
      });
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('Maksimum konversi 500');
    });

    await test.step('poin dalam rentang tetapi saldo poin kurang → 409', async () => {
      const response = await nasabahContext.request.post(`${API}/nasabah/points/conversions`, {
        data: { points: 100 },
      });
      await expectApiError(response, 409, 'INSUFFICIENT_POINTS');
    });

    await test.step('maksimum lebih kecil dari minimum → 400', async () => {
      const response = await adminContext.request.patch(
        `${API}/admin/points/conversion-settings`,
        { data: { max_points_per_request: 50 } },
      );
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('Maksimum poin harus lebih besar');
    });
  } finally {
    await adminContext.close();
    await nasabahContext.close();
  }
});

test('BB-ADM: batas harga acuan append-only', async ({ browser }) => {
  const adminContext = await newSession(browser, tx.moduleAdmin.email, tx.moduleAdmin.password);

  try {
    await test.step('BB-ADM-06 kombinasi tanggal duplikat → 409', async () => {
      const response = await adminContext.request.post(`${API}/admin/waste-prices`, {
        data: {
          waste_class_id: tx.wasteClass.id,
          condition: 'clean',
          price: 3000,
          effective_from: '2026-11-25',
        },
      });
      await expectApiError(response, 409, 'CONFLICT');
    });

    await test.step('BB-ADM-07 harga 0 → 400', async () => {
      const response = await adminContext.request.post(`${API}/admin/waste-prices`, {
        data: {
          waste_class_id: tx.wasteClass.id,
          condition: 'clean',
          price: 0,
          effective_from: '2030-01-01',
        },
      });
      await expectApiError(response, 400, 'VALIDATION_ERROR');
    });
  } finally {
    await adminContext.close();
  }
});

test('BB-MGR: batas impor CSV', async ({ browser }) => {
  const managerContext = await newSession(browser, tx.manager.phone, tx.manager.password);

  try {
    await test.step('BB-MGR-15 501 baris data → 400', async () => {
      const lines = ['telepon,material,berat_kg'];
      for (let index = 0; index < 501; index += 1) {
        lines.push(`${tx.nasabah.phone},${tx.wasteClass.class_code},1`);
      }

      const response = await managerContext.request.post(
        `${API}/unit/deposits/import/preview`,
        {
          multipart: {
            file: {
              name: 'setoran-501.csv',
              mimeType: 'text/csv',
              buffer: Buffer.from(lines.join('\n')),
            },
          },
        },
      );
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('Maksimal 500 baris');
    });

    await test.step('BB-MGR-14 header tidak sesuai → 400', async () => {
      const response = await managerContext.request.post(
        `${API}/unit/deposits/import/preview`,
        {
          multipart: {
            file: {
              name: 'setoran-header.csv',
              mimeType: 'text/csv',
              buffer: Buffer.from('foo,bar\n1,2'),
            },
          },
        },
      );
      const error = await expectApiError(response, 400, 'VALIDATION_ERROR');
      expect(detailsText(error)).toContain('Kolom wajib');
    });
  } finally {
    await managerContext.close();
  }
});

test('BB-UI: proteksi rute, redirect peran, dan logout', async ({ browser }) => {
  const anonymousContext = await browser.newContext();
  try {
    const page = await anonymousContext.newPage();
    await page.goto('/nasabah');
    await expect(page).toHaveURL(/\/masuk\?redirect=/);
  } finally {
    await anonymousContext.close();
  }

  const nasabahContext = await browser.newContext();
  try {
    const page = await nasabahContext.newPage();
    await page.goto('/masuk');
    await page.getByLabel('Email atau nomor HP').fill(tx.nasabah.phone);
    await page.getByLabel('Password').fill(tx.nasabah.password);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page).toHaveURL(/\/nasabah$/);

    await page.goto('/admin/pengguna');
    await expect(page).toHaveURL(/\/nasabah$/);
  } finally {
    await nasabahContext.close();
  }

  const managerContext = await browser.newContext();
  try {
    const page = await managerContext.newPage();
    await page.goto('/masuk');
    await page.getByLabel('Email atau nomor HP').fill(tx.manager.phone);
    await page.getByLabel('Password').fill(tx.manager.password);
    await page.getByRole('button', { name: 'Masuk' }).click();
    await expect(page).toHaveURL(/\/pengelola$/);

    await page.goto('/admin/audit');
    await expect(page).toHaveURL(/\/pengelola$/);

    await page.getByRole('button', { name: 'Keluar' }).first().click();
    await expect(page).toHaveURL(/\/masuk$/);

    await page.goto('/pengelola');
    await expect(page).toHaveURL(/\/masuk\?redirect=/);
  } finally {
    await managerContext.close();
  }
});
