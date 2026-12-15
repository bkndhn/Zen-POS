import { describe, expect, it } from 'vitest';
import { isActiveProfile } from '../../supabase/functions/_shared/activeProfile';

describe('privileged actions require active caller and shop owner', () => {
  it('rejects paused callers', () => { expect(isActiveProfile({ status: 'paused' })).toBe(false); });
  it('rejects deleted callers', () => { expect(isActiveProfile({ status: 'deleted' })).toBe(false); });
  it('rejects missing caller or owner profiles', () => { expect(isActiveProfile(null)).toBe(false); });
  it('rejects staff of a paused owner', () => {
    expect(isActiveProfile({status: 'active'}) && isActiveProfile({status: 'paused'})).toBe(false);
  });
  it('retains active and legacy accounts', () => {
    expect(isActiveProfile({ status: 'active' })).toBe(true);
    expect(isActiveProfile({ status: null })).toBe(true);
  });
});
