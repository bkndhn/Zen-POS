/**
 * Kitchen screen auto-print (device-local, off by default).
 * Prints only NEW table/QR orders, only to the dedicated kitchen printer,
 * never opens a browser print dialog, and never prints the same order twice.
 */
export const KITCHEN_AUTO_PRINT_KEY = 'zenpos_kitchen_auto_print';
const PRINTED_KEY = 'zenpos_kitchen_auto_printed_ids';
const MAX_REMEMBERED = 300;

export const isKitchenAutoPrintEnabled = (): boolean => {
  try { return localStorage.getItem(KITCHEN_AUTO_PRINT_KEY) === 'true'; } catch { return false; }
};
export const setKitchenAutoPrintEnabled = (on: boolean) => {
  try { localStorage.setItem(KITCHEN_AUTO_PRINT_KEY, String(on)); } catch { /* ignore */ }
};

export const loadPrintedIds = (): Set<string> => {
  try { return new Set(JSON.parse(localStorage.getItem(PRINTED_KEY) || '[]')); } catch { return new Set(); }
};
export const rememberPrinted = (ids: Set<string>) => {
  try { localStorage.setItem(PRINTED_KEY, JSON.stringify(Array.from(ids).slice(-MAX_REMEMBERED))); } catch { /* ignore */ }
};

/**
 * Pick orders to print: pending, not seen when the screen opened (baseline),
 * and not already printed on this device.
 */
export const selectOrdersToAutoPrint = <T extends { id: string; status: string }>(
  orders: T[],
  baseline: Set<string>,
  printed: Set<string>
): T[] => orders.filter(o => o.status === 'pending' && !baseline.has(o.id) && !printed.has(o.id));

export const autoPrintKitchenOrder = async (order: any): Promise<boolean> => {
  const { kitchenPrinter } = await import('./kitchenPrinter');
  if (!kitchenPrinter.isActive()) return false;
  const { buildKOTBytes } = await import('./kotGenerator');
  const items = (Array.isArray(order.items) ? order.items : []).map((it: any) => ({
    name: it.name, quantity: it.quantity, unit: it.unit, notes: it.instructions, category: it.category,
  }));
  if (!items.length) return false;
  const bytes = buildKOTBytes('kitchen', items, {
    billNo: String(order.order_number || order.id?.substring(0, 6) || 'KOT'),
    tableNo: String(order.table_number || ''),
    seatLabel: order.seat_label || undefined,
    orderScope: order.order_scope || (order.seat_label ? 'seat' : 'table'),
    orderType: 'dine_in',
    printerWidth: kitchenPrinter.getConfig()?.width || '58mm',
  } as any);
  return kitchenPrinter.print(bytes);
};
