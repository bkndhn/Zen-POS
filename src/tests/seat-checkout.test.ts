import { describe, expect, it } from 'vitest';
import { matchSeatCheckout, seatCheckoutUrl, singleCheckoutSeat } from '@/utils/seatCheckout';

describe('seat-wise checkout', () => {
  it('opens payment directly for a known seat without the options screen', () => {
    expect(seatCheckoutUrl('4', 'S2', true)).toBe('/table-billing?table=4&seat=S2&checkout=payment');
  });
  it('requires a choice for a cart containing both seat and unassigned items', () => {
    expect(singleCheckoutSeat(['S1', null, 'S1'])).toBeUndefined();
  });
  it('targets the only seat across multiple rounds', () => {
    expect(singleCheckoutSeat(['S2', 'S2'])).toEqual({ seat: 'S2' });
    expect(singleCheckoutSeat([null, undefined])).toEqual({ seat: null });
  });
  const tables = [
    { table_number: '4', seat_id: null },
    { table_number: '4', seat_id: 'S1' },
    { table_number: '4', seat_id: 'S2' },
  ];

  it('opens only the requested seat order', () => {
    expect(seatCheckoutUrl('4', 'S2')).toBe('/table-billing?table=4&seat=S2');
    expect(matchSeatCheckout(tables, '4', 'S2')?.seat_id).toBe('S2');
  });

  it('does not settle one seat when another seat was requested', () => {
    expect(matchSeatCheckout(tables, '4', 'S3')).toBeUndefined();
  });

  it('keeps unassigned items separate when a table also has seats', () => {
    expect(seatCheckoutUrl('4', null)).toBe('/table-billing?table=4&seat=general');
    expect(matchSeatCheckout(tables, '4', 'general')).toEqual(tables[0]);
  });

  it('keeps old table-only links working', () => {
    expect(seatCheckoutUrl('4')).toBe('/table-billing?table=4');
    expect(matchSeatCheckout(tables, '4')).toEqual(tables[0]);
  });
});
