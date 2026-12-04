import { HttpError, validationError } from '../utils/httpError.js';
import { resolveWithdrawalProof } from '../utils/fileStorage.js';
import { rowsToCsv } from '../utils/csv.js';
import {
  DEPOSIT_STATUS_LABELS,
  WITHDRAWAL_STATUS_LABELS,
  formatReportDate,
} from '../utils/reportFormat.js';
import * as transactionsRepository from '../repositories/transactions.repository.js';
import {
  serializeDeposit,
  serializeWithdrawal,
} from './transactions.service.js';

const MAX_PAGE_SIZE = 100;

function pagination(page, limit) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(limit) || 20));
  return { page: safePage, limit: safeLimit, offset: (safePage - 1) * safeLimit };
}

function validateDateRange(dateFrom, dateTo) {
  if (dateFrom && dateTo && new Date(dateFrom) > new Date(dateTo)) {
    throw validationError([
      { field: 'date_to', message: 'Tanggal akhir tidak boleh lebih awal dari tanggal mulai.' },
    ]);
  }
}

export async function listAdminDeposits(filters) {
  validateDateRange(filters.date_from, filters.date_to);
  const paging = pagination(filters.page, filters.limit);
  const { total, rows } = await transactionsRepository.listDeposits({
    unitId: filters.unit_id,
    nasabahUserId: filters.nasabah_id,
    dateFrom: filters.date_from,
    dateTo: filters.date_to,
    limit: paging.limit,
    offset: paging.offset,
  });
  return {
    rows: rows.map(serializeDeposit),
    meta: { page: paging.page, limit: paging.limit, total },
  };
}

export async function getAdminDeposit(id) {
  const deposit = await transactionsRepository.findDepositWithItems(id);
  if (!deposit) {
    throw new HttpError(404, 'NOT_FOUND', 'Setoran tidak ditemukan.');
  }
  return serializeDeposit(deposit);
}

export async function listAdminWithdrawals(filters) {
  validateDateRange(filters.date_from, filters.date_to);
  const paging = pagination(filters.page, filters.limit);
  const { total, rows } = await transactionsRepository.listWithdrawals({
    unitId: filters.unit_id,
    nasabahUserId: filters.nasabah_id,
    status: filters.status,
    dateFrom: filters.date_from,
    dateTo: filters.date_to,
    limit: paging.limit,
    offset: paging.offset,
  });
  return {
    rows: rows.map(serializeWithdrawal),
    meta: { page: paging.page, limit: paging.limit, total },
  };
}

export async function getAdminWithdrawal(id) {
  const withdrawal = await transactionsRepository.findWithdrawalById(id);
  if (!withdrawal) {
    throw new HttpError(404, 'NOT_FOUND', 'Pencairan tidak ditemukan.');
  }
  return serializeWithdrawal(withdrawal);
}

export async function getAdminWithdrawalProofPath(id) {
  const withdrawal = await transactionsRepository.findWithdrawalById(id);
  if (!withdrawal || !withdrawal.proof_path) {
    throw new HttpError(404, 'NOT_FOUND', 'Bukti transfer tidak ditemukan.');
  }
  return resolveWithdrawalProof(withdrawal.proof_path);
}

export async function getAdminTransactionSummary({ unitId, dateFrom, dateTo }) {
  validateDateRange(dateFrom, dateTo);

  const [deposits, withdrawals, nasabahRows, unitRows] = await Promise.all([
    transactionsRepository.getDepositReportSummary({ unitId, dateFrom, dateTo }),
    transactionsRepository.getWithdrawalReportSummary({ unitId, dateFrom, dateTo }),
    transactionsRepository.getNasabahReport({ unitId, dateFrom, dateTo }),
    transactionsRepository.getUnitReportRows({ unitId, dateFrom, dateTo }),
  ]);

  const totalBalance = nasabahRows.reduce(
    (total, row) => total + Number(row.balance),
    0,
  );

  return {
    summary: {
      scope: unitId ? 'unit' : 'all',
      unit_id: unitId ?? null,
      date_from: dateFrom ?? null,
      date_to: dateTo ?? null,
      deposit_count: deposits.deposit_count,
      deposit_amount: Number(deposits.deposit_amount),
      deposit_weight_kg: Number(deposits.deposit_weight),
      voided_deposit_count: deposits.voided_deposit_count,
      voided_deposit_amount: Number(deposits.voided_deposit_amount),
      paid_withdrawal_count: withdrawals.paid_withdrawal_count,
      paid_withdrawal_amount: Number(withdrawals.paid_withdrawal_amount),
      pending_withdrawal_count: withdrawals.pending_withdrawal_count,
      pending_withdrawal_amount: Number(withdrawals.pending_withdrawal_amount),
      rejected_withdrawal_count: withdrawals.rejected_withdrawal_count,
      cancelled_withdrawal_count: withdrawals.cancelled_withdrawal_count,
      reversed_withdrawal_count: withdrawals.reversed_withdrawal_count,
      reversed_withdrawal_amount: Number(withdrawals.reversed_withdrawal_amount),
      nasabah_count: nasabahRows.length,
      unit_count: unitRows.length,
      total_balance: totalBalance,
    },
    units: unitRows.map((row) => ({
      id: Number(row.id),
      code: row.code,
      name: row.name,
      district: row.district,
      subdistrict: row.subdistrict,
      deposit_count: row.deposit_count,
      deposit_amount: Number(row.deposit_amount),
      deposit_weight_kg: Number(row.deposit_weight),
      voided_deposit_count: row.voided_deposit_count,
      paid_withdrawal_count: row.paid_withdrawal_count,
      paid_withdrawal_amount: Number(row.paid_withdrawal_amount),
      pending_withdrawal_count: row.pending_withdrawal_count,
      pending_withdrawal_amount: Number(row.pending_withdrawal_amount),
      nasabah_count: row.nasabah_count,
      total_balance: Number(row.total_balance),
    })),
  };
}

export async function exportAdminTransactionReport({ type, unitId, dateFrom, dateTo }) {
  validateDateRange(dateFrom, dateTo);

  const scope = unitId ?? 'semua';
  const suffix = `${dateFrom ?? 'awal'}-${dateTo ?? 'akhir'}`;

  if (type === 'deposits') {
    const rows = await transactionsRepository.listDepositReportRows({
      unitId: unitId ?? null,
      dateFrom,
      dateTo,
    });
    return {
      filename: `pengawasan-setoran-${scope}-${suffix}.csv`,
      csv: rowsToCsv(
        [
          { key: 'tanggal', label: 'Tanggal' },
          { key: 'unit', label: 'Unit' },
          { key: 'kode_unit', label: 'Kode Unit' },
          { key: 'nasabah', label: 'Nasabah' },
          { key: 'telepon', label: 'Telepon' },
          { key: 'status', label: 'Status' },
          { key: 'berat_kg', label: 'Berat (kg)' },
          { key: 'total_rupiah', label: 'Total (Rp)' },
          { key: 'catatan', label: 'Catatan' },
          { key: 'alasan_pembatalan', label: 'Alasan Pembatalan' },
        ],
        rows.map((row) => ({
          tanggal: formatReportDate(row.deposited_at),
          unit: row.unit_name,
          kode_unit: row.unit_code,
          nasabah: row.nasabah_name,
          telepon: row.nasabah_phone,
          status: DEPOSIT_STATUS_LABELS[row.status] ?? row.status,
          berat_kg: row.total_weight_kg,
          total_rupiah: row.total_amount,
          catatan: row.note,
          alasan_pembatalan: row.void_reason,
        })),
      ),
    };
  }

  if (type === 'withdrawals') {
    const rows = await transactionsRepository.listWithdrawalReportRows({
      unitId: unitId ?? null,
      dateFrom,
      dateTo,
    });
    return {
      filename: `pengawasan-pencairan-${scope}-${suffix}.csv`,
      csv: rowsToCsv(
        [
          { key: 'tanggal', label: 'Tanggal Pengajuan' },
          { key: 'unit', label: 'Unit' },
          { key: 'kode_unit', label: 'Kode Unit' },
          { key: 'nasabah', label: 'Nasabah' },
          { key: 'telepon', label: 'Telepon' },
          { key: 'bank', label: 'Bank' },
          { key: 'nomor_rekening', label: 'Nomor Rekening' },
          { key: 'pemilik', label: 'Pemilik Rekening' },
          { key: 'jumlah_rupiah', label: 'Jumlah (Rp)' },
          { key: 'status', label: 'Status' },
          { key: 'diproses_pada', label: 'Diproses Pada' },
          { key: 'alasan_penolakan', label: 'Alasan Penolakan' },
          { key: 'alasan_koreksi', label: 'Alasan Koreksi' },
          { key: 'bukti', label: 'Bukti Transfer' },
        ],
        rows.map((row) => ({
          tanggal: formatReportDate(row.requested_at),
          unit: row.unit_name,
          kode_unit: row.unit_code,
          nasabah: row.nasabah_name,
          telepon: row.nasabah_phone,
          bank: row.bank_name,
          nomor_rekening: row.account_number,
          pemilik: row.account_holder,
          jumlah_rupiah: row.amount,
          status: WITHDRAWAL_STATUS_LABELS[row.status] ?? row.status,
          diproses_pada: formatReportDate(row.processed_at),
          alasan_penolakan: row.rejection_reason,
          alasan_koreksi: row.reversal_reason,
          bukti: row.proof_available ? 'Ada' : 'Tidak',
        })),
      ),
    };
  }

  if (type === 'summary') {
    const rows = await transactionsRepository.getUnitReportRows({
      unitId: unitId ?? null,
      dateFrom,
      dateTo,
    });
    return {
      filename: `pengawasan-rekap-unit-${scope}-${suffix}.csv`,
      csv: rowsToCsv(
        [
          { key: 'unit', label: 'Unit' },
          { key: 'kode_unit', label: 'Kode Unit' },
          { key: 'kecamatan', label: 'Kecamatan' },
          { key: 'kelurahan', label: 'Kelurahan' },
          { key: 'nasabah', label: 'Nasabah' },
          { key: 'setoran_count', label: 'Setoran' },
          { key: 'setoran_berat', label: 'Berat Setoran (kg)' },
          { key: 'setoran_amount', label: 'Nilai Setoran (Rp)' },
          { key: 'voided_count', label: 'Setoran Dibatalkan' },
          { key: 'pencairan_count', label: 'Pencairan Dibayar' },
          { key: 'pencairan_amount', label: 'Nilai Pencairan Dibayar (Rp)' },
          { key: 'pending_count', label: 'Pencairan Menunggu' },
          { key: 'pending_amount', label: 'Nilai Menunggu (Rp)' },
          { key: 'saldo', label: 'Saldo (Rp)' },
        ],
        rows.map((row) => ({
          unit: row.name,
          kode_unit: row.code,
          kecamatan: row.district,
          kelurahan: row.subdistrict,
          nasabah: row.nasabah_count,
          setoran_count: row.deposit_count,
          setoran_berat: row.deposit_weight,
          setoran_amount: row.deposit_amount,
          voided_count: row.voided_deposit_count,
          pencairan_count: row.paid_withdrawal_count,
          pencairan_amount: row.paid_withdrawal_amount,
          pending_count: row.pending_withdrawal_count,
          pending_amount: row.pending_withdrawal_amount,
          saldo: row.total_balance,
        })),
      ),
    };
  }

  throw validationError([
    { field: 'type', message: 'type harus deposits, withdrawals, atau summary.' },
  ]);
}
