/**
 * The most a staff member may ask a walk-in customer to pay through the gateway.
 * Menu lines are priced from the stored menu, never from the device; lines typed
 * at the counter have no menu price and are only allowed when the owner permits them.
 */
export interface WalkinLine { id: string | null; quantity: number; total: number }
export interface StoredItem {
  id: string;
  price: number | null;
  price_zomato?: number | null;
  price_swiggy?: number | null;
  base_value?: number | null;
  tax_rate_id?: string | null;
  is_tax_inclusive?: boolean | null;
}
export interface StoredTax { rate: number | null; cess_rate?: number | null }
export interface StoredCharge { amount: number | null; charge_type: string | null }

export type CeilingResult =
  | { ok: true; ceiling: number }
  | { ok: false; reason: 'unknown_item' | 'free_line' | 'empty' };

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };

export function walkinCeiling(input: {
  lines: WalkinLine[];
  items: Record<string, StoredItem>;
  taxRates: Record<string, StoredTax>;
  gstEnabled: boolean;
  charges: StoredCharge[];
  allowFreeLines: boolean;
}): CeilingResult {
  if (!input.lines.length) return { ok: false, reason: 'empty' };
  let goods = 0;
  let tax = 0;
  let units = 0;
  for (const line of input.lines) {
    const qty = num(line.quantity);
    if (!line.id) {
      if (!input.allowFreeLines) return { ok: false, reason: 'free_line' };
      goods += num(line.total);
      units += Math.max(1, Math.ceil(qty));
      continue;
    }
    const item = input.items[line.id];
    if (!item) return { ok: false, reason: 'unknown_item' };
    const price = Math.max(num(item.price), num(item.price_zomato), num(item.price_swiggy));
    const lineTotal = (qty / (num(item.base_value) || 1)) * price;
    goods += lineTotal;
    units += Math.max(1, Math.ceil(qty));
    const rate = input.gstEnabled && item.tax_rate_id ? input.taxRates[item.tax_rate_id] : undefined;
    if (rate && item.is_tax_inclusive === false) tax += lineTotal * (num(rate.rate) + num(rate.cess_rate)) / 100;
  }
  let extra = 0;
  for (const c of input.charges) {
    const amt = num(c.amount);
    if (c.charge_type === 'per_unit') extra += amt * units;
    else if (c.charge_type === 'percentage') extra += goods * amt / 100;
    else extra += amt;
  }
  return { ok: true, ceiling: Math.round((goods + tax + extra) * 100) / 100 };
}

/** One rupee of slack covers the bill's rounding to a whole rupee. */
export const withinCeiling = (amount: number, ceiling: number) => amount <= ceiling + 1;
