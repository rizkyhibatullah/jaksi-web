export const EMAIL_OUTBOX_STATUS = {
  PENDING: 'pending',
  SENDING: 'sending',
  SENT: 'sent',
  FAILED: 'failed',
};

export const EMAIL_OUTBOX_STATUS_VALUES = Object.values(EMAIL_OUTBOX_STATUS);

export const NOTIFICATION_TYPE = {
  DEPOSIT_CREATED: 'deposit_created',
  DEPOSIT_VOIDED: 'deposit_voided',
  WITHDRAWAL_REQUESTED: 'withdrawal_requested',
  WITHDRAWAL_PAID: 'withdrawal_paid',
  WITHDRAWAL_REJECTED: 'withdrawal_rejected',
  WITHDRAWAL_CANCELLED: 'withdrawal_cancelled',
  WITHDRAWAL_REVERSED: 'withdrawal_reversed',
  WASTE_PRICE_UPDATED: 'waste_price_updated',
  REWARD_REDEEMED: 'reward_redeemed',
  REWARD_FULFILLED: 'reward_fulfilled',
  REWARD_REJECTED: 'reward_rejected',
  POINT_CONVERSION_REQUESTED: 'point_conversion_requested',
  POINT_CONVERSION_FULFILLED: 'point_conversion_fulfilled',
  POINT_CONVERSION_REJECTED: 'point_conversion_rejected',
};
