import { describe, expect, it } from 'vitest';
import { shouldPrintTablePayment } from '@/utils/tablePaymentPrint';

describe('table payment print choice', () => {
  it('Complete & Print prints even when automatic printing is off', () => {
    expect(shouldPrintTablePayment('print', false)).toBe(true);
  });
  it('Complete does not print even when automatic printing is on', () => {
    expect(shouldPrintTablePayment('no-print', true)).toBe(false);
  });
  it('older callers retain the automatic printing default', () => {
    expect(shouldPrintTablePayment(undefined, true)).toBe(true);
    expect(shouldPrintTablePayment(undefined, false)).toBe(false);
  });
});