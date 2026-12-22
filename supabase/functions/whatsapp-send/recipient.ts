const digits = (s: string | null | undefined) => String(s || '').replace(/\D/g, '');

/** A stored 10-digit number is an Indian mobile; longer ones already carry their country code. */
export const fullNumber = (stored: string | null | undefined): string => {
  const d = digits(stored);
  return d.length === 10 ? `91${d}` : d;
};

/** True only when the full number being messaged is one the business has on record. */
export function isKnownRecipient(target: string, storedNumbers: Array<string | null | undefined>): boolean {
  const t = digits(target);
  if (t.length < 11) return false;
  return storedNumbers.some((s) => {
    const full = fullNumber(s);
    return full.length >= 11 && full === t;
  });
}
