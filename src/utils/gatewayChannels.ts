/**
 * Where a shop uses automatic (gateway) collection. The server enforces the same
 * rule when a pay link is created; this only decides what the screens offer.
 */
export type CollectChannels = 'online' | 'walkin' | 'both' | 'off';

export const COLLECT_CHANNEL_OPTIONS: { value: CollectChannels; label: string; hint: string }[] = [
  { value: 'online', label: 'Online orders only', hint: 'Delivery and pickup orders pay through the gateway. Counter and tables keep your free shop UPI QR.' },
  { value: 'walkin', label: 'Walk-in only', hint: 'Counter and table bills get a QR that confirms itself. Online orders pay by your shop UPI or cash.' },
  { value: 'both', label: 'Both', hint: 'Online orders and walk-in bills all confirm automatically. Gateway fees apply to every such payment.' },
  { value: 'off', label: 'Off', hint: 'No gateway fees. Everything uses cash or your shop UPI QR, confirmed by staff.' },
];

export const normalizeCollectChannels = (value: unknown): CollectChannels =>
  value === 'walkin' || value === 'both' || value === 'off' ? value : 'online';

/** The amount received by QR must match the bill being closed, to the paisa. */
export const receivedMatchesBill = (received: number, billTotal: number): boolean =>
  Math.round(received * 100) === Math.round(billTotal * 100);

/** Picks the shop's own UPI/online tender name, so a gateway payment is recorded under it. */
export const pickGatewayTender = (paymentTypes: { payment_type: string }[]): string | null => {
  const names = paymentTypes.map((p) => p.payment_type);
  return names.find((n) => /upi/i.test(n)) || names.find((n) => /online|qr|gpay|phonepe|paytm/i.test(n)) || null;
};
