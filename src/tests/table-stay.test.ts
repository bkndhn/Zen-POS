import { describe, it, expect } from 'vitest';
import { getTableArrival, formatStayDuration, getStayLevel } from '@/utils/tableStay';

const now = new Date('2026-12-05T12:00:00Z');
const ago = (m: number) => new Date(now.getTime() - m * 60000);

describe('table stay', () => {
  it('uses earliest active order as arrival', () => {
    const a = getTableArrival([
      { table_number: '1', created_at: ago(10).toISOString() },
      { table_number: '1', created_at: ago(40).toISOString() },
      { table_number: '2', created_at: ago(90).toISOString() },
    ], '1');
    expect(a?.getTime()).toBe(ago(40).getTime());
    expect(getTableArrival([], '1')).toBeNull();
  });
  it('formats minutes, hours and days', () => {
    expect(formatStayDuration(ago(24), now)).toBe('24m');
    expect(formatStayDuration(ago(75), now)).toBe('1h 15m');
    expect(formatStayDuration(ago(51 * 60), now)).toBe('2d 3h');
  });
  it('flags long stays', () => {
    expect(getStayLevel(ago(10), now)).toBe('normal');
    expect(getStayLevel(ago(45), now)).toBe('attention');
    expect(getStayLevel(ago(61), now)).toBe('long');
  });
});
