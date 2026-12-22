// Linear-time helpers for pasted free text. Pasted lines are length-capped and parsed by
// scanning from the end, so a malformed line can never stall the page.

export const MAX_PASTE_LINE_LENGTH = 200;
export const MAX_PASTE_LINES = 2000;

/** Split pasted text into trimmed, whitespace-collapsed, length-capped lines. */
export function boundedLines(text: string, maxLines = MAX_PASTE_LINES, maxLength = MAX_PASTE_LINE_LENGTH): string[] {
  const out: string[] = [];
  let start = 0;
  const src = text || '';
  while (start <= src.length && out.length < maxLines) {
    let end = src.indexOf('\n', start);
    if (end === -1) end = src.length;
    // Cap before any further work so one huge line costs nothing extra.
    const raw = src.slice(start, Math.min(end, start + maxLength * 4));
    const line = raw.split(/\s/).filter(Boolean).join(' ').slice(0, maxLength).trim();
    if (line) out.push(line);
    start = end + 1;
  }
  return out;
}

const isDigit = (c: string) => c >= '0' && c <= '9';
const isSeparator = (c: string) => c === '-' || c === ':' || c === '|' || c === ' ' || c === '₹' || c === '.' || c === 'r' || c === 'R' || c === 's' || c === 'S';

/**
 * "Chicken Biryani 150", "Chicken Biryani - Rs. 150", "1. Paneer Tikka ₹ 180" → name + price.
 * Returns null when the line has no trailing price preceded by a separator.
 */
export function splitNameAndPrice(input: string): { name: string; price: number } | null {
  const line = (input || '').slice(0, MAX_PASTE_LINE_LENGTH).trim();
  let i = line.length;
  while (i > 0 && isDigit(line[i - 1])) i--;
  if (i === line.length) return null; // no trailing digits
  const fractionStart = i;
  let numberStart = i;
  // Optional "123." in front of one or two trailing decimals
  if (line.length - fractionStart <= 2 && fractionStart > 1 && line[fractionStart - 1] === '.' && isDigit(line[fractionStart - 2])) {
    let j = fractionStart - 1;
    while (j > 0 && isDigit(line[j - 1])) j--;
    numberStart = j;
  }

  const attempt = (start: number) => {
    let k = start;
    while (k > 0 && isSeparator(line[k - 1])) k--;
    if (k === start || k === 0) return null; // needs a separator and a name
    let name = line.slice(0, k);
    // Leading "1." / "2)" numbering
    let p = 0;
    while (p < name.length && isDigit(name[p])) p++;
    if (p > 0 && p < name.length && (name[p] === '.' || name[p] === ')')) {
      const rest = name.slice(p + 1).trim();
      if (rest) name = rest;
    }
    const price = parseFloat(line.slice(start));
    if (isNaN(price)) return null;
    return { name, price };
  };

  return attempt(numberStart) || (numberStart !== fractionStart ? attempt(fractionStart) : null);
}

/** Refuse oversized counter expressions before any quantity-pattern work. */
export const MAX_CALCI_EXPRESSION = 500;
export const acceptsCalciExpression = (value: string) => value.length <= MAX_CALCI_EXPRESSION;

/** Short, single-spaced copy of pasted text for finding an order number without heavy matching. */
export const MAX_ORDER_ID_SEARCH = 4000;
export function orderIdSearchText(text: string): string {
  return boundedLines((text || '').slice(0, MAX_ORDER_ID_SEARCH * 4), 200, 160).join(' ').slice(0, MAX_ORDER_ID_SEARCH);
}
