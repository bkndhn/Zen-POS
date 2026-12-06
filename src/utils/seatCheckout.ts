export function seatCheckoutUrl(table: string, seat?: string | null, directPayment = false): string {
  const params = new URLSearchParams({ table });
  if (seat) params.set('seat', seat);
  else if (seat === null) params.set('seat', 'general');
  if (directPayment) params.set('checkout', 'payment');
  return `/table-billing?${params.toString()}`;
}
/** An unspecified table shortcut must ask when more than one check is open. */
export function singleCheckoutSeat(seats: Array<string | null | undefined>): { seat: string | null } | undefined {
  const unique = [...new Set(seats.map(seat => seat || null))];
  return unique.length === 1 ? { seat: unique[0] ?? null } : undefined;
}
export function matchSeatCheckout<T extends { table_number: string; seat_id?: string | null }>(tables: T[], table: string, seat?: string | null): T | undefined {
  const matchingTable = tables.filter(t => String(t.table_number) === String(table));
  // Existing table-only links retain their original behavior; an explicit seat never falls back to another seat.
  if (seat === undefined) return matchingTable[0];
  const requestedSeat = seat === 'general' ? null : (seat || null);
  return matchingTable.find(t => (t.seat_id || null) === requestedSeat);
}