import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { syncBillCounter, getInstantBillNumber } from '@/utils/billNumberGenerator';

describe('bill numbering through the order-only reader', () => {
  let storage: Map<string, string>;
  beforeEach(() => {
    rpc.mockReset();
    storage = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    });
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T12:00:00Z'));
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('continues from the shared restaurant number without reading sales', async () => {
    rpc.mockResolvedValue({ data: ['BILL-000010', 'BILL-000042'], error: null });
    await syncBillCounter('owner', 'counter-branch');
    expect(rpc).toHaveBeenCalledWith('get_bill_number_seed', { p_since: null });
    expect(getInstantBillNumber('owner', 'counter-branch')).toBe('BILL-000043');
  });

  it('never moves a locally higher counter backwards', async () => {
    storage.set('bill_counter_owner_main', '12');
    rpc.mockResolvedValue({ data: ['BILL-000010'], error: null });
    await syncBillCounter('owner');
    expect(getInstantBillNumber('owner')).toBe('BILL-000013');
  });

  it('preserves daily reset mode and only seeds from the local business day', async () => {
    storage.set('hotel_pos_continue_bill_number', 'false');
    rpc.mockResolvedValue({ data: ['09/12/26-008'], error: null });
    await syncBillCounter('owner');
    const day = new Date(); day.setHours(0, 0, 0, 0);
    expect(rpc).toHaveBeenCalledWith('get_bill_number_seed', { p_since: day.toISOString() });
    expect(storage.get('bill_counter_owner_main')).toBe('8');
  });

  it('keeps offline numbering usable if the reader is unreachable', async () => {
    storage.set('bill_counter_owner_main', '7');
    rpc.mockResolvedValue({ data: null, error: new Error('Network unavailable') });
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await syncBillCounter('owner');
    expect(getInstantBillNumber('owner')).toBe('BILL-000008');
    warning.mockRestore();
  });
});