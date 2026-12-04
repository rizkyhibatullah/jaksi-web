const LEVELS = [
  { key: 'bronze', label: 'Bronze', minAmount: 0, maxAmount: 1_000_000 },
  { key: 'silver', label: 'Silver', minAmount: 1_000_000, maxAmount: 10_000_000 },
  { key: 'gold', label: 'Gold', minAmount: 10_000_000, maxAmount: 25_000_000 },
  { key: 'platinum', label: 'Platinum', minAmount: 25_000_000, maxAmount: 50_000_000 },
  { key: 'diamond', label: 'Diamond', minAmount: 50_000_000, maxAmount: null },
];

function serializeLevel(level) {
  return {
    key: level.key,
    label: level.label,
    min_amount: level.minAmount,
    max_amount: level.maxAmount,
  };
}

export function resolveLevel(totalAmount, depositCount = 0) {
  const safeAmount = Math.max(0, Math.round(Number(totalAmount) || 0));
  const current = [...LEVELS].reverse().find((level) => safeAmount >= level.minAmount) ?? LEVELS[0];
  const next = LEVELS[LEVELS.indexOf(current) + 1] ?? null;
  const progressAmount = safeAmount - current.minAmount;
  const range = current.maxAmount === null ? null : current.maxAmount - current.minAmount;
  const progressPercentage =
    range === null ? 100 : Math.min(100, Math.round((progressAmount / range) * 10000) / 100);

  return {
    current: serializeLevel(current),
    next: next ? serializeLevel(next) : null,
    total_amount: safeAmount,
    deposit_count: Math.max(0, Math.round(Number(depositCount) || 0)),
    progress_amount: progressAmount,
    progress_percentage: progressPercentage,
    remaining_amount: next ? Math.max(0, next.minAmount - safeAmount) : 0,
  };
}
