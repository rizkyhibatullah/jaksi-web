export const DEPOSIT_CONDITIONS = {
  CLEAN: 'clean',
  MIXED: 'mixed',
  CONTAMINATED: 'contaminated',
};

export const DEPOSIT_CONDITION_VALUES = Object.values(DEPOSIT_CONDITIONS);

export const DEPOSIT_CONDITION_LABELS = {
  [DEPOSIT_CONDITIONS.CLEAN]: 'bersih',
  [DEPOSIT_CONDITIONS.MIXED]: 'campur',
  [DEPOSIT_CONDITIONS.CONTAMINATED]: 'kotor',
};

export const WITHDRAWAL_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  REVERSED: 'reversed',
};

export const WITHDRAWAL_STATUS_VALUES = Object.values(WITHDRAWAL_STATUS);

export const BALANCE_ENTRY_TYPE = {
  DEPOSIT: 'deposit',
  DEPOSIT_REVERSAL: 'deposit_reversal',
  WITHDRAWAL: 'withdrawal',
  WITHDRAWAL_REFUND: 'withdrawal_refund',
  WITHDRAWAL_REVERSAL: 'withdrawal_reversal',
  POINT_CONVERSION: 'point_conversion',
};

export const DEPOSIT_STATUS = {
  POSTED: 'posted',
  VOIDED: 'voided',
};
