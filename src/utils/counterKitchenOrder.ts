import { calculateItemTax } from '@/utils/gstCalculator';

export interface CounterKitchenItem {
  id: string;
  name: string;
  item_name_override?: string;
  quantity: number;
  price: number;
  unit?: string;
  base_value?: number;
  tax_rate_id?: string | null;
  is_tax_inclusive?: boolean;
}

/** Keep quantities in inventory units, as table checkout uses them for atomic stock deduction. */
export function buildCounterKitchenOrder(
  context: { id: string; adminId: string; branchId: string; tableNumber: string; orderNumber: number },
  cart: CounterKitchenItem[],
  gst: { enabled: boolean; taxRatesMap: Record<string, { rate: number; cess?: number; cess_rate?: number }> },
) {
  const lines = cart.filter(item => item.quantity > 0);
  if (!context.adminId || !context.branchId || !context.tableNumber || !lines.length) {
    throw new Error('Select a table and add items first.');
  }
  if (lines.some(item => !Number.isFinite(item.quantity) || !Number.isFinite(item.price) || item.price < 0 || /^(calci-|custom-)/.test(item.id))) {
    throw new Error('Use saved menu items for kitchen orders.');
  }
  const items = lines.map(item => ({
    item_id: item.id,
    name: item.item_name_override || item.name,
    quantity: item.quantity,
    price: item.price,
    unit: item.unit || 'pcs',
    base_value: item.base_value || 1,
    total: item.quantity / (item.base_value || 1) * item.price,
  }));
  const total = lines.reduce((sum, item, index) => {
    const lineTotal = items[index].total;
    const rate = gst.enabled && item.tax_rate_id ? gst.taxRatesMap[item.tax_rate_id] : undefined;
    const exclusiveTax = rate && item.is_tax_inclusive === false
      ? calculateItemTax(lineTotal, rate.rate, rate.cess_rate || rate.cess || 0, false).totalTax
      : 0;
    return sum + lineTotal + exclusiveTax;
  }, 0);
  return {
    id: context.id,
    admin_id: context.adminId,
    branch_id: context.branchId,
    table_number: context.tableNumber,
    session_id: `counter-${context.id}`,
    order_number: context.orderNumber,
    order_scope: 'table',
    seat_id: null,
    seat_label: null,
    items,
    total_amount: Number(total.toFixed(2)),
    status: 'pending',
    is_billed: false,
  };
}