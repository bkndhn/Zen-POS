import { describe, expect, it } from 'vitest';
import { canUsePortions, changePortion, getPortionSize, portionLineTotal, portionQuantity, portionUnitPrice } from '@/utils/portionSize';

describe('counter Half/Full portions', () => {
  it('charges exactly half the Full price and consumes half the stock', () => {
    const full = { id: 'meal', name: 'Meals', price: 200, quantity: 1, base_value: 1, quantity_step: 1, unit: 'Plate', stock_quantity: 10 };
    const half = changePortion(full, 'Half');
    expect(half.name).toBe('Meals (Half)');
    expect(half.quantity).toBe(0.5);
    expect(half.quantity_step).toBe(0.5);
    expect(portionUnitPrice(half.price, 'Half')).toBe(100);
    expect(portionQuantity(half)).toBe(1);
    expect(portionLineTotal(half)).toBe(100);
  });

  it('converts two Half portions back to two Full portions without changing value', () => {
    const half = { id: 'meal', name: 'Meals (Half)', price: 200, quantity: 1, base_value: 1, quantity_step: 0.5, unit: 'Plate', portion_size: 'Half' as const };
    const full = changePortion(half, 'Full');
    expect(full.quantity).toBe(2);
    expect(portionQuantity(full)).toBe(2);
    expect(portionLineTotal(full)).toBe(400);
  });

  it('recovers Half from a saved receipt line name', () => {
    const saved = { id: 'meal', name: 'Meals (Half)', price: 200, quantity: 0.5, base_value: 1, unit: 'Plate' };
    expect(getPortionSize(saved)).toBe('Half');
    expect(changePortion(saved, 'Full').name).toBe('Meals (Full)');
  });

  it('rejects a size change that exceeds available stock', () => {
    const half = { id: 'meal', name: 'Meals', price: 200, quantity: 0.75, base_value: 1, unit: 'Plate', portion_size: 'Half' as const, stock_quantity: 1 };
    expect(() => changePortion(half, 'Full')).toThrow('Not enough stock');
  });

  it('does not offer Half/Full for weighted, custom, or calculator items', () => {
    expect(canUsePortions({ id: 'rice', unit: 'Gram (g)', base_value: 250, quantity_step: 250 })).toBe(false);
    expect(canUsePortions({ id: 'custom-1', unit: 'Piece (pc)' })).toBe(false);
    expect(canUsePortions({ id: 'calci-1', unit: 'Piece (pc)' })).toBe(false);
  });
});
