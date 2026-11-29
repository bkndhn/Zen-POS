export type PortionSize = 'Half' | 'Full';
export const portionFactor = (size: PortionSize = 'Full') => size === 'Half' ? 0.5 : 1;

export function getPortionSize(item: { name: string; portion_size?: PortionSize }): PortionSize {
  return item.portion_size || (/\(Half\)\s*$/i.test(item.name) ? 'Half' : 'Full');
}

export function portionQuantity(item: { name: string; quantity: number; portion_size?: PortionSize }): number {
  return Number((item.quantity / portionFactor(getPortionSize(item))).toFixed(6));
}

export const portionUnitPrice = (fullPrice: number, size: PortionSize = 'Full') => fullPrice * portionFactor(size);

export function portionLineTotal(item: { price: number; quantity: number; base_value?: number }): number {
  return (item.quantity / (item.base_value || 1)) * item.price;
}

export function canUsePortions(item: { id: string; unit?: string; base_value?: number; quantity_step?: number; portion_size?: PortionSize }): boolean {
  return !item.id.startsWith('calci-') && !item.id.startsWith('custom-') && (item.base_value || 1) === 1
    && (item.portion_size !== undefined || (item.quantity_step || 1) === 1)
    && (!item.unit || /piece|pcs|^pc$|plate|portion|serving/i.test(item.unit));
}

/** Quantities remain Full-portion equivalents for existing atomic bill/recipe stock logic. */
export function changePortion<T extends { name: string; quantity: number; quantity_step?: number; portion_size?: PortionSize; portion_original_name?: string; stock_quantity?: number; unlimited_stock?: boolean }>(item: T, size: PortionSize): T {
  const quantity = Number((item.quantity / portionFactor(getPortionSize(item)) * portionFactor(size)).toFixed(6));
  if (!item.unlimited_stock && item.stock_quantity != null && quantity > item.stock_quantity) throw new Error('Not enough stock for this size');
  const original = item.portion_original_name || item.name.replace(/\s*\((Half|Full)\)\s*$/i, '');
  return { ...item, name: `${original} (${size})`, portion_original_name: original, portion_size: size, quantity, quantity_step: portionFactor(size) };
}