import { describe, expect, it } from 'vitest';
import { blindHandoverLines, buildBlindHandoverBytes } from '@/utils/blindHandoverPrinter';
import { normalizeCalibration } from '@/utils/receiptCalibration';

const data = {
  shopName: 'A1 Fast Food', shiftName: 'Evening', date: '29-11-2026 10:00 PM',
  openingFloat: 500, counts: { n500: 2, n100: 3, coins: 20 }, safeDrop: 800, handoverStaff: 'Priya',
};

describe('blind shift handover slip', () => {
  it('prints opening float, denominations and counted cash', () => {
    const text = blindHandoverLines(data, 32).join('\n');
    expect(text).toContain('BLIND HANDOVER');
    expect(text).toContain('Opening float');
    expect(text).toContain('Rs 500.00');
    expect(text).toContain('500 x 2');
    expect(text).toContain('100 x 3');
    expect(text).toContain('COUNTED CASH');
    expect(text).toContain('Rs 1320.00');
    expect(text).toContain('Next shift float');
    expect(text).toContain('Rs 520.00');
    expect(text).toContain('Handover to: Priya');
  });

  it('never prints expected cash, sales or variance', () => {
    const text = blindHandoverLines(data, 32).join('\n').toLowerCase();
    expect(text).not.toContain('expected');
    expect(text).not.toContain('sales');
    expect(text).not.toContain('variance');
  });

  it('uses the device paper width, spacing and feed', () => {
    const calibration = normalizeCalibration({ width: '58mm', lineSpacingDots: 36, feedLines: 5, cutMode: 'none' });
    const bytes = Array.from(buildBlindHandoverBytes(data, calibration));
    expect(bytes).toContain(36);
    expect(bytes.slice(-3)).toEqual([0x1b, 0x64, 5]);
    expect(blindHandoverLines(data, 32).every(line => line.length <= 32)).toBe(true);
  });
});
