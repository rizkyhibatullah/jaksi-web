const STATUS_LABELS = {
  pending: 'Menunggu',
  fulfilled: 'Disetujui',
  rejected: 'Ditolak',
};

const STATUS_TONES = {
  pending: 'warn',
  fulfilled: 'eco',
  rejected: 'danger',
};

export function redemptionStatusLabel(status) {
  return STATUS_LABELS[status] ?? status ?? '-';
}

export function redemptionStatusTone(status) {
  return STATUS_TONES[status] ?? 'muted';
}
