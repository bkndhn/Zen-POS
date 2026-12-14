import { describe, it, expect } from 'vitest';
import { summarizeCashierHandovers, floatCarryOverGaps, providerConfirmedByShift, UNKNOWN_CASHIER } from '@/utils/cashierHandover';

const shift = (o: any) => ({ branch_id: 'b1', ...o });

describe('cashier handover tracking', () => {
  it('totals safe drop, float and over/short per cashier', () => {
    const rows = summarizeCashierHandovers([
      shift({ id: '1', closed_by: 'a', actual_cash: 7000, safe_drop: 5000, handover_float: 2000, variance: -150 }),
      shift({ id: '2', closed_by: 'a', actual_cash: 4000, safe_drop: 3000, handover_float: 1000, variance: 50 }),
      shift({ id: '3', closed_by: 'b', actual_cash: 2500, safe_drop: 500, handover_float: 2000, variance: 0 }),
    ], { a: 'Anu', b: 'Bala' });
    expect(rows[0]).toEqual({ cashierId: 'a', cashierName: 'Anu', shifts: 2, cashCounted: 11000, safeDrop: 8000, floatHandedOver: 3000, variance: -100, shortShifts: 1, midShiftDrops: 0 });
    expect(rows[1]).toMatchObject({ cashierName: 'Bala', shifts: 1, safeDrop: 500, floatHandedOver: 2000, variance: 0, shortShifts: 0 });
  });

  it('groups shifts without a recorded cashier and treats missing safe drop as zero', () => {
    const rows = summarizeCashierHandovers([shift({ id: '1', actual_cash: 900 }), shift({ id: '2', actual_cash: 100 })]);
    expect(rows).toEqual([{ cashierId: null, cashierName: UNKNOWN_CASHIER, shifts: 2, cashCounted: 1000, safeDrop: 0, floatHandedOver: 0, variance: 0, shortShifts: 0, midShiftDrops: 0 }]);
  });

  it('flags a next shift that opens with less than the float handed over', () => {
    const gaps = floatCarryOverGaps([
      shift({ id: 'late', opened_at: '2026-12-12T09:00:00Z', closed_at: '2026-12-12T15:00:00Z', opening_cash: 1800 }),
      shift({ id: 'early', opened_at: '2026-12-12T02:00:00Z', closed_at: '2026-12-12T08:55:00Z', opening_cash: 2000, handover_float: 2000 }),
    ]);
    expect(gaps).toEqual([{ shiftId: 'late', previousShiftId: 'early', expectedFloat: 2000, openingCash: 1800, gap: -200 }]);
  });

  it('reports no gap when the float matches, across branches, or when no float was recorded', () => {
    expect(floatCarryOverGaps([
      shift({ id: '1', opened_at: '2026-12-12T02:00:00Z', closed_at: '2026-12-12T08:00:00Z', handover_float: 2000 }),
      shift({ id: '2', opened_at: '2026-12-12T09:00:00Z', closed_at: '2026-12-12T15:00:00Z', opening_cash: 2000 }),
      shift({ id: '3', branch_id: 'b2', opened_at: '2026-12-12T10:00:00Z', closed_at: '2026-12-12T16:00:00Z', opening_cash: 500 }),
      shift({ id: '4', opened_at: '2026-12-12T16:00:00Z', closed_at: '2026-12-12T22:00:00Z', opening_cash: 700 }),
    ])).toEqual([]);
  });
});

describe('mid-shift safe drops and provider payments', () => {
  it('adds mid-shift drops to the cashier safe drop total', () => {
    const [row] = summarizeCashierHandovers([
      { id: '1', closed_by: 'a', actual_cash: 3000, safe_drop: 1000, mid_shift_safe_drops: 4000, handover_float: 2000, variance: 0 },
    ], { a: 'Anu' });
    expect(row.safeDrop).toBe(5000);
    expect(row.midShiftDrops).toBe(4000);
  });
  it('assigns provider-confirmed payments to the shift open at that time and branch', () => {
    const shifts = [
      { id: 's1', branch_id: 'b1', opened_at: '2026-12-14T03:00:00Z', closed_at: '2026-12-14T09:00:00Z' },
      { id: 's2', branch_id: 'b2', opened_at: '2026-12-14T03:00:00Z', closed_at: '2026-12-14T09:00:00Z' },
    ];
    const totals = providerConfirmedByShift(shifts, [
      { amount: 250, paid_at: '2026-12-14T04:00:00Z', branch_id: 'b1' },
      { amount: 100.5, paid_at: '2026-12-14T05:00:00Z', branch_id: 'b1' },
      { amount: 80, paid_at: '2026-12-14T05:00:00Z', branch_id: 'b2' },
      { amount: 999, paid_at: '2026-12-14T10:00:00Z', branch_id: 'b1' },
    ]);
    expect(totals).toEqual({ s1: 350.5, s2: 80 });
  });
});
