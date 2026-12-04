export const POINTS_MARGIN_DIVISOR = 1000;
export const POINTS_RULE_LABEL = `1 poin per Rp${POINTS_MARGIN_DIVISOR.toLocaleString('id-ID')} margin`;

export function calculatePoints(totalMargin) {
  if (totalMargin === null || totalMargin === undefined) {
    return 0;
  }
  const margin = Number(totalMargin);
  if (!Number.isFinite(margin) || margin <= 0) {
    return 0;
  }
  return Math.floor(margin / POINTS_MARGIN_DIVISOR);
}
