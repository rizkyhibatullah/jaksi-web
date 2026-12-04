export const REPORT_DATE_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
});

export const DEPOSIT_STATUS_LABELS = {
  posted: 'Berlaku',
  voided: 'Dibatalkan',
};

export const WITHDRAWAL_STATUS_LABELS = {
  pending: 'Menunggu',
  paid: 'Dibayar',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
  reversed: 'Dikoreksi',
};

export function formatReportDate(value) {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : REPORT_DATE_FORMATTER.format(date);
}
