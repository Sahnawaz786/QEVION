export function formatRupees(paise: number) {
  return `₹${(paise / 100).toFixed(2)}`;
}

export function parseRupeesInput(value: string) {
  const cleaned = value.trim().replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  const amount = Number(cleaned);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return amount;
}
