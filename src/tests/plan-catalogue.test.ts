import { describe, expect, it } from 'vitest';
import { currentPlanId, parseFeatureLines, pendingRequest, planBlockReason, type PlanRequest, type SubscriptionPlan } from '@/utils/planCatalogue';

const plan = (over: Partial<SubscriptionPlan>): SubscriptionPlan => ({
  id: 'p1', name: 'Standard', description: null, price_per_month: 999, max_branches: 1, max_sub_users: 5,
  features: [], is_active: true, is_popular: false, sort_order: 1, ...over,
});
const req = (over: Partial<PlanRequest>): PlanRequest => ({
  id: 'r1', admin_id: 'a1', plan_id: 'p1', plan_name: 'Standard', price_per_month: 999, status: 'pending',
  decision_note: null, decided_at: null, created_at: '2026-12-17T10:00:00Z', ...over,
});

describe('a shop cannot pick a plan smaller than what it already uses', () => {
  it('allows a plan that fits', () => {
    expect(planBlockReason(plan({ max_branches: 2, max_sub_users: 10 }), { branches: 2, staff: 10 })).toBeNull();
  });
  it('blocks a plan with fewer branches than the shop has', () => {
    expect(planBlockReason(plan({ max_branches: 1 }), { branches: 2, staff: 0 })).toMatch(/1 branch; you have 2/);
  });
  it('blocks a plan with fewer staff logins than the shop has', () => {
    expect(planBlockReason(plan({ max_sub_users: 5 }), { branches: 1, staff: 6 })).toMatch(/5 staff logins; you have 6/);
  });
});

describe('included items typed by Super Admin', () => {
  it('keeps one item per line, dropping blanks and repeats', () => {
    expect(parseFeatureLines(' Billing \n\nbilling\nReports ')).toEqual(['Billing', 'Reports']);
  });
  it('caps the list at 30 items and each item at 100 characters', () => {
    const lines = Array.from({ length: 40 }, (_, i) => `Item ${i} ${'x'.repeat(200)}`).join('\n');
    const out = parseFeatureLines(lines);
    expect(out).toHaveLength(30);
    expect(out[0]).toHaveLength(100);
  });
});

describe('which plan a shop is on', () => {
  const plans = [plan({}), plan({ id: 'p2', name: 'Premium' })];
  it('matches the plan name on the account, ignoring case', () => {
    expect(currentPlanId(plans, [], ' premium ')).toBe('p2');
  });
  it('is none when the account plan is not in the list', () => {
    expect(currentPlanId(plans, [], 'trial')).toBeNull();
  });
  it('a pending choice is not the current plan', () => {
    const requests = [req({ plan_id: 'p2', plan_name: 'Premium' })];
    expect(currentPlanId(plans, requests, 'trial')).toBeNull();
    expect(pendingRequest(requests)?.plan_id).toBe('p2');
  });
});
