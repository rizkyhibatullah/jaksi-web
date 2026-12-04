const RUPIAH_FORMATTER = new Intl.NumberFormat('id-ID');

export function formatRupiah(amount) {
  return `Rp${RUPIAH_FORMATTER.format(Number(amount))}`;
}
