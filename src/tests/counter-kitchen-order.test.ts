import { describe, expect, it } from 'vitest';
import { buildCounterKitchenOrder } from '@/utils/counterKitchenOrder';

const context = { id: 'order-1', adminId: 'owner-1', branchId: 'branch-1', tableNumber: '2', orderNumber: 8 };
const full = { id: 'menu-item', name: 'Biryani', quantity: 1, price: 200, unit: 'pcs' };
const gst = { enabled: false, taxRatesMap: {} };

describe('counter kitchen orders', () => {
  it('creates an unpaid pending order, not a settled bill', () => {
    const order = buildCounterKitchenOrder(context, [full], gst);
    expect(order.status).toBe('pending');
    expect(order.is_billed).toBe(false);
    expect(order).not.toHaveProperty('bill_id');
    expect(order.admin_id).toBe('owner-1');
    expect(order.branch_id).toBe('branch-1');
    expect(order.table_number).toBe('2');
  });
  it('Half costs half Full and retains half the stock quantity for settlement', () => {
    const order = buildCounterKitchenOrder(context, [{ ...full, name: 'Biryani (Half)', quantity: 0.5 }], gst);
    expect(order.total_amount).toBe(100);
    expect(order.items[0].quantity).toBe(0.5);
    expect(order.items[0].price).toBe(200);
  });
  it('includes exclusive GST once in the displayed order total', () => {
    const order = buildCounterKitchenOrder(context, [{ ...full, tax_rate_id: 'gst', is_tax_inclusive: false }], {
      enabled: true, taxRatesMap: { gst: { rate: 5 } },
    });
    expect(order.total_amount).toBe(210);
    expect(order.items[0].total).toBe(200);
  });
  it('blocks custom items that existing table settlement cannot deduct safely', () => {
    expect(() => buildCounterKitchenOrder(context, [{ ...full, id: 'calci-1' }], gst)).toThrow();
  });
  it('requires a table and active branch', () => {
    expect(() => buildCounterKitchenOrder({ ...context, tableNumber: '' }, [full], gst)).toThrow();
    expect(() => buildCounterKitchenOrder({ ...context, branchId: '' }, [full], gst)).toThrow();
  });
});