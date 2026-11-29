import { describe, expect, it } from 'vitest';
import { getOrderStage } from '@/utils/orderStage';

describe('customer order stage illustrations', () => {
  it('uses recorded kitchen and delivery states rather than timers', () => {
    expect(getOrderStage('pending')?.stage).toBe('preparing');
    expect(getOrderStage('preparing')?.stage).toBe('cooking');
    expect(getOrderStage('ready', true)?.stage).toBe('packing');
    expect(getOrderStage('out_for_delivery')?.stage).toBe('delivery');
    expect(getOrderStage('served')?.stage).toBe('serving');
  });

  it('does not invent an illustration for cancelled or unknown states', () => {
    expect(getOrderStage('cancelled')).toBeNull();
    expect(getOrderStage('unknown')).toBeNull();
  });
});
