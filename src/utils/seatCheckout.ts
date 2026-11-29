export function seatCheckoutUrl(table: string, seat?: string | null): string {
  const params = new URLSearchParams({ table });
  if (seat) params.set('seat', seat);
  else if (seat === null) params.set('seat', 'general');
  return `/table-billing?${params.toString()}`;
}
export function matchSeatCheckout<T extends { table_number: string; seat_id?: string | null }>(tables: T[], table: string, seat?: string | null): T | undefined {
  const matchingTable = tables.filter(t => String(t.table_number) === String(table));
  // Existing table-only links retain their original behavior; an explicit seat never falls back to another seat.
  if (seat === undefined) return matchingTable[0];
  const requestedSeat = seat === 'general' ? null : (seat || null);
  return matchingTable.find(t => (t.seat_id || null) === requestedSeat);
}