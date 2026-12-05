/** Earliest active order time for a table, used as guest arrival. */
export function getTableArrival(orders: { table_number: string; created_at: string | null }[], tableNumber: string): Date | null {
  let min: number | null = null;
  for (const o of orders) {
    if (o.table_number !== tableNumber || !o.created_at) continue;
    const t = new Date(o.created_at).getTime();
    if (!Number.isNaN(t) && (min === null || t < min)) min = t;
  }
  return min === null ? null : new Date(min);
}

/** Compact stay duration: 24m, 1h 15m, 2d 3h. */
export function formatStayDuration(from: Date, now: Date = new Date()): string {
  const mins = Math.max(0, Math.floor((now.getTime() - from.getTime()) / 60000));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h ${mins % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

/** normal < 30m, attention 30–60m, long > 60m. */
export function getStayLevel(from: Date, now: Date = new Date()): 'normal' | 'attention' | 'long' {
  const mins = (now.getTime() - from.getTime()) / 60000;
  return mins > 60 ? 'long' : mins >= 30 ? 'attention' : 'normal';
}

export function formatArrivalTime(d: Date): string {
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();
}
