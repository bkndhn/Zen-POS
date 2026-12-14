// Pure maths for the cash drawer handover view in Reports → Shifts.
// Inputs are closed-shift reconciliation rows; nothing here reads sales.

export interface HandoverShift {
  id: string;
  closed_by?: string | null;
  branch_id?: string | null;
  opened_at?: string | null;
  closed_at?: string | null;
  opening_cash?: number | null;
  actual_cash?: number | null;
  variance?: number | null;
  safe_drop?: number | null;
  /** Cash moved to the safe during the shift, before the closing count. */
  mid_shift_safe_drops?: number | null;
  handover_float?: number | null;
  handover_staff?: string | null;
}

export interface CashierHandoverSummary {
  cashierId: string | null;
  cashierName: string;
  shifts: number;
  cashCounted: number;
  /** Closing safe drop plus drops made during the shift. */
  safeDrop: number;
  midShiftDrops: number;
  floatHandedOver: number;
  /** Sum of over/short across the cashier's shifts (negative = short). */
  variance: number;
  shortShifts: number;
}

export interface FloatGap {
  shiftId: string;
  previousShiftId: string;
  /** Float the previous cashier said they left in the drawer. */
  expectedFloat: number;
  /** Opening cash the next cashier declared. */
  openingCash: number;
  /** openingCash − expectedFloat (negative = cash missing between shifts). */
  gap: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => Number(v) || 0;

export const UNKNOWN_CASHIER = 'Unknown cashier';

/** One row per cashier: how much they counted, dropped in the safe and left as float. */
export function summarizeCashierHandovers(
  shifts: HandoverShift[],
  names: Record<string, string> = {},
): CashierHandoverSummary[] {
  const byCashier = new Map<string, CashierHandoverSummary>();
  for (const s of shifts) {
    const key = s.closed_by || '';
    let row = byCashier.get(key);
    if (!row) {
      row = {
        cashierId: s.closed_by || null,
        cashierName: (s.closed_by && names[s.closed_by]) || UNKNOWN_CASHIER,
        shifts: 0, cashCounted: 0, safeDrop: 0, midShiftDrops: 0, floatHandedOver: 0, variance: 0, shortShifts: 0,
      };
      byCashier.set(key, row);
    }
    row.shifts += 1;
    row.cashCounted = round2(row.cashCounted + num(s.actual_cash));
    row.safeDrop = round2(row.safeDrop + num(s.safe_drop) + num(s.mid_shift_safe_drops));
    row.midShiftDrops = round2(row.midShiftDrops + num(s.mid_shift_safe_drops));
    row.floatHandedOver = round2(row.floatHandedOver + num(s.handover_float));
    row.variance = round2(row.variance + num(s.variance));
    if (num(s.variance) < 0) row.shortShifts += 1;
  }
  return [...byCashier.values()].sort((a, b) => b.safeDrop - a.safeDrop || a.cashierName.localeCompare(b.cashierName));
}

/**
 * Compares each shift's opening cash with the float the previous shift in the
 * same branch handed over. Shifts whose previous close recorded no float are skipped.
 */
export function floatCarryOverGaps(shifts: HandoverShift[]): FloatGap[] {
  const byBranch = new Map<string, HandoverShift[]>();
  for (const s of shifts) {
    if (!s.opened_at || !s.closed_at) continue;
    const key = s.branch_id || '';
    byBranch.set(key, [...(byBranch.get(key) || []), s]);
  }
  const gaps: FloatGap[] = [];
  for (const list of byBranch.values()) {
    list.sort((a, b) => new Date(a.opened_at!).getTime() - new Date(b.opened_at!).getTime());
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1];
      const cur = list[i];
      if (prev.handover_float == null) continue;
      const gap = round2(num(cur.opening_cash) - num(prev.handover_float));
      if (gap !== 0) {
        gaps.push({ shiftId: cur.id, previousShiftId: prev.id, expectedFloat: num(prev.handover_float), openingCash: num(cur.opening_cash), gap });
      }
    }
  }
  return gaps;
}

export interface ProviderPayment {
  amount?: number | null;
  paid_at?: string | null;
  branch_id?: string | null;
}

/**
 * Payments the payment provider confirmed while each shift was open, per shift id.
 * A payment with no branch counts for whichever shift was open at that time.
 */
export function providerConfirmedByShift(shifts: HandoverShift[], payments: ProviderPayment[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of payments) {
    if (!p.paid_at) continue;
    const t = new Date(p.paid_at).getTime();
    const s = shifts.find(sh =>
      sh.opened_at && sh.closed_at &&
      t >= new Date(sh.opened_at).getTime() && t <= new Date(sh.closed_at).getTime() &&
      (!p.branch_id || !sh.branch_id || p.branch_id === sh.branch_id));
    if (s) out[s.id] = round2((out[s.id] || 0) + num(p.amount));
  }
  return out;
}
