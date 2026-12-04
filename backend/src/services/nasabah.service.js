import { HttpError } from '../utils/httpError.js';
import { withTransaction } from '../database/transaction.js';
import * as adminRepository from '../repositories/admin.repository.js';
import * as nasabahRepository from '../repositories/nasabah.repository.js';
import * as pointsRepository from '../repositories/points.repository.js';
import { summarizeUser } from './auth.service.js';
import { resolveLevel } from './levels.service.js';
import { POINTS_RULE_LABEL } from './points.service.js';

export async function getDashboard(userId) {
  const user = await adminRepository.findById(userId);
  if (!user) {
    throw new HttpError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  }
  const profile = await nasabahRepository.findProfileByUserId(userId);
  if (!profile) {
    throw new HttpError(404, 'NOT_FOUND', 'Profil nasabah tidak ditemukan.');
  }
  const [bankAccounts, depositSummary, pointBalance] = await Promise.all([
    nasabahRepository.listBankAccounts(userId),
    nasabahRepository.sumPostedDepositsByUser(userId),
    pointsRepository.findPointBalance(userId),
  ]);
  return {
    user: summarizeUser(user, profile),
    profile,
    bank_accounts: bankAccounts,
    level: resolveLevel(depositSummary.total_amount, depositSummary.deposit_count),
    points: {
      total: pointBalance.available,
      earned: pointBalance.earned,
      spent: pointBalance.spent,
      margin_total:
        depositSummary.total_margin === null ? null : Number(depositSummary.total_margin),
      margin_deposit_count: Number(depositSummary.margin_deposit_count ?? 0),
      rule: POINTS_RULE_LABEL,
    },
  };
}

export async function getDepositGrowth(userId, months) {
  const parsedMonths = Number.parseInt(months, 10);
  const safeMonths = Number.isInteger(parsedMonths)
    ? Math.min(24, Math.max(1, parsedMonths))
    : 12;
  const rows = await nasabahRepository.findMonthlyDepositGrowth(userId, safeMonths);
  return {
    months: safeMonths,
    series: rows.map((row) => ({
      month: row.month,
      total_amount: Number(row.total_amount),
      total_weight_kg: Number(row.total_weight_kg),
      deposit_count: Number(row.deposit_count),
    })),
  };
}

export async function listBankAccounts(userId) {
  return nasabahRepository.listBankAccounts(userId);
}

export async function addBankAccount(userId, payload) {
  const accountNumber = String(payload.account_number).trim();
  if (!/^\d{5,32}$/.test(accountNumber)) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Nomor rekening harus 5 sampai 32 digit angka.');
  }

  return withTransaction(async (client) => {
    const created = await nasabahRepository.createBankAccount(
      {
        userId,
        bankName: payload.bank_name,
        accountNumber,
        accountHolder: payload.account_holder,
        isPrimary: payload.is_primary ?? true,
      },
      client,
    );
    return created;
  });
}

export async function removeBankAccount(userId, id) {
  const existing = await nasabahRepository.findBankAccount(userId, id);
  if (!existing) {
    throw new HttpError(404, 'NOT_FOUND', 'Rekening tidak ditemukan.');
  }
  await nasabahRepository.deleteBankAccount(userId, id);
  return { deleted: true };
}

export async function setPrimaryBankAccount(userId, id) {
  const existing = await nasabahRepository.findBankAccount(userId, id);
  if (!existing) {
    throw new HttpError(404, 'NOT_FOUND', 'Rekening tidak ditemukan.');
  }
  return nasabahRepository.setPrimaryBankAccount(userId, id);
}
