import { describe, it, expect } from 'vitest';
import { selectOrdersToAutoPrint } from '@/utils/kitchenAutoPrint';

describe('kitchen auto-print selection', () => {
  const o = (id: string, status = 'pending') => ({ id, status });
  it('skips orders already on screen when it opened', () => {
    expect(selectOrdersToAutoPrint([o('a'), o('b')], new Set(['a']), new Set())).toEqual([o('b')]);
  });
  it('never prints the same order twice', () => {
    expect(selectOrdersToAutoPrint([o('b')], new Set(), new Set(['b']))).toEqual([]);
  });
  it('only prints new pending orders, not preparing or ready', () => {
    expect(selectOrdersToAutoPrint([o('c', 'preparing'), o('d', 'ready')], new Set(), new Set())).toEqual([]);
  });
});
