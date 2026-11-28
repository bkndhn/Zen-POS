export function seatCheckoutUrl(table: string, seat?: string | null): string {
  const params = new URLSearchParams({ table });
  if (seat) params.set('seat', seat);
  return `/table-billing?${params.toString()}`;
}
export function matchSeatCheckout<T extends { table_number: string; seat_id?: string | null }>(tables: T[], table: string, seat?: string | null): T | undefined {
  return tables.find(t => t.table_number === table && (t.seat_id || null) === (seat || null));
}