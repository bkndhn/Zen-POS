import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isApprovedDestination } from '../../supabase/functions/webhook-dispatch/approval';
import { walkinCeiling, withinCeiling } from '../../supabase/functions/_shared/walkinCeiling';

describe('webhook messages go only to an approved address', () => {
  it('sends nothing to an address that was never approved', () => {
    expect(isApprovedDestination({ url: 'https://shop.example/hook', approved_url: null })).toBe(false);
  });
  it('sends to the exact approved address', () => {
    expect(isApprovedDestination({ url: 'https://shop.example/hook', approved_url: 'https://shop.example/hook' })).toBe(true);
  });
  it('stops sending when the address is changed after approval', () => {
    expect(isApprovedDestination({ url: 'https://other.example/x', approved_url: 'https://shop.example/hook' })).toBe(false);
  });
  it('applies the approval to test deliveries too', () => {
    const dispatch = readFileSync('supabase/functions/webhook-dispatch/index.ts', 'utf8');
    expect(dispatch).toContain('const targets = matching.filter((e: any) => isApprovedDestination(e));');
    expect(dispatch.indexOf('isApprovedDestination(e)')).toBeLessThan(dispatch.indexOf('fetch(ep.url'));
  });
});

describe('owner payment QR amount is checked against the bill', () => {
  const items = { tea: { id: 'tea', price: 20, base_value: 1, tax_rate_id: null, is_tax_inclusive: true } };
  const base = { items, taxRates: {}, gstEnabled: false, charges: [] };
  it('the owner cannot ask for more than the menu value of the bill', () => {
    const r = walkinCeiling({ ...base, lines: [{ id: 'tea', quantity: 2, total: 9999 }], allowFreeLines: true });
    expect(r).toEqual({ ok: true, ceiling: 40 });
    expect(withinCeiling(9999, 40)).toBe(false);
    expect(withinCeiling(40, 40)).toBe(true);
  });
  it('the owner cannot ask for an amount with no bill behind it', () => {
    expect(walkinCeiling({ ...base, lines: [], allowFreeLines: true })).toEqual({ ok: false, reason: 'empty' });
  });
  it('the amount check runs for every caller, with no owner exemption', () => {
    const fn = readFileSync('supabase/functions/payments-walkin-link/index.ts', 'utf8');
    expect(fn).not.toContain("if (profile.role !== 'admin') {");
    expect(fn.indexOf('withinCeiling(amount, result.ceiling)')).toBeLessThan(fn.indexOf("rzpFetch(creds, '/payment_links', 'POST'"));
  });
});
