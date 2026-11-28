export type OrderStage = 'preparing' | 'cooking' | 'plating' | 'packing' | 'delivery' | 'serving';

/** Illustrations follow recorded states; never pretend a timed animation is a kitchen update. */
export function getOrderStage(status: string, takeaway = false): { stage: OrderStage; label: string } | null {
  switch (status.toLowerCase()) {
    case 'pending': case 'confirmed': case 'accepted': return { stage: 'preparing', label: 'Order received' };
    case 'preparing': case 'cooking': return { stage: 'cooking', label: 'Preparing your order' };
    case 'ready': return takeaway ? { stage: 'packing', label: 'Ready for pickup' } : { stage: 'plating', label: 'Ready to serve' };
    case 'packing': case 'packed': return { stage: 'packing', label: 'Packing your order' };
    case 'out_for_delivery': case 'dispatched': return { stage: 'delivery', label: 'On the way' };
    case 'served': case 'delivered': case 'completed': return { stage: 'serving', label: status === 'served' ? 'Enjoy your meal' : 'Order completed' };
    default: return null;
  }
}