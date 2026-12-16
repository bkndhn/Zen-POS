import { describe, expect, it } from 'vitest';
import { channelAllows, normalizeCollectChannels } from '../../supabase/functions/_shared/collectChannels';
import { pickGatewayTender, receivedMatchesBill } from '@/utils/gatewayChannels';

describe('where automatic collection applies', () => {
  it('online only: online orders yes, walk-in no', () => {
    expect(channelAllows('online', 'online')).toBe(true);
    expect(channelAllows('online', 'walkin')).toBe(false);
  });
  it('walk-in only: walk-in yes, online orders no', () => {
    expect(channelAllows('walkin', 'walkin')).toBe(true);
    expect(channelAllows('walkin', 'online')).toBe(false);
  });
  it('both: applies everywhere', () => {
    expect(channelAllows('both', 'online')).toBe(true);
    expect(channelAllows('both', 'walkin')).toBe(true);
  });
  it('off: applies nowhere', () => {
    expect(channelAllows('off', 'online')).toBe(false);
    expect(channelAllows('off', 'walkin')).toBe(false);
  });
  it('shops saved before the choice existed stay online only', () => {
    expect(normalizeCollectChannels(undefined)).toBe('online');
    expect(channelAllows(null, 'walkin')).toBe(false);
  });
});

describe('walk-in payment received by QR', () => {
  it('matches the bill only when the amounts are equal', () => {
    expect(receivedMatchesBill(250, 250)).toBe(true);
    expect(receivedMatchesBill(250, 262.5)).toBe(false);
  });
  it('is recorded under the shop UPI tender', () => {
    expect(pickGatewayTender([{ payment_type: 'cash' }, { payment_type: 'UPI' }])).toBe('UPI');
    expect(pickGatewayTender([{ payment_type: 'cash' }, { payment_type: 'card' }])).toBeNull();
  });
});
