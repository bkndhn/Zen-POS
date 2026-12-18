import { describe, it, expect } from 'vitest';
import { walkinCeiling, withinCeiling } from '../../supabase/functions/_shared/walkinCeiling';
import { acceptsCalciExpression } from '@/utils/boundedLineParse';
import { isValidEmail } from '@/utils/securityUtils';

const items = {
  tea: { id: 'tea', price: 20, base_value: 1, tax_rate_id: null, is_tax_inclusive: true },
  rice: { id: 'rice', price: 100, base_value: 1, tax_rate_id: 'gst5', is_tax_inclusive: false },
};
const base = { items, taxRates: { gst5: { rate: 5, cess_rate: 0 } }, gstEnabled: true, charges: [], allowFreeLines: false };

describe('walk-in payment amount is checked against the menu', () => {
  it('prices menu lines from the stored menu, ignoring the device total', () => {
    const r = walkinCeiling({ ...base, lines: [{ id: 'tea', quantity: 2, total: 9999 }] });
    expect(r).toEqual({ ok: true, ceiling: 40 });
  });
  it('adds tax only for tax-exclusive items and adds selected charges', () => {
    const r = walkinCeiling({ ...base, lines: [{ id: 'rice', quantity: 1, total: 100 }], charges: [{ amount: 10, charge_type: 'fixed' }] });
    expect(r).toEqual({ ok: true, ceiling: 115 });
  });
  it('refuses an amount above the menu value and allows the rounded bill', () => {
    expect(withinCeiling(500, 40)).toBe(false);
    expect(withinCeiling(41, 40.4)).toBe(true);
  });
  it('refuses items that are not on this shop menu', () => {
    expect(walkinCeiling({ ...base, lines: [{ id: 'other-shop', quantity: 1, total: 5 }] })).toEqual({ ok: false, reason: 'unknown_item' });
  });
  it('refuses typed-in lines unless the owner allows counter entries', () => {
    const lines = [{ id: null, quantity: 1, total: 300 }];
    expect(walkinCeiling({ ...base, lines })).toEqual({ ok: false, reason: 'free_line' });
    expect(walkinCeiling({ ...base, lines, allowFreeLines: true })).toEqual({ ok: true, ceiling: 300 });
  });
  it('refuses a request with no bill lines', () => {
    expect(walkinCeiling({ ...base, lines: [] })).toEqual({ ok: false, reason: 'empty' });
  });
});

describe('sign-in address check cannot be stalled', () => {
  it('rejects a very long malformed address quickly', () => {
    const started = Date.now();
    expect(isValidEmail('a@' + '.'.repeat(50000) + ' ')).toBe(false);
    expect(Date.now() - started).toBeLessThan(200);
  });
  it('still accepts normal addresses and rejects broken ones', () => {
    expect(isValidEmail('owner@shop.co.in')).toBe(true);
    expect(isValidEmail('owner@shop')).toBe(false);
    expect(isValidEmail('ow ner@shop.in')).toBe(false);
    expect(isValidEmail('a@b@c.in')).toBe(false);
  });
});

describe('counter expression size is bounded before quantity parsing', () => {
  it('rejects long malformed input instead of starting the quantity regex', () => {
    expect(acceptsCalciExpression('1' + ' '.repeat(50000) + '*bad')).toBe(false);
  });
  it('keeps ordinary multi-item entries', () => {
    expect(acceptsCalciExpression('1*3+tea*2')).toBe(true);
    expect(acceptsCalciExpression('a'.repeat(500))).toBe(true);
    expect(acceptsCalciExpression('a'.repeat(501))).toBe(false);
  });
});
