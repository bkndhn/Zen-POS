import { describe, it, expect } from 'vitest';
import { resetAction } from '../../supabase/functions/admin-reset-password/policy';

const platform = { id: 'p', user_id: 'up', role: 'super_admin', admin_id: null };
const owner = { id: 'o', user_id: 'uo', role: 'admin', admin_id: null };
const otherOwner = { id: 'o2', user_id: 'uo2', role: 'admin', admin_id: null };
const staff = { id: 's', user_id: 'us', role: 'user', admin_id: 'o' };
const otherStaff = { id: 's2', user_id: 'us2', role: 'user', admin_id: 'o2' };

describe('who may change whose password', () => {
  it('the platform admin can only send a shop owner a reset link, never choose the password', () => {
    expect(resetAction(platform, owner)).toBe('link');
  });
  it('the platform admin cannot touch shop staff passwords', () => {
    expect(resetAction(platform, staff)).toBe('deny');
  });
  it('an owner sets passwords only for staff of their own shop', () => {
    expect(resetAction(owner, staff)).toBe('set');
    expect(resetAction(owner, otherStaff)).toBe('deny');
    expect(resetAction(owner, otherOwner)).toBe('deny');
    expect(resetAction(owner, platform)).toBe('deny');
  });
  it('staff cannot change anyone else, and anyone may change their own', () => {
    expect(resetAction(staff, owner)).toBe('deny');
    expect(resetAction(staff, otherStaff)).toBe('deny');
    expect(resetAction(staff, staff)).toBe('set');
  });
});
