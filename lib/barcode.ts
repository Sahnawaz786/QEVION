/** Digits only, 8–14 long. */
export function normalizeBarcode(raw: string): string | null {
  const digits = raw.trim().replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 14) return null;
  return digits;
}

function mod10Check(body: string, checkDigit: string): boolean {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const weight = (body.length - i) % 2 === 0 ? 1 : 3;
    sum += Number(body[i]) * weight;
  }
  return (10 - (sum % 10)) % 10 === Number(checkDigit);
}

/** Reject camera misreads that fail EAN/UPC check digits. */
export function isValidProductBarcode(raw: string): boolean {
  const code = normalizeBarcode(raw);
  if (!code) return false;
  if (code.length === 13) return mod10Check(code.slice(0, 12), code[12]);
  if (code.length === 12) return mod10Check(code.slice(0, 11), code[11]);
  if (code.length === 8) return mod10Check(code.slice(0, 7), code[7]);
  // uncommon lengths: allow digits-only after normalize
  return code.length >= 8 && code.length <= 14;
}

export function barcodeVariants(raw: string): string[] {
  const base = normalizeBarcode(raw);
  if (!base) return [];
  const variants = new Set<string>([base]);
  if (base.length === 12) variants.add(`0${base}`);
  if (base.length === 13 && base.startsWith('0')) variants.add(base.slice(1));
  return [...variants];
}
