import { describe, it, expect } from 'vitest';
import { boundedLines, splitNameAndPrice, MAX_PASTE_LINE_LENGTH } from '@/utils/boundedLineParse';

describe('pasted text parsing stays fast and correct', () => {
  it('reads name and price from common menu lines', () => {
    expect(splitNameAndPrice('Chicken Biryani 150')).toEqual({ name: 'Chicken Biryani', price: 150 });
    expect(splitNameAndPrice('Chicken Biryani - Rs. 150')).toEqual({ name: 'Chicken Biryani', price: 150 });
    expect(splitNameAndPrice('1. Paneer Tikka ₹ 180')).toEqual({ name: 'Paneer Tikka', price: 180 });
    expect(splitNameAndPrice('Tea 12.50')).toEqual({ name: 'Tea', price: 12.5 });
  });

  it('rejects lines without a separated trailing price', () => {
    expect(splitNameAndPrice('Starters')).toBeNull();
    expect(splitNameAndPrice('Item150')).toBeNull();
    expect(splitNameAndPrice('150')).toBeNull();
  });

  it('handles a hostile line of thousands of spaces in well under a second', () => {
    const hostile = 'a' + ' '.repeat(50000) + 'x';
    const started = Date.now();
    const lines = boundedLines(hostile + '\n' + ('- '.repeat(40000)) + '!');
    lines.forEach(l => splitNameAndPrice(l));
    expect(Date.now() - started).toBeLessThan(500);
    expect(lines.every(l => l.length <= MAX_PASTE_LINE_LENGTH)).toBe(true);
  });

  it('collapses whitespace and caps the number of lines', () => {
    expect(boundedLines('  Veg   Biryani \t x 2 \r\n\n Tea ')).toEqual(['Veg Biryani x 2', 'Tea']);
    expect(boundedLines('a\n'.repeat(50), 10)).toHaveLength(10);
  });
});


describe('order paste patterns receive only bounded normalized lines', () => {
  it('rejects hostile quantity suffixes without slowing the register', () => {
    const started = Date.now();
    for (const line of boundedLines('Food' + ' '.repeat(50000) + 'x nope\nFood' + ' '.repeat(50000) + '- Qty: nope', 500, 160)) {
      expect(line.match(/^(.+?)\s*[x*]\s*(\d+(?:\.\d+)?)$/i)).toBeNull();
      expect(line.match(/^(.+?)\s*[-((]?\s*qty\s*(?::\s*)?(\d+(?:\.\d+)?)\s*\)?$/i)).toBeNull();
    }
    expect(Date.now() - started).toBeLessThan(500);
  });
});
