import { describe, it, expect } from 'vitest';
import { getSpiceLevel, toggleSpiceLevel, MAX_COOKING_NOTE } from '@/utils/spiceLevel';
import { orderIdSearchText } from '@/utils/boundedLineParse';
import { isKnownRecipient } from '../../supabase/functions/whatsapp-send/recipient';

const ORDER_ID = /(?:order ?(?:id|#)?|#) ?:? ?([a-z0-9-]{1,40})/i;

describe('cooking note spice tag stays fast and correct', () => {
  it('handles a huge whitespace-only note quickly', () => {
    const start = performance.now();
    expect(getSpiceLevel(' '.repeat(200_000))).toBeNull();
    expect(toggleSpiceLevel(' '.repeat(200_000), 'Mild')).toBe('SPICE: Mild');
    expect(performance.now() - start).toBeLessThan(200);
  });
  it('never returns more than the note limit plus the tag', () => {
    expect(toggleSpiceLevel('x'.repeat(5000), 'Spicy').length).toBeLessThanOrEqual(MAX_COOKING_NOTE + 20);
  });
  it('still reads Extra Spicy and replaces a level', () => {
    expect(getSpiceLevel('less oil | SPICE: Extra Spicy')).toBe('Extra Spicy');
    expect(toggleSpiceLevel('less oil | SPICE: Extra Spicy', 'Mild')).toBe('less oil | SPICE: Mild');
  });
});

describe('pasted order number search', () => {
  it('finds the order number through odd spacing', () => {
    expect(orderIdSearchText('Zomato\nOrder   ID :   ZX-9912\n1 x Tea').match(ORDER_ID)?.[1]).toBe('ZX-9912');
    expect(orderIdSearchText('#4471 swiggy').match(ORDER_ID)?.[1]).toBe('4471');
  });
  it('handles a huge whitespace paste quickly', () => {
    const start = performance.now();
    expect(orderIdSearchText('order' + ' '.repeat(500_000)).match(ORDER_ID)).toBeNull();
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe('WhatsApp recipient must be a number the business holds', () => {
  it('accepts the stored customer', () => {
    expect(isKnownRecipient('919840012345', ['9840012345'])).toBe(true);
    expect(isKnownRecipient('919840012345', ['+91 98400 12345'])).toBe(true);
  });
  it('refuses a foreign number that only shares the last ten digits', () => {
    expect(isKnownRecipient('19840012345', ['9840012345'])).toBe(false);
    expect(isKnownRecipient('449840012345', ['919840012345'])).toBe(false);
  });
  it('refuses when nothing is stored', () => expect(isKnownRecipient('919840012345', [])).toBe(false));
});
